'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const E = require('./engine');
const key = 'silver-city-rescue-v1';
const fileWeb = 'web/silver-city/play/index.html';

function open(file, values = new Map(), faults = {}, active = '') {
  const handlers = {}, downloads = [], writes = [];
  const status = { textContent: '' };
  const game = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [],
    addEventListener: (name, fn) => { handlers[name] = fn; } };
  const panel = { innerHTML: '', querySelector: q => q === '.cloud-controls' ? { prepend() {} } : null,
    addEventListener() {} };
  let id = 0, lastBlob;
  const document = {
    querySelector(q) { return q === '[data-command-save]' ? status : game; },
    getElementById: q => q === 'cloud-account' ? panel : null,
    documentElement: { dataset: { edition: file === fileWeb ? 'web' : '' } },
    createElement(tag) { return { setAttribute() {}, click() { downloads.push({ name: this.download, text: lastBlob }); } }; }
  };
  const context = vm.createContext({
    document, location: { protocol: file === fileWeb ? 'https:' : 'file:' },
    sessionStorage: { getItem: () => active },
    fetch: async () => ({ ok: true, json: async () => ({ player: null, signup: false }) }),
    localStorage: {
      getItem(k) { if (faults.read && k === key) throw Error('blocked read'); return values.get(k) ?? null; },
      setItem(k, v) { if (faults.write && k === key) throw Error('quota'); writes.push(k); values.set(k, v); }
    },
    Blob: class { constructor(parts) { lastBlob = parts.join(''); } },
    URL: { createObjectURL: () => 'blob:test', revokeObjectURL() {} },
    setTimeout: () => ++id, clearTimeout() {}
  });
  const run = code => vm.runInContext(code, context);
  for (const [, script] of fs.readFileSync(path.join(__dirname, file), 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)) run(script);
  function click(action, value = '') {
    const button = [...game.innerHTML.matchAll(/<button[^>]*>/g)].find(([tag]) =>
      tag.includes('data-action="' + action + '"') && tag.includes('data-value="' + value + '"'));
    assert.ok(button && !button[0].includes(' disabled'), action + ' ' + value);
    handlers.click({ target: { closest: () => ({ dataset: { action, value } }) } });
  }
  return { run, click, game, values, writes, downloads, status };
}
const saved = (credits = 120) => JSON.stringify({ ...E.newProfile(), credits });
const backup = (credits = 1234) => JSON.stringify({ format: 'silver-city-3d-save', version: 1, profile: { ...E.newProfile(), credits } });
async function preview(g, text) {
  await g.run('previewBackup({size:'+text.length+',text:async()=>'+JSON.stringify(text)+'})');
}
for (const file of ['Play-Silver-City.html', fileWeb]) {
  test(file + ': new, legacy and normal checkpoints round-trip without changing the key or format', () => {
    const g = open(file);
    assert.match(g.game.innerHTML, /New guest campaign/);
    assert.equal(g.run('guestSave.status'), 'new');
    g.click('continue-campaign'); g.click('deploy');
    assert.equal(g.run('guestSave.status'), 'saved');
    assert.ok(JSON.parse(g.values.get(key)).units.rook);
    const again = open(file, g.values);
    assert.match(again.game.innerHTML, /Last checkpoint saved/);
    const legacy = E.newProfile(); delete legacy.credits; delete legacy.styleTokens;
    const old = open(file, new Map([[key, JSON.stringify(legacy)]]));
    assert.equal(old.run('guestSave.status'), 'saved');
    assert.equal(old.run('profile.credits'), 120);
  });
  test(file + ': corrupt and invalid-shape checkpoints are preserved during play and export', () => {
    const brokenUnit = E.newProfile(); brokenUnit.units.rook = {};
    for (const raw of ['<script>broken JSON', 'null', '{"units":{},"supports":{},"stock":[]}', JSON.stringify(brokenUnit)]) {
      const g = open(file, new Map([[key, raw]]));
      assert.match(g.game.innerHTML, /automatic saving is paused/i);
      assert.equal(g.run('guestSave.status'), 'unreadable');
      g.click('guest-raw');
      assert.deepEqual(g.downloads[0], { name: 'silver-city-original-checkpoint.json', text: raw });
      g.click('guest-export');
      assert.equal(JSON.parse(g.downloads[1].text).format, 'silver-city-3d-save');
      g.click('continue-campaign'); g.click('deploy');
      assert.equal(g.run('state.phase'), 'battle');
      assert.match(g.game.innerHTML, /guest-save-warning/);
      assert.equal(g.values.get(key), raw);
      assert.equal(g.writes.filter(x => x === key).length, 0);
    }
  });
  test(file + ': initial read failure never overwrites an unseen checkpoint', () => {
    const raw = saved(999), values = new Map([[key, raw]]), faults = { read: true };
    const g = open(file, values, faults);
    assert.match(g.game.innerHTML, /Browser storage could not be read/);
    faults.read = false;
    g.click('continue-campaign'); g.click('deploy');
    assert.equal(g.run('guestSave.status'), 'blocked');
    assert.equal(values.get(key), raw);
    assert.equal(g.writes.filter(x => x === key).length, 0);
  });
  test(file + ': write failure shows persistent warning, session export and safe retry', () => {
    const raw = saved(), values = new Map([[key, raw]]), faults = { write: true };
    const g = open(file, values, faults);
    g.click('continue-campaign'); g.click('deploy');
    assert.equal(values.get(key), raw);
    assert.match(g.game.innerHTML, /last checkpoint could not be written/i);
    g.click('guest-export');
    assert.equal(JSON.parse(g.downloads[0].text).profile.credits, 120);
    faults.write = false;
    assert.equal(g.run('save()'), true);
    g.run('render()');
    assert.doesNotMatch(g.game.innerHTML, /guest-save-warning/);
    assert.equal(g.run('guestSave.status'), 'saved');
  });
  test(file + ': stale tabs and externally removed checkpoints cannot silently overwrite', () => {
    const values = new Map([[key, saved()]]), a = open(file, values), b = open(file, values);
    a.run('profile.credits = 555; save()');
    const newest = values.get(key);
    b.click('continue-campaign'); b.click('deploy');
    assert.equal(b.run('guestSave.status'), 'changed');
    assert.match(b.game.innerHTML, /changed outside this session/);
    assert.equal(values.get(key), newest);
    assert.equal(b.run('save()'), false);
    const c = open(file, values); values.delete(key);
    assert.equal(c.run('save()'), false);
    assert.equal(c.run('guestSave.status'), 'changed');
    assert.equal(values.has(key), false);
  });
  test(file + ': validated backup preview is nonwriting; explicit replacement recovers an unreadable checkpoint', async () => {
    const raw = '{broken', values = new Map([[key, raw]]), g = open(file, values);
    g.click('menu', 'saves');
    await preview(g, '{}');
    assert.equal(g.run('pendingBackup'), null);
    assert.equal(values.get(key), raw);
    await preview(g, backup());
    assert.match(g.game.innerHTML, /replaces the unreadable original/);
    assert.equal(values.get(key), raw);
    g.click('save-cancel');
    assert.equal(values.get(key), raw);
    await preview(g, backup());
    g.click('save-confirm');
    assert.equal(JSON.parse(values.get(key)).credits, 1234);
    assert.equal(g.run('guestSave.status'), 'saved');
    assert.match(g.game.innerHTML, /Backup restored/);
  });
  test(file + ': import confirmation refuses a checkpoint that changed during preview', async () => {
    const g = open(file, new Map([[key, '{broken']]));
    g.click('menu', 'saves'); await preview(g, backup());
    const competing = saved(777); g.values.set(key, competing);
    g.click('save-confirm');
    assert.equal(g.values.get(key), competing);
    assert.equal(g.run('guestSave.status'), 'changed');
    assert.match(g.game.innerHTML, /Backup could not be saved/);
  });
}

test('HTTP guest cloud startup never replaces guest save status', async () => {
  const g = open(fileWeb, new Map([[key, '{broken']]));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(g.run('SilverCloud.active'), '');
  assert.equal(g.status.textContent, '');
  assert.match(g.game.innerHTML, /guest-save-warning/);
});

test('HTTP active account uses original account envelope, preserving guest checkpoint', async () => {
  const accountKey = key + ':account:tester';
  const guest = '{guest original';
  const g = open(fileWeb, new Map([[key, guest], [accountKey, JSON.stringify({ revision: 2, data: saved(345), dirty: false })]]), {}, 'tester');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(g.run('profile.credits'), 345);
  assert.doesNotMatch(g.game.innerHTML, /guest-save-warning/);
  assert.equal(g.run('profile.credits = 456; save()'), true);
  const stored = JSON.parse(g.values.get(accountKey));
  assert.equal(stored.revision, 2);
  assert.equal(stored.dirty, true);
  assert.equal(JSON.parse(stored.data).credits, 456);
  assert.equal(g.values.get(key), guest);
  assert.match(g.status.textContent, /Cloud sync pending/);
});
