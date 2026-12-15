// Zetesis platform: a plain chat interface plus class forms.
// All structure lives in the system prompt (src/system-prompt.js, editable from /admin).
// Replaces the Decision Engineering studio, whose code is archived in ../legacy and whose
// D1 tables are left untouched.
//
// Students join with their email and the class code. Everything they do is tied
// to that email: their chats, and one response per form (each submission is also kept as a
// revision). Students see a form only while it is open; opening and closing times live in
// form_access and are set from /admin.

import { FORMS, FORM_ORDER, validateForm } from './forms.js';
import { streamChatCompletion, costMicros, DEFAULT_MODEL } from './openai.js';
import { DEFAULT_SYSTEM_PROMPT, SUMMARY_PROMPT } from './system-prompt.js';
import { chatPage, responsesPage, adminPage, guidePage, notFoundPage } from './pages.js';
import { guideAsset } from './guide.js';

const SESSION_COOKIE = 'zl_session';
const ADMIN_COOKIE = 'zl_admin';
const SESSION_DAYS = 60;
const ADMIN_HOURS = 12;
const MAX_MESSAGE_CHARS = 16500; // Both 8,000-character Test 1 fields plus their headings.
const HISTORY_MESSAGES = 40;
const HISTORY_CHARS = 60000;
const PROMPT_CACHE_MS = 15000;

let promptCache = { value: null, at: 0 };

export default {
  async fetch(request, env, ctx) {
    try {
      return await route(request, env, ctx);
    } catch (error) {
      console.error('platform error', error && error.stack ? error.stack : error);
      return json({ error: 'Something went wrong on our side. Please try again.' }, 500);
    }
  },
};

async function route(request, env, ctx) {
  const url = new URL(request.url);
  const host = url.hostname.toLowerCase();
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : '/';
  const method = request.method.toUpperCase();
  const origin = platformOrigin(env, url);

  // The retired studio's routes on the main site and the old instructor host.
  if (host === 'zetesislabs.com' || host === 'www.zetesislabs.com') {
    if (path.startsWith('/api/')) return json({ error: 'This endpoint has been retired.' }, 410);
    return Response.redirect(`${origin}/`, 302);
  }
  if (host.startsWith('instructor.')) return Response.redirect(`${origin}/admin`, 302);
  if (method === 'GET' && (path === '/studio' || path.startsWith('/decision-engineering'))) {
    return Response.redirect(`${origin}/`, 302);
  }
  if (method === 'GET' && path === '/instructor') return Response.redirect(`${origin}/admin`, 302);

  if (method === 'GET' && path === '/') return page(chatPage());
  if (method === 'GET' && path === '/how-to-use') return page(guidePage());
  if ((method === 'GET' || method === 'HEAD') && path.startsWith('/guide/')) return guideAsset(path, request);
  if (method === 'GET' && (path === '/responses' || /^\/responses\/[a-z0-9-]+$/.test(path))) return page(responsesPage());
  // Older direct form links (/test-1 and so on) go to the same form under /responses.
  if (method === 'GET' && FORMS[path.slice(1)]) return Response.redirect(`${url.origin}/responses/${path.slice(1)}`, 302);
  if (method === 'GET' && path === '/admin') return page(adminPage(FORM_ORDER.map((slug) => FORMS[slug])));
  if (method === 'GET' && path === '/healthz') return json({ ok: true });

  if (path.startsWith('/api/')) {
    if (method !== 'GET' && !sameOrigin(request, url)) return json({ error: 'Cross-site request refused.' }, 403);
    return api(request, env, ctx, path, method);
  }
  return page(notFoundPage(), 404);
}

