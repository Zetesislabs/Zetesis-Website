// HTML for the chat, the class forms and the admin view. Client scripts are written
// with String.raw and contain no backticks or template placeholders.

import { FORMS, FORM_ORDER } from './forms.js';

function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const CSS = String.raw`
:root {
  --bg: #ffffff; --panel: #f7f7f8; --fg: #1f1f1f; --muted: #6b6b6b; --line: #e5e5e5;
  --accent: #1f1f1f; --accent-fg: #ffffff; --bubble: #f2f2f2; --error: #b3261e; --ok: #1e7b34;
  --focus: #2f6feb; color-scheme: light;
}
@media (prefers-color-scheme: dark) {
  :root { --bg: #1e1e1e; --panel: #171717; --fg: #ececec; --muted: #a3a3a3; --line: #333333;
    --accent: #ececec; --accent-fg: #1e1e1e; --bubble: #2f2f2f; --error: #ff8a80; --ok: #81c995; --focus: #79a6ff; color-scheme: dark; }
}
* { box-sizing: border-box; }
html, body { height: 100%; }
body { margin: 0; background: var(--bg); color: var(--fg);
  font: 16px/1.6 ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; }
a { color: inherit; }
button, input, textarea { font: inherit; color: inherit; }
:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
[hidden] { display: none !important; }
.btn { border: 0; border-radius: 10px; padding: 10px 16px; background: var(--accent); color: var(--accent-fg); font-weight: 600; cursor: pointer; min-height: 44px; }
.btn:disabled { opacity: .5; cursor: default; }
.btn.ghost { background: transparent; color: var(--fg); border: 1px solid var(--line); }
.linkish { background: none; border: 0; padding: 0; color: var(--muted); text-decoration: underline; cursor: pointer; }
.error { color: var(--error); min-height: 1.4em; margin: 6px 0 0; font-size: 14px; }
.okmsg { color: var(--ok); font-size: 14px; margin: 8px 0 0; }
label.field { display: block; margin: 0 0 16px; font-weight: 600; font-size: 15px; }
label.field input[type=text], label.field input[type=email], label.field textarea {
  display: block; width: 100%; margin-top: 6px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px;
  background: var(--bg); font-weight: 400; font-size: 16px; }
label.field textarea { resize: vertical; line-height: 1.5; }
label.check { display: flex; gap: 10px; align-items: flex-start; font-weight: 400; margin: 0 0 16px; }
label.check input { width: 20px; height: 20px; margin-top: 3px; }

/* Join card and forms */
.page { min-height: 100%; display: flex; flex-direction: column; align-items: center; padding: 32px max(16px, env(safe-area-inset-right, 0px)) 48px max(16px, env(safe-area-inset-left, 0px)); }
.card { width: 100%; max-width: 640px; }
.card h1 { font-size: 26px; line-height: 1.25; margin: 0 0 8px; }
.card .intro { color: var(--muted); margin: 0 0 24px; }
.topline { width: 100%; max-width: 640px; display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 28px; font-size: 14px; color: var(--muted); }
.brand { font-weight: 700; color: var(--fg); text-decoration: none; letter-spacing: -0.01em; }

/* Chat */
.app { display: flex; height: 100vh; height: 100dvh; }
.sidebar { width: 260px; flex: 0 0 260px; background: var(--panel); border-right: 1px solid var(--line); display: flex; flex-direction: column; padding: 12px; gap: 8px; }
.sidebar .btn { width: 100%; }
.history { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; }
.history button { text-align: left; background: none; border: 0; border-radius: 8px; padding: 8px 10px; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 14px; }
.history button:hover, .history button.active { background: var(--line); }
.sidebar-foot { border-top: 1px solid var(--line); padding-top: 10px; font-size: 13px; color: var(--muted); display: flex; flex-direction: column; gap: 6px; }
.sidebar-foot .forms { display: flex; flex-wrap: wrap; gap: 4px 10px; }
.main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.topbar { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; border-bottom: 1px solid var(--line); }
.icon-btn { background: none; border: 0; width: 44px; height: 44px; border-radius: 10px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
.icon-btn:hover { background: var(--panel); }
.icon-btn svg { width: 22px; height: 22px; }
.thread { flex: 1; overflow-y: auto; padding: 24px max(16px, env(safe-area-inset-right, 0px)) 24px max(16px, env(safe-area-inset-left, 0px)); }
.thread-inner { max-width: 760px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }
.empty { max-width: 760px; margin: 18vh auto 0; text-align: center; }
.empty h1 { font-size: 28px; font-weight: 600; margin: 0; }
.msg.user { align-self: flex-end; max-width: 85%; background: var(--bubble); border-radius: 18px; padding: 10px 16px; white-space: pre-wrap; overflow-wrap: anywhere; }
.msg.assistant { align-self: stretch; overflow-wrap: anywhere; }
.msg.assistant p { margin: 0 0 12px; }
.msg.assistant ul, .msg.assistant ol { margin: 0 0 12px; padding-left: 24px; }
.msg.assistant li { margin: 4px 0; }
.msg.assistant h3, .msg.assistant h4, .msg.assistant h5, .msg.assistant h6 { margin: 16px 0 8px; font-size: 17px; }
.msg.assistant pre { background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 12px; overflow-x: auto; font-size: 14px; }
.msg.assistant code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .92em; }
.msg.assistant :last-child { margin-bottom: 0; }
.msg.error-note { color: var(--error); font-size: 15px; }
.typing { display: inline-flex; gap: 4px; padding: 6px 0; }
.typing span { width: 7px; height: 7px; border-radius: 50%; background: var(--muted); animation: blink 1.2s infinite ease-in-out; }
.typing span:nth-child(2) { animation-delay: .2s; } .typing span:nth-child(3) { animation-delay: .4s; }
@keyframes blink { 0%, 80%, 100% { opacity: .25; } 40% { opacity: 1; } }
.composer-wrap { padding: 0 max(16px, env(safe-area-inset-right, 0px)) max(12px, env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px)); }
.composer { max-width: 760px; margin: 0 auto; display: flex; align-items: flex-end; gap: 8px; border: 1px solid var(--line); border-radius: 24px; padding: 8px 8px 8px 18px; background: var(--bg); box-shadow: 0 1px 6px rgba(0,0,0,.06); }
.composer textarea { flex: 1; border: 0; outline: none; resize: none; background: transparent; max-height: 40vh; padding: 8px 0; line-height: 1.5; }
.send { width: 40px; height: 40px; border-radius: 50%; border: 0; background: var(--accent); color: var(--accent-fg); cursor: pointer; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 40px; }
.send:disabled { opacity: .35; cursor: default; }
.send svg { width: 18px; height: 18px; }
.fineprint { max-width: 760px; margin: 6px auto 0; text-align: center; font-size: 12px; color: var(--muted); }
@media (max-width: 860px) {
  .sidebar { position: fixed; inset: 0 auto 0 0; z-index: 20; transform: translateX(-100%); transition: transform .2s ease; box-shadow: 0 0 24px rgba(0,0,0,.2); }
  .sidebar.open { transform: none; }
}
@media (min-width: 861px) { #toggleSidebar { visibility: hidden; } }

/* Admin */
.admin { max-width: 1100px; margin: 0 auto; padding: 24px max(16px, env(safe-area-inset-right, 0px)) 64px max(16px, env(safe-area-inset-left, 0px)); }
.admin h1 { font-size: 24px; margin: 0 0 4px; }
.stats { display: flex; flex-wrap: wrap; gap: 8px 24px; color: var(--muted); font-size: 14px; margin: 0 0 20px; }
.tabs { display: flex; flex-wrap: wrap; gap: 6px; border-bottom: 1px solid var(--line); margin-bottom: 18px; }
.tabs button { background: none; border: 0; border-bottom: 2px solid transparent; padding: 10px 12px; cursor: pointer; font-weight: 600; color: var(--muted); }
.tabs button.active { color: var(--fg); border-bottom-color: var(--fg); }
.toolbar { display: flex; flex-wrap: wrap; gap: 10px 18px; align-items: center; margin-bottom: 14px; font-size: 14px; }
.resp { border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px; margin-bottom: 12px; }
.resp .meta { font-size: 13px; color: var(--muted); margin-bottom: 8px; }
.resp .qa { margin: 0 0 10px; }
.resp .qa .q { font-size: 13px; color: var(--muted); font-weight: 600; }
.resp .qa .a { white-space: pre-wrap; overflow-wrap: anywhere; }
.present .resp .qa .a { font-size: 20px; line-height: 1.5; }
.tablewrap { overflow-x: auto; }
table.grid { border-collapse: collapse; width: 100%; font-size: 14px; }
table.grid th, table.grid td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--line); vertical-align: top; }
.transcript { margin-top: 18px; border-top: 1px solid var(--line); padding-top: 14px; }
.transcript .turn { margin: 0 0 12px; white-space: pre-wrap; overflow-wrap: anywhere; }
.transcript .who { font-size: 12px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .05em; }
textarea.prompt { width: 100%; min-height: 55vh; padding: 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg); font: 14px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.muted { color: var(--muted); }
.links li { margin: 6px 0; }
.links code { font-size: 14px; }
`;

