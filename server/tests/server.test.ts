/**
 * The server process, `server/src/index.ts`, started for real (TECH_SPEC 6.2; decisions D-221 to D-227):
 * `tsx server/src/index.ts`, as `npm start` runs it, against TEST_DATABASE_URL, on a free port, with a
 * small built client in a temporary folder (STATIC_DIR).
 *
 * Checked: migrate and seed an empty database; deal notifications generated at start-up; the scheduler
 * syncing (and notifying) on its own; the client and its SPA fallback; the JSON 404 for /api; a clean
 * exit on SIGTERM and on SIGINT; a second start on a seeded database; failures before listening exit 1.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import type { Pool } from 'pg';
import { testPassword, testSecret } from '../../tests/fixtures/credentials';
import { count, testDatabaseUrl, testPool } from './helpers/db';

jest.setTimeout(180000);

const ROOT = path.resolve(__dirname, '../..');
/** Random per run (D-282): the server's token secret and the seeded demo users' password. */
const SERVER_SECRET = testSecret();
const DEMO_PASSWORD = testPassword();
const TSX = path.join(ROOT, 'node_modules/.bin/tsx');

let pool: Pool;
let client: string; // a tiny built client: index.html and one hashed asset
beforeAll(() => {
  pool = testPool();
  client = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-client-'));
  fs.writeFileSync(path.join(client, 'index.html'), '<!doctype html><html><body><div id="root"></div><script src="/assets/app-abc123.js"></script></body></html>');
  fs.mkdirSync(path.join(client, 'assets'));
  fs.writeFileSync(path.join(client, 'assets', 'app-abc123.js'), 'console.log("app");');
});
afterAll(async () => {
  fs.rmSync(client, { recursive: true, force: true });
  await pool.end();
});

/** Drops everything: the database is empty, not even migrated. */
async function emptyDatabase() {
  testDatabaseUrl(); // refuses a database whose name lacks "test" (D-90)
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
}

async function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const probe = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

interface Started {
  child: ChildProcess;
  port: number;
  url: string;
  /** Everything the process wrote on stderr so far (its readable log). */
  log: () => string;
  exit: Promise<number | null>;
}

/**
 * Every process started. After each test, any still running is killed and waited for: a test that fails
 * before stopping its server must not leave a process whose open pipes keep Jest from exiting.
 */
const started: ChildProcess[] = [];
afterEach(async () => {
  for (const child of started.splice(0)) await killGroup(child);
});

/**
 * Kills the server's whole process group: `tsx` runs the server in a child node process, so killing
 * `tsx` alone would leave that process running with the pipes open.
 */
async function killGroup(child: ChildProcess): Promise<void> {
  if (child.pid === undefined) return;
  const running = child.exitCode === null && child.signalCode === null;
  const gone = running ? new Promise((resolve) => child.once('exit', resolve)) : Promise.resolve();
  try {
    // Even when the leader has exited: a process it left behind (an orphaned server under a dead npm)
    // is still in the group, and would keep the pipes, and so Jest, open.
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    // no process left in the group
  }
  await gone;
}

