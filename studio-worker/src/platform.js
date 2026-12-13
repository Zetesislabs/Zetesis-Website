// Zetesis platform: a plain chat interface plus class forms.
// All structure lives in the system prompt (src/system-prompt.js, editable from /admin).
// Replaces the Decision Engineering studio, whose code is archived in ../legacy and whose
// D1 tables are left untouched.

import { FORMS, FORM_ORDER, validateForm } from './forms.js';
import { streamChatCompletion } from './openai.js';
import { DEFAULT_SYSTEM_PROMPT } from './system-prompt.js';
import { chatPage, formPage, adminPage, notFoundPage } from './pages.js';

const SESSION_COOKIE = 'zl_session';
const ADMIN_COOKIE = 'zl_admin';
const SESSION_DAYS = 60;
const ADMIN_HOURS = 12;
const MAX_MESSAGE_CHARS = 12000;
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
  if (method === 'GET' && path === '/admin') return page(adminPage(FORM_ORDER.map((slug) => FORMS[slug])));
  if (method === 'GET' && FORMS[path.slice(1)]) return page(formPage(FORMS[path.slice(1)]));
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
    return me ? json({ name: me.name, uni: me.uni }) : json({ error: 'Not signed in.' }, 401);
  }
  if (method === 'GET' && path === '/api/conversations') return withParticipant(request, env, (me) => listConversations(env, me));
  const conversation = path.match(/^\/api\/conversations\/([A-Za-z0-9-]{8,64})$/);
  if (method === 'GET' && conversation) return withParticipant(request, env, (me) => getConversation(env, me, conversation[1]));
  if (method === 'POST' && path === '/api/chat') return withParticipant(request, env, (me) => chat(request, env, ctx, me));
  const form = path.match(/^\/api\/forms\/([a-z0-9-]+)$/);
  if (method === 'POST' && form) return withParticipant(request, env, (me) => submitForm(request, env, me, form[1]));

  if (method === 'POST' && path === '/api/admin/login') return adminLogin(request, env);
  if (method === 'POST' && path === '/api/admin/logout') return json({ ok: true }, 200, { 'Set-Cookie': clearCookie(ADMIN_COOKIE, 'Strict') });
  if (path.startsWith('/api/admin/')) {
    if (!(await isAdmin(request, env))) return json({ error: 'Admin sign-in required.' }, 401);
    if (method === 'GET' && path === '/api/admin/summary') return adminSummary(env);
    const formMatch = path.match(/^\/api\/admin\/forms\/([a-z0-9-]+?)(\.csv)?$/);
    if (method === 'GET' && formMatch) return formMatch[2] ? adminFormCsv(env, formMatch[1]) : adminFormJson(env, formMatch[1]);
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
  const name = clean(body.name, 80);
  const uni = clean(body.uni, 120);
  const code = String(body.code || '').trim();
  if (!name) return json({ error: 'Please enter your name.' }, 400);
  if (!uni) return json({ error: 'Please enter your UNI or email.' }, 400);
  const expected = String(env.PLATFORM_CLASS_CODE || '').trim();
  if (!expected) return json({ error: 'The class code has not been set up yet. Please tell your instructor.' }, 503);
  if (!(await safeEqual(code.toLowerCase(), expected.toLowerCase()))) return json({ error: 'That class code is not right.' }, 403);

  const now = isoNow();
  const id = crypto.randomUUID();
  const token = randomToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 86400e3).toISOString();
  await env.STUDIO_DB.batch([
    env.STUDIO_DB.prepare('INSERT INTO chat_participants (id, name, uni, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?)').bind(id, name, uni, now, now),
    env.STUDIO_DB.prepare('INSERT INTO chat_sessions (token_hash, participant_id, created_at, expires_at) VALUES (?, ?, ?, ?)').bind(await sha256(token), id, now, expires),
  ]);
  return json({ name, uni }, 200, { 'Set-Cookie': setCookie(SESSION_COOKIE, token, SESSION_DAYS * 86400, 'Lax') });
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
    'SELECT p.id, p.name, p.uni FROM chat_sessions s JOIN chat_participants p ON p.id = s.participant_id WHERE s.token_hash = ? AND s.expires_at > ?',
  ).bind(await sha256(token), isoNow()).first();
}

async function withParticipant(request, env, handler) {
  const me = await participantFor(request, env);
  if (!me) return json({ error: 'Please sign in with your name and the class code.' }, 401);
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
    "SELECT role, content, status, created_at FROM chat_messages WHERE conversation_id = ? AND content != '' ORDER BY created_at ASC",
  ).bind(id).all();
  return json({ id, title: owned.title, messages: results || [] });
}