async function api(request, env, ctx, path, method) {
  if (method === 'POST' && path === '/api/join') return join(request, env);
  if (method === 'POST' && path === '/api/leave') return leave(request, env);
  if (method === 'GET' && path === '/api/me') {
    const me = await participantFor(request, env);
    return me ? json({ name: me.name, email: me.email }) : json({ error: 'Not signed in.' }, 401);
  }
  if (method === 'GET' && path === '/api/conversations') return withParticipant(request, env, (me) => listConversations(env, me));
  const conversation = path.match(/^\/api\/conversations\/([A-Za-z0-9-]{8,64})$/);
  if (method === 'GET' && conversation) return withParticipant(request, env, (me) => getConversation(env, me, conversation[1]));
  if (method === 'POST' && path === '/api/chat') return withParticipant(request, env, (me) => chat(request, env, ctx, me));
  if (method === 'POST' && (path === '/api/forms/test-1b/summarise' || path === '/api/forms/test-1/summarise')) {
    return withParticipant(request, env, (me) => summariseCase(request, env, me));
  }

  // Forms. GET /api/forms lists the forms open now, with the student's status on each.
  // GET /api/forms/:slug returns one open form with the student's saved answers.
  // POST /api/forms/:slug creates (201) or updates (200) the student's response.
  if (path === '/api/forms') {
    if (method === 'GET') return withParticipant(request, env, (me) => listOpenForms(env, me));
    return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET' });
  }
  const form = path.match(/^\/api\/forms\/([a-z0-9-]+)$/);
  if (form) {
    if (method === 'GET') return withParticipant(request, env, (me) => getForm(env, me, form[1]));
    if (method === 'POST') return withParticipant(request, env, (me) => submitForm(request, env, me, form[1]));
    return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET, POST' });
  }

  if (method === 'POST' && path === '/api/admin/login') return adminLogin(request, env);
  if (method === 'POST' && path === '/api/admin/logout') return json({ ok: true }, 200, { 'Set-Cookie': clearCookie(ADMIN_COOKIE, 'Strict') });
  if (path.startsWith('/api/admin/')) {
    if (!(await isAdmin(request, env))) return json({ error: 'Admin sign-in required.' }, 401);
    if (method === 'GET' && path === '/api/admin/summary') return adminSummary(env);
    if (method === 'GET' && path === '/api/admin/access') return adminGetAccess(env);
    const access = path.match(/^\/api\/admin\/access\/([a-z0-9-]+)$/);
    if (method === 'PUT' && access) return adminSetAccess(request, env, access[1]);
    const formMatch = path.match(/^\/api\/admin\/forms\/([a-z0-9-]+?)(\.csv|\/revisions\.csv)?$/);
    if (method === 'GET' && formMatch) {
      if (formMatch[2] === '.csv') return adminFormCsv(env, formMatch[1]);
      if (formMatch[2] === '/revisions.csv') return adminRevisionsCsv(env, formMatch[1]);
      return adminFormJson(env, formMatch[1]);
    }
    if (method === 'GET' && path === '/api/admin/participants') return adminParticipants(env);
    const participant = path.match(/^\/api\/admin\/participants\/([A-Za-z0-9-]{8,64})$/);
    if (method === 'GET' && participant) return adminParticipantChats(env, participant[1]);
    if (method === 'GET' && path === '/api/admin/chats.json') return adminChatsExport(env);
    if (method === 'GET' && path === '/api/admin/system-prompt') return adminGetPrompt(env);
    if (method === 'PUT' && path === '/api/admin/system-prompt') return adminSetPrompt(request, env);
  }
  return json({ error: 'Not found.' }, 404);
}

// ------------------------------------------------------------------ participants

async function join(request, env) {
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const code = String(body.code || '').trim();
  if (!email) return json({ error: 'Please enter a valid email address.' }, 400);
  const name = clean(body.name, 80) || email.split('@')[0];
  const expected = String(env.PLATFORM_CLASS_CODE || '').trim();
  if (!expected) return json({ error: 'The class code has not been set up yet. Please tell your instructor.' }, 503);
  if (!(await safeEqual(code.toLowerCase(), expected.toLowerCase()))) return json({ error: 'That class code is not right.' }, 403);

  const db = env.STUDIO_DB;
  const now = isoNow();
  // Joining again with the same email signs in to the same participant (latest name wins).
  const person = await db.prepare(
    'INSERT INTO chat_participants (id, email, name, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?) '
    + 'ON CONFLICT(email) DO UPDATE SET last_seen_at = excluded.last_seen_at RETURNING id, name',
  ).bind(crypto.randomUUID(), email, name, now, now).first();
  const token = randomToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 86400e3).toISOString();
  await db.prepare('INSERT INTO chat_sessions (token_hash, participant_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256(token), person.id, now, expires).run();
  return json({ name: person.name, email }, 200, { 'Set-Cookie': setCookie(SESSION_COOKIE, token, SESSION_DAYS * 86400, 'Lax') });
}

async function leave(request, env) {
  const token = readCookie(request, SESSION_COOKIE);
  if (token) await env.STUDIO_DB.prepare('DELETE FROM chat_sessions WHERE token_hash = ?').bind(await sha256(token)).run();
  return json({ ok: true }, 200, { 'Set-Cookie': clearCookie(SESSION_COOKIE, 'Lax') });
}

async function participantFor(request, env) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || token.length > 200) return null;
  return env.STUDIO_DB.prepare(
    'SELECT p.id, p.name, p.email FROM chat_sessions s JOIN chat_participants p ON p.id = s.participant_id WHERE s.token_hash = ? AND s.expires_at > ?',
  ).bind(await sha256(token), isoNow()).first();
}