const SHARED_JS = String.raw`
function apiCall(method, path, body) {
  var opts = { method: method, credentials: 'same-origin', headers: {} };
  if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
  return fetch(path, opts).then(function (res) {
    return res.json().catch(function () { return {}; }).then(function (data) { return { ok: res.ok, status: res.status, data: data }; });
  }).catch(function () { return { ok: false, status: 0, data: { error: 'Network problem. Check your connection and try again.' } }; });
}
function escHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}
function renderJoin(container, title, onDone) {
  container.innerHTML =
    '<div class="card"><h1>' + escHtml(title) + '</h1>' +
    '<p class="intro">Enter your name, your UNI or email, and the class code your instructor gave you.</p>' +
    '<form id="joinForm" novalidate>' +
    '<label class="field">Name<input type="text" name="name" autocomplete="name" required></label>' +
    '<label class="field">UNI or email<input type="text" name="uni" autocomplete="email" required></label>' +
    '<label class="field">Class code<input type="text" name="code" autocomplete="off" autocapitalize="off" required></label>' +
    '<button class="btn" type="submit">Continue</button><p class="error" id="joinError" role="alert"></p></form></div>';
  var form = container.querySelector('#joinForm');
  form.querySelector('input').focus();
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = form.querySelector('button');
    btn.disabled = true;
    function val(n) { return form.querySelector('[name="' + n + '"]').value; }
    apiCall('POST', '/api/join', { name: val('name'), uni: val('uni'), code: val('code') }).then(function (r) {
      btn.disabled = false;
      if (r.ok) onDone(r.data);
      else form.querySelector('#joinError').textContent = r.data.error || 'Could not join. Please try again.';
    });
  });
}
function signOut() {
  return apiCall('POST', '/api/leave', {}).then(function () { location.reload(); });
}
`;

