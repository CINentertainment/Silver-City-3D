'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { createHash, randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const detailPin=require('./detail-pack-pin.js');

const derive = promisify(scrypt);
const route = '/silver-city/play/';
const api = route + 'api/';
const maxBytes = 1024 * 1024;
const lifetime = 14 * 24 * 60 * 60;
const usernamePattern = /^[a-z0-9_]{3,24}$/;
const digest = token => createHash('sha256').update(token).digest('hex');
const hashPassword = (password, salt) => derive(password, salt, 64, { N: 2 ** 17, r: 8, p: 1, maxmem: 160 * 1024 * 1024 });

async function readBody(req, limit) {
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > limit) throw Object.assign(new Error('Request is too large.'), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Invalid JSON.'), { status: 400 });
  }
}

function createServer({ database, origin, page, publicSignup = false }) {
  const detailPath=route+"assets/"+detailPin.file;
  const detailFile=path.join(__dirname,"web/silver-city/play/assets",detailPin.file);
  const address = new URL(origin);
  const secure = address.protocol === 'https:';
  if (!secure && !(address.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(address.hostname))) {
    throw new Error('Use an HTTPS public origin or a loopback address.');
  }
  const db = new DatabaseSync(database);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS players (
      username TEXT PRIMARY KEY, salt BLOB NOT NULL, password BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, username TEXT NOT NULL REFERENCES players(username), expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS saves (
      username TEXT PRIMARY KEY REFERENCES players(username), revision INTEGER NOT NULL, data TEXT NOT NULL
    );
  `);
  const cookieName = secure ? '__Host-silver_session' : 'silver_session';
  const cookie = (token, age) => cookieName + '=' + token + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + age +
    (secure ? '; Secure' : '');
  const attempts = new Map();
  let hashing = false;
  const dummySalt = randomBytes(16);
  const dummyHash = randomBytes(64);

  const server = http.createServer(async (req, res) => {
    const pathname = req.url?.split('?')[0];
    const send = (status, value) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff' });
      res.end(JSON.stringify(value));
    };
    try {
      if (req.method === 'GET' && pathname === route.slice(0, -1)) {
        res.writeHead(308, { Location: route }).end();
        return;
      }
      if (req.method === 'GET' && pathname === route) {
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache',
          'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin',
          'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
        }).end(page);
        return;
      }
      if (req.method === 'GET' && pathname === detailPath) {
        let bytes;
        try { bytes=fs.readFileSync(detailFile); } catch { return send(404,{error:'Detail pack unavailable.'}); }
        if(bytes.length!==detailPin.bytes||digest(bytes)!==detailPin.sha256)return send(503,{error:'Detail pack invalid.'});
        res.writeHead(200,{'Content-Type':'application/json','Content-Length':bytes.length,'Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'}).end(bytes);
        return;
      }
      if (!pathname?.startsWith(api)) return send(404, { error: 'Page not found.' });
      const endpoint = pathname.slice(api.length);
      if (req.method !== 'GET' && (req.headers.origin !== address.origin ||
          req.headers['content-type']?.split(';')[0] !== 'application/json')) {
        return send(403, { error: 'Open the game from its configured web address.' });
      }
      const raw = req.headers.cookie?.split(';').map(value => value.trim()).find(value => value.startsWith(cookieName + '='))
        ?.slice(cookieName.length + 1);
      const token = raw && /^[a-f0-9]{64}$/.test(raw) ? digest(raw) : '';
      const now = Math.floor(Date.now() / 1000);
      const player = db.prepare('SELECT username FROM sessions WHERE token = ? AND expires > ?').get(token, now)?.username;
      const getSave = username => {
        const row = db.prepare('SELECT revision, data FROM saves WHERE username = ?').get(username);
        return row ? { revision: row.revision, data: row.data } : { revision: 0, data: null };
      };
      if (endpoint === 'session' && req.method === 'GET') {
        return send(200, { player: player ?? null, signup: publicSignup, ...(player ? getSave(player) : {}) });
      }
      if (req.method === 'POST' && (endpoint === 'register' || endpoint === 'login')) {
        if (endpoint === 'register' && !publicSignup) return send(403, { error: 'New accounts are closed.' });
        const body = await readBody(req, 4096);
        const { name, password } = body ?? {};
        const username = typeof name === 'string' ? name.trim().toLowerCase() : '';
        if (!usernamePattern.test(username) || typeof password !== 'string' ||
            Buffer.byteLength(password) < 12 || Buffer.byteLength(password) > 128) {
          return send(400, { error: 'Use a 3–24 character username and a password of 12–128 bytes.' });
        }
        for (const [key, attempt] of attempts) if (now >= attempt.until) attempts.delete(key);
        const key = req.socket.remoteAddress ?? 'unknown';
        const rate = attempts.get(key) ?? { count: 0, until: now + 300 };
        if (rate.count >= 25 || hashing) return send(429, { error: 'Try again shortly.' });
        attempts.set(key, rate);
        rate.count++;
        const existing = db.prepare('SELECT salt, password FROM players WHERE username = ?').get(username);
        hashing = true;
        try {
          if (endpoint === 'login') {
            const actual = await hashPassword(password, existing?.salt ?? dummySalt);
            if (!timingSafeEqual(actual, existing?.password ?? dummyHash) || !existing) {
              return send(401, { error: 'Username or password is incorrect.' });
            }
          } else {
            if (existing) return send(409, { error: 'That username is taken.' });
            const salt = randomBytes(16);
            const hash = await hashPassword(password, salt);
            db.prepare('INSERT INTO players VALUES (?, ?, ?)').run(username, salt, hash);
          }
        } finally {
          hashing = false;
        }
        db.prepare('DELETE FROM sessions WHERE expires <= ? OR token = ?').run(now, token);
        const session = randomBytes(32).toString('hex');
        db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(session), username, now + lifetime);
        res.setHeader('Set-Cookie', cookie(session, lifetime));
        return send(200, { player: username, signup: publicSignup, ...getSave(username) });
      }
      if (endpoint === 'logout' && req.method === 'POST') {
        db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
        res.setHeader('Set-Cookie', cookie('', 0));
        return send(200, {});
      }
      if (!player) return send(401, { error: 'Sign in again to sync this save.' });
      if (endpoint === 'save' && req.method === 'PUT') {
        const body = await readBody(req, 2 * maxBytes + 8192);
        const { username, revision, data } = body ?? {};
        if (username !== player) return send(403, { error: 'This browser tab is linked to a different account.' });
        if (!Number.isSafeInteger(revision) || revision < 0 || typeof data !== 'string' ||
            Buffer.byteLength(data) > maxBytes) return send(400, { error: 'Invalid save payload.' });
        let progress;
        try { progress = JSON.parse(data); } catch { return send(400, { error: 'Invalid save payload.' }); }
        if (!progress?.units || !progress?.supports || !Array.isArray(progress.stock)) {
          return send(400, { error: 'Invalid Silver City save.' });
        }
        // The existing row is updated only at the exact revision the browser saw.
        const result = revision === 0 ?
          db.prepare('INSERT OR IGNORE INTO saves VALUES (?, 1, ?)').run(player, data) :
          db.prepare('UPDATE saves SET data = ?, revision = revision + 1 WHERE username = ? AND revision = ?')
            .run(data, player, revision);
        return result.changes ? send(200, { revision: revision + 1 }) :
          send(409, { error: 'A different device changed this save.', ...getSave(player) });
      }
      return send(404, { error: 'Page not found.' });
    } catch (error) {
      if (!res.destroyed) send(error.status ?? 500, { error: error.status ? error.message : 'Cloud saves are temporarily unavailable.' });
    }
  });
  server.on('close', () => db.close());
  return server;
}

if (require.main === module) {
  const port = Number(process.env.SILVER_PORT ?? 8000);
  const origin = process.env.SILVER_ORIGIN ?? 'http://127.0.0.1:' + port;
  const directory = path.resolve(process.env.SILVER_DATA_DIR ?? 'silver-city-data');
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const server = createServer({
    database: path.join(directory, 'accounts.sqlite'), origin,
    publicSignup: process.env.SILVER_SIGNUPS === '1',
    page: fs.readFileSync(path.join(__dirname, 'web', 'silver-city', 'play', 'index.html'))
  });
  server.listen(port, '127.0.0.1', () => console.log('Silver City listening at http://127.0.0.1:' + port + route));
}

module.exports = { createServer };
