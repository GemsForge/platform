// The AI Workspace dashboard's local server (dashboards/ai-workspace/serve.mjs), run with a stub gather.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDashboardServer } from '../dashboards/ai-workspace/serve.mjs';

const PAGE = new URL('../dashboards/ai-workspace/index.html', import.meta.url);

/** Starts a server whose gather is a stub script printing `out`; returns its base URL and a close function. */
async function start(out) {
  const tmp = mkdtempSync(join(tmpdir(), 'gf-dash-'));
  const stub = join(tmp, 'stub.mjs');
  writeFileSync(stub, `console.log(${JSON.stringify(typeof out === 'string' ? out : JSON.stringify(out))})`);
  const stateDir = join(tmp, 'state');
  const { server } = createDashboardServer({ stateDir, gather: [process.execPath, stub] });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${server.address().port}`, stateDir, close: () => new Promise(r => server.close(r)) };
}
const snap = (over = {}) => ({ schema: 1, updatedAt: '2026-01-02T03:04:05.000Z', platformVersion: 'v9.9.9', repos: [{ name: 'platform', prsOpened: 3 }], errors: [], ...over });

test('serves the page, then the snapshot after a refresh', async () => {
  const s = await start(snap());
  try {
    const page = await fetch(s.base + '/');
    assert.equal(page.status, 200);
    assert.match(await page.text(), /AI Workspace/);
    const before = await fetch(s.base + '/data.json');
    assert.equal(before.status, 202);
    assert.equal((await before.json()).pending, true);
    const r = await fetch(s.base + '/refresh', { method: 'POST' });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).platformVersion, 'v9.9.9');
    const after = await fetch(s.base + '/data.json');
    assert.equal(after.status, 200);
    assert.equal((await after.json()).repos[0].prsOpened, 3);
    assert.ok(existsSync(join(s.stateDir, 'snapshot.json')));
  } finally { await s.close(); }
});

test('a gather that read nothing from GitHub is an error and keeps no snapshot', async () => {
  const s = await start(snap({ platformVersion: null, repos: [{ name: 'platform', prsOpened: null }], errors: ['gh: not found'] }));
  try {
    const r = await fetch(s.base + '/refresh', { method: 'POST' });
    assert.equal(r.status, 502);
    assert.match((await r.json()).error, /gh auth status/);
    assert.equal((await fetch(s.base + '/data.json')).status, 202);
  } finally { await s.close(); }
});

test('a gather that prints no JSON is an error', async () => {
  const s = await start('not json');
  try { assert.equal((await fetch(s.base + '/refresh', { method: 'POST' })).status, 502); } finally { await s.close(); }
});

test('saves renewal dates on this computer and rejects bad input', async () => {
  const s = await start(snap());
  try {
    const post = body => fetch(s.base + '/renewals', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal((await post({ id: 'claude-max', date: '2030-01-06' })).status, 200);
    assert.equal((await post({ id: 'claude-max', date: '2030-02-06' })).status, 200);
    assert.equal((await post({ id: '../x', date: '2030-02-06' })).status, 400);
    assert.equal((await post({ id: 'claude-max', date: 'soon' })).status, 400);
    assert.deepEqual(await (await fetch(s.base + '/renewals.json')).json(), [{ id: 'claude-max', date: '2030-02-06', estimated: false }]);
  } finally { await s.close(); }
});

test('refuses another site and unknown paths', async () => {
  const s = await start(snap());
  try {
    assert.equal((await fetch(s.base + '/refresh', { method: 'POST', headers: { origin: 'https://example.com' } })).status, 403);
    assert.equal((await fetch(s.base + '/serve.mjs')).status, 404);
    assert.equal((await fetch(s.base + '/.local/renewals.json')).status, 404);
  } finally { await s.close(); }
});

test('the page keeps renewal dates out of the repository and still talks to Claude', () => {
  const html = readFileSync(PAGE, 'utf8');
  const def = html.slice(html.indexOf('const DEF=['), html.indexOf('const rows=new Map'));
  assert.ok(def.length > 50);
  assert.doesNotMatch(def, /date:'\d/);
  assert.match(html, /claude\.use\('db'\)/);
  assert.match(html, /fetch\('data\.json'/);
});

// #177: 100 pull request bodies pass Node's 1 MB default and the search fails with ENOBUFS.
test('the gather script allows large gh answers', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../dashboards/ai-workspace/gather.mjs', import.meta.url), 'utf8');
  assert.match(src, /execFileSync\('gh', args, \{[^}]*maxBuffer: 64 \* 1024 \* 1024/);
});
