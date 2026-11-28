const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const E = require('./engine');

function loadScene(globals = {}) {
  return vm.runInNewContext(fs.readFileSync(__dirname + '/scene.js', 'utf8') + '\nScene', globals);
}

test('each camera frames the board and builds selectable floor regions', () => {
  const scene = loadScene();
  for (let i = 0; i < scene.angles.length; i++) {
    const project = scene.camera(i);
    for (const [x, y] of [[0, 0], [11, 0], [0, 8], [11, 8]]) {
      const [px, py] = project(x, y);
      assert.ok(px >= 0 && px <= scene.width && py >= 0 && py <= scene.height);
    }
    const target = scene.hitRegion(project, 9, 1, true);
    assert.match(target.floor, /clip-path:polygon/);
    assert.match(target.unit, /^left:/);
  }
});

test('scene paints units, animates a movement route, and shows attacks and retaliation', () => {
  let nextFrame;
  const scene = loadScene({
    performance: { now: () => 0 },
    requestAnimationFrame: frame => { nextFrame = frame; return 1; },
    cancelAnimationFrame() {}
  });
  const state = E.start(E.newProfile());
  const unit = E.active(state);
  const target = state.units.find(other => other.id === 'watch');
  const tiles = E.map.flatMap((row, y) => [...row].map((symbol, x) => ({
    x, y, actor: E.unitAt(state, x, y), wall: symbol === '#',
    fire: symbol === '~', vault: symbol === 'V', cover: symbol === 'C'
  })));
  const labels = [];
  const context = {
    beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, stroke() {}, setTransform() {},
    clearRect() {}, fillRect() {}, fillText: text => labels.push(text)
  };
  const canvas = { isConnected: true, getContext: () => context };
  const attacks = [
    { attacker: unit.id, from: unit, to: target, damage: 4, color: '#eeffef', ranged: true, effect: 'burn' },
    { attacker: target.id, from: target, to: unit, damage: 0, color: '#ffeeef', retaliation: true }
  ];
  const route = new Map([[unit.id, [{ x: unit.x - 1, y: unit.y }, { x: unit.x, y: unit.y }]]]);
  const stop = scene.paint(canvas, 1, tiles, [], attacks, route, true);
  assert.ok(labels.includes(unit.name[0] + ' ' + unit.hp));
  nextFrame(140);
  nextFrame(310);
  assert.ok(labels.includes('−4'));
  assert.ok(labels.includes('COUNTER · DODGE'));
  assert.ok(labels.includes('BURN'));
  nextFrame(440);
  stop();
});

test('attack branches produce distinct poses and Fast playback finishes early', () => {
  let nextFrame;
  const scene = loadScene({
    performance: { now: () => 0 },
    requestAnimationFrame: frame => { nextFrame = frame; return 1; },
    cancelAnimationFrame() {}
  });
  const paths = [];
  const context = {
    beginPath() {}, moveTo(x, y) { paths.push([x, y]); },
    lineTo(x, y) { paths.push([x, y]); }, closePath() {}, fill() {}, stroke() {},
    setTransform() {}, clearRect() {}, fillRect() {}, fillText() {}
  };
  const canvas = { isConnected: true, getContext: () => context };
  const state = E.start(E.newProfile());
  const samples = ['Sword', 'Lance', 'Gun', 'Hammer'].map(branch => {
    const actor = { ...state.units.find(unit => unit.id === 'rook'), branch };
    const target = { x: actor.x + 1, y: actor.y };
    nextFrame = undefined;
    scene.paint(canvas, 1, [{ x: actor.x, y: actor.y, actor }], [],
      [{ attacker: actor.id, from: actor, to: target, branch, damage: 4, color: '#fff' }],
      new Map(), true, false, false, null, 1, { pace: 0.5 });
    const frame = nextFrame;
    paths.length = 0;
    frame(84);
    assert.ok(paths.every(point => point.every(Number.isFinite)));
    const sample = JSON.stringify(paths);
    nextFrame = undefined;
    frame(221);
    assert.equal(nextFrame, undefined);
    return sample;
  });
  assert.equal(new Set(samples).size, 4);
});

test('zoomed tile hit regions follow the projection at every angle', () => {
  const scene = loadScene();
  for (let angle = 0; angle < scene.angles.length; angle++) {
    const project = scene.camera(angle, false, { zoom: 1.6, panX: 90, panY: -70 });
    const [x, y] = project(6.5, 3.5);
    const region = scene.hitRegion(project, 6, 3, true);
    const [left, top, width, height] = [...region.floor.matchAll(/(-?[\d.]+)%/g)]
      .slice(0, 4).map(match => Number(match[1]));
    assert.ok(Math.abs((left + width / 2) * scene.width / 100 - x) < 0.01);
    assert.ok(Math.abs((top + height / 2) * scene.height / 100 - y) < 0.01);
    assert.ok(scene.obscuresUnit(project, { x: 6, y: 4 }, { x: 6, y: 3 }));
    assert.equal(scene.obscuresUnit(project, { x: 6, y: 2 }, { x: 6, y: 3 }), false);
  }
});

test('estate previews render built facilities, upgrades, and every decoration', () => {
  const scene = loadScene({ performance: { now: () => 0 } });
  let fills = [];
  const gradient = () => ({ addColorStop() {} });
  const context = {
    beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, stroke() {},
    setTransform() {}, clearRect() {}, save() {}, restore() {}, translate() {}, scale() {},
    createLinearGradient: gradient, createRadialGradient: gradient, fillRect() {},
    fill() { fills.push(this.fillStyle); }
  };
  const canvas = { isConnected: true, getContext: () => context };
  function paint(site, item) {
    fills = [];
    scene.paintEstate(canvas, site, item ? { 0: item } : {});
    return fills;
  }
  const emptyCamp = paint('camp');
  for (const prop of Object.keys(E.campFacilities)) {
    const built = paint('camp', { prop, level: 1 });
    assert.ok(built.length > emptyCamp.length, prop);
    assert.ok(paint('camp', { prop, level: 2 }).length > built.length, prop);
  }
  const emptyRoom = paint('room');
  for (const prop of Object.keys(E.roomDecor)) {
    assert.ok(paint('room', { prop }).length > emptyRoom.length, prop);
  }
});