/** Starts the server; resolves once it logged `listening` (or rejects with its output if it exits first). */
async function startServer(env: Record<string, string> = {}, options: { perTest: boolean } = { perTest: true }): Promise<Started> {
  const port = Number(env.PORT ?? (await freePort()));
  const child = spawn(TSX, ['server/src/index.ts'], {
    cwd: ROOT,
    env: {
      ...process.env, DATABASE_URL: testDatabaseUrl(), PORT: String(port), STATIC_DIR: client, JWT_SECRET: SERVER_SECRET, DEMO_PASSWORD,
      PRICE_SYNC_INTERVAL_MINUTES: '0', LOG_LEVEL: 'info', LOG_DIR: '', LOG_CONSOLE: 'true', ...env,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true, // its own process group, so that killGroup reaches the server under tsx
  });
  if (options.perTest) started.push(child);
  let output = '';
  child.stdout?.on('data', (chunk) => (output += chunk));
  child.stderr?.on('data', (chunk) => (output += chunk));
  const exit = new Promise<number | null>((resolve) => child.on('exit', (code) => resolve(code)));
  await new Promise<void>((resolve, reject) => {
    const timer = setInterval(() => {
      if (output.includes('server_listening') || /listening on http/.test(output)) {
        clearInterval(timer);
        resolve();
      }
    }, 100);
    void exit.then((code) => {
      clearInterval(timer);
      reject(new Error(`the server exited with ${code} before listening:\n${output}`));
    });
  });
  return { child, port, url: `http://127.0.0.1:${port}`, log: () => output, exit };
}

async function stop(server: Started, signal: NodeJS.Signals = 'SIGTERM'): Promise<number | null> {
  server.child.kill(signal);
  return Promise.race([server.exit, new Promise<number | null>((_, reject) => setTimeout(() => reject(new Error(`no exit after ${signal}:\n${server.log()}`)), 15000))]);
}

describe('the first start on an empty database, then the real requests', () => {
  let server: Started;
  beforeAll(async () => {
    await emptyDatabase();
    server = await startServer({}, { perTest: false }); // shared by this group's tests
  });
  afterAll(async () => {
    if (server) await killGroup(server.child); // only does something when a test failed before the SIGTERM test
  });

  it('migrated and seeded the empty database, then generated the deal notifications once', async () => {
    expect(server.log()).toMatch(/database ready: 1 migration\(s\) applied, empty database seeded/);
    expect([await count(pool, 'chains'), await count(pool, 'stores'), await count(pool, 'products'), await count(pool, 'price_history'), await count(pool, 'users')]).toEqual([8, 8, 40, 1136, 2]);
    expect(await count(pool, 'notifications')).toBe(9); // the demo user's 9 deals (M38)
    expect(server.log()).toMatch(/deal notifications: 9 new of 9 deal\(s\) for 2 user\(s\)/);
    expect(server.log()).toMatch(/listening on http:\/\/localhost:\d+ \(API and web client\)/);
    expect(server.log()).toMatch(/scheduler_disabled|scheduler disabled/); // PRICE_SYNC_INTERVAL_MINUTES=0 here
  });

  it('the health check, and a login as the demo user', async () => {
    const health = await fetch(`${server.url}/api/health`);
    expect([health.status, await health.json()]).toEqual([200, { ok: true }]);
    const login = await fetch(`${server.url}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'demo@grocerysave.test', password: DEMO_PASSWORD }) });
    const body = (await login.json()) as { token: unknown; user: { email: string } };
    expect([login.status, body.user.email, typeof body.token]).toEqual([200, 'demo@grocerysave.test', 'string']);
  });

  it('/ and client routes get index.html (no-cache); assets are served, cached for a year; a missing asset is 404', async () => {
    for (const route of ['/', '/compare', '/lists/3f0c6a9e-2b1d-4c8e-9a7f-1e2d3c4b5a69', '/settings']) {
      const res = await fetch(`${server.url}${route}`);
      expect([route, res.status, res.headers.get('content-type'), res.headers.get('cache-control'), await res.text()]).toEqual([
        route, 200, 'text/html; charset=UTF-8', 'no-cache', fs.readFileSync(path.join(client, 'index.html'), 'utf8'),
      ]);
    }
    const asset = await fetch(`${server.url}/assets/app-abc123.js`);
    expect([asset.status, asset.headers.get('cache-control'), await asset.text()]).toEqual([200, 'public, max-age=31536000, immutable', 'console.log("app");']);
    expect((await fetch(`${server.url}/assets/missing.js`)).status).toBe(404);
    expect((await fetch(`${server.url}/compare`, { method: 'POST' })).status).toBe(404); // the fallback is for GET only
  });

  it('an unknown /api path is the JSON 404, not the page', async () => {
    for (const route of ['/api/nope', '/api', '/api/lists/x/typo']) {
      const res = await fetch(`${server.url}${route}`);
      expect([route, res.status, res.headers.get('content-type'), await res.json()]).toEqual([route, 404, 'application/json; charset=utf-8', { error: `Not found: GET ${route}` }]);
    }
  });

  it('exits with 0 on SIGTERM, after closing the server, the scheduler and the pool', async () => {
    expect(await stop(server, 'SIGTERM')).toBe(0);
    expect(server.log()).toMatch(/SIGTERM received: closing/);
    expect(server.log()).toMatch(/closed: HTTP server, scheduler, database pool/);
    await expect(fetch(`${server.url}/api/health`)).rejects.toThrow();
  });
});

describe('later starts', () => {
  it('on a seeded database: no migration, no seed; notifications not repeated; SIGINT exits 0 too', async () => {
    const before = await count(pool, 'notifications');
    const server = await startServer();
    expect(server.log()).toMatch(/database ready: 0 migration\(s\) applied, already seeded/);
    expect(server.log()).toMatch(/deal notifications: 0 new of 9/);
    expect(await count(pool, 'notifications')).toBe(before);
    expect(await stop(server, 'SIGINT')).toBe(0);
  });

  it('the scheduler syncs on its own and notifies after each sync (an interval of about a second)', async () => {
    const runsBefore = await count(pool, 'sync_runs');
    const server = await startServer({ PRICE_SYNC_INTERVAL_MINUTES: '0.02' }); // 1.2 s
    await new Promise((resolve) => setTimeout(resolve, 4000));
    expect(await count(pool, 'sync_runs')).toBeGreaterThanOrEqual(runsBefore + 8);
    expect(server.log()).toMatch(/scheduled_sync_completed|scheduled sync/);
    expect(server.log()).toMatch(/after_sync_completed|after-sync callback/);
    expect(await stop(server)).toBe(0);
  });

  it('without a built client: the API only; / is a 404', async () => {
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-noclient-'));
    try {
      const server = await startServer({ STATIC_DIR: empty });
      expect(server.log()).toMatch(/API only: no built client/);
      expect((await fetch(`${server.url}/`)).status).toBe(404);
      expect((await fetch(`${server.url}/api/health`)).status).toBe(200);
      expect(await stop(server)).toBe(0);
    } finally {
      fs.rmSync(empty, { recursive: true, force: true });
    }
  });

  it('`npm start` itself: SIGTERM sent to npm reaches the server (the script execs tsx, D-226); npm exits 0, nothing is left', async () => {
    const port = await freePort();
    const child = spawn('npm', ['start'], {
      cwd: ROOT,
      env: { ...process.env, DATABASE_URL: testDatabaseUrl(), PORT: String(port), STATIC_DIR: client, JWT_SECRET: SERVER_SECRET, DEMO_PASSWORD, PRICE_SYNC_INTERVAL_MINUTES: '0', LOG_LEVEL: 'info', LOG_DIR: '', LOG_CONSOLE: 'true' },
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: true,
    });
    started.push(child);
    let output = '';
    child.stdout?.on('data', (chunk) => (output += chunk));
    child.stderr?.on('data', (chunk) => (output += chunk));
    const exit = new Promise<number | null>((resolve) => child.on('exit', (code) => resolve(code)));
    for (let i = 0; i < 120 && !output.includes('server_listening'); i += 1) await new Promise((resolve) => setTimeout(resolve, 250));
    expect((await fetch(`http://127.0.0.1:${port}/api/health`)).status).toBe(200);
    child.kill('SIGTERM'); // to npm only, as a container runtime or a service manager would
    expect(await exit).toBe(0);
    for (let i = 0; i < 40 && !output.includes('shutdown_completed'); i += 1) await new Promise((resolve) => setTimeout(resolve, 100));
    expect(output).toMatch(/shutdown_completed/);
    await expect(fetch(`http://127.0.0.1:${port}/api/health`)).rejects.toThrow();
  });

  it('a database it cannot reach: logged, exit 1', async () => {
    await expect(startServer({ DATABASE_URL: 'postgres://127.0.0.1:1/grocerysave_test' })).rejects.toThrow(/exited with 1 before listening[\s\S]*could not start/);
  });

  it('without JWT_SECRET: says so on stderr and exits 1 before connecting (no built-in secret, D-280)', async () => {
    await expect(startServer({ JWT_SECRET: '', LOG_CONSOLE: 'false' })).rejects.toThrow(
      /exited with 1 before listening[\s\S]*The server cannot start: JWT_SECRET is not set\. Copy \.env\.example to \.env/,
    );
  });

  it('without DATABASE_URL and JWT_SECRET: names both, exit 1 (no built-in database URL, D-280)', async () => {
    await expect(startServer({ DATABASE_URL: ' ', JWT_SECRET: '' })).rejects.toThrow(/exited with 1 before listening[\s\S]*DATABASE_URL and JWT_SECRET are not set/);
  });

  it('a port already in use: logged, exit 1', async () => {
    const blocker = net.createServer().listen(0);
    await new Promise((resolve) => blocker.once('listening', resolve));
    try {
      const { port } = blocker.address() as net.AddressInfo;
      await expect(startServer({ PORT: String(port) })).rejects.toThrow(/exited with 1 before listening[\s\S]*EADDRINUSE/);
    } finally {
      blocker.close();
    }
  });
});