const CHAT_JS = String.raw`
(function () {
  var state = { conversationId: null, streaming: false, controller: null };
  var app = document.getElementById('app');
  var gate = document.getElementById('gate');
  var threadEl = document.getElementById('thread');
  var inner = document.getElementById('threadInner');
  var emptyEl = document.getElementById('empty');
  var historyEl = document.getElementById('history');
  var input = document.getElementById('input');
  var sendBtn = document.getElementById('send');
  var sidebar = document.getElementById('sidebar');
  var SEND_ICON = sendBtn.innerHTML;
  var STOP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>';

  function start() {
    apiCall('GET', '/api/me').then(function (r) {
      if (r.ok) showApp(r.data); else showGate();
    });
  }
  function showGate() {
    app.hidden = true; gate.hidden = false;
    renderJoin(gate, 'Join your class', function (me) { gate.hidden = true; showApp(me); });
  }
  function showApp(me) {
    gate.hidden = true; app.hidden = false;
    document.getElementById('whoami').textContent = me.name;
    refreshHistory(true);
    input.focus();
  }
  function refreshHistory(openLatest) {
    return apiCall('GET', '/api/conversations').then(function (r) {
      if (!r.ok) return;
      var list = r.data.conversations || [];
      historyEl.innerHTML = '';
      list.forEach(function (c) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = c.title || 'Conversation';
        b.title = c.title || '';
        if (c.id === state.conversationId) b.className = 'active';
        b.addEventListener('click', function () { openConversation(c.id); closeSidebar(); });
        historyEl.appendChild(b);
      });
      if (openLatest && list.length && !state.conversationId) openConversation(list[0].id);
    });
  }
  function openConversation(id) {
    if (state.streaming) return;
    apiCall('GET', '/api/conversations/' + encodeURIComponent(id)).then(function (r) {
      if (!r.ok) return;
      state.conversationId = id;
      clearThread();
      (r.data.messages || []).forEach(function (m) {
        if (m.role === 'user') addUser(m.content); else addAssistant().set(m.content, true);
      });
      highlightActive();
      scrollToBottom(true);
    });
  }
  function highlightActive() {
    refreshHistory(false);
  }
  function newChat() {
    if (state.streaming) return;
    state.conversationId = null;
    clearThread();
    highlightActive();
    closeSidebar();
    input.focus();
  }
  function clearThread() {
    inner.innerHTML = '';
    emptyEl.hidden = false;
  }
  function addUser(text) {
    emptyEl.hidden = true;
    var div = document.createElement('div');
    div.className = 'msg user';
    div.textContent = text;
    inner.appendChild(div);
    return div;
  }
  function addAssistant() {
    emptyEl.hidden = true;
    var div = document.createElement('div');
    div.className = 'msg assistant';
    div.innerHTML = '<div class="typing" aria-label="Thinking"><span></span><span></span><span></span></div>';
    inner.appendChild(div);
    var pending = false, latest = '';
    return {
      el: div,
      set: function (text, now) {
        latest = text;
        if (now) { div.innerHTML = renderMarkdown(latest); return; }
        if (pending) return;
        pending = true;
        requestAnimationFrame(function () { pending = false; div.innerHTML = renderMarkdown(latest); scrollToBottom(false); });
      },
      fail: function (message) {
        var note = document.createElement('p');
        note.className = 'msg error-note';
        note.textContent = message;
        if (!latest) div.innerHTML = '';
        div.appendChild(note);
      }
    };
  }
  function nearBottom() { return threadEl.scrollHeight - threadEl.scrollTop - threadEl.clientHeight < 120; }
  function scrollToBottom(force) { if (force || nearBottom()) threadEl.scrollTop = threadEl.scrollHeight; }

  function send() {
    if (state.streaming) { if (state.controller) state.controller.abort(); return; }
    var text = input.value.trim();
    if (!text) return;
    input.value = '';
    autosize();
    addUser(text);
    var reply = addAssistant();
    scrollToBottom(true);
    setStreaming(true);
    var controller = new AbortController();
    state.controller = controller;
    var acc = '';
    fetch('/api/chat', {
      method: 'POST', credentials: 'same-origin', signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId: state.conversationId, message: text })
    }).then(function (res) {
      if (res.status === 401) { showGate(); throw new Error('Please sign in again.'); }
      if (!res.ok || !res.body) {
        return res.json().catch(function () { return {}; }).then(function (d) { throw new Error(d.error || 'Something went wrong. Please try again.'); });
      }
      var reader = res.body.getReader();
      var decoder = new TextDecoder();
      var buf = '';
      function handle(ev) {
        if (ev.type === 'start') {
          var isNew = !state.conversationId;
          state.conversationId = ev.conversationId;
          if (isNew) refreshHistory(false);
        } else if (ev.type === 'delta') {
          acc += ev.text; reply.set(acc);
        } else if (ev.type === 'error') {
          reply.fail(ev.message || 'The model could not answer just now.');
        }
      }
      function pump() {
        return reader.read().then(function (r) {
          if (r.done) return;
          buf += decoder.decode(r.value, { stream: true });
          var cut;
          while ((cut = buf.indexOf('\n\n')) !== -1) {
            var block = buf.slice(0, cut); buf = buf.slice(cut + 2);
            if (block.indexOf('data: ') === 0) { try { handle(JSON.parse(block.slice(6))); } catch (e) { } }
          }
          return pump();
        });
      }
      return pump();
    }).catch(function (err) {
      if (err && err.name === 'AbortError') { if (!acc) reply.fail('Stopped.'); return; }
      reply.fail(err && err.message ? err.message : 'Something went wrong. Please try again.');
    }).then(function () {
      if (acc) reply.set(acc, true);
      setStreaming(false);
      state.controller = null;
      input.focus();
    });
  }
  function setStreaming(on) {
    state.streaming = on;
    sendBtn.innerHTML = on ? STOP_ICON : SEND_ICON;
    sendBtn.setAttribute('aria-label', on ? 'Stop' : 'Send');
    sendBtn.disabled = !on && !input.value.trim();
  }
  function autosize() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, window.innerHeight * 0.4) + 'px';
    if (!state.streaming) sendBtn.disabled = !input.value.trim();
  }
  function closeSidebar() { sidebar.classList.remove('open'); }

  input.addEventListener('input', autosize);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!state.streaming) send(); }
  });
  document.getElementById('composer').addEventListener('submit', function (e) { e.preventDefault(); send(); });
  document.getElementById('newChat').addEventListener('click', newChat);
  document.getElementById('newChatTop').addEventListener('click', newChat);
  document.getElementById('toggleSidebar').addEventListener('click', function () { sidebar.classList.toggle('open'); });
  document.getElementById('switchUser').addEventListener('click', signOut);
  autosize();
  start();
})();

function renderMarkdown(src) {
  var text = String(src || '').replace(/\r\n/g, '\n');
  var parts = text.split(/\x60\x60\x60/);
  var html = '';
  for (var i = 0; i < parts.length; i++) {
    if (i % 2 === 1) { html += '<pre><code>' + escHtml(parts[i].replace(/^[A-Za-z0-9_+-]*\n/, '')) + '</code></pre>'; }
    else { html += mdBlocks(parts[i]); }
  }
  return html;
}
function mdBlocks(text) {
  var lines = text.split('\n'), out = '', para = [], list = null;
  function flushPara() { if (para.length) { out += '<p>' + mdInline(para.join('\n')).replace(/\n/g, '<br>') + '</p>'; para = []; } }
  function flushList() {
    if (!list) return;
    out += '<' + list.type + '>' + list.items.map(function (it) { return '<li>' + mdInline(it) + '</li>'; }).join('') + '</' + list.type + '>';
    list = null;
  }
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    var h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) { flushPara(); flushList(); var lvl = Math.min(h[1].length + 2, 6); out += '<h' + lvl + '>' + mdInline(h[2]) + '</h' + lvl + '>'; continue; }
    var ul = /^\s*[-*•]\s+(.*)$/.exec(line);
    var ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (ul || ol) {
      flushPara();
      var type = ul ? 'ul' : 'ol';
      if (!list || list.type !== type) { flushList(); list = { type: type, items: [] }; }
      list.items.push((ul || ol)[1]);
      continue;
    }
    if (/^\s*$/.test(line)) { flushPara(); flushList(); continue; }
    if (list && /^\s{2,}\S/.test(line)) { list.items[list.items.length - 1] += ' ' + line.trim(); continue; }
    flushList();
    para.push(line);
  }
  flushPara(); flushList();
  return out;
}
function mdInline(s) {
  var t = escHtml(s);
  t = t.replace(/\x60([^\x60]+)\x60/g, '<code>$1</code>');
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>');
  t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  return t;
}
`;