async function withParticipant(request, env, handler) {
  const me = await participantFor(request, env);
  if (!me) return json({ error: 'Please sign in with your email and class code.' }, 401);
  return handler(me);
}

// ------------------------------------------------------------------ chat

async function listConversations(env, me) {
  const { results } = await env.STUDIO_DB.prepare(
    'SELECT id, title, updated_at FROM chat_conversations WHERE participant_id = ? ORDER BY updated_at DESC LIMIT 50',
  ).bind(me.id).all();
  return json({ conversations: results || [] });
}

async function getConversation(env, me, id) {
  const owned = await env.STUDIO_DB.prepare('SELECT id, title FROM chat_conversations WHERE id = ? AND participant_id = ?').bind(id, me.id).first();
  if (!owned) return json({ error: 'Conversation not found.' }, 404);
  const { results } = await env.STUDIO_DB.prepare(
    "SELECT role, content, status, created_at FROM chat_messages WHERE conversation_id = ? AND content != '' AND status != 'summary' ORDER BY created_at, rowid",
  ).bind(id).all();
  return json({ id, title: owned.title, messages: results || [] });
}

async function chat(request, env, ctx, me) {
  const body = await readJson(request);
  const message = String(body.message || '').trim();
  const opening = body.action === 'start' || body.action === 'restart';
  const advance = body.action === 'advance';
  if (!message && !opening && !advance) return json({ error: 'Add an observation or continue the case.' }, 400);
  if ((opening || advance) && message) return json({ error: 'Send your observation separately.' }, 400);
  if (message.length > MAX_MESSAGE_CHARS) {
    return json({ error: `Messages are limited to ${MAX_MESSAGE_CHARS.toLocaleString('en-US')} characters.` }, 400);
  }
  const overBudget = await budgetProblem(env, me.id);
  if (overBudget) return json({ error: overBudget }, 429);
  const diagnostics = body.diagnostics === true && await isAdmin(request, env);

  const now = isoNow();
  let conversationId = clean(body.conversationId, 64);
  if (opening && conversationId) return json({ error: 'This case has already started.' }, 409);
  if (advance && !conversationId) return json({ error: 'Open the case first.' }, 400);
  if (conversationId) {
    const owned = await env.STUDIO_DB.prepare('SELECT id FROM chat_conversations WHERE id = ? AND participant_id = ?').bind(conversationId, me.id).first();
    if (!owned) return json({ error: 'Conversation not found.' }, 404);
  }
  if (!conversationId) {
    conversationId = crypto.randomUUID();
    // Two tabs joining together should not trigger two paid openings.
    const row = await env.STUDIO_DB.prepare(
      'INSERT INTO chat_conversations (id, participant_id, title, created_at, updated_at) '
      + 'SELECT ?, ?, ?, ?, ? WHERE ? = 0 OR NOT EXISTS (SELECT 1 FROM chat_conversations WHERE participant_id = ?) RETURNING id'
    ).bind(conversationId, me.id, opening ? 'Giant Burger' : titleFrom(message), now, now, body.action === 'start' ? 1 : 0, me.id).first();
    if (!row) return json({ error: 'Your case is already open. Reload to resume.' }, 409);
  }
  if (message) {
    await env.STUDIO_DB.prepare('INSERT INTO chat_messages (id, conversation_id, participant_id, role, content, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), conversationId, me.id, 'user', message, now).run();
  }

  const history = await loadHistory(env, conversationId);
  const instructions = await currentSystemPrompt(env);
  // Navigation is context for the model, never a student answer or an assessment.
  if (opening || advance) {
    history.push({ role: 'user', content: !history.length
      ? 'Begin the assigned case. Give the opening facts and ask only for my understanding of the decision. No hints, exhibit or analysis yet.'
      : 'Continue to the next part without an observation from me. Carry forward the question, change what is shown and ask one new question. Do not attribute a view to me.' });
  }

  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();
  let clientGone = false;
  const send = async (event) => {
    if (clientGone) return;
    try { await writer.write(encoder.encode(`data: ${JSON.stringify(event)}\n\n`)); } catch { clientGone = true; }
  };

  ctx.waitUntil((async () => {
    let result = null;
    let failure = '';
    let streamed = '';
    try {
      await send({ type: 'start', conversationId });
      result = await streamChatCompletion(env, {
        instructions,
        messages: history,
        onDelta: async (piece) => { streamed += piece; await send({ type: 'delta', text: piece }); },
      });
    } catch (error) {
      failure = error && error.message ? error.message : 'The model did not respond.';
      console.error('chat failure', failure);
    }
    const text = (result && result.text) || streamed;
    const inputTokens = result ? result.inputTokens : 0;
    const outputTokens = result ? result.outputTokens : 0;
    try {
      const at = isoNow();
      await env.STUDIO_DB.batch([
        env.STUDIO_DB.prepare('INSERT INTO chat_messages (id, conversation_id, participant_id, role, content, model, input_tokens, cached_input_tokens, output_tokens, cost_micros, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(crypto.randomUUID(), conversationId, me.id, 'assistant', text, result?.model || '', inputTokens, result?.cachedInputTokens || 0, outputTokens,
            costMicros(env, result || {}), failure ? 'error' : (result?.status || 'ok'), at),
        env.STUDIO_DB.prepare('UPDATE chat_conversations SET updated_at = ? WHERE id = ?').bind(at, conversationId),
        env.STUDIO_DB.prepare('UPDATE chat_participants SET last_seen_at = ? WHERE id = ?').bind(at, me.id),
      ]);
    } catch (error) {
      console.error('saving the reply failed', error);
    }
    if (diagnostics) await send({ type: 'usage', model: result?.model, inputTokens, outputTokens,
      cachedInputTokens: result?.cachedInputTokens || 0, costMicros: costMicros(env, result || {}),
      rateLimits: result?.rateLimits, status: result?.status || 'error', failure });
    if (failure || !text.trim()) await send({ type: 'error', message: 'The model could not answer just now. Please send your message again.' });
    else await send({ type: 'done' });
    try { await writer.close(); } catch { /* client already gone */ }
  })());

  return new Response(readable, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

async function loadHistory(env, conversationId) {
  const { results } = await env.STUDIO_DB.prepare(
    "SELECT role, content FROM chat_messages WHERE conversation_id = ? AND content != '' AND status = 'ok' ORDER BY created_at ASC",
  ).bind(conversationId).all();
  let messages = (results || []).slice(-HISTORY_MESSAGES);
  let total = messages.reduce((n, m) => n + m.content.length, 0);
  while (messages.length > 1 && total > HISTORY_CHARS) {
    total -= messages[0].content.length;
    messages = messages.slice(1);
  }
  return messages;
}

async function currentSystemPrompt(env) {
  if (promptCache.value && Date.now() - promptCache.at < PROMPT_CACHE_MS) return promptCache.value;
  const row = await env.STUDIO_DB.prepare('SELECT prompt FROM system_prompt_versions ORDER BY created_at DESC LIMIT 1').first();
  promptCache = { value: (row && row.prompt) || DEFAULT_SYSTEM_PROMPT, at: Date.now() };
  return promptCache.value;
}

async function budgetProblem(env, participantId) {
  const perStudent = usdToMicros(env.PARTICIPANT_BUDGET_USD, 3);
  const perDay = usdToMicros(env.DAILY_BUDGET_USD, 60);
  const mine = await env.STUDIO_DB.prepare('SELECT COALESCE(SUM(cost_micros), 0) AS spent FROM chat_messages WHERE participant_id = ?').bind(participantId).first();
  if (Number(mine && mine.spent) >= perStudent) return 'You have reached the usage limit for this tool. Please tell your instructor.';
  const dayStart = new Date().toISOString().slice(0, 10) + 'T00:00:00.000Z';
  const today = await env.STUDIO_DB.prepare('SELECT COALESCE(SUM(cost_micros), 0) AS spent FROM chat_messages WHERE created_at >= ?').bind(dayStart).first();
  if (Number(today && today.spent) >= perDay) return 'The class has reached today\'s usage limit for this tool. Please tell your instructor.';
  return '';
}

// ------------------------------------------------------------------ forms and access

async function accessRows(env) {
  const { results } = await env.STUDIO_DB.prepare('SELECT form, opens_at, closes_at FROM form_access').all();
  const rows = {};
  for (const row of results || []) rows[row.form] = row;
  return rows;
}

// A form is open while opens_at <= now and (closes_at is empty or now < closes_at).
function accessState(row, now) {
  const opensAt = (row && row.opens_at) || null;
  const closesAt = (row && row.closes_at) || null;
  return { open: Boolean(opensAt && opensAt <= now && (!closesAt || now < closesAt)), opensAt, closesAt };
}

async function formAccess(env, slug) {
  const row = await env.STUDIO_DB.prepare('SELECT opens_at, closes_at FROM form_access WHERE form = ?').bind(slug).first();
  const now = isoNow();
  return { now, ...accessState(row, now) };
}

function closedMessage(state) {
  if (state.opensAt && state.now < state.opensAt) return 'This form is not open yet.';
  if (state.closesAt && state.now >= state.closesAt) return 'This form has closed.';
  return 'This form is not open right now.';
}

function responseOut(row) {
  return { answers: safeParse(row.answers_json), revision: row.revision, firstSubmittedAt: row.first_submitted_at, updatedAt: row.updated_at };
}

async function listOpenForms(env, me) {
  const now = isoNow();
  const access = await accessRows(env);
  const open = FORM_ORDER.filter((slug) => accessState(access[slug], now).open);
  const mine = {};
  if (open.length) {
    const { results } = await env.STUDIO_DB.prepare('SELECT form, revision, first_submitted_at, updated_at FROM form_responses WHERE email = ?')
      .bind(me.email).all();
    for (const row of results || []) mine[row.form] = row;
  }
  return json({
    now,
    forms: open.map((slug) => {
      const saved = mine[slug];
      return {
        slug,
        title: FORMS[slug].title,
        intro: FORMS[slug].intro,
        closesAt: accessState(access[slug], now).closesAt,
        response: saved ? { revision: saved.revision, firstSubmittedAt: saved.first_submitted_at, updatedAt: saved.updated_at } : null,
      };
    }),
  });
}

async function getForm(env, me, slug) {
  const form = FORMS[slug];
  if (!form) return json({ error: 'Unknown form.' }, 404);
  const state = await formAccess(env, slug);
  if (!state.open) return json({ error: closedMessage(state) }, 403);
  const row = await env.STUDIO_DB.prepare('SELECT answers_json, revision, first_submitted_at, updated_at FROM form_responses WHERE form = ? AND email = ?')
    .bind(slug, me.email).first();
  return json({ form, closesAt: state.closesAt, response: row ? responseOut(row) : null });
}

async function submitForm(request, env, me, slug) {
  if (slug === 'test-1b') return json({ error: 'Finish the case in chat to save your summary.' }, 405);
  const form = FORMS[slug];
  if (!form) return json({ error: 'Unknown form.' }, 404);
  const state = await formAccess(env, slug);
  if (!state.open) return json({ error: closedMessage(state) }, 403);
  const checked = validateForm(form, await readJson(request));
  if (!checked.ok) return json({ error: checked.error }, 400);
  return saveResponse(env, me, slug, checked.payload);
}

async function summariseCase(request, env, me) {
  const state = await formAccess(env, 'test-1b');
  if (!state.open) return json({ error: closedMessage(state) }, 403);
  const id = clean((await readJson(request)).conversationId, 64);
  const db = env.STUDIO_DB;
  const { results } = await db.prepare(
    "SELECT id, role, content FROM chat_messages WHERE conversation_id = ? AND participant_id = ? AND status = 'ok' AND content != '' ORDER BY created_at, rowid"
  ).bind(id, me.id).all();
  if (!results.length) return json({ error: 'Open your case before finishing.' }, 404);
  if (results.length < 2) return json({ error: 'Add an observation or continue the case first.' }, 400);
  const lastId = results.at(-1).id;
  const saved = await db.prepare("SELECT answers_json FROM form_responses WHERE form = 'test-1b' AND email = ?").bind(me.email).first();
  if (saved && safeParse(saved.answers_json).summaryThrough === lastId) return json({ ok: true, saved: true });
  const overBudget = await budgetProblem(env, me.id);
  if (overBudget) return json({ error: overBudget }, 429);
  const transcript = results.map(m => ({ speaker: m.role === 'user' ? 'Student' : 'Zetesis', text: m.content }));
  let result;
  try {
    result = await streamChatCompletion(env, {
      instructions: SUMMARY_PROMPT,
      messages: [{ role: 'user', content: JSON.stringify(transcript) }],
      onDelta: async () => {},
    });
  } catch {
    return json({ error: 'Could not summarise the case. Your chat is saved. Please try again.' }, 502);
  }
  const valid = result.status === 'ok' && result.text.trim().length > 0;
  await db.prepare('INSERT INTO chat_messages (id, conversation_id, participant_id, role, content, model, input_tokens, cached_input_tokens, output_tokens, cost_micros, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), id, me.id, 'assistant', result.text, result.model, result.inputTokens, result.cachedInputTokens || 0,
      result.outputTokens, costMicros(env, result), valid ? 'summary' : 'incomplete', isoNow()).run();
  if (!valid) return json({ error: 'Summary incomplete. Please try again.' }, 502);
  const access = await formAccess(env, 'test-1b');
  if (!access.open) return json({ error: closedMessage(access) }, 403);
  return saveResponse(env, me, 'test-1b', { summary: result.text.trim(), summaryThrough: lastId });
}

async function saveResponse(env, me, slug, answers) {
  const db = env.STUDIO_DB;
  const at = isoNow();
  const results = await db.batch([
    db.prepare(
      'INSERT INTO form_responses (form, email, participant_id, name, answers_json, revision, first_submitted_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?) '
      + 'ON CONFLICT(form, email) DO UPDATE SET participant_id = excluded.participant_id, name = excluded.name, answers_json = excluded.answers_json, '
      + 'revision = form_responses.revision + 1, updated_at = excluded.updated_at',
    ).bind(slug, me.email, me.id, me.name, JSON.stringify(answers), at, at),
    db.prepare(
      'INSERT INTO form_response_revisions (id, form, email, participant_id, name, revision, answers_json, created_at) '
      + 'SELECT ?, form, email, participant_id, name, revision, answers_json, updated_at FROM form_responses WHERE form = ? AND email = ?',
    ).bind(crypto.randomUUID(), slug, me.email),
    db.prepare('SELECT answers_json, revision, first_submitted_at, updated_at FROM form_responses WHERE form = ? AND email = ?').bind(slug, me.email),
    db.prepare('UPDATE chat_participants SET last_seen_at = ? WHERE id = ?').bind(at, me.id),
  ]);
  const row = results[2] && results[2].results && results[2].results[0];
  if (!row) return json({ error: 'Could not save. Please try again.' }, 500);
  return json({ ok: true, response: responseOut(row) }, row.revision === 1 ? 201 : 200);
}

// ------------------------------------------------------------------ admin

async function adminLogin(request, env) {
  const body = await readJson(request);
  const expected = String(env.PLATFORM_ADMIN_KEY || '').trim();
  if (!expected) return json({ error: 'The admin key has not been set up.' }, 503);
  if (!(await safeEqual(String(body.key || '').trim(), expected))) return json({ error: 'That key is not right.' }, 403);
  const exp = Date.now() + ADMIN_HOURS * 3600e3;
  const value = `${exp}.${await hmacHex(expected, `admin:${exp}`)}`;
  return json({ ok: true }, 200, { 'Set-Cookie': setCookie(ADMIN_COOKIE, value, ADMIN_HOURS * 3600, 'Strict') });
}

async function isAdmin(request, env) {
  const expected = String(env.PLATFORM_ADMIN_KEY || '').trim();
  const value = readCookie(request, ADMIN_COOKIE);
  if (!expected || !value) return false;
  const [exp, mac] = value.split('.');
  if (!exp || !mac || Number(exp) < Date.now()) return false;
  return safeEqual(mac, await hmacHex(expected, `admin:${exp}`));
}

async function adminSummary(env) {
  const db = env.STUDIO_DB;
  const now = isoNow();
  const { results: forms } = await db.prepare('SELECT form, COUNT(*) AS n FROM form_responses GROUP BY form').all();
  const people = await db.prepare('SELECT COUNT(*) AS n FROM chat_participants').first();
  const msgs = await db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(cost_micros), 0) AS cost FROM chat_messages').first();
  const today = await db.prepare('SELECT COALESCE(SUM(cost_micros), 0) AS cost FROM chat_messages WHERE created_at >= ?')
    .bind(now.slice(0, 10) + 'T00:00:00.000Z').first();
  const access = await accessRows(env);
  const counts = {};
  for (const row of forms || []) counts[row.form] = row.n;
  return json({
    forms: counts,
    openForms: FORM_ORDER.filter((slug) => accessState(access[slug], now).open),
    participants: Number(people && people.n) || 0,
    messages: Number(msgs && msgs.n) || 0,
    costUsd: (Number(msgs && msgs.cost) || 0) / 1e6,
    todayCostUsd: (Number(today && today.cost) || 0) / 1e6,
    model: env.CHAT_MODEL || DEFAULT_MODEL,
  });
}

async function adminGetAccess(env) {
  const now = isoNow();
  const access = await accessRows(env);
  return json({ now, forms: FORM_ORDER.map((slug) => ({ slug, title: FORMS[slug].title, ...accessState(access[slug], now) })) });
}

// action "open": open now (keeps a closing time that is still ahead); "close": close now;
// "set": opensAt and closesAt as given (ISO times, either may be empty).
async function adminSetAccess(request, env, slug) {
  if (!FORMS[slug]) return json({ error: 'Unknown form.' }, 404);
  const body = await readJson(request);
  const now = isoNow();
  const current = accessState((await accessRows(env))[slug], now);
  let opensAt = null;
  let closesAt = null;
  if (body.action === 'open') {
    opensAt = now;
    closesAt = current.closesAt && current.closesAt > now ? current.closesAt : null;
  } else if (body.action === 'close') {
    opensAt = current.opensAt && current.opensAt <= now ? current.opensAt : null;
    closesAt = now;
  } else if (body.action === 'set') {
    opensAt = toIso(body.opensAt);
    closesAt = toIso(body.closesAt);
    if (body.opensAt && !opensAt) return json({ error: 'The opening time is not a valid date.' }, 400);
    if (body.closesAt && !closesAt) return json({ error: 'The closing time is not a valid date.' }, 400);
    if (opensAt && closesAt && closesAt <= opensAt) return json({ error: 'The closing time must be after the opening time.' }, 400);
  } else {
    return json({ error: 'Unknown action.' }, 400);
  }
  await env.STUDIO_DB.prepare(
    'INSERT INTO form_access (form, opens_at, closes_at, updated_at) VALUES (?, ?, ?, ?) '
    + 'ON CONFLICT(form) DO UPDATE SET opens_at = excluded.opens_at, closes_at = excluded.closes_at, updated_at = excluded.updated_at',
  ).bind(slug, opensAt, closesAt, now).run();
  return json({ ok: true, now, slug, ...accessState({ opens_at: opensAt, closes_at: closesAt }, now) });
}

async function currentResponses(env, slug) {
  const { results } = await env.STUDIO_DB.prepare(
    'SELECT email, name, answers_json, revision, first_submitted_at, updated_at FROM form_responses WHERE form = ? ORDER BY updated_at DESC LIMIT 5000',
  ).bind(slug).all();
  return (results || []).map((r) => ({
    email: r.email, name: r.name, revision: r.revision, firstSubmittedAt: r.first_submitted_at, updatedAt: r.updated_at, answers: safeParse(r.answers_json),
  }));
}

async function adminFormJson(env, slug) {
  if (!FORMS[slug]) return json({ error: 'Unknown form.' }, 404);
  const state = await formAccess(env, slug);
  return json({
    form: FORMS[slug],
    now: state.now,
    access: { open: state.open, opensAt: state.opensAt, closesAt: state.closesAt },
    responses: await currentResponses(env, slug),
  });
}

async function adminFormCsv(env, slug) {
  const form = FORMS[slug];
  if (!form) return json({ error: 'Unknown form.' }, 404);
  const rows = await currentResponses(env, slug);
  const header = ['email', 'name', 'first_submitted_utc', 'last_updated_utc', 'revisions', ...form.fields.map((f) => f.name)];
  return csv(slug, [header, ...rows.map((r) => [r.email, r.name, r.firstSubmittedAt, r.updatedAt, r.revision, ...form.fields.map((f) => r.answers[f.name])])]);
}

async function adminRevisionsCsv(env, slug) {
  const form = FORMS[slug];
  if (!form) return json({ error: 'Unknown form.' }, 404);
  const { results } = await env.STUDIO_DB.prepare(
    'SELECT email, name, revision, answers_json, created_at FROM form_response_revisions WHERE form = ? ORDER BY email ASC, revision ASC LIMIT 20000',
  ).bind(slug).all();
  const header = ['email', 'name', 'revision', 'saved_at_utc', ...form.fields.map((f) => f.name)];
  const rows = (results || []).map((r) => {
    const answers = safeParse(r.answers_json);
    return [r.email, r.name, r.revision, r.created_at, ...form.fields.map((f) => answers[f.name])];
  });
  return csv(`${slug}-all-versions`, [header, ...rows]);
}

async function adminParticipants(env) {
  const { results } = await env.STUDIO_DB.prepare(`
    SELECT p.id, p.name, p.email, p.created_at, p.last_seen_at,
      (SELECT COUNT(*) FROM chat_conversations c WHERE c.participant_id = p.id) AS conversations,
      (SELECT COUNT(*) FROM chat_messages m WHERE m.participant_id = p.id AND m.role = 'user') AS user_messages,
      (SELECT COALESCE(SUM(cost_micros), 0) FROM chat_messages m WHERE m.participant_id = p.id) AS cost_micros
    FROM chat_participants p ORDER BY p.last_seen_at DESC LIMIT 1000`).all();
  return json({ participants: (results || []).map((r) => ({ ...r, cost_usd: Number(r.cost_micros) / 1e6 })) });
}

async function adminParticipantChats(env, participantId) {
  const person = await env.STUDIO_DB.prepare('SELECT id, name, email FROM chat_participants WHERE id = ?').bind(participantId).first();
  if (!person) return json({ error: 'Not found.' }, 404);
  const { results: conversations } = await env.STUDIO_DB.prepare(
    'SELECT id, title, created_at, updated_at FROM chat_conversations WHERE participant_id = ? ORDER BY created_at ASC',
  ).bind(participantId).all();
  const { results: messages } = await env.STUDIO_DB.prepare(
    'SELECT conversation_id, role, content, status, created_at FROM chat_messages WHERE participant_id = ? ORDER BY created_at ASC',
  ).bind(participantId).all();
  return json({ participant: person, conversations: conversations || [], messages: messages || [] });
}

async function adminChatsExport(env) {
  const db = env.STUDIO_DB;
  const { results: people } = await db.prepare('SELECT id, name, email, created_at, last_seen_at FROM chat_participants ORDER BY created_at ASC').all();
  const { results: conversations } = await db.prepare('SELECT id, participant_id, title, created_at, updated_at FROM chat_conversations ORDER BY created_at ASC').all();
  const { results: messages } = await db.prepare('SELECT conversation_id, participant_id, role, content, model, input_tokens, cached_input_tokens, output_tokens, cost_micros, status, created_at FROM chat_messages ORDER BY created_at ASC').all();
  return new Response(JSON.stringify({ exportedAt: isoNow(), participants: people, conversations, messages }, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="chats-${new Date().toISOString().slice(0, 10)}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}

async function adminGetPrompt(env) {
  const row = await env.STUDIO_DB.prepare('SELECT prompt, created_at FROM system_prompt_versions ORDER BY created_at DESC LIMIT 1').first();
  return json({ prompt: (row && row.prompt) || DEFAULT_SYSTEM_PROMPT, savedAt: row ? row.created_at : null, isDefault: !row, defaultPrompt: DEFAULT_SYSTEM_PROMPT });
}

async function adminSetPrompt(request, env) {
  const body = await readJson(request);
  const prompt = String(body.prompt || '').trim();
  if (!prompt) return json({ error: 'The system prompt cannot be empty.' }, 400);
  if (prompt.length > 30000) return json({ error: 'The system prompt is limited to 30,000 characters.' }, 400);
  const at = isoNow();
  await env.STUDIO_DB.prepare('INSERT INTO system_prompt_versions (id, prompt, created_at) VALUES (?, ?, ?)').bind(crypto.randomUUID(), prompt, at).run();
  promptCache = { value: null, at: 0 };
  return json({ ok: true, savedAt: at });
}

// ------------------------------------------------------------------ helpers

function page(html, status = 200) {
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
    },
  });
}

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extraHeaders },
  });
}