async function chat(request, env, ctx, me) {
  const body = await readJson(request);
  const message = String(body.message || '').trim();
  if (!message) return json({ error: 'Type a message first.' }, 400);
  if (message.length > MAX_MESSAGE_CHARS) {
    return json({ error: `Messages are limited to ${MAX_MESSAGE_CHARS.toLocaleString('en-US')} characters.` }, 400);
  }
  const overBudget = await budgetProblem(env, me.id);
  if (overBudget) return json({ error: overBudget }, 429);

  const now = isoNow();
  let conversationId = clean(body.conversationId, 64);
  if (conversationId) {
    const owned = await env.STUDIO_DB.prepare('SELECT id FROM chat_conversations WHERE id = ? AND participant_id = ?').bind(conversationId, me.id).first();
    if (!owned) conversationId = '';
  }
  const statements = [];
  if (!conversationId) {
    conversationId = crypto.randomUUID();
    statements.push(env.STUDIO_DB.prepare('INSERT INTO chat_conversations (id, participant_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .bind(conversationId, me.id, titleFrom(message), now, now));
  }
  statements.push(env.STUDIO_DB.prepare('INSERT INTO chat_messages (id, conversation_id, participant_id, role, content, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), conversationId, me.id, 'user', message, now));
  await env.STUDIO_DB.batch(statements);

  const history = await loadHistory(env, conversationId);
  const instructions = await currentSystemPrompt(env);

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
        env.STUDIO_DB.prepare('INSERT INTO chat_messages (id, conversation_id, participant_id, role, content, model, input_tokens, output_tokens, cost_micros, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(crypto.randomUUID(), conversationId, me.id, 'assistant', text, (result && result.model) || '', inputTokens, outputTokens,
            costMicros(env, inputTokens, outputTokens), failure ? 'error' : ((result && result.status) || 'ok'), at),
        env.STUDIO_DB.prepare('UPDATE chat_conversations SET updated_at = ? WHERE id = ?').bind(at, conversationId),
        env.STUDIO_DB.prepare('UPDATE chat_participants SET last_seen_at = ? WHERE id = ?').bind(at, me.id),
      ]);
    } catch (error) {
      console.error('saving the reply failed', error);
    }
    if (failure) await send({ type: 'error', message: 'The model could not answer just now. Please send your message again.' });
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
    "SELECT role, content FROM chat_messages WHERE conversation_id = ? AND content != '' ORDER BY created_at ASC",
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

function costMicros(env, inputTokens, outputTokens) {
  const inPrice = Number(env.CHAT_INPUT_USD_PER_MILLION_TOKENS || 5);
  const outPrice = Number(env.CHAT_OUTPUT_USD_PER_MILLION_TOKENS || 30);
  return Math.round(inputTokens * inPrice + outputTokens * outPrice);
}

// ------------------------------------------------------------------ forms

async function submitForm(request, env, me, slug) {
  const form = FORMS[slug];
  if (!form) return json({ error: 'Unknown form.' }, 404);
  const checked = validateForm(form, await readJson(request));
  if (!checked.ok) return json({ error: checked.error }, 400);
  const at = isoNow();
  await env.STUDIO_DB.prepare('INSERT INTO form_responses (id, form, participant_id, name, uni, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), slug, me.id, me.name, me.uni, JSON.stringify(checked.payload), at).run();
  return json({ ok: true, savedAt: at });
}

// ------------------------------------------------------------------ admin

async function adminLogin(request, env) {
  const body = await readJson(request);
  const expected = String(env.PLATFORM_ADMIN_KEY || '');
  if (!expected) return json({ error: 'The admin key has not been set up.' }, 503);
  if (!(await safeEqual(String(body.key || '').trim(), expected))) return json({ error: 'That key is not right.' }, 403);
  const exp = Date.now() + ADMIN_HOURS * 3600e3;
  const value = `${exp}.${await hmacHex(expected, `admin:${exp}`)}`;
  return json({ ok: true }, 200, { 'Set-Cookie': setCookie(ADMIN_COOKIE, value, ADMIN_HOURS * 3600, 'Strict') });
}

async function isAdmin(request, env) {
  const expected = String(env.PLATFORM_ADMIN_KEY || '');
  const value = readCookie(request, ADMIN_COOKIE);
  if (!expected || !value) return false;
  const [exp, mac] = value.split('.');
  if (!exp || !mac || Number(exp) < Date.now()) return false;
  return safeEqual(mac, await hmacHex(expected, `admin:${exp}`));
}

async function adminSummary(env) {
  const db = env.STUDIO_DB;
  const { results: forms } = await db.prepare('SELECT form, COUNT(DISTINCT participant_id) AS n FROM form_responses GROUP BY form').all();
  const people = await db.prepare('SELECT COUNT(*) AS n FROM chat_participants').first();
  const msgs = await db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(cost_micros), 0) AS cost FROM chat_messages").first();
  const dayStart = new Date().toISOString().slice(0, 10) + 'T00:00:00.000Z';
  const today = await db.prepare('SELECT COALESCE(SUM(cost_micros), 0) AS cost FROM chat_messages WHERE created_at >= ?').bind(dayStart).first();
  const counts = {};
  for (const row of forms || []) counts[row.form] = row.n;
  return json({
    forms: counts,
    participants: Number(people && people.n) || 0,
    messages: Number(msgs && msgs.n) || 0,
    costUsd: (Number(msgs && msgs.cost) || 0) / 1e6,
    todayCostUsd: (Number(today && today.cost) || 0) / 1e6,
    model: env.CHAT_MODEL || 'gpt-5.5',
  });
}

// Newest first. A student may submit a form more than once; "latest" marks the submission
// that counts (the form page tells students their latest answers are the ones used).
async function formRows(env, slug) {
  const { results } = await env.STUDIO_DB.prepare(
    'SELECT id, participant_id, name, uni, payload_json, created_at FROM form_responses WHERE form = ? ORDER BY created_at DESC LIMIT 5000',
  ).bind(slug).all();
  const seen = new Set();
  return (results || []).map((r) => {
    const latest = !seen.has(r.participant_id);
    seen.add(r.participant_id);
    return { id: r.id, name: r.name, uni: r.uni, createdAt: r.created_at, latest, answers: safeParse(r.payload_json) };
  });
}

async function adminFormJson(env, slug) {
  if (!FORMS[slug]) return json({ error: 'Unknown form.' }, 404);
  const rows = await formRows(env, slug);
  return json({ form: FORMS[slug], responses: rows.filter((r) => r.latest), submissions: rows.length });
}

async function adminFormCsv(env, slug) {
  const form = FORMS[slug];
  if (!form) return json({ error: 'Unknown form.' }, 404);
  const rows = await formRows(env, slug);
  const header = ['submitted_at_utc', 'latest', 'name', 'uni_or_email', ...form.fields.map((f) => f.name)];
  const lines = [header, ...rows.map((r) => [r.createdAt, r.latest, r.name, r.uni, ...form.fields.map((f) => r.answers[f.name])])]
    .map((cells) => cells.map(csvCell).join(','));
  return new Response('﻿' + lines.join('\r\n') + '\r\n', {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${slug}-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}

async function adminParticipants(env) {
  const { results } = await env.STUDIO_DB.prepare(`
    SELECT p.id, p.name, p.uni, p.created_at, p.last_seen_at,
      (SELECT COUNT(*) FROM chat_conversations c WHERE c.participant_id = p.id) AS conversations,
      (SELECT COUNT(*) FROM chat_messages m WHERE m.participant_id = p.id AND m.role = 'user') AS user_messages,
      (SELECT COALESCE(SUM(cost_micros), 0) FROM chat_messages m WHERE m.participant_id = p.id) AS cost_micros
    FROM chat_participants p ORDER BY p.last_seen_at DESC LIMIT 1000`).all();
  return json({ participants: (results || []).map((r) => ({ ...r, cost_usd: Number(r.cost_micros) / 1e6 })) });
}

async function adminParticipantChats(env, participantId) {
  const person = await env.STUDIO_DB.prepare('SELECT id, name, uni FROM chat_participants WHERE id = ?').bind(participantId).first();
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
  const { results: people } = await db.prepare('SELECT id, name, uni, created_at, last_seen_at FROM chat_participants ORDER BY created_at ASC').all();
  const { results: conversations } = await db.prepare('SELECT id, participant_id, title, created_at, updated_at FROM chat_conversations ORDER BY created_at ASC').all();
  const { results: messages } = await db.prepare('SELECT conversation_id, participant_id, role, content, model, input_tokens, output_tokens, cost_micros, status, created_at FROM chat_messages ORDER BY created_at ASC').all();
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

function clean(value, max) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function titleFrom(message) {
  const line = message.replace(/\s+/g, ' ').trim();
  return line.length > 60 ? `${line.slice(0, 57)}...` : line;
}

function usdToMicros(value, fallback) {
  const n = Number(value);
  return Math.round((Number.isFinite(n) && n > 0 ? n : fallback) * 1e6);
}

function csvCell(value) {
  const text = value === true ? 'yes' : value === false ? 'no' : String(value == null ? '' : value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function safeParse(text) {
  try { return JSON.parse(text) || {}; } catch { return {}; }
}