const FORM_JS = String.raw`
(function () {
  var gate = document.getElementById('gate');
  var formWrap = document.getElementById('formWrap');
  var form = document.getElementById('classForm');
  var slug = form.getAttribute('data-slug');
  var title = form.getAttribute('data-title');
  function show(me) {
    gate.hidden = true; formWrap.hidden = false;
    document.getElementById('wholine').hidden = false;
    document.getElementById('whoami').textContent = me.name + (me.uni ? ' (' + me.uni + ')' : '');
    var first = form.querySelector('input, textarea'); if (first) first.focus();
  }
  apiCall('GET', '/api/me').then(function (r) {
    if (r.ok) show(r.data);
    else { formWrap.hidden = true; gate.hidden = false; renderJoin(gate, title, show); }
  });
  document.getElementById('switchUser').addEventListener('click', signOut);
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var body = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name) return;
      body[el.name] = el.type === 'checkbox' ? el.checked : el.value;
    });
    var btn = form.querySelector('button[type=submit]');
    var err = document.getElementById('formError');
    var ok = document.getElementById('formOk');
    err.textContent = ''; ok.textContent = '';
    btn.disabled = true;
    apiCall('POST', '/api/forms/' + slug, body).then(function (r) {
      btn.disabled = false;
      if (r.ok) {
        var t = new Date(r.data.savedAt);
        ok.textContent = 'Saved at ' + t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '. Thank you. If you change anything, submit again and we will use your latest answers.';
      } else if (r.status === 401) {
        formWrap.hidden = true; gate.hidden = false; renderJoin(gate, title, show);
      } else {
        err.textContent = r.data.error || 'Could not save. Please try again.';
      }
    });
  });
})();
`;

