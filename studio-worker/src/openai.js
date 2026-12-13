// Streaming chat call to the OpenAI Responses API (same endpoint the old studio used).
// onDelta(text) is awaited for each piece of output text.

export async function streamChatCompletion(env, { instructions, messages, onDelta }) {
  if ((env.AGENT_API_MODE || '').toLowerCase() === 'fixture') {
    return fixtureStream(messages, onDelta);
  }
  if (!env.OPENAI_API_KEY) throw new Error('The model is not configured (OPENAI_API_KEY missing).');

  const primary = cleanModel(env.CHAT_MODEL) || 'gpt-5.5';
  const fallback = cleanModel(env.CHAT_FALLBACK_MODEL) || '';
  try {
    return await callModel(env, primary, instructions, messages, onDelta, true);
  } catch (error) {
    // Retry once on a fallback model, but only if no text has reached the student yet.
    if (!fallback || fallback === primary || error.partial) throw error;
    return callModel(env, fallback, instructions, messages, onDelta, false);
  }
}

async function callModel(env, model, instructions, messages, onDelta, withReasoning) {
  const body = {
    model,
    instructions,
    input: messages.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
    stream: true,
    store: false,
    max_output_tokens: positiveInt(env.CHAT_MAX_OUTPUT_TOKENS, 3000),
  };
  const effort = String(env.CHAT_REASONING_EFFORT || 'low').toLowerCase();
  if (withReasoning && ['minimal', 'low', 'medium', 'high'].includes(effort)) body.reasoning = { effort };

  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data?.error?.message || `Model request failed (${response.status}).`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';
  let usage = null;
  let status = 'ok';

  const handle = async (event) => {
    if (event.type === 'response.output_text.delta' && event.delta) {
      text += event.delta;
      await onDelta(event.delta);
    } else if (event.type === 'response.completed') {
      usage = event.response?.usage || usage;
    } else if (event.type === 'response.incomplete') {
      usage = event.response?.usage || usage;
      status = 'incomplete';
    } else if (event.type === 'response.failed' || event.type === 'error') {
      const err = new Error(event.response?.error?.message || event.error?.message || event.message || 'The model returned an error.');
      err.partial = text.length > 0;
      throw err;
    }
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
    let cut;
    while ((cut = buffer.indexOf('\n\n')) !== -1) {
      const block = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      const data = block.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n');
      if (!data || data === '[DONE]') continue;
      let event;
      try { event = JSON.parse(data); } catch { continue; }
      await handle(event);
    }
  }

  return {
    text,
    model,
    status,
    inputTokens: Number(usage?.input_tokens || 0),
    outputTokens: Number(usage?.output_tokens || 0),
  };
}

// Offline replies for local development (AGENT_API_MODE=fixture).
async function fixtureStream(messages, onDelta) {
  const last = messages[messages.length - 1]?.content || '';
  const reply = `This is a local test reply. You wrote ${last.length} characters.\n\nWhat decision is the client actually trying to make, and **what would change their mind**?\n\n- Who decides?\n- By when?\n- What is already known?`;
  for (const piece of reply.match(/\S+\s*/g) || []) {
    await onDelta(piece);
    await new Promise((r) => setTimeout(r, 25));
  }
  return { text: reply, model: 'fixture', status: 'ok', inputTokens: 0, outputTokens: 0 };
}

function cleanModel(value) {
  return String(value || '').trim().slice(0, 80);
}

function positiveInt(value, fallback) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
