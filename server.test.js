'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createServer } = require('./server');
const E = require('./engine');

test('Account sessions isolate checkpoints and reject stale device writes', async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'silver-city-test-'));
  const database = path.join(directory, 'test.sqlite');
  const origin = 'http://127.0.0.1';
  const startServer = async () => {
    const server = createServer({ database, origin, page: '<title>Silver City</title>', publicSignup: true });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    return server;
  };
  let server = await startServer();
  const request = async (endpoint, method = 'GET', data, cookie, requestOrigin = origin) => {
    const response = await fetch(origin + ':' + server.address().port + '/silver-city/play/api/' + endpoint, {
      method,
      headers: { Origin: requestOrigin, ...(cookie ? { Cookie: cookie } : {}),
        ...(data ? { 'Content-Type': 'application/json' } : {}) },
      body: data ? JSON.stringify(data) : undefined
    });
    return { status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  };
  try {
    const credentials = { name: 'rook', password: 'very long test password' };
    const first = await request('register', 'POST', credentials);
    assert.equal(first.status, 200);
    const profile = E.newProfile();
    const battle = E.start(profile);
    const suspended = JSON.stringify({ ...profile, suspended: { version: 1, battle } });
    assert.equal((await request('save', 'PUT', { username: 'rook', revision: 0, data: suspended })).status, 401);
    assert.equal((await request('save', 'PUT', { username: 'rook', revision: 0, data: suspended },
      first.cookie, 'https://elsewhere.example')).status, 403);
    assert.deepEqual((await request('save', 'PUT', { username: 'rook', revision: 0, data: suspended },
      first.cookie)).data, { revision: 1 });

    const second = await request('login', 'POST', credentials);
    assert.equal(second.data.revision, 1);
    assert.equal(JSON.parse(second.data.data).suspended.battle.order[0], battle.order[0]);
    const save = (cookie, revision, credits) => request('save', 'PUT', {
      username: 'rook', revision, data: JSON.stringify({ ...profile, credits })
    }, cookie);
    const results = await Promise.all([save(first.cookie, 1, 201), save(second.cookie, 1, 202)]);
    assert.deepEqual(results.map(result => result.status).sort(), [200, 409]);
    const conflict = results.find(result => result.status === 409);
    assert.equal(conflict.data.revision, 2);
    assert.deepEqual((await save(second.cookie, 2, 303)).data, { revision: 3 });
    const other = await request('register', 'POST', { ...credentials, name: 'iven' });
    assert.equal(other.data.data, null);
    assert.equal((await save(other.cookie, 3, 404)).status, 403);
    await request('logout', 'POST', {}, second.cookie);
    assert.equal((await request('session', 'GET', null, second.cookie)).data.player, null);

    await new Promise(resolve => server.close(resolve));
    server = await startServer();
    const persisted = await request('session', 'GET', null, first.cookie);
    assert.equal(persisted.data.revision, 3);
    assert.equal(JSON.parse(persisted.data.data).credits, 303);
  } finally {
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('only the exact public immutable detail asset is served, with matching digest and no arbitrary path access', async()=>{
  const pin=require('./detail-pack-pin'),crypto=require('node:crypto'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'silver-detail-'));
  const server=createServer({database:path.join(dir,'detail.sqlite'),origin:'http://127.0.0.1',page:'<title>Silver City</title>'});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/silver-city/play/assets/';
  try{const r=await fetch(base+pin.file);assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/immutable/);
    const b=Buffer.from(await r.arrayBuffer());assert.equal(b.length,pin.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),pin.sha256);
    assert.equal((await fetch(base+'arbitrary.json')).status,404);assert.equal((await fetch(base+'%2e%2e%2fserver.js')).status,404);
  }finally{await new Promise(r=>server.close(r));fs.rmSync(dir,{recursive:true,force:true});}
});