const ADMIN_JS = String.raw`
(function () {
  var forms = JSON.parse(document.getElementById('formDefs').textContent);
  var login = document.getElementById('login');
  var dash = document.getElementById('dash');
  var view = document.getElementById('view');
  var tabsEl = document.getElementById('tabs');
  var current = null, timer = null, hideNames = false, present = false;

  function start() {
    apiCall('GET', '/api/admin/summary').then(function (r) {
      if (r.ok) { showDash(r.data); } else { login.hidden = false; dash.hidden = true; }
    });
  }
  document.getElementById('loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var key = e.target.querySelector('[name="key"]').value;
    apiCall('POST', '/api/admin/login', { key: key }).then(function (r) {
      if (r.ok) { login.hidden = true; start(); }
      else document.getElementById('loginError').textContent = r.data.error || 'Could not sign in.';
    });
  });
  document.getElementById('logout').addEventListener('click', function () {
    apiCall('POST', '/api/admin/logout', {}).then(function () { location.reload(); });
  });

  function showDash(summary) {
    login.hidden = true; dash.hidden = false;
    renderStats(summary);
    tabsEl.innerHTML = '';
    var tabs = forms.map(function (f) { return { id: f.slug, label: f.title.split(':')[0] }; })
      .concat([{ id: 'chats', label: 'Chats' }, { id: 'prompt', label: 'System prompt' }, { id: 'links', label: 'Links' }]);
    tabs.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = t.label; b.setAttribute('data-id', t.id);
      b.addEventListener('click', function () { select(t.id); });
      tabsEl.appendChild(b);
    });
    select(current || forms[0].slug);
  }
  function renderStats(s) {
    var parts = [
      s.participants + ' people joined',
      s.messages + ' chat messages',
      'model ' + s.model,
      'spend today $' + s.todayCostUsd.toFixed(2) + ', total $' + s.costUsd.toFixed(2)
    ];
    forms.forEach(function (f) { parts.push(f.title.split(':')[0] + ': ' + (s.forms[f.slug] || 0)); });
    var el = document.getElementById('stats'); el.innerHTML = '';
    parts.forEach(function (p) { var span = document.createElement('span'); span.textContent = p; el.appendChild(span); });
  }
  function select(id) {
    current = id;
    Array.prototype.forEach.call(tabsEl.children, function (b) { b.className = b.getAttribute('data-id') === id ? 'active' : ''; });
    if (timer) { clearInterval(timer); timer = null; }
    view.innerHTML = '';
    if (id === 'chats') return showChats();
    if (id === 'prompt') return showPrompt();
    if (id === 'links') return showLinks();
    showForm(id);
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function showForm(slug) {
    var def = forms.filter(function (f) { return f.slug === slug; })[0];
    var bar = el('div', 'toolbar');
    var csv = el('a', '', 'Download CSV'); csv.href = '/api/admin/forms/' + slug + '.csv'; bar.appendChild(csv);
    var live = el('label'); var liveBox = document.createElement('input'); liveBox.type = 'checkbox'; liveBox.checked = true;
    live.appendChild(liveBox); live.appendChild(document.createTextNode(' Refresh every 10 s')); bar.appendChild(live);
    var hide = el('label'); var hideBox = document.createElement('input'); hideBox.type = 'checkbox'; hideBox.checked = hideNames;
    hide.appendChild(hideBox); hide.appendChild(document.createTextNode(' Hide names')); bar.appendChild(hide);
    var pres = el('label'); var presBox = document.createElement('input'); presBox.type = 'checkbox'; presBox.checked = present;
    pres.appendChild(presBox); pres.appendChild(document.createTextNode(' Large text for the room')); bar.appendChild(pres);
    var count = el('span', 'muted'); bar.appendChild(count);
    view.appendChild(bar);
    var list = el('div', present ? 'present' : ''); view.appendChild(list);
    function load() {
      apiCall('GET', '/api/admin/forms/' + slug).then(function (r) {
        if (!r.ok) return;
        var rows = r.data.responses || [];
        var total = r.data.submissions || rows.length;
        count.textContent = rows.length + (rows.length === 1 ? ' person' : ' people') + (total > rows.length ? " (showing each person's latest; " + total + ' submissions in all)' : '');
        list.innerHTML = '';
        if (!rows.length) list.appendChild(el('p', 'muted', 'No responses yet.'));
        rows.forEach(function (row) {
          var card = el('div', 'resp');
          var when = new Date(row.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          card.appendChild(el('div', 'meta', (hideNames ? 'Response' : row.name + (row.uni ? ' (' + row.uni + ')' : '')) + ' · ' + when));
          def.fields.forEach(function (f) {
            var v = row.answers[f.name];
            if (v === undefined || v === '' || (f.type === 'email' && hideNames)) return;
            var qa = el('div', 'qa');
            qa.appendChild(el('div', 'q', f.label));
            qa.appendChild(el('div', 'a', v === true ? 'Yes' : v === false ? 'No' : String(v)));
            card.appendChild(qa);
          });
          list.appendChild(card);
        });
      });
    }
    hideBox.addEventListener('change', function () { hideNames = hideBox.checked; load(); });
    presBox.addEventListener('change', function () { present = presBox.checked; list.className = present ? 'present' : ''; });
    liveBox.addEventListener('change', function () { if (timer) { clearInterval(timer); timer = null; } if (liveBox.checked) timer = setInterval(load, 10000); });
    load();
    timer = setInterval(load, 10000);
  }

  function showChats() {
    var bar = el('div', 'toolbar');
    var exp = el('a', '', 'Download all chats (JSON)'); exp.href = '/api/admin/chats.json'; bar.appendChild(exp);
    view.appendChild(bar);
    var wrap = el('div', 'tablewrap'); view.appendChild(wrap);
    var detail = el('div', 'transcript'); detail.hidden = true; view.appendChild(detail);
    apiCall('GET', '/api/admin/participants').then(function (r) {
      if (!r.ok) return;
      var t = el('table', 'grid');
      var head = el('tr'); ['Name', 'UNI or email', 'Chats', 'Messages', 'Cost', 'Last seen', ''].forEach(function (h) { head.appendChild(el('th', '', h)); });
      t.appendChild(head);
      (r.data.participants || []).forEach(function (p) {
        var tr = el('tr');
        tr.appendChild(el('td', '', p.name)); tr.appendChild(el('td', '', p.uni));
        tr.appendChild(el('td', '', String(p.conversations))); tr.appendChild(el('td', '', String(p.user_messages)));
        tr.appendChild(el('td', '', '$' + Number(p.cost_usd).toFixed(3)));
        tr.appendChild(el('td', '', new Date(p.last_seen_at).toLocaleString()));
        var td = el('td'); var b = el('button', 'linkish', 'View'); b.type = 'button';
        b.addEventListener('click', function () { showTranscript(p.id, detail); });
        td.appendChild(b); tr.appendChild(td); t.appendChild(tr);
      });
      wrap.appendChild(t);
    });
  }
  function showTranscript(id, detail) {
    apiCall('GET', '/api/admin/participants/' + encodeURIComponent(id)).then(function (r) {
      if (!r.ok) return;
      detail.hidden = false; detail.innerHTML = '';
      detail.appendChild(el('h2', '', r.data.participant.name + ' (' + r.data.participant.uni + ')'));
      (r.data.conversations || []).forEach(function (c) {
        detail.appendChild(el('h3', '', c.title || 'Conversation'));
        (r.data.messages || []).filter(function (m) { return m.conversation_id === c.id; }).forEach(function (m) {
          var turn = el('div', 'turn');
          turn.appendChild(el('div', 'who', m.role === 'user' ? 'Student' : (m.status === 'error' ? 'Model (error)' : 'Model')));
          turn.appendChild(el('div', '', m.content || '(no reply)'));
          detail.appendChild(turn);
        });
      });
      detail.scrollIntoView({ behavior: 'smooth' });
    });
  }

  function showPrompt() {
    apiCall('GET', '/api/admin/system-prompt').then(function (r) {
      if (!r.ok) return;
      var info = el('p', 'muted', r.data.isDefault ? 'Using the default prompt from the code.' : 'Last saved ' + new Date(r.data.savedAt).toLocaleString() + '.');
      view.appendChild(info);
      var ta = el('textarea', 'prompt'); ta.value = r.data.prompt; ta.setAttribute('aria-label', 'System prompt'); view.appendChild(ta);
      var bar = el('div', 'toolbar');
      var save = el('button', 'btn', 'Save'); save.type = 'button';
      var reset = el('button', 'btn ghost', 'Load the default'); reset.type = 'button';
      var msg = el('span', 'okmsg');
      bar.appendChild(save); bar.appendChild(reset); bar.appendChild(msg); view.appendChild(bar);
      view.appendChild(el('p', 'muted', 'Changes apply to the next message students send (within about 15 seconds).'));
      reset.addEventListener('click', function () { ta.value = r.data.defaultPrompt; msg.textContent = 'Default loaded. Save to use it.'; });
      save.addEventListener('click', function () {
        save.disabled = true;
        apiCall('PUT', '/api/admin/system-prompt', { prompt: ta.value }).then(function (s) {
          save.disabled = false;
          msg.textContent = s.ok ? 'Saved.' : (s.data.error || 'Could not save.');
        });
      });
    });
  }
  function showLinks() {
    var origin = location.origin;
    view.appendChild(el('p', '', 'Links for students:'));
    var ul = el('ul', 'links');
    [['Chat', '/']].concat(forms.map(function (f) { return [f.title, '/' + f.slug]; })).forEach(function (pair) {
      var li = el('li'); li.appendChild(el('strong', '', pair[0] + ': ')); li.appendChild(el('code', '', origin + pair[1])); ul.appendChild(li);
    });
    view.appendChild(ul);
  }
  start();
})();
`;

