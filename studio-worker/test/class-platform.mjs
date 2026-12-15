import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';

const root = process.cwd();
const require = createRequire(join(root, 'package.json'));
const { build } = require('esbuild');
const { Miniflare } = require('miniflare');
const built = await build({
  entryPoints: [join(root, 'src/platform.js')],
  format: 'esm',
  bundle: true,
  loader: { '.mp4': 'binary', '.pdf': 'binary', '.vtt': 'text' },
  write: false,
});
const runtime = new Miniflare({
  modules: [{ type: 'ESModule', path: 'platform.mjs', contents: built.outputFiles[0].text }],
  compatibilityDate: '2026-01-01',
  d1Databases: { STUDIO_DB: 'local-class-test' },
  bindings: {
    AGENT_API_MODE: 'fixture',
    PLATFORM_CLASS_CODE: 'local-class',
    PLATFORM_ADMIN_KEY: 'local-admin',
  },
});
const base = 'http://localhost';
const request = (path, { method = 'GET', body, cookie, origin = base } = {}) =>
  runtime.dispatchFetch(new URL(path, origin).href, {
    method,
    redirect: 'manual',
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { 'Content-Type': 'application/json', Origin: origin } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
async function json(path, status, options) {
  const response = await request(path, options);
  assert.equal(response.status, status, path);
  return response.json();
}
async function signIn(path, body) {
  const response = await request(path, { method: 'POST', body });
  assert.equal(response.status, 200, path);
  const cookie = response.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly; Secure/);
  return cookie.split(';')[0];
}

try {
  const db = await runtime.getD1Database('STUDIO_DB');
  const migrationsDir = join(root, 'migrations');
  const names = (await readdir(migrationsDir)).filter(name => name.endsWith('.sql')).sort();
  async function migrate(name) {
    const sql = await readFile(join(migrationsDir, name), 'utf8');
    const statements = sql.replace(/^\s*--.*$/gm, '').split(';').map(text => text.trim()).filter(Boolean);
    await db.batch(statements.map(statement => db.prepare(statement)));
  }
  const schema = async () => (await db.prepare(
    "SELECT name, sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY name"
  ).all()).results;
  for (const name of names.slice(0, -1)) await migrate(name);
  const legacy = await schema();
  await migrate(names.at(-1));
  const migrated = await schema();
  const legacyNames = new Set(legacy.map(row => row.name));
  assert.deepEqual(migrated.filter(row => legacyNames.has(row.name)), legacy);
  await migrate(names.at(-1));
  assert.deepEqual(await schema(), migrated);
  console.log('PASS migration 0009 leaves legacy schema intact and can be reapplied');

  assert.deepEqual(await json('/healthz', 200), { ok: true });
  for (const [origin, path, target] of [
    ['https://zetesislabs.com', '/studio', 'https://platform.zetesislabs.com/'],
    ['https://zetesislabs.com', '/decision-engineering/module-2', 'https://platform.zetesislabs.com/'],
    ['https://instructor.platform.zetesislabs.com', '/', 'https://platform.zetesislabs.com/admin'],
    [base, '/test-1', base + '/responses/test-1'],
  ]) {
    const response = await request(path, { origin });
    assert.equal(response.status, 302, path);
    assert.equal(response.headers.get('location'), target);
  }
  await json('/api/studio/me', 410, { origin: 'https://zetesislabs.com' });
  for (const path of ['/', '/admin', '/responses', '/responses/test-1','/responses/test-1b','/how-to-use']) {
    const page = await request(path);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.ok(!html.includes('\u2014'), path);
    for (const [, script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(script);
  }
  console.log('PASS route contract and browser script syntax');
  const chatHTML = await (await request('/')).text();
  const script = chatHTML.match(/<script>([\s\S]*?)<\/script>/)[1];
  const render = new Function(script.slice(script.indexOf('function escHtml('),script.indexOf('function el('))
    + script.slice(script.indexOf('function renderMarkdown(')) + '\nreturn renderMarkdown;')();
  const sources = { student: 'store growth', earlier: ['store growth'], omitted: ['franchise count'] };
  const edits = render('Your words: growth\nAdded: sales <img src=x>\nSet aside: store growth\nRestored: franchise count\nWorking hypothesis: test costs\nMoved first: sales', sources);
  for (const tag of ['<q>growth</q>', '<ins>sales &lt;img', '<del>store growth</del>', '<ins>franchise count</ins>', 'revision hypothesis', 'revision moved']) assert.ok(edits.includes(tag),tag);
  assert.doesNotMatch(render('Your words: grow\nYour words: invented\nSet aside: invented\nRestored: invented',sources),/Your words|<del>|<ins>/);
  assert.doesNotMatch(render('Your words: growth',{...sources,student:''}),/Your words/);
  console.log('PASS review labels, quote provenance, restored wording and escaping');
  const probe=await runtime.dispatchFetch(base+'/guide/walkthrough.mp4',{headers:{Range:'bytes=0-1'}});
  assert.equal(probe.status,206);
  assert.equal((await probe.arrayBuffer()).byteLength,2);
  assert.match(await (await request('/guide/captions.vtt')).text(),/^WEBVTT/);
  assert.equal((await request('/guide/quick-start.pdf')).headers.get('Content-Type'),'application/pdf');

  const identity = { name: 'Offline Test', email: 'offline@example.test', code: 'local-class' };
  await json('/api/forms', 401);
  await json('/api/admin/summary', 401);
  const studentCookie = await signIn('/api/join', identity);
  const adminCookie = await signIn('/api/admin/login', { key: 'local-admin' });
  const student = { cookie: studentCookie };
  const admin = { cookie: adminCookie };
  const allAccess = await json('/api/admin/access', 200, admin);
  assert.equal(allAccess.forms.length, 5);
  assert.ok(allAccess.forms.every(form => !form.open));
  assert.deepEqual((await json('/api/forms', 200, student)).forms, []);
  const chat = await request('/api/chat', { ...student, method: 'POST', body: { message: 'Where would you start?' } });
  assert.equal(chat.status, 200);
  assert.match(chat.headers.get('content-type'), /text\/event-stream/);
  const events = (await chat.text()).split('\n\n').filter(Boolean).map(line => JSON.parse(line.slice(6)));
  assert.equal(events[0].type, 'start');
  assert.ok(events.filter(event => event.type === 'delta').length > 1);
  assert.equal(events.at(-1).type, 'done');
  const conversationId = events[0].conversationId;
  console.log('PASS student join, admin sign-in, initial closure, and zero-cost fixture streaming');

  async function access(slug, body) {
    return json('/api/admin/access/' + slug, 200, { ...admin, method: 'PUT', body });
  }
  async function submit(answers, status) {
    return json('/api/forms/test-1', status, { ...student, method: 'POST', body: { answers } });
  }
  assert.equal((await access('test-1', { action: 'open' })).open, true);
  const openForms = (await json('/api/forms', 200, student)).forms;
  assert.equal(openForms.length, 1);
  assert.equal(openForms[0].response, null);
  assert.equal((await submit('First submission', 201)).response.revision, 1);
  assert.equal((await submit('Revised submission', 200)).response.revision, 2);
  const current = await json('/api/admin/forms/test-1', 200, admin);
  assert.equal(current.responses.length, 1);
  assert.equal(current.responses[0].revision, 2);
  assert.equal(current.responses[0].answers.answers, 'Revised submission');
  const csv = await request('/api/admin/forms/test-1.csv', admin);
  const revisions = await request('/api/admin/forms/test-1/revisions.csv', admin);
  assert.equal(csv.status, 200);
  assert.equal(revisions.status, 200);
  assert.match(csv.headers.get('content-disposition'), /^attachment;/);
  assert.match(revisions.headers.get('content-disposition'), /^attachment;/);
  const currentCsv = await csv.text();
  const revisionsCsv = await revisions.text();
  assert.doesNotMatch(currentCsv, /First submission/);
  assert.match(currentCsv, /Revised submission/);
  assert.match(revisionsCsv, /First submission/);
  assert.match(revisionsCsv, /Revised submission/);
  console.log('PASS Test 1 response creation, edits and current/revision CSVs');

  const secondCookie = await signIn('/api/join', { ...identity, email: identity.email.toUpperCase() });
  assert.notEqual(secondCookie, studentCookie);
  const returned = { cookie: secondCookie };
  assert.equal((await json('/api/forms/test-1', 200, returned)).response.revision, 2);
  assert.equal((await json('/api/conversations/' + conversationId, 200, returned)).messages.length, 2);
  await access('test-1', { action: 'close' });
  assert.deepEqual((await json('/api/forms', 200, student)).forms, []);
  await json('/api/forms/test-1', 403, student);
  assert.deepEqual(await submit('Too late', 403), { error: 'This form has closed.' });
  await access('self-review', { action: 'set', opensAt: new Date(Date.now() + 1000).toISOString() });
  assert.deepEqual((await json('/api/forms', 200, student)).forms, []);
  await setTimeout(1100);
  assert.deepEqual((await json('/api/forms', 200, student)).forms.map(form => form.slug), ['self-review']);
  const exported = await json('/api/admin/chats.json', 200, admin);
  assert.equal(exported.messages.length, 2);
  assert.equal(exported.messages.find(message => message.role === 'assistant').model, 'fixture');
  assert.equal((await json('/api/admin/summary', 200, admin)).costUsd, 0);
  const prompt = await json('/api/admin/system-prompt', 200, admin);
  assert.equal(prompt.isDefault, true);
  const revisedPrompt = prompt.prompt + '\nMock prompt edit.';
  await json('/api/admin/system-prompt', 200, { ...admin, method: 'PUT', body: { prompt: revisedPrompt } });
  assert.equal((await json('/api/admin/system-prompt', 200, admin)).prompt, revisedPrompt);
  console.log('PASS second-session persistence, stale submission rejection, automatic opening and admin exports');
  const solo = {cookie: await signIn('/api/join',{email:'other@example.test',code:'local-class'})};
  const doChat = async (body,who=solo)=>{
    const res=await request('/api/chat',{...who,method:'POST',body});
    assert.equal(res.status,200);
    const parts=(await res.text()).trim().split('\n\n').map(x=>JSON.parse(x.slice(6)));
    assert.equal(parts.at(-1).type,'done');
    return parts[0].conversationId;
  };
  const id=await doChat({action:'start'});
  await json('/api/chat',409,{...solo,method:'POST',body:{action:'start'}});
  const readChat=()=>json('/api/conversations/'+id,200,solo);
  assert.deepEqual((await readChat()).messages.map(m=>m.role),['assistant']);
  const finish=(who,cid,status)=>json('/api/forms/test-1b/summarise',status,{...who,method:'POST',body:{conversationId:cid}});
  await finish(solo,id,403);
  for(const f of allAccess.forms) await access(f.slug,{action:'open'});
  assert.equal((await json('/api/forms',200,solo)).forms.length,5);
  await json('/api/forms/test-1b',405,{...solo,method:'POST',body:{summary:'forged'}});
  await finish(student,id,404);
  await finish(solo,id,400);
  await doChat({action:'advance',conversationId:id});
  assert.deepEqual((await readChat()).messages.map(m=>m.role),['assistant','assistant']);
  const first=await finish(solo,id,201);
  assert.deepEqual((await readChat()).messages.map(m=>m.status),['ok','ok']);
  assert(!first.response.answers.answers && first.response.answers.summary);
  await finish(solo,id,200);
  const fromForm=await json('/api/forms/test-1',201,{...solo,method:'POST',body:{answers:'Own answer',questions:'Own question',summary:'Forged'}});
  assert.equal(fromForm.response.revision,1);
  assert(!fromForm.response.answers.summary);
  await access('test-1',{action:'close'});
  await doChat({message:'demand',conversationId:id});
  const refreshed=await finish(solo,id,200);
  assert(!refreshed.response.answers.answers);
  assert.equal(refreshed.response.revision,2);
  const both=await finish(student,conversationId,201);
  assert(!both.response.answers.answers);
  assert(both.response.answers.summary);
  await access('test-1',{action:'open'});
  const untouched=(await json('/api/forms/test-1',200,solo)).response;
  assert.equal(untouched.answers.questions,'Own question');
  assert.equal(untouched.revision,1);
  const report=await (await request('/api/admin/forms/test-1.csv',admin)).text();
  assert.doesNotMatch(report,/summary/);
  assert.match(report,/Own answer/);
  const assisted=await (await request('/api/admin/forms/test-1b.csv',admin)).text();
  assert.match(assisted,/local test reply/);
  assert.doesNotMatch(assisted,/Own answer/);
  console.log('PASS five forms, automatic opening, no synthetic student turns, ownership, separate 1A and 1B access, revisions and CSV');
} finally {
  await runtime.dispose();
}
