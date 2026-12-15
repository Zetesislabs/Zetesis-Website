// HTML for the chat, the responses section and the admin view. Client scripts are written
// with String.raw and contain no backticks or template placeholders.
//
// Students see the chat and one small "Forms" button. It leads to /responses, which
// lists the forms open at that moment (GET /api/forms); each form loads the student's saved
// answers (GET /api/forms/:slug) and saves them back (POST /api/forms/:slug).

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
.btn.small { padding: 6px 10px; min-height: 32px; font-size: 13px; border-radius: 8px; }
.linkish { background: none; border: 0; padding: 0; color: var(--muted); text-decoration: underline; cursor: pointer; }
.error { color: var(--error); min-height: 1.4em; margin: 6px 0 0; font-size: 14px; }
.okmsg { color: var(--ok); font-size: 14px; margin: 8px 0 0; }
.muted { color: var(--muted); }
label.field { display: block; margin: 0 0 16px; font-weight: 600; font-size: 15px; }
label.field input[type=text], label.field input[type=email], label.field input[type=password], label.field textarea {
  display: block; width: 100%; margin-top: 6px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px;
  background: var(--bg); font-weight: 400; font-size: 16px; }
label.field textarea { resize: vertical; line-height: 1.5; }
label.check { display: flex; gap: 10px; align-items: flex-start; font-weight: 400; margin: 0 0 16px; }
label.check input { width: 20px; height: 20px; margin-top: 3px; flex: 0 0 auto; }

/* Join card and the responses section */
.page { min-height: 100%; display: flex; flex-direction: column; align-items: center; padding: 32px max(16px, env(safe-area-inset-right, 0px)) 48px max(16px, env(safe-area-inset-left, 0px)); }
.card { width: 100%; max-width: 640px; }
.card h1 { font-size: 26px; line-height: 1.25; margin: 0 0 8px; }
.card .intro { color: var(--muted); margin: 0 0 24px; }
.topline { width: 100%; max-width: 640px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px 12px; margin-bottom: 28px; font-size: 14px; color: var(--muted); }
.brand { font-weight: 700; color: var(--fg); text-decoration: none; }
.backlink { font-weight: 600; color: var(--fg); text-decoration: none; }
.formcard { display: block; text-decoration: none; border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px; margin: 0 0 10px; }
.formcard:hover { background: var(--panel); }
.formcard-title { display: block; font-weight: 600; }
.formcard-meta { display: block; font-size: 14px; color: var(--muted); margin-top: 2px; }
.status { font-size: 14px; color: var(--muted); margin: -12px 0 20px; }
.note { font-size: 14px; color: var(--error); margin: 0 0 12px; }