const ICON_SEND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_MENU = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const ICON_NEW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

function shell(title, body, script) {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'
    + '<meta name="robots" content="noindex"><title>' + esc(title) + '</title><style>' + CSS + '</style></head><body>'
    + body + '<script>' + SHARED_JS + script + '</script></body></html>';
}

export function chatPage() {
  const formLinks = FORM_ORDER.map((slug) => `<a href="/${slug}">${esc(FORMS[slug].title.split(':')[0])}</a>`).join('');
  return shell('Zetesis', `
<div id="gate" class="page" hidden></div>
<div id="app" class="app" hidden>
  <aside id="sidebar" class="sidebar" aria-label="Conversations">
    <button id="newChat" class="btn" type="button">New chat</button>
    <nav id="history" class="history" aria-label="Your conversations"></nav>
    <div class="sidebar-foot">
      <div class="forms">${formLinks}</div>
      <div><span id="whoami"></span> · <button id="switchUser" class="linkish" type="button">Not you?</button></div>
    </div>
  </aside>
  <main class="main">
    <header class="topbar">
      <button id="toggleSidebar" class="icon-btn" type="button" aria-label="Show conversations">${ICON_MENU}</button>
      <span class="brand">Zetesis</span>
      <button id="newChatTop" class="icon-btn" type="button" aria-label="New chat">${ICON_NEW}</button>
    </header>
    <div id="thread" class="thread">
      <div id="empty" class="empty"><h1>How can I help?</h1></div>
      <div id="threadInner" class="thread-inner" aria-live="polite"></div>
    </div>
    <div class="composer-wrap">
      <form id="composer" class="composer">
        <textarea id="input" rows="1" placeholder="Message" aria-label="Message"></textarea>
        <button id="send" class="send" type="submit" aria-label="Send" disabled>${ICON_SEND}</button>
      </form>
      <p class="fineprint">Your messages are saved and your instructors can read them.</p>
    </div>
  </main>
</div>`, CHAT_JS);
}