function csv(basename, rows) {
  const body = rows.map((cells) => cells.map(csvCell).join(',')).join('\r\n');
  return new Response(`﻿${body}\r\n`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${basename}-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}

async function readJson(request) {
  try { return await request.json(); } catch { return {}; }
}

function sameOrigin(request, url) {
  const origin = request.headers.get('Origin');
  return !origin || origin === url.origin;
}

function platformOrigin(env, url) {
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return url.origin;
  return String(env.PLATFORM_ORIGIN || 'https://platform.zetesislabs.com').replace(/\/+$/, '');
}

function setCookie(name, value, maxAge, sameSite) {
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=${sameSite}`;
}

function clearCookie(name, sameSite) {
  return `${name}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=${sameSite}`;
}

function readCookie(request, name) {
  const header = request.headers.get('Cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return rest.join('=');
  }
  return '';
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function safeEqual(a, b) {
  const [ha, hb] = await Promise.all([sha256(String(a)), sha256(String(b))]);
  let diff = 0;
  for (let i = 0; i < ha.length; i += 1) diff |= ha.charCodeAt(i) ^ hb.charCodeAt(i);
  return diff === 0;
}

function isoNow() {
  return new Date().toISOString();
}

function toIso(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function clean(value, max) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function normalizeEmail(value) {
  const email = String(value || '').trim().toLowerCase().slice(0, 200);
  return /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email) ? email : '';
}

function titleFrom(message) {
  const line = message.replace(/\s+/g, ' ').trim();
  return line.length > 60 ? `${line.slice(0, 57)}...` : line;
}

function usdToMicros(value, fallback) {
  const n = Number(value);
  return Math.round((Number.isFinite(n) && n > 0 ? n : fallback) * 1e6);
}

// Text that starts like a spreadsheet formula gets a leading apostrophe, so Excel and
// Sheets show it as text instead of evaluating it (answers often start with "- ").
function csvCell(value) {
  let text = value === true ? 'yes' : value === false ? 'no' : String(value == null ? '' : value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function safeParse(text) {
  try { return JSON.parse(text) || {}; } catch { return {}; }
}