/* Chat */
.app { display: flex; height: 100vh; height: 100dvh; }
.sidebar { width: 260px; flex: 0 0 260px; background: var(--panel); border-right: 1px solid var(--line); display: flex; flex-direction: column; padding: 12px; gap: 8px; }
.sidebar .btn { width: 100%; }
.history { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; }
.history button { text-align: left; background: none; border: 0; border-radius: 8px; padding: 8px 10px; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 14px; }
.history button:hover, .history button.active { background: var(--line); }
.sidebar-foot { border-top: 1px solid var(--line); padding-top: 10px; font-size: 13px; color: var(--muted); overflow-wrap: anywhere; }
.main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.topbar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding: 8px 12px; border-bottom: 1px solid var(--line); }
.topbar-right { justify-self: end; display: flex; align-items: center; gap: 4px; }
.help-link { font-size: 14px; font-weight: 600; white-space: nowrap; text-decoration: none; padding: 6px 8px; }
.help-link:hover, .backlink:hover { text-decoration: underline; }
.guide { width: min(100%, 820px); margin: 0 auto; font: 18px/1.5 "Times New Roman", Times, Georgia, serif; }
.guide .topline { max-width: none; font-size: 18px; color: inherit; }
.guide .topline strong { font-size: 20px; }
.guide .backlink { font-weight: 400; }
.guide h1 { font-size: 36px; font-weight: 400; text-align: center; line-height: 1.2; }
.guide video { display: block; width: 100%; aspect-ratio: 16/9; background: #fff; border: 1px solid var(--line); }
.guide ol { padding-left: 22px; }
.guide li { padding: 0 0 10px 6px; }
.guide .toolbar { justify-content: space-between; margin: 12px 0 20px; font-size: 16px; }
.guide .toolbar a { text-decoration: underline; }
.guide .muted { font-style: italic; }
@media (max-width: 410px) { .topbar .brand { display: none; } .topbar-right { grid-column: 2 / 4; } }
.pill { display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 4px 12px; border: 1px solid var(--line); border-radius: 999px; font-size: 14px; font-weight: 600; text-decoration: none; }
.pill:hover { background: var(--panel); }
.badge { min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--accent); color: var(--accent-fg); font-size: 11px; line-height: 18px; text-align: center; }
.icon-btn { background: none; border: 0; width: 44px; height: 44px; border-radius: 10px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
.icon-btn:hover { background: var(--panel); }
.icon-btn svg { width: 22px; height: 22px; }
.thread { flex: 1; overflow-y: auto; padding: 24px max(16px, env(safe-area-inset-right, 0px)) 24px max(16px, env(safe-area-inset-left, 0px)); }
.thread-inner { max-width: 760px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }
.empty { max-width: 760px; margin: 18vh auto 0; text-align: center; }
.empty h1 { font-size: 28px; font-weight: 600; margin: 0; }
.thread, .guide { --student: #102f57; --revision: #383838; --student-bg: #eff4fa; }
@media (prefers-color-scheme: dark) {
  .thread, .guide { --student: #bad9ff; --revision: #dedede; --student-bg: #1b3048; }
}
.msg.user { align-self: flex-end; max-width: 85%; background: var(--student-bg); color: var(--student); border-radius: 18px; padding: 10px 16px; white-space: pre-wrap; overflow-wrap: anywhere; }
.revision { color: var(--revision); }
.revision b { font-size: .9em; margin-right: .25em; }
.revision.quote { color: var(--student); }
.revision ins { text-underline-offset: .2em; text-decoration-thickness: 1px; }
.revision del { text-decoration-thickness: 1.5px; }
.revision.restore ins { text-decoration-style: dotted; text-decoration-thickness: 2px; }
.revision.hypothesis span { font-style: italic; }
.msg.assistant p.revision:has(+ p.revision) { margin-bottom: 5px; }
.msg.assistant { align-self: stretch; overflow-wrap: anywhere; }
.msg.assistant p { margin: 0 0 12px; }
.msg.assistant ul, .msg.assistant ol { margin: 0 0 12px; padding-left: 24px; }
.msg.assistant li { margin: 4px 0; }
.msg.assistant h3, .msg.assistant h4, .msg.assistant h5, .msg.assistant h6 { margin: 16px 0 8px; font-size: 17px; }
.msg.assistant pre { background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 12px; overflow-x: auto; font-size: 14px; }
.msg.assistant { min-width: 0; }
.exhibit { overflow-x: auto; margin: 10px 0 16px; }
.exhibit table { width: 100%; border-collapse: collapse; font-size: 14px; font-variant-numeric: tabular-nums; }
.exhibit th, .exhibit td { text-align: left; padding: 6px 9px; min-width: 80px; vertical-align: top; }
.exhibit th, .exhibit tr:nth-child(even) { background: var(--panel); }
.msg.assistant code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .92em; }
.msg.assistant :last-child { margin-bottom: 0; }
.msg.error-note { color: var(--error); font-size: 15px; }
.typing { display: inline-flex; gap: 4px; padding: 6px 0; }
.typing span { width: 7px; height: 7px; border-radius: 50%; background: var(--muted); animation: blink 1.2s infinite ease-in-out; }
.typing span:nth-child(2) { animation-delay: .2s; } .typing span:nth-child(3) { animation-delay: .4s; }
@keyframes blink { 0%, 80%, 100% { opacity: .25; } 40% { opacity: 1; } }
.composer-wrap { padding: 0 max(16px, env(safe-area-inset-right, 0px)) max(12px, env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px)); }
.composer { max-width: 760px; margin: 0 auto; display: flex; align-items: flex-end; gap: 8px; border: 1px solid var(--line); border-radius: 24px; padding: 8px 8px 8px 18px; background: var(--bg); box-shadow: 0 1px 6px rgba(0,0,0,.06); }
.composer textarea { flex: 1; min-width: 0; border: 0; outline: none; resize: none; background: transparent; max-height: 40vh; padding: 8px 0; line-height: 1.5; }
.case-nav { max-width: 760px; margin: 0 auto 12px; display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; }
.case-summary { white-space: pre-wrap; overflow-wrap: anywhere; }
.case-summary h2 { font-size: 18px; margin: 20px 0 6px; }
.send { width: 40px; height: 40px; border-radius: 50%; border: 0; background: var(--accent); color: var(--accent-fg); cursor: pointer; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 40px; }
.send:disabled { opacity: .35; cursor: default; }
.send svg { width: 18px; height: 18px; }
.fineprint { max-width: 760px; margin: 6px auto 0; text-align: center; font-size: 12px; color: var(--muted); }
@media (max-width: 860px) {
  .sidebar { position: fixed; inset: 0 auto 0 0; z-index: 20; transform: translateX(-100%); transition: transform .2s ease; box-shadow: 0 0 24px rgba(0,0,0,.2); }
  .sidebar.open { transform: none; }
}
@media (min-width: 861px) { #toggleSidebar { visibility: hidden; } }
@media (max-width: 480px) { .topbar { grid-template-columns: auto 1fr auto; } .topbar .brand { justify-self: start; padding-left: 4px; } }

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
table.grid input[type=datetime-local] { padding: 6px 8px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); font-size: 14px; }
.access-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.state-open { color: var(--ok); font-weight: 600; }
.transcript { margin-top: 18px; border-top: 1px solid var(--line); padding-top: 14px; }
.transcript .turn { margin: 0 0 12px; white-space: pre-wrap; overflow-wrap: anywhere; }
.transcript .who { font-size: 12px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .05em; }
textarea.prompt { width: 100%; min-height: 55vh; padding: 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg); font: 14px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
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
function el(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function fmtTime(iso) { return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
function fmtWhen(iso) { return new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
function renderJoin(container, title, onDone) {
  container.innerHTML =
    '<div class="card"><h1>' + escHtml(title) + '</h1>' +
    '<p class="intro">Case interview practice</p>' +
    '<form id="joinForm" novalidate>' +
    '<label class="field">Columbia email<input type="email" name="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" required></label>' +
    '<label class="field">Class code<input type="text" name="code" autocomplete="off" autocapitalize="off" spellcheck="false" required></label>' +
    '<button class="btn" type="submit">Continue</button> <a class="help-link" href="/how-to-use">How to use</a><p class="error" id="joinError" role="alert"></p></form></div>';
  var form = container.querySelector('#joinForm');
  form.querySelector('input').focus();
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = form.querySelector('button');
    btn.disabled = true;
    function val(n) { return form.querySelector('[name="' + n + '"]').value; }
    apiCall('POST', '/api/join', { email: val('email'), code: val('code') }).then(function (r) {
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
  var advanceBtn = document.getElementById('advance');
  var finishBtn = document.getElementById('finish');
  var finishNote = document.getElementById('finishNote');
  var turns = 0;
  function updateActions() {
    var available = !state.streaming && !input.value.trim();
    advanceBtn.hidden = !available || (!state.conversationId && !inner.childElementCount);
    finishBtn.hidden = !available || !state.conversationId || turns < 2;
  }
  var sidebar = document.getElementById('sidebar');
  var respLink = document.getElementById('respLink');
  var badge = document.getElementById('respBadge');
  var badgeTimer = null;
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
    document.getElementById('whoami').textContent = me.email;
    var practice = location.search === '?practice=test-1';
    input.disabled = !practice;
    refreshHistory(!practice);
    if (practice) {
      history.replaceState(null, '', '/');
      apiCall('GET', '/api/forms/test-1').then(function (r) {
        if (state.streaming || state.conversationId || input.value) return;
        var saved = r.ok && r.data.response && r.data.response.answers;
        if (!saved || !saved.answers) {
          emptyEl.querySelector('h1').textContent = 'Test 1 is unavailable. Paste your answer here.';
          return;
        }
        input.value = 'Giant Burger. My solo answer:\n' + saved.answers +
          (saved.questions ? '\nMy questions:\n' + saved.questions : '');
        autosize();
        input.focus();
      });
    }
    refreshBadge();
    if (!badgeTimer) badgeTimer = setInterval(function () { if (!document.hidden) refreshBadge(); }, 30000);
    if (practice) input.focus();
  }
  // The badge counts open forms without a submission.
  function refreshBadge() {
    apiCall('GET', '/api/forms').then(function (r) {
      if (!r.ok) return;
      var waiting = (r.data.forms || []).filter(function (f) { return !f.response; }).length;
      badge.textContent = waiting ? String(waiting) : '';
      badge.hidden = !waiting;
      respLink.setAttribute('aria-label', waiting ? 'Forms, ' + waiting + (waiting === 1 ? ' form' : ' forms') + ' to fill in' : 'Forms');
    });
  }
  function refreshHistory(openLatest) {
    return apiCall('GET', '/api/conversations').then(function (r) {
      if (!r.ok) {
        if (openLatest) {
          emptyEl.querySelector('h1').textContent = 'Could not load the case. Reload to retry.';
          input.disabled = false;
        }
        return;
      }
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
      if (openLatest && !state.conversationId && !state.streaming) {
        if (list.length) openConversation(list[0].id);
        else send('start');
      }
    });
  }
  function openConversation(id) {
    if (state.streaming) return;
    apiCall('GET', '/api/conversations/' + encodeURIComponent(id)).then(function (r) {
      if (state.streaming) return;
      input.disabled = false;
      if (!r.ok) { emptyEl.querySelector('h1').textContent = 'Could not load the case. Reload to retry.'; return; }
      state.conversationId = id;
      clearThread();
      (r.data.messages || []).forEach(function (m) {
        if (m.role === 'user') addUser(m.content); else addAssistant().set(m.content, true);
        if (m.status === 'ok') turns++;
      });
      if (!r.data.messages.length) emptyEl.querySelector('h1').textContent = 'Giant Burger';
      advanceBtn.textContent = r.data.messages.length ? 'Continue case' : 'Start case';
      updateActions();
      refreshHistory(false);
      scrollToBottom(true);
    });
  }
  function newChat() {
    if (state.streaming) return;
    state.conversationId = null;
    input.value = '';
    autosize();
    clearThread();
    closeSidebar();
    send('restart');
  }
  function clearThread() {
    turns = 0;
    finishNote.hidden = true;
    inner.innerHTML = '';
    emptyEl.hidden = false;
    updateActions();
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
    // Snapshot before appending: a continuation is never a student observation.
    var previous = inner.lastElementChild;
    var sources = {
      student: previous && previous.matches('.user') ? previous.textContent : '',
      earlier: Array.from(inner.children, function (el) { return el.textContent; }),
      omitted: Array.from(inner.querySelectorAll('.revision del'), function (el) { return el.textContent; })
    };
    var div = document.createElement('div');
    div.className = 'msg assistant';
    div.innerHTML = '<div class="typing" aria-label="Thinking"><span></span><span></span><span></span></div>';
    inner.appendChild(div);
    var pending = false, latest = '';
    return {
      el: div,
      set: function (text, now) {
        latest = text;
        if (now) { div.innerHTML = renderMarkdown(latest, sources); return; }
        if (pending) return;
        pending = true;
        requestAnimationFrame(function () { pending = false; div.innerHTML = renderMarkdown(latest, sources); scrollToBottom(false); });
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

  function send(action) {
    if (state.streaming) { if (state.controller) state.controller.abort(); return; }
    var text = action ? '' : input.value.trim();
    if (!action && (!text || input.disabled)) return;
    if (text) {
      input.value = '';
      autosize();
      addUser(text);
    }
    var reply = addAssistant();
    scrollToBottom(true);
    setStreaming(true);
    var controller = new AbortController();
    state.controller = controller;
    var acc = '';
    fetch('/api/chat', {
      method: 'POST', credentials: 'same-origin', signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId: state.conversationId, message: text, action: action })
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
        } else if (ev.type === 'done') {
          turns += text ? 2 : 1;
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
      input.disabled = false;
      updateActions();
      advanceBtn.textContent = acc ? 'Continue case' : 'Try again';
      if (!action) input.focus();
    });
  }
  function setStreaming(on) {
    state.streaming = on;
    updateActions();
    sendBtn.innerHTML = on ? STOP_ICON : SEND_ICON;
    sendBtn.setAttribute('aria-label', on ? 'Stop' : 'Send');
    sendBtn.disabled = !on && !input.value.trim();
  }
  function autosize() {
    if (app.hidden) return;
    updateActions();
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
  advanceBtn.addEventListener('click', function () {
    if (!state.streaming) send(state.conversationId ? 'advance' : 'start');
  });
  finishBtn.addEventListener('click', function () {
    if (state.streaming || !state.conversationId || input.value.trim()) return;
    state.streaming = true;
    input.disabled = sendBtn.disabled = advanceBtn.disabled = finishBtn.disabled = true;
    finishBtn.textContent = 'Summarising...';
    finishNote.hidden = true;
    apiCall('POST', '/api/forms/test-1b/summarise', { conversationId: state.conversationId }).then(function (r) {
      if (r.ok) { location.assign('/responses/test-1b'); return; }
      state.streaming = false;
      input.disabled = advanceBtn.disabled = finishBtn.disabled = false;
      finishBtn.textContent = 'Finish & summarise';
      finishNote.textContent = r.data.error || 'Could not save the summary. Try again.';
      finishNote.hidden = false;
    });
  });
  document.getElementById('newChat').addEventListener('click', newChat);
  document.getElementById('newChatTop').addEventListener('click', newChat);
  document.getElementById('toggleSidebar').addEventListener('click', function (e) { e.stopPropagation(); sidebar.classList.toggle('open'); });
  document.querySelector('.main').addEventListener('click', function () { closeSidebar(); });
  document.getElementById('switchUser').addEventListener('click', signOut);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !app.hidden) refreshBadge(); });
  autosize();
  start();
})();

function renderMarkdown(src, sources) {
  var text = String(src || '').replace(/\r\n/g, '\n');
  var parts = text.split(/\x60\x60\x60/);
  var html = '';
  for (var i = 0; i < parts.length; i++) {
    if (i % 2 === 1) { html += '<pre><code>' + escHtml(parts[i].replace(/^[A-Za-z0-9_+-]*\n/, '')) + '</code></pre>'; }
    else { html += mdBlocks(parts[i], sources); }
  }
  return html;
}
// Readable labels keep the transcript usable in plain text, including in admin.
function reviewLine(line, sources) {
  var match = /^\s*(?:[-*•]\s+)?(?:\*\*)?(Your words|Added|Moved first|Set aside|Restored|Working hypothesis)(?:\*\*)?:(?:\*\*)?\s+(.+?)\s*$/i.exec(line);
  if (!match) return null;
  var label = match[1], value = match[2];
  var kind = { 'your words': 'quote', 'added': 'added', 'moved first': 'moved',
    'set aside': 'omit', 'restored': 'restore', 'working hypothesis': 'hypothesis' }[label.toLowerCase()];
  var tag = 'span', body = mdInline(value);
  if (kind === 'quote' || kind === 'omit' || kind === 'restore') {
    var excerpt = value.replace(/^[“"](.+)[”"]$/, '$1');
    var pool = kind === 'quote' ? [sources.student] : kind === 'omit' ? sources.earlier : sources.omitted;
    if (!pool.some(function (text) {
      if (kind === 'restore') return text === excerpt;
      var position = text.indexOf(excerpt);
      while (position !== -1) {
        var before = text.charAt(position - 1), after = text.charAt(position + excerpt.length);
        if (!/\w\w/.test(before + excerpt[0]) && !/\w\w/.test(excerpt.slice(-1) + after)) return true;
        position = text.indexOf(excerpt, position + 1);
      }
      return false;
    })) {
      if (kind === 'quote') return '';
      label = kind === 'omit' ? 'Set aside for now' : 'Reconsider';
      kind = 'plain';
    } else {
      body = escHtml(excerpt);
    }
  }
  if (kind === 'quote') tag = 'q';
  if (kind === 'omit') tag = 'del';
  if (kind === 'added' || kind === 'restore') tag = 'ins';
  return '<p class="revision ' + kind + '"><b>' + escHtml(label) + ':</b> <' + tag + '>' + body + '</' + tag + '></p>';
}
function mdBlocks(text, sources) {
  var lines = text.split('\n'), out = '', para = [], list = null;
  function flushPara() { if (para.length) { out += '<p>' + mdInline(para.join('\n')).replace(/\n/g, '<br>') + '</p>'; para = []; } }
  function flushList() {
    if (!list) return;
    out += '<' + list.type + '>' + list.items.map(function (it) { return '<li>' + mdInline(it) + '</li>'; }).join('') + '</' + list.type + '>';
    list = null;
  }
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    var revision = reviewLine(line, sources);
    if (revision !== null) { flushPara(); flushList(); out += revision; continue; }
    if (line.trim().startsWith('|') && /^\s*\|(?:\s*:?-{2,}:?\s*\|)+\s*$/.test(lines[i + 1] || '')) {
      flushPara(); flushList();
      var cells = function (s, tag) {
        return '<tr>' + s.trim().replace(/^\||\|$/g, '').split('|').map(function (cell) {
          return '<' + tag + '>' + mdInline(cell.trim()) + '</' + tag + '>';
        }).join('') + '</tr>';
      };
      out += '<div class="exhibit"><table><thead>' + cells(line, 'th') + '</thead><tbody>';
      i++;
      while (i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) out += cells(lines[++i], 'td');
      out += '</tbody></table></div>';
      continue;
    }
    var h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (/^>\s+/.test(line)) { flushPara(); flushList(); out += '<p><em>' + mdInline(line.slice(2)) + '</em></p>'; continue; }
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

const RESPONSES_JS = String.raw`
(function () {
  var gate = document.getElementById('gate');
  var pageEl = document.getElementById('respPage');
  var listView = document.getElementById('listView');
  var formView = document.getElementById('formView');
  var formList = document.getElementById('formList');
  var listNote = document.getElementById('listNote');
  var titleEl = document.getElementById('formTitle');
  var introEl = document.getElementById('formIntro');
  var statusEl = document.getElementById('formStatus');
  var fieldsEl = document.getElementById('fields');
  var form = document.getElementById('theForm');
  var submitBtn = document.getElementById('submitBtn');
  var errEl = document.getElementById('formError');
  var okEl = document.getElementById('formOk');
  var current = null;
  var signedIn = false;

  function slugFromPath() {
    var m = /^\/responses\/([a-z0-9-]+)\/?$/.exec(location.pathname);
    return m ? m[1] : '';
  }
  function start() {
    apiCall('GET', '/api/me').then(function (r) { if (r.ok) show(r.data); else showGate(); });
  }
  function showGate() {
    signedIn = false;
    pageEl.hidden = true; gate.hidden = false;
    renderJoin(gate, 'Join your class', show);
  }
  function show(me) {
    signedIn = true;
    gate.hidden = true; pageEl.hidden = false;
    document.getElementById('whoami').textContent = me.email;
    route();
  }
  function route() {
    if (location.pathname === '/responses/test-1' && location.hash === '#summary') history.replaceState(null, '', '/responses/test-1b');
    var slug = slugFromPath();
    if (slug) openForm(slug); else showList('');
  }

  function showList(note) {
    current = null;
    formView.hidden = true; listView.hidden = false;
    listNote.textContent = note || '';
    listNote.hidden = !note;
    formList.innerHTML = '';
    apiCall('GET', '/api/forms').then(function (r) {
      if (r.status === 401) return showGate();
      formList.innerHTML = '';
      if (!r.ok) { formList.appendChild(el('p', 'error', r.data.error || 'Could not load your forms.')); return; }
      var list = r.data.forms || [];
      if (!list.length) {
        formList.appendChild(el('p', 'muted', 'Nothing to fill in right now. Your instructors will open forms here during class.'));
        return;
      }
      list.forEach(function (f) {
        var a = el('a', 'formcard');
        a.href = '/responses/' + f.slug;
        a.appendChild(el('span', 'formcard-title', f.title));
        var bits = [f.response ? 'Submitted at ' + fmtTime(f.response.updatedAt) + '. You can still edit it.' : 'Not submitted yet.'];
        if (f.slug === 'test-1b') bits = [f.response ? 'Summary saved at ' + fmtTime(f.response.updatedAt) : 'Complete in chat'];
        if (f.closesAt) bits.push('Closes at ' + fmtTime(f.closesAt) + '.');
        a.appendChild(el('span', 'formcard-meta', bits.join(' ')));
        a.addEventListener('click', function (e) {
          e.preventDefault();
          history.pushState(null, '', '/responses/' + f.slug);
          openForm(f.slug);
        });
        formList.appendChild(a);
      });
    });
  }

  function openForm(slug) {
    apiCall('GET', '/api/forms/' + encodeURIComponent(slug)).then(function (r) {
      if (r.status === 401) return showGate();
      if (!r.ok) {
        history.replaceState(null, '', '/responses');
        showList(r.data.error || 'That form is not open right now.');
        return;
      }
      current = { slug: slug, form: r.data.form, closesAt: r.data.closesAt, response: r.data.response };
      renderForm();
    });
  }

  function renderForm() {
    listView.hidden = true; formView.hidden = false;
    titleEl.textContent = current.form.title;
    introEl.textContent = current.form.intro;
    errEl.textContent = ''; okEl.textContent = '';
    renderStatus();
    fieldsEl.innerHTML = '';
    var answers = current.response ? current.response.answers : {};
    current.form.fields.forEach(function (f) {
      var value = answers[f.name];
      if (f.type === 'summary') {
        if (value) {
          var section = el('section', 'case-summary');
          section.id = 'summary';
          section.tabIndex = -1;
          section.appendChild(el('h2', '', f.label));
          section.appendChild(el('p', '', value));
          fieldsEl.appendChild(section);
        } else {
          fieldsEl.appendChild(el('p', '', 'No summary yet. Choose Finish & summarise in your case conversation.'));
        }
        var back = el('a', 'btn', value ? 'Return to case' : 'Open case');
        back.href = '/';
        fieldsEl.appendChild(back);
        return;
      }
      if (f.type === 'checkbox') {
        var check = el('label', 'check');
        var box = document.createElement('input');
        box.type = 'checkbox'; box.name = f.name; box.checked = value === true;
        check.appendChild(box); check.appendChild(el('span', '', f.label));
        fieldsEl.appendChild(check);
        return;
      }
      var label = el('label', 'field', f.label);
      var input;
      if (f.type === 'textarea') { input = document.createElement('textarea'); input.rows = f.rows || 6; }
      else { input = document.createElement('input'); input.type = f.type === 'email' ? 'email' : 'text'; if (f.placeholder) input.placeholder = f.placeholder; }
      input.name = f.name;
      input.value = value == null ? '' : String(value);
      if (f.required) input.required = true;
      label.appendChild(input);
      fieldsEl.appendChild(label);
    });
    var testOne = current.slug === 'test-1';
    submitBtn.hidden = current.slug === 'test-1b';
    submitBtn.textContent = testOne ? (answers.answers ? 'Update 1A' : 'Submit 1A') : (current.response ? 'Update response' : 'Submit');
    window.scrollTo(0, 0);
    var first = fieldsEl.querySelector('input, textarea');
    if (first) first.focus();
  }
  function renderStatus() {
    document.getElementById('practice').hidden = !(current.slug === 'test-1' && current.response && current.response.answers.answers);
    var bits = [current.response ? 'Submitted at ' + fmtTime(current.response.updatedAt) + '.' : 'Not submitted yet.'];
    if (current.slug === 'test-1b') bits = [current.response ? 'Summary saved at ' + fmtTime(current.response.updatedAt) + '.' : ''];
    if (current.closesAt) bits.push('Closes at ' + fmtTime(current.closesAt) + '.');
    statusEl.textContent = bits.join(' ');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!current) return;
    var body = {};
    Array.prototype.forEach.call(form.elements, function (x) {
      if (!x.name) return;
      body[x.name] = x.type === 'checkbox' ? x.checked : x.value;
    });
    errEl.textContent = ''; okEl.textContent = '';
    submitBtn.disabled = true;
    apiCall('POST', '/api/forms/' + encodeURIComponent(current.slug), body).then(function (r) {
      submitBtn.disabled = false;
      if (r.status === 401) return showGate();
      if (!r.ok) { errEl.textContent = r.data.error || 'Could not save. Please try again.'; return; }
      current.response = r.data.response;
      renderStatus();
      submitBtn.textContent = current.slug === 'test-1' ? 'Update 1A' : 'Update response';
      okEl.textContent = 'Saved at ' + fmtTime(r.data.response.updatedAt) + '. You can change your answers and submit again until the form closes.';
    });
  });
  document.getElementById('backToList').addEventListener('click', function () {
    history.pushState(null, '', '/responses');
    showList('');
  });
  window.addEventListener('popstate', function () { if (signedIn) route(); });
  document.getElementById('switchUser').addEventListener('click', signOut);
  start();
})();
`;

const ADMIN_JS = String.raw`
(function () {
  var forms = JSON.parse(document.getElementById('formDefs').textContent);
  var login = document.getElementById('login');
  var dash = document.getElementById('dash');
  var view = document.getElementById('view');
  var tabsEl = document.getElementById('tabs');
  var current = null, timer = null, statsTimer = null, hideNames = false, present = false;
  var shortTitle = {};
  forms.forEach(function (f) { shortTitle[f.slug] = f.title.split(':')[0]; });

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
    if (!statsTimer) statsTimer = setInterval(refreshStats, 30000);
    tabsEl.innerHTML = '';
    var tabs = forms.map(function (f) { return { id: f.slug, label: shortTitle[f.slug] }; })
      .concat([{ id: 'access', label: 'Access' }, { id: 'chats', label: 'Chats' }, { id: 'prompt', label: 'System prompt' }, { id: 'links', label: 'Links' }]);
    tabs.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = t.label; b.setAttribute('data-id', t.id);
      b.addEventListener('click', function () { select(t.id); });
      tabsEl.appendChild(b);
    });
    select(current || forms[0].slug);
  }
  function refreshStats() {
    apiCall('GET', '/api/admin/summary').then(function (r) { if (r.ok) renderStats(r.data); });
  }
  function renderStats(s) {
    var open = (s.openForms || []).map(function (slug) { return shortTitle[slug] || slug; });
    var parts = [
      open.length ? 'Open now: ' + open.join(', ') : 'No forms open',
      s.participants + (s.participants === 1 ? ' person' : ' people') + ' joined',
      s.messages + ' chat messages',
      'model ' + s.model,
      'spend today $' + s.todayCostUsd.toFixed(2) + ', total $' + s.costUsd.toFixed(2)
    ];
    forms.forEach(function (f) { parts.push(shortTitle[f.slug] + ': ' + (s.forms[f.slug] || 0)); });
    var box = document.getElementById('stats'); box.innerHTML = '';
    parts.forEach(function (p, i) { box.appendChild(el('span', i === 0 && open.length ? 'state-open' : '', p)); });
  }
  function select(id) {
    current = id;
    Array.prototype.forEach.call(tabsEl.children, function (b) { b.className = b.getAttribute('data-id') === id ? 'active' : ''; });
    if (timer) { clearInterval(timer); timer = null; }
    view.innerHTML = '';
    if (id === 'access') return showAccess();
    if (id === 'chats') return showChats();
    if (id === 'prompt') return showPrompt();
    if (id === 'links') return showLinks();
    showForm(id);
  }
  function describeAccess(a, now) {
    if (a.open) return a.closesAt ? 'Open until ' + fmtWhen(a.closesAt) : 'Open';
    if (a.opensAt && a.opensAt > now) return 'Opens ' + fmtWhen(a.opensAt);
    if (a.closesAt && a.closesAt <= now) return 'Closed ' + fmtWhen(a.closesAt);
    return 'Closed';
  }

  function showForm(slug) {
    var def = forms.filter(function (f) { return f.slug === slug; })[0];
    var bar = el('div', 'toolbar');
    var csv = el('a', '', 'Download CSV'); csv.href = '/api/admin/forms/' + slug + '.csv'; bar.appendChild(csv);
    var all = el('a', '', 'Every version (CSV)'); all.href = '/api/admin/forms/' + slug + '/revisions.csv'; bar.appendChild(all);
    var live = el('label'); var liveBox = document.createElement('input'); liveBox.type = 'checkbox'; liveBox.checked = true;
    live.appendChild(liveBox); live.appendChild(document.createTextNode(' Refresh every 10 s')); bar.appendChild(live);
    var hide = el('label'); var hideBox = document.createElement('input'); hideBox.type = 'checkbox'; hideBox.checked = hideNames;
    hide.appendChild(hideBox); hide.appendChild(document.createTextNode(' Hide names')); bar.appendChild(hide);
    var pres = el('label'); var presBox = document.createElement('input'); presBox.type = 'checkbox'; presBox.checked = present;
    pres.appendChild(presBox); pres.appendChild(document.createTextNode(' Large text for the room')); bar.appendChild(pres);
    var stateEl = el('span'); bar.appendChild(stateEl);
    var count = el('span', 'muted'); bar.appendChild(count);
    view.appendChild(bar);
    var list = el('div', present ? 'present' : ''); view.appendChild(list);
    function load() {
      apiCall('GET', '/api/admin/forms/' + slug).then(function (r) {
        if (!r.ok) return;
        var rows = r.data.responses || [];
        stateEl.textContent = describeAccess(r.data.access, r.data.now);
        stateEl.className = r.data.access.open ? 'state-open' : 'muted';
        count.textContent = rows.length + (rows.length === 1 ? ' response' : ' responses');
        list.innerHTML = '';
        if (!rows.length) list.appendChild(el('p', 'muted', 'No responses yet.'));
        rows.forEach(function (row) {
          var card = el('div', 'resp');
          var meta = (hideNames ? 'Response' : row.name + ' (' + row.email + ')') + ' · ' + fmtTime(row.updatedAt);
          if (row.revision > 1) meta += ' · edited';
          card.appendChild(el('div', 'meta', meta));
          def.fields.forEach(function (f) {
            var v = row.answers[f.name];
            if (v === undefined || v === '') return;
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

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function toLocalInput(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function fromLocalInput(value) {
    if (!value) return null;
    var d = new Date(value);
    return isNaN(d.getTime()) ? null : d.toISOString();
  }
  function showAccess() {
    var zone = '';
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { zone = ''; }
    view.appendChild(el('p', 'muted', 'Times are in your time zone' + (zone ? ' (' + zone + ')' : '') + '. Leave Closes empty to keep a form open until you close it.'));
    var msg = el('p', 'okmsg', ''); view.appendChild(msg);
    var wrap = el('div', 'tablewrap'); view.appendChild(wrap);
    function load() {
      apiCall('GET', '/api/admin/access').then(function (r) {
        if (!r.ok) return;
        wrap.innerHTML = '';
        var t = el('table', 'grid');
        var head = el('tr');
        ['Form', 'Status', 'Opens', 'Closes', ''].forEach(function (h) { head.appendChild(el('th', '', h)); });
        t.appendChild(head);
        (r.data.forms || []).forEach(function (f) {
          var tr = el('tr');
          tr.appendChild(el('td', '', f.title));
          tr.appendChild(el('td', f.open ? 'state-open' : 'muted', describeAccess(f, r.data.now)));
          var opens = document.createElement('input'); opens.type = 'datetime-local'; opens.value = toLocalInput(f.opensAt);
          opens.setAttribute('aria-label', f.title + ': opens');
          var closes = document.createElement('input'); closes.type = 'datetime-local'; closes.value = toLocalInput(f.closesAt);
          closes.setAttribute('aria-label', f.title + ': closes');
          var tdOpen = el('td'); tdOpen.appendChild(opens); tr.appendChild(tdOpen);
          var tdClose = el('td'); tdClose.appendChild(closes); tr.appendChild(tdClose);
          var actions = el('div', 'access-actions');
          var save = el('button', 'btn small', 'Save times'); save.type = 'button';
          var openNow = el('button', 'btn small ghost', 'Open now'); openNow.type = 'button';
          var closeNow = el('button', 'btn small ghost', 'Close now'); closeNow.type = 'button';
          actions.appendChild(save); actions.appendChild(openNow); actions.appendChild(closeNow);
          var tdActions = el('td'); tdActions.appendChild(actions); tr.appendChild(tdActions);
          function put(body) {
            apiCall('PUT', '/api/admin/access/' + f.slug, body).then(function (s) {
              if (!s.ok) { msg.className = 'error'; msg.textContent = s.data.error || 'Could not save.'; return; }
              msg.className = 'okmsg'; msg.textContent = f.title + ': ' + describeAccess(s.data, s.data.now) + '.';
              load(); refreshStats();
            });
          }
          save.addEventListener('click', function () {
            if ((opens.value && !fromLocalInput(opens.value)) || (closes.value && !fromLocalInput(closes.value))) {
              msg.className = 'error'; msg.textContent = 'Please enter complete dates and times.'; return;
            }
            put({ action: 'set', opensAt: fromLocalInput(opens.value), closesAt: fromLocalInput(closes.value) });
          });
          openNow.addEventListener('click', function () { put({ action: 'open' }); });
          closeNow.addEventListener('click', function () { put({ action: 'close' }); });
          t.appendChild(tr);
        });
        wrap.appendChild(t);
      });
    }
    load();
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
      var head = el('tr'); ['Name', 'Email', 'Chats', 'Messages', 'Cost', 'Last seen', ''].forEach(function (h) { head.appendChild(el('th', '', h)); });
      t.appendChild(head);
      (r.data.participants || []).forEach(function (p) {
        var tr = el('tr');
        tr.appendChild(el('td', '', p.name)); tr.appendChild(el('td', '', p.email));
        tr.appendChild(el('td', '', String(p.conversations))); tr.appendChild(el('td', '', String(p.user_messages)));
        tr.appendChild(el('td', '', '$' + Number(p.cost_usd).toFixed(3)));
        tr.appendChild(el('td', '', fmtWhen(p.last_seen_at)));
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
      detail.appendChild(el('h2', '', r.data.participant.name + ' (' + r.data.participant.email + ')'));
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
      var info = el('p', 'muted', r.data.isDefault ? 'Using the default prompt from the code.' : 'Last saved ' + fmtWhen(r.data.savedAt) + '.');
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
    view.appendChild(el('p', '', 'Share the chat link with students. Direct links work while each form is open.'));
    var ul = el('ul', 'links');
    [['Chat', '/'], ['Forms', '/responses']].concat(forms.map(function (f) { return [f.title, '/responses/' + f.slug]; })).forEach(function (pair) {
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
  return shell('Zetesis', `
<div id="gate" class="page" hidden></div>
<div id="app" class="app" hidden>
  <aside id="sidebar" class="sidebar" aria-label="Conversations">
    <button id="newChat" class="btn" type="button">New chat</button>
    <nav id="history" class="history" aria-label="Your conversations"></nav>
    <div class="sidebar-foot"><span id="whoami"></span> · <button id="switchUser" class="linkish" type="button">Not you?</button></div>
  </aside>
  <main class="main">
    <header class="topbar">
      <button id="toggleSidebar" class="icon-btn" type="button" aria-label="Show conversations">${ICON_MENU}</button>
      <span class="brand">Zetesis</span>
      <div class="topbar-right">
        <a class="help-link" href="/how-to-use">How to use</a>
        <a id="respLink" class="pill" href="/responses">Forms<span id="respBadge" class="badge" hidden></span></a>
        <button id="newChatTop" class="icon-btn" type="button" aria-label="New chat">${ICON_NEW}</button>
      </div>
    </header>
    <div id="thread" class="thread">
      <div id="empty" class="empty"><h1>Giant Burger</h1></div>
      <div id="threadInner" class="thread-inner" aria-live="polite"></div>
    </div>
    <div class="composer-wrap">
      <div class="case-nav">
        <button class="btn small ghost" id="advance" type="button" hidden>Continue case</button>
        <button class="btn small" id="finish" type="button" hidden>Finish &amp; summarise</button>
      </div>
      <p class="error" role="alert" id="finishNote" hidden></p>
      <form id="composer" class="composer">
        <textarea id="input" rows="1" placeholder="Add an observation..." aria-label="Add an observation"></textarea>
        <button id="send" class="send" type="submit" aria-label="Send" disabled>${ICON_SEND}</button>
      </form>
      <p class="fineprint">Your messages are saved and your instructors can read them.</p>
    </div>
  </main>
</div>`, CHAT_JS);
}

export function responsesPage() {
  return shell('Forms', `
<div id="gate" class="page" hidden></div>
<div id="respPage" class="page" hidden>
  <div class="topline"><a class="backlink" href="/">&larr; Back to chat</a><a class="help-link" href="/how-to-use">How to use</a><span><span id="whoami"></span> · <button id="switchUser" class="linkish" type="button">Not you?</button></span></div>
  <div class="card">
    <div id="listView">
      <h1>Forms</h1>
      <p class="note" id="listNote" role="status" hidden></p>
      <div id="formList"></div>
    </div>
    <div id="formView" hidden>
      <p><button id="backToList" class="linkish" type="button">&larr; All forms</button></p>
      <h1 id="formTitle"></h1>
      <p class="intro" id="formIntro"></p>
      <p class="status" id="formStatus"></p>
      <form id="theForm" novalidate>
        <div id="fields"></div>
        <button class="btn" type="submit" id="submitBtn">Submit</button>
        <a id="practice" class="backlink" href="/?practice=test-1" hidden>Start 1B with this answer</a>
        <p class="error" id="formError" role="alert"></p>
        <p class="okmsg" id="formOk" role="status"></p>
      </form>
    </div>
  </div>
</div>`, RESPONSES_JS);
}

export function guidePage() {
  return shell('How to use Zetesis', `
  <main class="page"><div class="guide">
    <nav class="topline"><a class="backlink" href="/">&larr; Case</a><strong>Zetesis Labs</strong><a class="backlink" href="/responses">Forms</a></nav>
    <h1>How to use Zetesis</h1>
    <video playsinline controls preload="metadata" aria-label="Patty Joint practice walkthrough" src="/guide/walkthrough.mp4">
      <track kind="captions" src="/guide/captions.vtt" srclang="en" label="English" default>
    </video>
    <div class="toolbar"><span class="muted">Patty Joint example · AI-generated voice</span><a class="backlink" href="/guide/quick-start.pdf" download>One-page guide (PDF)</a></div>
    <ol>
      <li>Enter your email and class code. Read the case opening.</li>
      <li><b>1A · On your own.</b> Open Forms, write your analysis and questions, then select Submit 1A.</li>
      <li><b>1B · With Zetesis.</b> Return to the case. Send a short observation or choose Continue case. Finish &amp; summarise saves the discussion in 1B. Your 1A answer stays separate.</li>
      <li><b>After the interview.</b> Return to Forms for your group’s answers (2A), your own self-review (2B) and the optional focus group.</li>
    </ol>
    <p><span class="revision quote"><b>Your words:</b> <q>Sales fell</q></span><br>
    <span class="revision added"><b>Added:</b> <ins>Costs stayed steady. The cause of the sales decline is still open.</ins></span></p>
    <p>A <span class="revision"><del>crossed-out idea</del></span> is set aside, not disproved. <span class="revision restore"><ins>Restored</ins></span> brings it back. A <i>working hypothesis</i> still needs testing.</p>
    <p class="muted">Example adapted from NYU Stern, <i>Torch the Case</i> (2008), Patty Joint Shelton.</p>
  </div></main>`, '');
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
