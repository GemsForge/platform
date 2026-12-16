#!/usr/bin/env node
/**
 * Serves the "AI Workspace Jobs and Roles" dashboard on this computer with live numbers,
 * for tools that can't reach Claude's artifact storage (Codex, a plain browser).
 *
 * Usage: node dashboards/ai-workspace/serve.mjs [--port 4173] [--every 240] [--no-open-gather]
 *   --port   port on 127.0.0.1 (default 4173)
 *   --every  minutes between automatic gathers while running; 0 turns them off (default 240)
 *
 * Routes (same origin only, 127.0.0.1 only):
 *   GET  /               the page (index.html)
 *   GET  /data.json      latest snapshot; 202 {"pending":true} while the first gather runs
 *   POST /refresh        run gather.mjs now, answer with the new snapshot
 *   GET  /renewals.json  renewal dates saved on this computer
 *   POST /renewals       save one date: {"id":"claude-max","date":"2027-01-06"}
 *
 * State lives in .local/ next to this file (untracked): snapshot.json and renewals.json.
 * No dependencies. The gather needs the `gh` CLI signed in.
 */
import http from 'node:http';
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, realpathSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const GH_HELP = 'GitHub could not be read. In a terminal, check that `gh auth status` shows you signed in, then press Refresh now again.';

/** A snapshot the page will accept: schema 1, a timestamp and a repos array. */
const valid = v => v && v.schema === 1 && typeof v.updatedAt === 'string' && Array.isArray(v.repos);
/** True when the gather ran but GitHub answered nothing (no `gh`, signed out, offline). */
const empty = v => v.platformVersion == null && v.repos.every(r => r.prsOpened == null);

function readJson(path, fallback) {
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return fallback; }
}

/**
 * Builds the dashboard server without starting it.
 * @param {object} [o]
 * @param {string} [o.dir]       folder holding index.html (default: this folder)
 * @param {string} [o.stateDir]  folder for snapshot.json and renewals.json (default: <dir>/.local)
 * @param {string[]} [o.gather]  command that prints one snapshot as JSON (default: node gather.mjs)
 * @param {number} [o.timeoutMs] longest a gather may run (default 5 minutes)
 * @returns {{server: http.Server, refresh: () => Promise<object>}}
 */
export function createDashboardServer({ dir = HERE, stateDir = join(dir, '.local'), gather = [process.execPath, join(HERE, 'gather.mjs')], timeoutMs = 3e5 } = {}) {
  const snapPath = join(stateDir, 'snapshot.json'), renPath = join(stateDir, 'renewals.json');
  mkdirSync(stateDir, { recursive: true });
  let snapshot = readJson(snapPath, null);
  if (!valid(snapshot)) snapshot = null;
  let running = null;

  /** Runs the gather once; concurrent callers share the same run. Rejects with a message fit for the page. */
  function refresh() {
    running ??= new Promise((resolve, reject) => {
      execFile(gather[0], gather.slice(1), { timeout: timeoutMs, maxBuffer: 8 << 20 }, (err, stdout) => {
        let v = null;
        try { v = JSON.parse(stdout); } catch { /* not JSON: handled below */ }
        if (!valid(v)) return reject(new Error(err?.killed ? 'The gather took too long and was stopped. Try again in a minute.' : 'The gather did not finish. Look at the terminal where the dashboard is running.'));
        if (empty(v)) return reject(new Error(GH_HELP));
        snapshot = v;
        writeFileSync(snapPath, JSON.stringify(v));
        resolve(v);
      });
    }).finally(() => { running = null; });
    return running;
  }

  const send = (res, code, body, type = 'application/json; charset=utf-8') => {
    res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    res.end(typeof body === 'string' ? body : JSON.stringify(body));
  };

  const server = http.createServer((req, res) => {
    // Local only: refuse another site's page (Origin) and DNS rebinding (Host).
    const host = String(req.headers.host || '');
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return send(res, 403, { error: 'Local use only.' });
    const origin = req.headers.origin;
    if (origin && origin !== `http://${host}`) return send(res, 403, { error: 'Local use only.' });
    const path = new URL(req.url, 'http://x').pathname;

    if (req.method === 'GET' && (path === '/' || path === '/index.html')) {
      try { return send(res, 200, readFileSync(join(dir, 'index.html'), 'utf8'), 'text/html; charset=utf-8'); }
      catch { return send(res, 500, { error: 'index.html is missing.' }); }
    }
    if (req.method === 'GET' && path === '/favicon.ico') { res.writeHead(204); return res.end(); }
    if (req.method === 'GET' && path === '/data.json') {
      if (snapshot) return send(res, 200, snapshot);
      return send(res, 202, { pending: true, gathering: Boolean(running) });
    }
    if (req.method === 'GET' && path === '/renewals.json') return send(res, 200, readJson(renPath, []));
    if (req.method === 'POST' && path === '/refresh') {
      return void refresh().then(v => send(res, 200, v), e => send(res, 502, { error: e.message }));
    }
    if (req.method === 'POST' && path === '/renewals') {
      let raw = '';
      req.on('data', c => { raw += c; if (raw.length > 2048) req.destroy(); });
      req.on('end', () => {
        let b = null;
        try { b = JSON.parse(raw); } catch { /* handled below */ }
        if (!b || !/^[a-z0-9-]{1,40}$/.test(b.id || '') || !/^\d{4}-\d{2}-\d{2}$/.test(b.date || '')) return send(res, 400, { error: 'Send an id and a date as YYYY-MM-DD.' });
        const rows = readJson(renPath, []).filter(r => r && r.id !== b.id);
        rows.push({ id: b.id, date: b.date, estimated: false });
        writeFileSync(renPath, JSON.stringify(rows));
        send(res, 200, { ok: true });
      });
      return;
    }
    send(res, 404, { error: 'Not found.' });
  });

  return { server, refresh };
}

/** Run as a program (realpath: /var is a symlink on macOS, so compare resolved paths). */
const isMain = process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (isMain) {
  const arg = (name, d) => { const i = process.argv.indexOf(name); return i > 0 ? Number(process.argv[i + 1]) : d; };
  const port = arg('--port', 4173), every = arg('--every', 240);
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !(every >= 0)) { console.error('Use --port <1-65535> and --every <minutes, 0 for off>.'); process.exit(2); }
  const { server, refresh } = createDashboardServer();
  const run = why => { console.log(`[${new Date().toLocaleTimeString()}] Gathering numbers from GitHub (${why}, about 2 minutes)…`); refresh().then(v => console.log(`[${new Date().toLocaleTimeString()}] Done.${v.errors?.length ? ' Could not read: ' + v.errors.join(' | ') : ''}`), e => console.error(e.message)); };
  server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is in use. Try: node dashboards/ai-workspace/serve.mjs --port ${port + 1}` : e.message); process.exit(1); });
  server.listen(port, '127.0.0.1', () => {
    console.log(`AI Workspace dashboard: http://127.0.0.1:${port}  (Ctrl+C stops it)`);
    run('start');
    if (every > 0) setInterval(() => run('scheduled'), every * 6e4).unref?.();
  });
}