export function formPage(form) {
  const fields = form.fields.map((f) => {
    if (f.type === 'checkbox') {
      return `<label class="check"><input type="checkbox" name="${esc(f.name)}"${f.required ? ' required' : ''}><span>${esc(f.label)}</span></label>`;
    }
    if (f.type === 'textarea') {
      return `<label class="field">${esc(f.label)}<textarea name="${esc(f.name)}" rows="${Number(f.rows) || 6}"${f.required ? ' required' : ''}></textarea></label>`;
    }
    return `<label class="field">${esc(f.label)}<input type="${f.type === 'email' ? 'email' : 'text'}" name="${esc(f.name)}"${f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : ''}${f.required ? ' required' : ''}></label>`;
  }).join('\n');
  return shell(form.title, `
<div class="page">
  <div class="topline"><a class="brand" href="/">Zetesis</a><span id="wholine" hidden><span id="whoami"></span> · <button id="switchUser" class="linkish" type="button">Not you?</button></span></div>
  <div id="gate" class="card" hidden></div>
  <div id="formWrap" class="card" hidden>
    <h1>${esc(form.title)}</h1>
    <p class="intro">${esc(form.intro)}</p>
    <form id="classForm" data-slug="${esc(form.slug)}" data-title="${esc(form.title)}" novalidate>
      ${fields}
      <button class="btn" type="submit">Submit</button>
      <p class="error" id="formError" role="alert"></p>
      <p class="okmsg" id="formOk" role="status"></p>
    </form>
  </div>
</div>`, FORM_JS);
}

export function adminPage(formList) {
  const defs = JSON.stringify(formList).replace(/</g, '\\u003c');
  return shell('Zetesis admin', `
<div class="admin">
  <div id="login" class="card" hidden>
    <h1>Admin</h1>
    <form id="loginForm"><label class="field">Admin key<input type="password" name="key" autocomplete="off" autocapitalize="off"></label>
    <button class="btn" type="submit">Sign in</button><p class="error" id="loginError" role="alert"></p></form>
  </div>
  <div id="dash" hidden>
    <div class="toolbar" style="justify-content: space-between"><h1>Class responses</h1><button id="logout" class="linkish" type="button">Sign out</button></div>
    <div id="stats" class="stats"></div>
    <nav id="tabs" class="tabs" aria-label="Sections"></nav>
    <div id="view"></div>
  </div>
</div>
<script type="application/json" id="formDefs">${defs}</script>`, ADMIN_JS);
}

export function notFoundPage() {
  return shell('Not found', '<div class="page"><div class="card"><h1>Page not found</h1><p class="intro"><a href="/">Go to the chat</a></p></div></div>', '');
}
