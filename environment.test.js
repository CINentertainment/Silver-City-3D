'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function renderer(extra = {}) {
  return vm.runInNewContext(fs.readFileSync(__dirname + '/scene.js', 'utf8') + '\nScene', {
    performance: { now: () => 0 }, cancelAnimationFrame() {}, ...extra
  });
}

// Capture projected geometry without a browser or a native graphics dependency.
function surface() {
  const fills = [], gradients = [], images = [], marks = [];
  const finite = (...values) => assert.ok(values.every(Number.isFinite));
  let path;
  function gradient(...coords) {
    finite(...coords);
    const colors = [];
    gradients.push([coords, colors]);
    return { addColorStop(position, color) { colors.push([position, color]); } };
  }
  const point = (x, y) => { finite(x, y); path.push([x, y]); };
  const ctx = {
    globalAlpha: 1, save() {}, restore() {}, translate: finite, scale: finite, setTransform: finite,
    beginPath() { path = []; }, moveTo: point, lineTo: point, closePath() {}, clearRect: finite,
    fill() { fills.push(path); }, stroke() {}, fillRect(...p) { finite(...p); marks.push(p); },
    drawImage(buffer, ...p) { finite(...p); images.push(buffer); },
    createLinearGradient: gradient, createRadialGradient: gradient
  };
  return { isConnected: true, getContext: () => ctx, gradients, images, fills, marks };
}

test('Sky and metal surfaces are deterministic, with projection-dependent lighting and an inexpensive Performance fallback', () => {
  const scene = renderer();
  const tiles = [{x:0,y:0,wall:true}, {x:1,y:0,wall:true}, {x:1,y:1}, {x:2,y:1,fire:true}];
  const paint = (index, detail = 'enhanced') => {
    const canvas = surface();
    scene.paint(canvas, index, tiles, [], [], new Map(), false, false, true, {site:'vault'}, 1, {detail});
    return canvas;
  };
  for (const index of scene.angles.keys()) {
    const a = paint(index), b = paint(index), reduced = paint(index, 'performance');
    assert.deepEqual(a.gradients, b.gradients);
    assert.deepEqual(a.marks, b.marks);
    assert.deepEqual(a.fills, b.fills);
    assert.ok(a.gradients.length > reduced.gradients.length);
    assert.ok(a.fills.length > reduced.fills.length);
    assert.equal(reduced.width, scene.width);
    assert.equal(a.width, scene.width * 2);
    assert.notDeepEqual(a.gradients, paint((index+1)%4).gradients);
  }
});

test('Only moving Enhanced scenes reuse a sky layer, with direct drawing if a surface cannot be allocated', () => {
  let next, supported = true;
  const buffers = [];
  class OffscreenCanvas {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.layer = surface();
      buffers.push(this);
    }
    getContext() { return supported ? this.layer.getContext() : null; }
  }
  const scene = renderer({ OffscreenCanvas, requestAnimationFrame(fn) { next = fn; return 1; } });
  const run = (animate, detail) => {
    const canvas = surface();
    scene.paint(canvas, 1, [{x:3,y:4}], [], [], new Map(), animate, false, true, null, 1, {detail});
    return canvas;
  };
  run(false, 'enhanced');
  run(true, 'performance');
  assert.equal(buffers.length, 0);
  const animated = run(true, 'enhanced');
  const sky = buffers[0], calls = sky.layer.marks.length;
  assert.ok(calls > 0);
  assert.equal(sky.width, animated.width);
  assert.equal(sky.height, animated.height);
  next(220);
  next(440);
  assert.equal(sky.layer.marks.length, calls);
  assert.deepEqual(animated.images, [sky, sky, sky]);
  supported = false;
  const fallback = run(true, 'enhanced');
  assert.equal(fallback.images.length, 0);
  assert.ok(fallback.marks.length >= calls);
});

test('Armory podium stays centered on the same character footprint through a full rotation', () => {
  const scene = renderer();
  for (const orbit of [0, 45, 90, 180, 270, 360]) {
    const opts = { zoom: 2.45, center: 5.5, focus: .49, orbit };
    const canvas = surface();
    scene.paint(canvas, 1, [{x:5,y:4}], [], [], new Map(), false, true, true, null, 1, opts);
    const [x, y] = scene.camera(1, true, opts)(5.5,4.5);
    const rings = canvas.fills.filter(path => path.length >= 32);
    assert.ok(rings.length >= 2);
    const bounds = rings.map(ring => {
      const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]);
      assert.ok(Math.abs((Math.min(...xs) + Math.max(...xs)) / 2 - x) < .01);
      return (Math.min(...ys) + Math.max(...ys)) / 2;
    });
    assert.ok(Math.abs(Math.min(...bounds) - y) < 1);
  }
});
