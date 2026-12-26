'use strict';

const Scene = (() => {
  const width = 940;
  const height = 560;
  const size = 60;
  const slope = 0.67;
  const angles = [-36, -12, 12, 36];
  const palette = { Spark: '#e8cb76',
    Fire: '#f8a568', Ice: '#9ee5f7', Bloom: '#eea4d4', Stone: '#e6ca91'
  };
  const floorColor = ['#333640', '#353846', '#30333e', '#373842'];
  const scenery = {
    vault: ['#34364c', '#10101c', '#e5b780'],
    freight: ['#344754', '#101924', '#f4d389'],
    'glassline-vault': ['#46375c','#10121f','#d8beff'],
    'glassline-bridge': ['#30475e','#0d1524','#9ed7f5'],
    'glassline-gantry': ['#594052','#171021','#f5b8cc'],
    'deepworks-switchyard': ['#54483e','#141017','#fac48f'],
    'deepworks-foundry': ['#283f51','#0c1626','#a8dfff'],
    'deepworks-sentinel': ['#49324e','#140d20','#dcacf9'],
    'recovery-spire': ['#433957', '#100e1c', '#c5a4ff'],
    'recovery-flood': ['#1e4657', '#071923', '#7edbdf'],
    'recovery-bastion': ['#2f425e', '#0b1322', '#a5c6ff'],
    command: ['#1b3944', '#080e17', '#72cbdf'],
    freightyard: ['#503d38', '#101822', '#f4b887'],
    northannex: ['#233e56', '#0c141f', '#94c8ff'],
    annexcommander: ['#3b2942', '#130f1a', '#ff9d93'],
    departure: ['#493749', '#100e1a', '#efae88'],
    pump: ['#1b3b43', '#09151e', '#80e9d6'],
    platform: ['#3d3549', '#101320', '#efb6cb'],
    junction: ['#303742', '#10151b', '#f4cc8b'],
    gallery: ['#29394a', '#0a1821', '#81d3c7'],
    exchange: ['#4a3036', '#1c111c', '#f7ab88'],
    transfer: ['#2a3d4c', '#111822', '#9ccef3'],
    annex: ['#3d332d', '#170f14', '#e9aa8a'],
    switching: ['#343c3b', '#0e171a', '#d6d78f'],
    camp: ['#493e43', '#111a24', '#f6c793'],
    room: ['#3f3049', '#100f1d', '#f3c388']
  };
  const defaultScenery = ['#293847', '#0c111c', '#a8c9ef'];
  const worldCenter = [5.5, 4];
  const duration = 440;

  function camera(index, studio = false, view = {}) {
    const angle = (angles[index] + (view.orbit ?? 0)) * Math.PI / 180;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    function project(x, y, z = 0) {
      const zoom = (studio ? 2.7 : 1) * (view.zoom ?? 1);
      const dx = x - (studio ? (view.center ?? 6.15) : worldCenter[0]), dy = y - (studio ? 4.45 : worldCenter[1]);
      const depth = dx * sin + dy * cos;
      return [width / 2 + (view.panX ?? 0) + zoom * size * (dx * cos - dy * sin),
        height / 2 + (view.panY ?? 0) + zoom * size * (depth * slope - z + (view.focus ?? 0)),
        depth + z * 0.9];
    }
    return project;
  }

  function corners(x, y, z, inset = 0) {
    return [[x + inset, y + inset, z], [x + 1 - inset, y + inset, z],
      [x + 1 - inset, y + 1 - inset, z], [x + inset, y + 1 - inset, z]];
  }

  function hitRegion(project, x, y, actor, elevation = 0) {
    const points = corners(x, y, elevation).map(point => project(...point));
    const left = Math.min(...points.map(p => p[0]));
    const top = Math.min(...points.map(p => p[1]));
    const w = Math.max(...points.map(p => p[0])) - left;
    const h = Math.max(...points.map(p => p[1])) - top;
    const cssPolygon = points.map(([px, py]) => 100 * (px - left) / w + '% ' + 100 * (py - top) / h + '%').join(',');
    const [cx, cy] = project(x + 0.5, y + 0.5, 0.36 + elevation);
    const scale = (project(x, y, 0)[1] - project(x, y, 1)[1]) / size;
    const placement = (a, b, c, d) =>
      'left:' + (100 * a / width) + '%;top:' + (100 * b / height) + '%;width:' +
      (100 * c / width) + '%;height:' + (100 * d / height) + '%';
    return {
      floor: placement(left, top, w, h) + ';clip-path:polygon(' + cssPolygon + ')',
      unit: actor ? placement(cx - 16 * scale, cy - 38 * scale, 32 * scale, 52 * scale) : ''
    };
  }

  function light(ctx, x, y, radius, color, strength = 1, flatten = 1) {
    if (!ctx.createRadialGradient) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, flatten);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    glow.addColorStop(0, color);
    glow.addColorStop(1, color + '00');
    ctx.globalAlpha *= strength;
    ctx.fillStyle = glow;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }

  // Deterministic layered city silhouettes: no external textures or per-frame random flicker.
  function cityBackdrop(ctx, darkness, accent, index, view, site) {
    const drift = (index - 1.5) * 8 + (view.panX ?? 0) * .055;
    for (let layer = 0; layer < 3; layer++) {
      const step = [24, 42, 77][layer], bottom = [153, 187, 222][layer];
      for (let i = -2; i < Math.ceil(width / step) + 2; i++) {
        const seed = Math.abs(i * 37 + layer * 71) % 97;
        const x = i * step + drift * (layer + 1) * .45 + seed % 9;
        const w = step * (.57 + seed % 15 / 40);
        const top = bottom - (35 + seed * (.85 + layer * .26));
        ctx.fillStyle = darkness + ['63','a3','ec'][layer];
        ctx.fillRect(x, top, w, bottom - top);
        ctx.fillRect(x + 3, top - 6 - seed % 17, w * .44, 8 + seed % 17);
        if (seed % 3 === 0) ctx.fillRect(x + w * .62, top - 17, 2, 17);
        ctx.fillStyle = accent + ['20','38','4d'][layer];
        for (let yy = top + 10; yy < bottom - 6; yy += 10 + layer * 4) {
          for (let xx = x + 6; xx < x + w - 5; xx += 9 + layer * 2) {
            if ((Math.round(xx + yy) + seed) % 5 < 2) ctx.fillRect(xx, yy, layer + 1.5, 2);
          }
        }
        if (layer === 2) {
          ctx.fillStyle = accent + '36';
          ctx.fillRect(x + w * .78, top + 8, 1, bottom - top - 12);
          ctx.fillRect(x, bottom - 9, w, 2);
        }
      }
      if (ctx.createLinearGradient) {
        const fog = ctx.createLinearGradient(0,bottom - 47,0,bottom + 24);
        fog.addColorStop(0, darkness + '00');
        fog.addColorStop(.52, accent + (layer === 0 ? '19' : '0d'));
        fog.addColorStop(1, darkness + '00');
        ctx.fillStyle = fog;
        ctx.fillRect(0,bottom-47,width,71);
      }
    }
    // Suspended corridors and service cables establish the floating-city scale.
    const beamY = 150 + (site === 'recovery-spire' ? -26 : 0);
    ctx.fillStyle = darkness + 'db';
    ctx.fillRect(0, beamY, width, 8);
    ctx.fillRect(0, beamY + 17, width, 3);
    ctx.fillStyle = accent + '36';
    for (let x = 12; x < width; x += 79) {
      ctx.fillRect(x,beamY-10,3,29);
      ctx.fillRect(x+9,beamY+2,21,1.5);
    }
    for (let i = 0; i < 44; i++) {
      const x = (i * 113 + 19) % width, y = 18 + (i * 61) % 230;
      ctx.fillStyle = accent + (i % 6 === 0 ? '50' : '19');
      ctx.fillRect(x,y,i % 6 === 0 ? 2 : 1,1);
    }
  }

  function elementalImpact(ctx, element, x, y, phase, scale) {
    const progress = (phase - 0.22) / 0.78;
    if (progress <= 0) return;
    if (['Spark','Bloom','Stone'].includes(element)) {
      const tint = palette[element];
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + .21;
        const r = (9 + progress * (19 + i % 3 * 6)) * scale;
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * .65 - progress * 9 * scale;
        ctx.beginPath();
        if (element === 'Spark') {
          ctx.moveTo(x + Math.cos(a)*r*.35,y+Math.sin(a)*r*.3);
          ctx.lineTo(px-5*scale,py+2*scale);
          ctx.lineTo(px+2*scale,py-5*scale);
          ctx.lineTo(px+7*scale,py+3*scale);
          ctx.strokeStyle = i % 2 ? '#fff4bc' : tint;
          ctx.lineWidth = 1.8 * scale;
          ctx.stroke();
        } else {
          const d = (element === 'Stone' ? 4.5 : 3) * scale * (1.25 - progress*.35);
          ctx.moveTo(px-d,py); ctx.lineTo(px,py-d);
          ctx.lineTo(px+d,py+1); ctx.lineTo(px+d*.15,py+d);
          ctx.closePath();
          ctx.fillStyle = i % 2 ? tint : element === 'Stone' ? '#aa8c72' : '#ffe0f2';
          ctx.fill();
        }
      }
      return;
    }
    const fire = element === 'Fire';
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.4;
      const radius = (7 + i % 3 * 7) * progress * scale;
      const px = x + Math.cos(angle) * radius * (fire ? 0.7 : 1.65);
      const py = y + (fire ? -progress * (21 + i * 5) * scale : Math.sin(angle) * radius);
      ctx.strokeStyle = fire ? (i % 2 ? '#ff954d' : '#ffe6a5') : (i % 2 ? '#88dbfa' : '#e6faff');
      ctx.lineWidth = fire ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + (fire ? 2 : Math.cos(angle) * 11) * scale,
        py + (fire ? -5 : Math.sin(angle) * 11) * scale);
      ctx.stroke();
    }
  }

  function violetTrail(ctx, attack, phase, ax, ay, bx, by, zoom) {
    function stroke(points, weight) {
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (const point of points.slice(1)) ctx.lineTo(...point);
      ctx.strokeStyle = '#9461e5';
      ctx.lineWidth = weight + 4;
      ctx.stroke();
      ctx.strokeStyle = '#ead7ff';
      ctx.lineWidth = weight;
      ctx.stroke();
    }

    if (attack.ranged) {
      const head = Math.min(1, phase * 3);
      const tail = Math.max(0, head - 0.33 - 0.20 * (1 - phase));
      const point = t => [ax + (bx - ax) * t, ay + (by - ay) * t];
      stroke([point(tail), point(head)], 1.4 * zoom);
      return;
    }

    const twin = attack.branch === 'Daggers';
    const count = twin ? 2 : 1;
    for (let swipe = 0; swipe < count; swipe++) {
      const progress = Math.max(0, Math.min(1, phase * 1.65 - swipe * 0.32));
      if (!progress) continue;
      const radius = zoom * (twin ? 14 : 27);
      const points = Array.from({ length: 9 }, (_, index) => {
        const angle = -1.16 + 2.52 * (progress - 0.50 * (1 - index / 8));
        return [bx + radius * Math.cos(angle) * (swipe ? -1 : 1),
          by + radius * 0.70 * Math.sin(angle) + (swipe ? zoom * 7 : 0)];
      });
      stroke(points, (twin ? 1.9 : 3.1) * zoom);
    }
  }

  function platformTile(tile, platform, box, plate) {
    const { x, y } = tile;
    const steel = ['#697581', '#292f39', '#414c59'];
    const light = platform.integrity === 0 ? '#ef7363' :
      platform.integrity <= 2 ? '#ffc179' : '#bce9ff';

    if (tile.wall) {
      const rim = x === 0 || x === 10 || y === 0 || y === 7;
      const height = rim ? 0.18 : 0.48;
      box(x + 0.04, y + 0.04, 0, 0.92, 0.92, height, steel);
      box(x + 0.06, y + 0.16, height, 0.88, 0.12, 0.045, ['#a7b3bd', '#414956', '#576370']);
      if (!rim) {
        for (let vent = 0; vent < 4; vent++) {
          box(x + 0.18 + vent * 0.17, y + 0.38, height, 0.10, 0.46, 0.025, ['#252d36', '#1c2128', '#313b44']);
        }
        box(x + 0.25, y + 0.92, 0.23, 0.50, 0.045, 0.055, ['#ffc184', '#9c6839', '#b78b5a']);
      }
      return;
    }

    plate(x + 0.09, y + 0.11, 0.82, 0.024, 0.003, '#66737c');
    if (y === 3 && x <= 3) {
      for (const offset of [0.65, 0.74]) {
        plate(x + 0.025, y + offset, 0.95, 0.055, 0.005, '#141a22');
      }
      plate(x + 0.03, y + 0.67, 0.94, 0.018, 0.006, '#876d4d');
    }

    if (x === 1 && y >= 3) {
      const guide = platform.evacuated ? '#9ee5ef' : '#b5844e';
      plate(x + 0.23, y + 0.035, 0.045, 0.93, 0.006, guide);
      plate(x + 0.72, y + 0.035, 0.045, 0.93, 0.006, guide);
      for (let step = 0; step < 3; step++) {
        plate(x + 0.43 - step * 0.045, y + 0.43 + step * 0.10,
          0.14 + step * 0.09, 0.045, 0.008, guide);
      }
    }
    if (tile.cover) {
      box(x + 0.09, y + 0.10, 0, 0.24, 0.78, 0.30, steel);
      for (const offset of [0.18, 0.45, 0.72]) {
        box(x + 0.08, y + offset, 0.30, 0.26, 0.08, 0.028, ['#e3b673', '#755835', '#a5824c']);
      }
    }
    if (tile.relay) {
      plate(x + 0.10, y + 0.15, 0.80, 0.70, 0.008, '#26333f');
      box(x + 0.19, y + 0.23, 0, 0.62, 0.43, 0.28, steel);
      box(x + 0.31, y + 0.34, 0.28, 0.37, 0.20, 0.035, [light, '#455364', '#566778']);
      box(x + 0.22, y + 0.26, 0.28, 0.05, 0.07, 0.23, steel);
      for (let led = 0; led < platform.capacity; led++) {
        plate(x + 0.18 + led * 0.11, y + 0.77, 0.075, 0.05, 0.011,
          led < platform.integrity ? light : '#555963');
      }
    }
  }

  function switchingTile(tile, environment, box, plate) {
    const { x, y } = tile;
    const metal = ['#657489', '#2c3446', '#414e64'];
    const signal = environment.panel ? '#bfa6ff' : '#66657b';
    if (tile.wall) {
      platformTile(tile, environment, box, plate);
      if (x === 3 && (y === 3 || y === 4)) {
        box(x + 0.37, y + 0.02, 0.48, 0.16, 0.96, 0.09, metal);
      }
      return;
    }
    if (tile.cover || tile.relay) {
      platformTile(tile, { ...environment, integrity: environment.panel ? environment.integrity : 0 }, box, plate);
    }
    if (y === 1 || y === 6) {
      plate(x + 0.03, y + 0.24, 0.94, 0.045, 0.006, '#7b688e');
      plate(x + 0.03, y + 0.74, 0.94, 0.045, 0.006, '#7b688e');
    }
    if (tile.tracePanel) {
      const light = environment.panel === tile.tracePanel ? signal : '#dcb781';
      box(x + 0.12, y + 0.14, 0, 0.34, 0.56, 0.37, metal);
      box(x + 0.17, y + 0.25, 0.37, 0.23, 0.24, 0.038, [light, light, light]);
    }
    if (tile.relay) {
      for (const offset of [0.12, 0.84]) {
        plate(x + offset, y + 0.12, 0.04, 0.76, 0.009, signal);
      }
    }
  }

  function vaultTile(tile, opened, box, plate, detail) {
    const { x, y } = tile;
    const armor = ['#656579', '#2b2c3b', '#454657'];
    const signal = opened ? '#d2ecff' : '#ffc678';
    if (tile.wall) {
      const rim = x === 0 || x === 10 || y === 0 || y === 7;
      if (x === 10 && y === 1) {
        plate(x + 0.11, y + 0.05, 0.77, 0.90, 0.009, '#201e23');
        for (const edge of [0.04, 0.82]) box(x + 0.14, y + edge, 0, 0.62, 0.14, 0.74, armor);
        box(x + 0.14, y + 0.04, 0.74, 0.62, 0.92, 0.10, armor);
        const panel = opened ? 0.10 : 0.32;
        for (const edge of [0.18, 0.82 - panel]) {
          box(x + 0.17, y + edge, 0, 0.34, panel, 0.69, armor);
        }
        box(x + 0.11, y + 0.27, 0.70, 0.05, 0.46, 0.045, [signal, signal, '#9f825e']);
      } else {
        const height = rim ? 0.20 : 0.50;
        box(x + 0.035, y + 0.035, 0, 0.93, 0.93, height, armor);
        box(x + 0.12, y + 0.13, height, 0.76, 0.12, 0.028,
          (x + y) % 3 === 0 ? ['#ffbe76', '#784c36', '#ac794c'] : armor);
        if (detail) {
          const cap = ['#818599','#43455a','#5b6076'];
          const inset = ['#373c51','#202434','#2b3244'];
          box(x+.075,y+.075,height,.85,.85,.032,cap);
          box(x+.13,y+.13,height+.033,.74,.74,.012,inset);
          for (const edge of [.13,.73]) {
            box(x+edge,y+.09,height+.046,.14,.82,.011,cap);
            box(x+.09,y+edge,height+.046,.82,.14,.011,cap);
          }
          for (const offset of [.11,.77]) {
            box(x+offset,y+.945,.02,.12,.027,height*.94,cap);
            box(x+.945,y+offset,.02,.027,.12,height*.94,cap);
            box(x+.027,y+offset,.02,.027,.12,height*.94,cap);
          }
          box(x+.27,y+.944,.045,.46,.028,height*.62,inset);
          box(x+.945,y+.27,.045,.028,.46,height*.62,inset);
          box(x+.027,y+.27,.045,.028,.46,height*.62,inset);
          if ((x+y)%3===0) {
            box(x+.30,y+.973,height*.73,.40,.015,.027,[signal,signal,signal]);
            box(x+.971,y+.30,height*.73,.015,.40,.027,[signal,signal,signal]);
            box(x+.013,y+.30,height*.73,.015,.40,.027,[signal,signal,signal]);
          }
        }
      }
      return;
    }
    if (y === 3 || y === 6) {
      plate(x + 0.04, y + 0.80, 0.92, 0.07, 0.003, '#262125');
      plate(x + 0.04, y + 0.84, 0.92, 0.022, 0.004, '#9c7048');
    }
    if (y === 3 && x >= 2 && x <= 4) {
      plate(x + 0.20, y + 0.31, 0.56, 0.10, 0.006, '#29232a');
      plate(x + 0.36, y + 0.18, 0.33, 0.45, 0.005, '#33292c');
    }
    if (tile.cover) box(x + 0.09, y + 0.10, 0, 0.24, 0.78, 0.30, armor);
    if (tile.vault) {
      plate(x + 0.10, y + 0.09, 0.80, 0.78, 0.008, '#403136');
      plate(x + 0.12, y + 0.78, 0.76, 0.055, 0.009, signal);
      box(x + 0.48, y + 0.23, 0, 0.30, 0.46, 0.24, armor);
      box(x + 0.48, y + 0.32, 0.24, 0.26, 0.26, 0.13, armor);
      box(x + 0.51, y + 0.35, 0.37, 0.19, 0.20, 0.02, [signal, signal, '#9f825e']);
    }
  }

  function freightTile(tile, environment, rise, box, plate) {
    const { x, y } = tile;
    const signal = environment.powered ? '#a4eed7' : '#e9a76c';
    const steel = ['#7e8a92', '#252e39', '#45515c'];
    const light = [signal, '#536266', '#6a777a'];
    if (tile.wall) {
      const rim = x === 0 || x === 10 || y === 0 || y === 7;
      const height = rim ? 0.18 : 0.46;
      box(x + 0.04, y + 0.04, 0, 0.92, 0.92, height, steel);
      box(x + 0.10, y + 0.14, height, 0.80, 0.11, 0.04, ['#9ba9ac', '#34414a', '#5e6b72']);
      return;
    }

    if ((y === 6 && x >= 5 && x <= 8) || (y === 1 && x >= 8)) {
      plate(x + 0.01, y + 0.58, 0.98, 0.098, 0.004, '#19202a');
      plate(x + 0.01, y + 0.61, 0.98, 0.027, 0.005, signal);
    }
    if (x === 8) {
      plate(x + 0.63, y + 0.01, 0.098, 0.98, 0.004, '#19202a');
      plate(x + 0.66, y + 0.01, 0.027, 0.98, 0.005, signal);
    }
    if (tile.power) {
      plate(x + 0.10, y + 0.10, 0.80, 0.76, 0.008, '#343840');
      box(x + 0.22, y + 0.20, 0, 0.54, 0.38, 0.29, steel);
      box(x + 0.32, y + 0.27, 0.29, 0.34, 0.22, 0.035, light);
      for (const offset of [0.30, 0.48, 0.66]) {
        box(x + offset, y + 0.55, 0.04, 0.05, 0.25, 0.05, light);
      }
    }
    if (tile.lift) {
      plate(x + 0.08, y + 0.07, 0.85, 0.82, 0.008, '#111721');
      plate(x + 0.08, y + 0.88, 0.85, 0.055, 0.009, signal);
      for (const rail of [0.11, 0.79]) {
        box(x + rail, y + 0.11, 0, 0.07, 0.10, 1.15, steel);
        box(x + rail, y + 0.73, 0, 0.07, 0.10, 1.15, steel);
        box(x + rail, y + 0.15, 1.11, 0.07, 0.66, 0.07, steel);
      }
      box(x + 0.19, y + 0.18, rise, 0.60, 0.59, 0.10, steel);
      box(x + 0.20, y + 0.20, rise + 0.10, 0.58, 0.07, 0.38, steel);
      box(x + 0.26, y + 0.68, rise + 0.09, 0.46, 0.065, 0.075, light);
      for (const rail of [0.20, 0.73]) {
        box(x + rail, y + 0.25, rise + 0.37, 0.05, 0.47, 0.055, steel);
        box(x + rail, y + 0.68, rise + 0.09, 0.05, 0.065, 0.32, steel);
      }
    }
    if (tile.cover) box(x + 0.09, y + 0.10, 0, 0.24, 0.78, 0.30, steel);
  }

  function annexTile(tile, box, plate, face) {
    const { x, y } = tile;
    const steel = ['#77818a', '#313740', '#4b5660'];
    if (tile.wall) {
      const rim = x === 0 || x === 10 || y === 0 || y === 7;
      box(x + 0.035, y + 0.035, 0, 0.93, 0.93, rim ? 0.20 : 0.47, steel);
      return;
    }
    if (tile.search) {
      const status = tile.searched ? '#91bdac' : '#f6be77';
      plate(x + 0.08, y + 0.12, 0.84, 0.76, 0.007, '#42454d');
      plate(x + 0.08, y + 0.81, 0.84, 0.065, 0.009, status);
      if (y < 3) {
        face([[x + 0.16, y + 0.22, 0.30], [x + 0.77, y + 0.22, 0.10],
          [x + 0.77, y + 0.52, 0.10], [x + 0.16, y + 0.52, 0.30]], '#a08976', '#49404a');
        box(x + 0.23, y + 0.49, 0, 0.32, 0.10, 0.21, ['#596e84', '#292c36', '#424954']);
        box(x + 0.61, y + 0.58, 0.01, 0.17, 0.13, 0.035, ['#8495a5', '#393a45', '#575967']);
      } else {
        box(x + 0.14, y + 0.19, 0, 0.68, 0.33, 0.31, steel);
        box(x + 0.20, y + 0.20, 0.31, 0.19, 0.25, 0.18, ['#b58c63', '#50423e', '#7a604b']);
        for (const offset of [0.49, 0.57, 0.65, 0.73]) {
          box(x + offset, y + 0.26, 0.31, 0.043, 0.19, 0.035, ['#b6baba', '#4b4f56', '#737780']);
        }
      }
    }
    if (tile.cover) box(x + 0.09, y + 0.10, 0, 0.24, 0.78, 0.30, steel);
    if (tile.extraction) {
      const light = '#9ce9dd';
      plate(x + 0.10, y + 0.10, 0.80, 0.80, 0.007, '#244a4d');
      for (const edge of [0.10, 0.84]) {
        plate(x + edge, y + 0.10, 0.06, 0.80, 0.009, light);
        plate(x + 0.10, y + edge, 0.80, 0.06, 0.009, light);
      }
      face([[x + 0.20, y + 0.50, 0.011], [x + 0.48, y + 0.27, 0.011],
        [x + 0.48, y + 0.43, 0.011], [x + 0.77, y + 0.43, 0.011],
        [x + 0.77, y + 0.57, 0.011], [x + 0.48, y + 0.57, 0.011],
        [x + 0.48, y + 0.73, 0.011]], light);
    }
  }

  function pumpTile(tile, open, box, plate, face) {
    const { x, y } = tile;
    const steel = ['#638290', '#283b49', '#415b68'];
    const pipe = ['#bc9673', '#59453d', '#84614a'];
    const signal = open ? '#8cf1d2' : '#f4b464';
    const lamp = [signal, signal, signal];
    if (tile.wall) {
      const rim = x === 0 || x === 10 || y === 0 || y === 7;
      const height = rim ? 0.23 : 0.46;
      box(x + 0.03, y + 0.03, 0, 0.94, 0.94, height, steel);
      if (y === 0 || y === 7 || x === 5 && y < 3) {
        box(x + 0.03, y + 0.37, height, 0.94, 0.16, 0.11, pipe);
        box(x + 0.42, y + 0.33, height, 0.14, 0.24, 0.15, steel);
      }
    }
    if (tile.cover) {
      box(x + 0.10, y + 0.16, 0, 0.58, 0.60, 0.39, steel);
      box(x + 0.18, y + 0.22, 0.39, 0.43, 0.24, 0.14, pipe);
      for (const rib of [0.23, 0.36, 0.49]) {
        box(x + rib, y + 0.74, 0.09, 0.064, 0.055, 0.22, pipe);
      }
    }
    if (tile.breaker) {
      box(x + 0.18, y + 0.13, 0, 0.60, 0.30, 0.39, steel);
      box(x + 0.27, y + 0.18, 0.39, 0.38, 0.18, 0.035, lamp);
    }
    if (tile.gate) {
      for (const edge of [0.12, 0.75]) {
        box(x + 0.38, y + edge, 0, 0.20, 0.13, 0.65, steel);
        box(x + 0.38, y + edge, 0.65, 0.20, 0.13, 0.06, lamp);
      }
      plate(x + 0.38, y + 0.14, 0.22, 0.72, 0.01, signal);
      if (!open) {
        for (const bar of [0.25, 0.37, 0.49, 0.61]) {
          box(x + 0.42, y + bar, 0, 0.10, 0.075, 0.55, pipe);
        }
        box(x + 0.40, y + 0.21, 0.43, 0.14, 0.54, 0.07, steel);
      }
    }
    if (tile.extraction) {
      annexTile(tile, box, plate, face);
      for (const edge of [0.12, 0.83]) {
        box(x + 0.08, y + edge, 0, 0.10, 0.08, 0.13, lamp);
      }
    }
  }

  function junctionTile(tile, gates, box, plate, face) {
    const { x, y } = tile;
    const steel = ['#515966', '#202631', '#353d49'];
    if (tile.wall) {
      const rim = x === 0 || x === 10 || y === 0 || y === 7;
      const height = rim ? 0.19 : 0.50;
      box(x + 0.04, y + 0.04, 0, 0.92, 0.92, height, steel);
      if (!rim) {
        for (const rib of [0.15, 0.37, 0.59, 0.81]) {
          box(x + rib, y + 0.14, height, 0.055, 0.70, 0.04, steel);
        }
      }
      return;
    }

    const north = x === 3 && y === 1 || y === 2 && x >= 3 && x <= 5;
    const south = y === 5 && x >= 3 && x <= 5;
    if (north || south) {
      const color = north ? (gates.A === 'offline' ? '#6d6370' : '#d1b5ff') :
        (gates.B === 'offline' ? '#786658' : '#ffd093');
      if (north) {
        if (y === 2) plate(x + (x === 3 ? 0.4 : 0.01), y + 0.69, x === 3 ? 0.60 : 0.98, 0.05, 0.006, color);
        if (x === 3) plate(x + 0.40, y + (y === 1 ? 0.68 : 0.01), 0.05, y === 1 ? 0.32 : 0.72, 0.006, color);
      } else {
        for (const offset of [0.64, 0.76]) plate(x + 0.01, y + offset, 0.98, 0.04, 0.006, color);
      }
    }

    if (tile.cover) box(x + 0.09, y + 0.10, 0, 0.24, 0.78, 0.30, steel);
    if (tile.breaker) {
      const color = tile.gateState === 'offline' ? '#a09184' : north ? '#d1b5ff' : '#ffd093';
      box(x + 0.19, y + 0.18, 0, 0.59, 0.42, 0.31, steel);
      const offset = north ? [0.46] : [0.36, 0.56];
      for (const mark of offset) {
        box(x + mark, y + 0.25, 0.31, 0.06, 0.25, 0.035, [color, color, '#837386']);
      }
    }
    if (tile.gate) {
      for (const edge of [0.12, 0.76]) box(x + 0.23, y + edge, 0, 0.45, 0.11, 0.37, steel);
      if (tile.gateState === 'offline') {
        for (const bar of [0.25, 0.42, 0.59]) box(x + 0.37, y + bar, 0, 0.14, 0.11, 0.40, steel);
        box(x + 0.32, y + 0.20, 0.36, 0.23, 0.60, 0.08, ['#e1af74', '#664438', '#977353']);
      } else if (tile.gateState === 'damaged') {
        const debris = ['#ec907b', '#5e393b', '#974d4a'];
        box(x + 0.21, y + 0.27, 0, 0.45, 0.15, 0.14, debris);
        box(x + 0.38, y + 0.53, 0, 0.24, 0.18, 0.24, debris);
        for (const sign of [-1, 1]) {
          face([[x + 0.29, y + 0.49 - sign * 0.21, 0.29], [x + 0.65, y + 0.49 + sign * 0.15, 0.29],
            [x + 0.65, y + 0.49 + sign * 0.21, 0.29], [x + 0.29, y + 0.49 - sign * 0.15, 0.29]], '#ffaf96');
        }
      } else {
        plate(x + 0.24, y + 0.34, 0.44, 0.30, 0.009, '#567479');
      }
    }
    if (tile.station) {
      const ready = gates.A !== 'offline' && gates.B !== 'offline';
      const color = ready ? '#a5f3dd' : '#796652';
      plate(x + 0.11, y + 0.77, 0.78, 0.065, 0.008, color);
      box(x + 0.21, y + 0.19, 0, 0.61, 0.44, 0.37, steel);
      box(x + 0.32, y + 0.26, 0.37, 0.39, 0.27, 0.045, [color, '#34474d', '#4c6264']);
    }
  }

  function departureTile(tile, environment, time, box, plate) {
    const { x, y } = tile;
    const steel = ['#687181', '#242936', '#414a5b'];
    const lane = { controls: '#a47752', hold: '#f4c072', board: '#a7ecd8' }[environment.stage];
    if (tile.wall) {
      const rim = x === 0 || x === 10 || y === 0 || y === 7;
      box(x + 0.035, y + 0.035, 0, 0.93, 0.93, rim ? 0.18 : 0.52, steel);
      return;
    }
    if (tile.cover) box(x + 0.09, y + 0.10, 0, 0.24, 0.78, 0.30, steel);

    if (x === 9 && y >= 1 && y <= 4) {
      for (const edge of [0.15, 0.79]) {
        plate(x + edge, y + 0.02, 0.055, 0.96, 0.006, '#161b26');
        plate(x + edge, y + 0.17, 0.055, 0.65, 0.008, lane);
      }
      if (!tile.station && !tile.extraction) {
        for (let step = 0; step < 3; step++) {
          plate(x + 0.33 + step * 0.055, y + 0.42 + step * 0.08, 0.34 - step * 0.11, 0.045, 0.009, lane);
        }
      }
    }
    if (tile.station) {
      box(x + 0.24, y + 0.20, 0, 0.52, 0.35, 0.29, steel);
      box(x + 0.34, y + 0.24, 0.29, 0.32, 0.20, 0.035, [lane, lane, '#837667']);
    }
    if (tile.relay) {
      const signal = environment.stage === 'controls' ? '#7a6d68' :
        environment.integrity <= 2 ? '#ffc17a' : '#b2dfff';
      box(x + 0.19, y + 0.16, 0, 0.59, 0.55, 0.18, steel);
      box(x + 0.43, y + 0.35, 0.18, 0.13, 0.14, 0.54, steel);
      box(x + 0.30, y + 0.35, 0.66, 0.39, 0.14, 0.07, [signal, signal, '#73849d']);
      for (let bar = 0; bar < environment.capacity; bar++) {
        plate(x + 0.12 + bar * 0.15, y + 0.79, 0.11, 0.055, 0.009,
          environment.stage !== 'controls' && bar < environment.integrity ? signal : '#605b64');
      }
    }
    if (tile.extraction) {
      plate(x + 0.08, y + 0.08, 0.84, 0.84, 0.008, '#304552');
      plate(x + 0.09, y + 0.76, 0.82, 0.10, 0.011, lane);
      const travel = environment.departed ? 2.5 * time ** 2 : 0;
      const rise = environment.departed ? time * 0.46 : 0;
      const transportX = x + 0.47 + travel;
      box(transportX, y + 0.16, rise + 0.05, 1.15, 0.68, 0.21, steel);
      box(transportX + 0.43, y + 0.22, rise + 0.26, 0.68, 0.56, 0.25, steel);
      box(transportX + 0.79, y + 0.27, rise + 0.51, 0.27, 0.45, 0.04, ['#a5ceec', '#4e6382', '#657e9c']);
      box(transportX + 0.03, y + 0.28, rise + 0.24, 0.28, 0.44, 0.04, [lane, lane, '#6d7e82']);
    }
  }

  function transferTile(tile, crate, box, plate, face) {
    const { x, y } = tile;
    const steel = ['#55657b', '#28303e', '#3e4b60'];
    const amber = ['#ddac67', '#705536', '#a47b47'];
    if (tile.wall) {
      const border = x === 0 || x === 10 || y === 0 || y === 7;
      box(x + 0.03, y + 0.03, 0, 0.94, 0.94, border ? 0.22 : 0.49, steel);
      if (y === 4 || y === 5) box(x + 0.04, y + 0.24, 0.49, 0.92, 0.17, 0.09, amber);
      return;
    }
    if (y === 6 || x === 3 && y >= 4 || x === 9 && y >= 4) {
      plate(x + 0.10, y + 0.12, 0.80, 0.76, 0.004, '#29414d');
      for (const offset of [0.17, 0.35, 0.53, 0.71]) {
        plate(x + 0.14, y + offset, 0.72, 0.035, 0.006, '#50727b');
      }
    }
    if (tile.cover) {
      box(x + 0.12, y + 0.16, 0, 0.68, 0.63, 0.38, amber);
      for (const offset of [0.23, 0.59]) box(x + offset, y + 0.16, 0.38, 0.10, 0.63, 0.032, steel);
    }
    if (tile.booth && crate) plate(x + 0.10, y + 0.10, 0.80, 0.80, 0.007, '#745b3b');
    if (tile.booth && !crate) {
      box(x + 0.06, y + 0.08, 0, 0.88, 0.83, 0.12, steel);
      box(x + 0.11, y + 0.12, 0.12, 0.78, 0.25, 0.50, steel);
      box(x + 0.22, y + 0.37, 0.44, 0.56, 0.04, 0.12, tile.logHere ?
        ['#ffd99b', '#ffd99b', '#ffd99b'] : steel);
    }
    if (tile.extraction) annexTile(tile, box, plate, face);
    if (tile.logHere && (!tile.booth || crate)) {
      box(x + 0.34, y + 0.34, 0.02, 0.32, 0.25, 0.14, ['#ffd99b', '#705536', '#a47b47']);
    }
  }

  function northAnnexTile(tile, environment, time, box, plate, detail = false) {
    const { x, y, elevation: z } = tile;
    const panel = ['#cadce9', '#6f8da9', '#9cb9cd'];
    const steel = ['#45515f', '#202630', '#34414c'];
    const glass = ['#73a8cb', '#334e69', '#527fa3'];
    const amber = ['#edab59', '#704328', '#ae763c'];
    const signal = environment.alarm ? '#ffae56' : '#84cde5';
    if (tile.wall) {
      const upper = y <= 2;
      const height = x === 0 || x === 10 || y === 0 || y === 7 ? 0.27 : 0.60;
      box(x + 0.03, y + 0.03, 0, 0.94, 0.94, height, upper ? panel : steel);
      if (upper) box(x + 0.12, y + 0.16, height, 0.76, 0.14, 0.11, glass);
      else if ((x + y) % 2) box(x + 0.12, y + 0.84, height - 0.10, 0.76, 0.13, 0.04, amber);
      if(detail){
        const frame=upper?['#9ebad0','#5c7d98','#829fb9']:['#72879a','#354350','#516371'];
        box(x+.075,y+.075,height,.85,.85,.018,frame);
        box(x+.19,y+.19,height+.02,.62,.62,.013,upper?glass:steel);
        for(const edge of [.11,.75]){
          box(x+edge,y+.956,.025,.12,.022,height*.75,frame);
          box(x+.021,y+edge,.025,.022,.12,height*.75,frame);
          box(x+.957,y+edge,.025,.022,.12,height*.75,frame);
        }
      }
      return;
    }
    if (tile.highGround) {
      box(x + 0.02, y + 0.02, 0, 0.96, 0.13, z, panel);
      plate(x + 0.06, y + 0.85, 0.88, 0.054, z + 0.012, '#7fcef0');
      for (const offset of [0.11, 0.84]) box(x + offset, y + 0.13, z, 0.05, 0.05, 0.23, panel);
      box(x + 0.11, y + 0.13, z + 0.19, 0.78, 0.05, 0.05, glass);
    } else if (tile.stairs) {
      for (let step = 0; step < 4; step++) {
        const height = 0.06 * (step + 1);
        box(x + 0.10 + step * 0.20, y + 0.19, 0, 0.20, 0.62, height, panel);
        plate(x + 0.10 + step * 0.20, y + 0.19, 0.042, 0.62, height + 0.009, '#89caef');
      }
    }
    if (tile.coverFacing === 'west') box(x + 0.06, y + 0.14, 0, 0.18, 0.72, 0.37, steel);
    if (tile.coverFacing === 'east') box(x + 0.76, y + 0.14, 0, 0.18, 0.72, 0.37, steel);
    if (tile.coverFacing === 'north') box(x + 0.14, y + 0.06, 0, 0.72, 0.18, 0.37, steel);
    if (tile.coverFacing === 'west') plate(x + 0.26, y + 0.14, 0.04, 0.72, 0.012, '#ffd685');
    if (tile.coverFacing === 'east') plate(x + 0.70, y + 0.14, 0.04, 0.72, 0.012, '#ffd685');
    if (tile.coverFacing === 'north') plate(x + 0.14, y + 0.26, 0.72, 0.04, 0.012, '#ffd685');
    if (tile.gate) {
      const open = tile.gateState === 'open';
      const changing = environment.changed.includes(tile.gateId);
      const lift = 0.76 * (changing ? (open ? time : 1 - time) : Number(open));
      for (const edge of [0.13, 0.81]) box(x + 0.43, y + edge, z, 0.15, 0.08, 0.91, steel);
      box(x + 0.43, y + 0.12, z + 0.84, 0.15, 0.77, 0.12, steel);
      box(x + 0.44, y + 0.25, z + 0.96, 0.13, 0.50, 0.04, [signal, signal, signal]);
      for (let slat = 0; slat < 5; slat++) {
        box(x + 0.45, y + 0.20, z + lift + slat * 0.14, 0.11, 0.62, 0.13, slat % 2 ? amber : steel);
      }
    }
    if (tile.breaker || tile.booth) {
      box(x + 0.13, y + 0.18, z, 0.68, 0.30, 0.37, panel);
      box(x + 0.22, y + 0.20, z + 0.37, 0.49, 0.25, 0.06, glass);
      box(x + 0.30, y + 0.24, z + 0.43, 0.33, 0.12, 0.025, [signal, signal, signal]);
    }
    if (tile.extraction) {
      const color = x === 9 && !environment.serviceOpen ? '#d8965a' : '#78d8bd';
      for (const edge of [0.12, 0.82]) plate(x + 0.10, y + edge, 0.80, 0.065, 0.014, color);
    }
    if (tile.logHere && !tile.booth) box(x + 0.39, y + 0.37, z, 0.23, 0.24, 0.13, amber);
  }

  function freightYardTile(tile, { gateOpening, restored }, time, box, plate) {
    const { x, y, elevation } = tile;
    const steel = ['#576472', '#252b36', '#374250'];
    const copper = ['#b47652', '#59382f', '#805142'];
    const blue = ['#607e8c', '#293c4c', '#445969'];
    const lamp = restored ? ['#efffe6', '#81a998', '#b7d6b6'] : ['#ffe3a2', '#cf9456', '#eab875'];
    if (tile.wall) {
      const outer = y === 0 || y === 7 || x === 0 || x === 10;
      if (!outer) {
        for (let level = 0; level < (x % 2 === 0 ? 2 : 1); level++) {
          const z = level * 0.43;
          box(x + 0.04, y + 0.04, z, 0.92, 0.92, 0.41, (level + x + y) % 2 ? copper : blue);
          for (const rib of [0.18, 0.39, 0.60, 0.81]) {
            box(x + rib, y + 0.95, z + 0.06, 0.032, 0.028, 0.29, steel);
            box(x + 0.025, y + rib, z + 0.06, 0.028, 0.032, 0.29, steel);
          }
        }
      } else {
        box(x + 0.04, y + 0.04, 0, 0.92, 0.92, 0.26, steel);
        if ((y === 0 || x === 10) && (x + y) % 3 === 0) {
          box(x + 0.40, y + 0.42, 0.26, 0.13, 0.13, 0.63, steel);
          box(x + 0.26, y + 0.32, 0.88, 0.42, 0.32, 0.09, lamp);
        }
      }
      if (y === 3 && x >= 4 && x <= 7) {
        box(x, y + 0.28, 1.28, 1.03, 0.16, 0.15, copper);
        if (x === 4 || x === 7) box(x + 0.22, y + 0.29, 0, 0.17, 0.15, 1.32, steel);
        if (x === 6) {
          box(x + 0.19, y + 0.21, 1.17, 0.38, 0.28, 0.12, copper);
          box(x + 0.33, y + 0.32, 0.99, 0.06, 0.05, 0.18, steel);
        }
      }
      return;
    }
    if (!tile.path && !tile.threat && !tile.aim && !tile.selected && (x + 2 * y) % 3 === 0) {
      plate(x + 0.09, y + 0.48, 0.73, 0.16, elevation + 0.008, '#394652');
      plate(x + 0.22, y + 0.54, 0.44, 0.027, elevation + 0.009, '#82756b');
      plate(x + 0.15, y + 0.58, 0.64, 0.020, elevation + 0.009, '#566671');
    }
    if (restored && y === 4 && x % 2) plate(x + 0.12, y + 0.27, 0.74, 0.46, 0.011, '#3f514b');
    if (y === 4) {
      for (const edge of [0.12, 0.84]) plate(x + 0.15, y + edge, 0.66, 0.034, 0.012, '#ae8254');
    }
    if (elevation && !tile.stairs) {
      box(x + 0.025, y + 0.03, 0, 0.95, 0.12, elevation, steel);
      plate(x + 0.06, y + 0.83, 0.88, 0.055, elevation + 0.012, '#8bdddc');
      for (const offset of [0.14, 0.85]) box(x + offset, y + 0.11, elevation, 0.05, 0.05, 0.21, steel);
      box(x + 0.14, y + 0.11, elevation + 0.19, 0.77, 0.05, 0.04, copper);
    }
    if (tile.stairs) {
      for (let step = 0; step < 4; step++) {
        const height = 0.06 * (step + 1);
        box(x + step * 0.22, y + 0.16, 0, 0.22, 0.65, height, steel);
        plate(x + step * 0.22, y + 0.16, 0.033, 0.65, height + 0.002, '#ffd685');
      }
    }
    if (tile.gate) {
      const lift = tile.gateState === 'open' ? (gateOpening ? 0.64 * (1 - (1 - time) ** 3) : 0.64) : 0;
      for (const edge of [0.13, 0.80]) box(x + 0.43, y + edge, elevation, 0.16, 0.08, 0.88, steel);
      box(x + 0.43, y + 0.13, elevation + 0.85, 0.16, 0.75, 0.10, steel);
      for (const bar of [0, 1, 2, 3]) {
        box(x + 0.44, y + 0.20, elevation + lift + bar * 0.13, 0.13, 0.60, 0.12, bar % 2 ? copper : steel);
      }
    }
    if (tile.breaker) {
      box(x + 0.18, y + 0.42, elevation, 0.29, 0.24, 0.39, steel);
      box(x + 0.22, y + 0.45, elevation + 0.39, 0.20, 0.14, 0.05, lamp);
    }
    if (tile.cover && !tile.coverFacing) box(x + 0.14, y + 0.14, 0, 0.72, 0.60, 0.27, copper);
    if (tile.coverFacing === 'east') box(x + 0.79, y + 0.12, 0, 0.16, 0.76, 0.29, copper);
    if (tile.coverFacing === 'north') box(x + 0.12, y + 0.05, 0, 0.76, 0.16, 0.29, copper);
    if (tile.coverFacing === 'east') plate(x + 0.72, y + 0.12, 0.035, 0.76, 0.012, '#ffd685');
    if (tile.coverFacing === 'north') plate(x + 0.12, y + 0.24, 0.76, 0.035, 0.012, '#ffd685');
    if (tile.search) box(x + 0.15, y + 0.17, 0, 0.72, 0.58, 0.52, blue);
    if (tile.search) box(x + 0.27, y + 0.73, 0.32, 0.43, 0.04, 0.06, lamp);
    if (tile.entry || tile.extraction) {
      const color = tile.entry ? '#df8766' : '#83c7b0';
      for (const edge of [0.12, 0.82]) plate(x + 0.10, y + edge, 0.80, 0.065, 0.014, color);
    }
  }

  function galleryTile(tile, powered, time, box, plate, face, detail = false) {
    const { x, y, elevation = 0 } = tile;
    const steel = ['#637781', '#243945', '#3e565f'];
    const warning = powered ? '#a4e6c4' : '#d29a66';
    if (tile.wall) {
      const outer = x === 0 || x === 10 || y === 0 || y === 7;
      const z = outer ? .26 : .53;
      box(x + 0.03, y + 0.03, -0.04, 0.94, 0.94, outer ? 0.30 : 0.57, steel);
      if(detail){
        const cap=['#91aab4','#3c505f','#576f7b'];
        box(x+.07,y+.07,z,.86,.86,.032,cap);
        box(x+.16,y+.16,z+.033,.68,.68,.01,['#354c5a','#243945','#3e565f']);
        for(let i=0;i<5;i++)box(x+.20+i*.125,y+.24,z+.045,.049,.52,.014,cap);
        for(const edge of [.13,.75]){
          box(x+edge,y+.95,.01,.11,.032,z*.84,cap);
          box(x+.015,y+edge,.01,.032,.11,z*.84,cap);
          box(x+.954,y+edge,.01,.032,.11,z*.84,cap);
        }
        if((x+y)%3===0)box(x+.29,y+.968,z*.72,.42,.018,.027,[warning,warning,warning]);
      }
      return;
    }
    if (tile.water) {
      const drift = ((x * 0.13 + y * 0.21 + time * 0.42) % 0.52);
      for (const offset of [0.24, 0.67]) {
        plate(x + 0.05 + drift, y + offset, 0.36, 0.024, elevation + 0.005, '#367181');
      }
      if(detail){
        for(let i=0;i<5;i++){
          const offset=(x*.17+y*.11+i*.27+time*.16)% .64;
          plate(x+.08+offset,y+.12+i*.15,.19+i%2*.11,.014,elevation+.007,'#80cce244');
        }
        plate(x+.07,y+.07,.86,.018,elevation+.004,'#83def02e');
      }
      return;
    }
    if (tile.controlRoom) {
      for (const [a, b] of [[[x, y + 1], [x + 1, y + 1]], [[x, y], [x, y + 1]]]) {
        face([[...a, 0], [...b, 0], [...b, elevation], [...a, elevation]], steel[1], steel[2]);
      }
      if (tile.power) {
        box(x + 0.19, y + 0.15, elevation, 0.62, 0.33, 0.45, steel);
        box(x + 0.30, y + 0.22, elevation + 0.45, 0.40, 0.13, 0.06, [warning, warning, warning]);
      }
    }
    if (tile.stairs) {
      for (let step = 0; step < 4; step++) {
        box(x + 0.10, y + 0.09 + step * 0.19, -0.20, 0.80, 0.18, 0.21 - step * 0.04, steel);
      }
    }
    if (y === 3 || tile.extraction) {
      for (const edge of [0.12, 0.83]) plate(x + 0.04, y + edge, 0.92, 0.035, 0.008, warning);
    }
    if (tile.cover) box(x + 0.15, y + 0.16, 0, 0.66, 0.62, 0.32, steel);
    if (tile.search) {
      box(x + 0.15, y + 0.16, 0, 0.70, 0.26, 0.41, steel);
      box(x + 0.28, y + 0.20, 0.41, 0.44, 0.10, 0.04, ['#e0ba72', '#896e3d', '#b09057']);
    }
    if (tile.extraction) {
      for (const side of [0.12, 0.82]) box(x + side, y + 0.18, 0, 0.06, 0.64, 0.38, steel);
      plate(x + 0.27, y + 0.31, 0.46, 0.38, 0.009, powered ? '#497c72' : '#634b40');
    }
  }

  function exchangeTile(tile, alarm, box, plate, face) {
    const { x, y } = tile;
    const steel = ['#607081', '#283745', '#435468'];
    const amber = ['#ce9c66', '#634935', '#8b6544'];
    const signal = alarm ? '#ee8172' : '#c2abed';
    if (tile.wall) {
      const perimeter = x === 0 || x === 10 || y === 0 || y === 7;
      box(x + 0.03, y + 0.03, 0, 0.94, 0.94, perimeter ? 0.20 : 0.49, steel);
      if (x === 6 && y < 3 || (x === 10 || y === 0) && x >= 7 && y <= 3) {
        box(x + 0.12, y + 0.13, perimeter ? 0.20 : 0.49, 0.72, 0.13, 0.10,
          [signal, signal, signal]);
      }
      return;
    }
    if (tile.dispatch) {
      box(x + 0.03, y + 0.03, -0.20, 0.94, 0.94, 0.20, steel);
      plate(x + 0.10, y + 0.84, 0.80, 0.045, 0.009, signal);
    } else if (y === 3) {
      for (const edge of [0.15, 0.82]) {
        plate(x + 0.06, y + edge, 0.88, 0.035, 0.006, '#a07a55');
      }
    }
    if (tile.stairs) {
      for (const step of [0, 1, 2, 3]) {
        box(x + 0.12, y + 0.10 + step * 0.20, -0.16, 0.76, 0.19, 0.18 - step * 0.035, steel);
      }
    }
    if (tile.cover) {
      box(x + 0.10, y + 0.13, 0, 0.74, 0.69, 0.35, amber);
      for (const edge of [0.22, 0.63]) box(x + edge, y + 0.14, 0.35, 0.095, 0.67, 0.045, steel);
    }
    if (tile.booth || tile.extraction || tile.logHere) {
      transferTile({ ...tile, cover: false }, false, box, plate, face);
    }
  }

  // Recovery Circuit has three purpose-built tactical environments with the
  // same projection and selectable floor geometry as the original campaign.
  function recoveryTile(tile, environment, time, box, plate, face, detail) {
    const { x, y, elevation = 0 } = tile;
    const spire = environment.site === 'recovery-spire';
    const flood = environment.site === 'recovery-flood';
    const alloy = spire ? ['#8d809f', '#383143', '#5d506d'] :
      flood ? ['#597c91', '#25404d', '#466574'] : ['#6585ad', '#243145', '#455c79'];
    const light = spire ? (environment.alarm ? '#efa691' : '#d9bdff') :
      flood ? (environment.powered ? '#f2d39a' : '#cc9c72') : environment.panel ? '#b9dcff' : '#d5ab82';
    if (flood) {
      galleryTile(tile, environment.powered, time, box, plate, face, detail);
      if (!tile.wall && !tile.water && (y === 3 || y === 6)) {
        for (const side of [.08,.86]) plate(x + .06, y + side, .88, .045, elevation + .013, light);
      }
      return;
    }
    if (tile.wall) {
      const outer = x === 0 || x === 10 || y === 0 || y === 7;
      const height = outer ? .29 : .58;
      box(x + .03, y + .03, 0, .94, .94, height, alloy);
      if (!outer && (x + y) % 2) box(x + .09, y + .12, height, .82, .13, .07, [light, light, light]);
      if (detail) {
        box(x+.07,y+.07,height,.86,.86,.025,alloy);
        box(x+.17,y+.17,height+.026,.66,.66,.018,[alloy[1],alloy[1],alloy[2]]);
        for (const offset of [.13,.73]) {
          box(x+offset,y+.96,.025,.12,.029,height*.79,alloy);
          box(x+.016,y+offset,.025,.029,.12,height*.79,alloy);
          box(x+.955,y+offset,.025,.029,.12,height*.79,alloy);
        }
        if ((x+y)%3===0) {
          box(x+.29,y+.975,height*.72,.42,.015,.037,[light,light,light]);
          box(x+.012,y+.29,height*.72,.015,.42,.037,[light,light,light]);
          box(x+.973,y+.29,height*.72,.015,.42,.037,[light,light,light]);
        }
      }
      return;
    }
    if (tile.highGround) {
      box(x + .03, y + .03, 0, .94, .94, elevation, alloy);
      plate(x + .08, y + .82, .84, .04, elevation + .013, light);
    }
    if (tile.stairs) {
      for (let step = 0; step < 4; step++) box(x + .10 + step * .20,y + .20,0,.20,.60,.06*(step + 1),alloy);
    }
    if (tile.cover) {
      const cover = tile.coverFacing;
      const [cx,cy,w,d] = cover === 'east' ? [.78,.13,.17,.74] :
        cover === 'west' ? [.05,.13,.17,.74] :
        cover === 'north' ? [.13,.05,.74,.17] :
        cover === 'south' ? [.13,.78,.74,.17] : [.16,.16,.68,.68];
      box(x+cx,y+cy,elevation,w,d,.32,alloy);
      plate(x+cx,y+cy,w,d,elevation+.323,light);
    }
    if (spire) {
      if (tile.booth || tile.logHere || tile.extraction) transferTile({...tile,cover:false},true,box,plate,face);
      if (y === 4 || y === 1) {
        plate(x + .09,y + .08,.82,.038,elevation+.011,light);
        plate(x + .09,y + .86,.82,.038,elevation+.011,light);
      }
    } else {
      if (tile.relay) {
        platformTile(tile, {...environment, integrity:environment.panel ? environment.integrity : 0},box,plate);
        for (const side of [.08,.84]) box(x+side,y+.12,elevation,.08,.76,.14,alloy);
      }
      if (tile.tracePanel) {
        box(x + .22,y + .16,elevation,.56,.50,.37,alloy);
        box(x + .30,y + .24,elevation+.37,.40,.25,.042,[light,light,light]);
      }
      if (y === 3 || y === 5) plate(x + .10,y + .84,.80,.045,elevation+.013,light);
    }
  }

  // Distinct Deepworks environments, using the same selectable board projection.
  function deepworksTile(tile, environment, time, box, plate, face, detail) {
    const {x,y,elevation=0}=tile;
    const foundry=environment.site==='deepworks-foundry';
    const sentinel=environment.site==='deepworks-sentinel';
    const alloy=foundry?['#7595a9','#28435b','#3e637c']:
      sentinel?['#9a84b4','#362642','#604c72']:['#a88e74','#483a35','#826953'];
    const accent=foundry?'#9fe6ff':sentinel?'#dbafff':'#ffd09c';
    if(tile.wall){
      const edge=x===0||y===0||x===10||y===7;
      const z=edge ? .28 : .61;
      box(x+.04,y+.04,0,.92,.92,z,alloy);
      box(x+.09,y+.11,z,.82,.78,.045,[alloy[2],alloy[1],alloy[2]]);
      if(detail){
        for(const a of [.17,.64]) box(x+a,y+.95,.035,.16,.035,z*.8,alloy);
        box(x+.12,y+.97,z*.62,.76,.02,.045,[accent,accent,accent]);
        if(!edge)box(x+.17,y+.18,z+.05,.66,.22,.105,alloy);
      }
      return;
    }
    if(tile.water){
      galleryTile(tile,Boolean(environment.panel),time,box,plate,face,detail);
      return;
    }
    if(tile.highGround){
      box(x+.04,y+.04,0,.92,.92,elevation,alloy);
      plate(x+.09,y+.10,.82,.045,elevation+.012,accent);
    }
    if(tile.stairs)for(let i=0;i<4;i++)box(x+.11+i*.19,y+.22,0,.19,.56,.06*(i+1),alloy);
    if(tile.cover){
      const c=tile.coverFacing;
      const [cx,cy,w,d]=c==='east'?[.78,.13,.17,.74]:c==='west'?[.05,.13,.17,.74]:
        c==='north'?[.13,.05,.74,.17]:[.13,.78,.74,.17];
      box(x+cx,y+cy,elevation,w,d,.32,alloy);
      plate(x+cx,y+cy,w,d,elevation+.323,accent);
    }
    if(tile.search){
      const lid=tile.searched?'#718c9a':accent;
      box(x+.15,y+.21,elevation,.70,.56,.23,alloy);
      box(x+.19,y+.25,elevation+.23,.62,.48,.054,[lid,alloy[1],alloy[2]]);
      if(detail)for(const a of [.24,.68])box(x+a,y+.24,elevation+.285,.07,.50,.025,alloy);
    }
    if(tile.tracePanel){
      const online=environment.panels?.includes(tile.tracePanel)||environment.panel===tile.tracePanel;
      const lamp=online?'#a8f8e9':'#edb67b';
      box(x+.20,y+.18,elevation,.60,.55,.36,alloy);
      box(x+.30,y+.25,elevation+.36,.40,.35,.05,[lamp,lamp,lamp]);
      if(detail)box(x+.38,y+.25,elevation+.41,.24,.16,.035,[alloy[1],alloy[1],alloy[1]]);
    }
    if(tile.relay){
      platformTile(tile,{...environment,integrity:environment.panel?environment.integrity:0},box,plate);
      for(const a of [.10,.81])box(x+a,y+.13,elevation,.09,.74,.16,alloy);
    }
    if(!tile.path&&!tile.selected&&!tile.pulseMarked){
      if(!foundry&&!sentinel&&(y===3||y===6)){
        for(const a of [.18,.8])plate(x+.08,y+a,.84,.03,elevation+.014,accent);
        if(detail)for(const a of [.16,.46,.76])plate(x+a,y+.20,.025,.58,elevation+.013,alloy[2]);
      }else if(foundry&&(x===5||x===6)){
        for(const a of [.12,.83])plate(x+a,y+.07,.04,.86,elevation+.014,accent);
      }else if(sentinel&&(x===4||x===7||y===3)){
        const glow=environment.surge?'#ff9cab':'#c0a5ff';
        plate(x+.10,y+.86,.8,.035,elevation+.014,glow);
        if(detail)plate(x+.86,y+.10,.035,.8,elevation+.014,glow);
      }
    }
  }

  function glasslineTile(tile, environment, time, box, plate, face, detail) {
    const {x,y,elevation=0}=tile, site=environment.site;
    const accent=site==='glassline-vault'?'#cdb6ff':site==='glassline-bridge'?'#9ed7f5':'#f4b1d0';
    const alloy=site==='glassline-vault'?['#9686b9','#312944','#64537f']:site==='glassline-bridge'?['#80a9c6','#253b51','#526e8a']:['#b98a9e','#493044','#80576e'];
    if(tile.wall){
      box(x+.05,y+.05,0,.9,.9,.51,alloy);
      box(x+.10,y+.10,.51,.8,.8,.045,alloy);
      if(detail)for(const a of [.19,.65])box(x+a,y+.93,.09,.12,.035,.35,alloy);
      plate(x+.14,y+.12,.72,.055,.559,accent);return;
    }
    if(tile.highGround||tile.stairs||tile.cover)deepworksTile(tile,environment,time,box,plate,face,detail);
    if(!tile.selected&&!tile.path && (site==='glassline-vault'?y===3:site==='glassline-bridge'?x===5:y===4)){
      for(const a of [.10,.86])plate(x+a,y+.08,.035,.84,elevation+.018,accent);
    }
    if(tile.search){
      box(x+.22,y+.25,elevation,.56,.50,.27,alloy);
      box(x+.29,y+.30,elevation+.27,.42,.37,.045,alloy);
      plate(x+.34,y+.35,.32,.24,elevation+.318,tile.searched?'#8fa3b8':accent);
    }
    if(tile.keyLocked){
      box(x+.20,y+.24,elevation,.60,.52,.18,alloy);
      plate(x+.30,y+.34,.40,.32,elevation+.185,'#ffd28c');
    }
    if(tile.controlZone||tile.extraction){
      const glow=tile.controlZone?(tile.controlZone.held?'#d6c4ff':'#e9b877'):(tile.lockedExit?'#ffad8b':accent);
      for(const a of [.12,.84]){
        plate(x+a,y+.12,.045,.76,elevation+.025,glow);
        plate(x+.12,y+a,.76,.045,elevation+.025,glow);
      }
      plate(x+.38,y+.38,.24,.24,elevation+.027,glow);
      if(detail&&tile.extraction)for(const a of [.12,.80])box(x+a,y+.12,elevation,.08,.12,.25,alloy);
    }
  }

  function commandTile(tile, box, plate) {
    const { x, y } = tile;
    const steel = ['#4a4e64', '#232737', '#33394d'];
    const light = ['#ac92e7', '#61517f', '#8070ad'];
    const screen = ['#28243d', '#6c59a1', '#443969'];
    box(x + 0.01, y + 0.01, -0.23, 0.98, 0.98, 0.22, steel);
    if (y === 2) {
      box(x + 0.03, y + 0.06, 0, 0.94, 0.20, 1.05, steel);
      if (x >= 3 && x <= 7) {
        box(x + 0.03, y + 0.26, 0.40, 0.94, 0.045, 0.51, screen);
        box(x + 0.03, y + 0.31, 0.42, 0.94, 0.025, 0.035, light);
        box(x + 0.19, y + 0.31, 0.54, 0.62, 0.025, 0.035 * (1 + x % 3), light);
      } else {
        box(x + 0.43, y + 0.27, 0.19, 0.12, 0.035, 0.65, light);
      }
    }
    if (y === 3 && (x === 2 || x === 8)) {
      box(x + 0.09, y + 0.15, 0, 0.82, 0.55, 0.43, steel);
      plate(x + 0.20, y + 0.22, 0.60, 0.26, 0.432, '#8a79b8');
    }
    if (y === 4 && tile.actor) {
      plate(x + 0.06, y + 0.06, 0.88, 0.88, 0.002, '#433954');
      plate(x + 0.16, y + 0.87, 0.68, 0.045, 0.004, '#bfa4fc');
    }
    if (y === 5) plate(x + 0.01, y + 0.75, 0.98, 0.055, 0.004, '#967dbd');
  }

  function estateTile(tile, box, plate) {
    const { x, y, prop, level, site } = tile;
    const wood = ['#af805b', '#4e3835', '#755442'];
    const iron = ['#868a9e', '#303541', '#545c6e'];
    const fabric = ['#9b80bc', '#4e3d64', '#695480'];
    const amber = ['#ffe7a8', '#a86d3a', '#d29854'];
    const place = (left, top, z, width, depth, height, material) =>
      box(x + left, y + top, z, width, depth, height, material);
    if (site === 'camp') {
      plate(x + .075, y + .075, .85, .85, .004, '#1d2634');
      plate(x + .135, y + .135, .73, .73, .005, prop ? '#485661' : '#323c49');
      for (const offset of [.15, .79]) {
        plate(x + offset, y + .14, .058, .055, .007, '#f6c793');
        plate(x + offset, y + .80, .058, .055, .007, '#f6c793');
      }
      const facilities = {
        clinic: ['#b5d1c6', '#405b59', '#677e7e'],
        workshop: ['#b3805d', '#69413b', '#885947'],
        command: ['#789db3', '#33455f', '#506c83']
      };
      const material = facilities[prop];
      if (!material) return;
      place(.17,.20,0,.65,.56,.095,iron);
      place(.22,.24,.095,.55,.47,.31,material);
      place(.18,.20,.405,.63,.55,.075,material);
      place(.44,.712,.097,.13,.027,.188,iron);
      place(.29,.718,.277,.109,.022,.051,amber);
      place(.62,.718,.277,.092,.022,.051,amber);
      if (prop === 'clinic') {
        place(.37,.34,.481,.25,.079,.017,['#f0ede1','#5e3034','#bd5554']);
        place(.455,.26,.481,.079,.24,.018,['#f0ede1','#5e3034','#bd5554']);
      } else if (prop === 'workshop') {
        place(.55,.33,.48,.14,.13,.18,iron);
        place(.53,.315,.66,.18,.16,.05,iron);
      } else {
        place(.31,.33,.48,.24,.18,.05,iron);
        place(.412,.39,.53,.035,.037,.31,iron);
        place(.345,.38,.75,.17,.058,.033,amber);
      }
      if (level > 1) {
        place(.21,.31,.47,.118,.27,.13,iron);
        place(.225,.325,.60,.086,.23,.031,amber);
      }
      return;
    }

    plate(x + .047, y + .047, .906, .906, .006, '#5a4240');
    for (let plank = 0; plank < 4; plank++) {
      plate(x + .055 + plank * .225, y + .055, .211, .89, .007, plank % 2 ? '#70554c' : '#634b49');
    }
    switch (prop) {
      case 'bed':
        place(.20,.10,.025,.58,.79,.13,wood);
        place(.23,.15,.155,.52,.69,.066,fabric);
        place(.27,.19,.223,.43,.20,.048,['#f2e3db','#8c7881','#b5a3ae']);
        place(.19,.09,.04,.6,.07,.29,wood);
        break;
      case 'rug':
        plate(x + .125,y + .16,.75,.68,.012,'#b7786d');
        plate(x + .165,y + .20,.67,.60,.014,'#733f4e');
        plate(x + .36,y + .36,.28,.28,.016,'#e9b989');
        break;
      case 'table':
      case 'chair': {
        const inset = prop === 'table' ? .20 : .31;
        const surface = prop === 'table' ? .31 : .20;
        for (const left of [inset + .035, .90 - inset]) {
          for (const top of [inset + .035, .90 - inset]) place(left,top,.02,.063,.063,surface,wood);
        }
        place(inset,inset,surface,1 - 2 * inset,1 - 2 * inset,.062,wood);
        if (prop === 'chair') place(inset,inset,surface,1 - 2 * inset,.065,.23,wood);
        break;
      }
      case 'plant':
        place(.33,.33,.016,.34,.33,.20,wood);
        place(.47,.46,.20,.053,.05,.28,['#779669','#304739','#4c7254']);
        for (const [dx, dy, z] of [[.29,.41,.30],[.46,.35,.40],[.45,.52,.35],[.39,.43,.46]]) {
          place(dx,dy,z,.22,.14,.07,['#a8c476','#426450','#629666']);
        }
        break;
      case 'lamp':
        place(.34,.35,.015,.31,.30,.06,iron);
        place(.47,.47,.075,.05,.05,.46,iron);
        place(.33,.37,.53,.34,.27,.105,amber);
        break;
      case 'shelf':
        for (const left of [.18,.75]) place(left,.27,.02,.07,.42,.62,wood);
        place(.22,.28,.14,.55,.40,.04,wood);
        place(.22,.28,.36,.55,.40,.04,wood);
        place(.19,.26,.62,.63,.44,.055,wood);
        for (let book = 0; book < 5; book++) {
          place(.25 + .09 * book,.43,.4,.059,.18,.12 + .03 * (book % 3),book % 2 ? fabric : amber);
        }
        break;
      case 'banner':
        place(.32,.46,.014,.36,.09,.055,iron);
        place(.47,.46,.07,.047,.05,.59,iron);
        place(.20,.44,.62,.60,.061,.04,amber);
        place(.23,.48,.26,.54,.03,.36,fabric);
        place(.43,.516,.39,.14,.012,.128,amber);
        break;
    }
  }

  function obscuresUnit(project, wall, unit) {
    const wallCenter = project(wall.x + 0.5, wall.y + 0.5, 0);
    const unitCenter = project(unit.x + 0.5, unit.y + 0.5, 0);
    if (wallCenter[2] <= unitCenter[2]) return false;
    const corners2d = [0, 0.55].flatMap(z =>
      corners(wall.x, wall.y, z, 0.04).map(coords => project(...coords)));
    const left = Math.min(...corners2d.map(point => point[0]));
    const right = Math.max(...corners2d.map(point => point[0]));
    const top = Math.min(...corners2d.map(point => point[1]));
    const bottom = Math.max(...corners2d.map(point => point[1]));
    return [0.12, 0.34, 0.56].some(z => {
      const [x, y] = project(unit.x + 0.5, unit.y + 0.5, z);
      return x >= left && x <= right && y >= top && y <= bottom;
    });
  }

  const strikeStyles = {
    Sword: { reach: 0.19, draw: 0.09, swing: 1.1, lift: 0.025, peak: 0.43 },
    Lance: { reach: 0.29, draw: 0.065, swing: 0.35, lift: 0.016, peak: 0.35 },
    Gun: { reach: -0.065, draw: 0.014, swing: -0.36, lift: 0.010, peak: 0.30 },
    Carbine: { reach: -.07, draw: .02, swing: -.31, lift: .012, peak: .31 },
    Crossbow: { reach: -.04, draw: .04, swing: -.22, lift: .02, peak: .39 },
    Staff: { reach: .13, draw: .08, swing: .87, lift: .045, peak: .44 },
    Greatsword: { reach: .22, draw: .14, swing: 1.57, lift: .054, peak: .54 },
    Daggers: { reach: 0.26, draw: 0.04, swing: 1.48, lift: 0.022, peak: 0.32 },
    Axe: { reach: 0.17, draw: 0.12, swing: 1.62, lift: 0.044, peak: 0.52 },
    Shield: { reach: 0.21, draw: 0.06, swing: 0.62, lift: 0.01, peak: 0.39 },
    Railgun: { reach: -0.11, draw: 0.025, swing: -0.53, lift: 0.018, peak: 0.44 },
    Hammer: { reach: 0.13, draw: 0.12, swing: 1.35, lift: 0.075, peak: 0.60 }
  };
  const strikeStyle = attack => strikeStyles[attack.branch] ?? (attack.ranged ? strikeStyles.Gun : strikeStyles.Sword);
  const strikeProgress = (attack, time) => attack.retaliation ? (time - 0.48) / 0.52 : time;
  const pulse = (time, start, end) => Math.sin(Math.PI * Math.max(0, Math.min(1, (time - start) / (end - start))));

  function battlePose(unit, attacks, time) {
    const pose = { x: 0, y: 0, lift: 0, crouch: 0, tilt: 0, weapon: 0 };
    for (const attack of attacks) {
      const progress = strikeProgress(attack, time);
      if (progress <= 0 || progress >= 1) continue;
      const style = strikeStyle(attack);
      if(attack.aid){
        if(attack.attacker===unit.id){pose.lift+=.025*pulse(progress,0,1);pose.weapon+=.35*pulse(progress,0,1);}
        continue;
      }
      const length = Math.hypot(attack.to.x - attack.from.x, attack.to.y - attack.from.y) || 1;
      const dx = (attack.to.x - attack.from.x) / length;
      const dy = (attack.to.y - attack.from.y) / length;
      if (attack.attacker === unit.id) {
        const windup = pulse(progress, 0, style.peak);
        const impact = pulse(progress, style.peak * 0.65, 1);
        const step = style.reach * impact - style.draw * windup;
        pose.x += dx * step;
        pose.y += dy * step;
        pose.lift += style.lift * windup;
        pose.tilt += step * 0.46;
        pose.weapon += style.swing * (impact - windup);
        pose.dx = dx;
        pose.dy = dy;
      }
      if (attack.defender === unit.id) {
        const reaction = pulse(progress, style.peak * 0.8, 1);
        if (!attack.damage) {
          pose.x -= dy * 0.21 * reaction;
          pose.y += dx * 0.21 * reaction;
          pose.crouch += 0.09 * reaction;
        } else if (attack.blocked) {
          pose.x -= dx * 0.032 * reaction;
          pose.y -= dy * 0.032 * reaction;
          pose.crouch += 0.16 * reaction;
          pose.weapon += 0.46 * reaction;
        } else {
          pose.x += dx * 0.095 * reaction;
          pose.y += dy * 0.095 * reaction;
          pose.crouch += 0.10 * reaction;
          if (attack.fallen) pose.fall = Math.max(0, (progress - style.peak) / (1 - style.peak));
        }
      }
    }
    return pose;
  }

  function paint(canvas, index, tiles, previous, attacks, moves, animate, studio = false, hideLabels = studio, environment = null, stillTime = 1, view = {}) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const project = camera(index, studio, view);
    const enhanced = view.detail !== 'performance';
    const resolution = enhanced ? 2 : 1;
    canvas.width = width * resolution;
    canvas.height = height * resolution;
    let frame = 0;
    const first = performance.now();
    const [horizon, darkness, accent] = scenery[environment?.site] ?? defaultScenery;
    const frameDuration = (environment?.departed ? 1400 : duration) * (view.pace ?? 1);
    const lastActors = new Map(previous.map(unit => [unit.id, unit]));
    const protectedUnits = view.fadeWalls ? tiles.filter(tile => tile.actor && (tile.active || tile.selected)) : [];
    const fadedWalls = new Set(tiles.filter(tile => tile.wall &&
      protectedUnits.some(unit => obscuresUnit(project, tile, unit))));

    const elevations = new Map(tiles.filter(tile => tile.elevation).map(tile => [tile.x + ',' + tile.y, tile.elevation]));
    const heightAt = ({ x, y }) => elevations.get(x + ',' + y) ?? 0;

    function position(unit, time) {
      const prior = lastActors.get(unit.id) ?? unit;
      const path = moves.get(unit.id) ?? [prior, unit];
      const progress = time * (path.length - 1);
      const index = Math.min(path.length - 2, Math.floor(progress));
      const a = path[index], b = path[index + 1], fraction = progress - index;
      return [a.x + (b.x - a.x) * fraction, a.y + (b.y - a.y) * fraction,
        heightAt(a) + (heightAt(b) - heightAt(a)) * fraction];
    }

    function render(now) {
      if (!canvas.isConnected) return;
      const time = animate ? Math.min(1, (now - first) / frameDuration) : stillTime;
      const ease = 1 - (1 - time) ** 3;
      const faces = [];
      let projectModel = project;
      let opacity = 1;
      ctx.setTransform(resolution, 0, 0, resolution, 0, 0);
      ctx.clearRect(0, 0, width, height);
      if (ctx.createLinearGradient) {
        const sky = ctx.createLinearGradient(0, 0, width * 0.24, height);
        sky.addColorStop(0, horizon);
        sky.addColorStop(0.66, darkness);
        sky.addColorStop(1, '#080c13');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, width, height);
        light(ctx, width * 0.23, 112, 360, accent, 0.19, 0.57);
        light(ctx, width * 0.82, height * 0.74, 250, accent, 0.11, 0.67);
        if (!studio && !['room', 'camp'].includes(environment?.site)) {
          if (enhanced) cityBackdrop(ctx, darkness, accent, index, view, environment?.site);
          else for (let i = 0; i < 23; i++) {
            const x = 39 * i + 9;
            const top = 120 - (i * 59 % 112);
            ctx.fillStyle = darkness + '99';
            ctx.fillRect(x, top, 29 + i % 4 * 4, 160 - top);
            ctx.fillStyle = accent + '39';
            for (let j = top + 10; j < 125; j += 13) ctx.fillRect(x + 9, j, 3, 1);
          }
        }
      }

      function outline(points, fill, stroke, lineWidth = 1) {
        ctx.beginPath();
        for (const [i, [x, y]] of points.entries()) {
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        if (fill) {
          ctx.fillStyle = fill;
          ctx.fill();
        }
        if (stroke) {
          ctx.lineWidth = lineWidth;
          ctx.strokeStyle = stroke;
          ctx.stroke();
        }
      }

      function plate(x, y, w, d, z, color) {
        outline([[x,y,z], [x+w,y,z], [x+w,y+d,z], [x,y+d,z]].map(point => project(...point)), color);
      }

      function face(points, color, edge) {
        const pixels = points.map(point => projectModel(...point));
        const depth = pixels.reduce((sum, p) => sum + p[2], 0) / pixels.length;
        faces.push({ depth, pixels, color, edge, opacity });
      }

      function box(x, y, z, w, d, h, colors) {
        const a = [x, y, z], b = [x + w, y, z], c = [x + w, y + d, z], e = [x, y + d, z];
        const [at, bt, ct, et] = [a, b, c, e].map(p => [p[0], p[1], p[2] + h]);
        if (view.orbit) {
          visibleFace([at, bt, ct, et], colors[0]);
          visibleFace([b, a, at, bt], colors[2]);
          visibleFace([c, b, bt, ct], colors[2]);
          visibleFace([e, c, ct, et], colors[1]);
          visibleFace([a, e, et, at], colors[1]);
        } else {
          face([at, bt, ct, et], colors[0]);
          face([e, c, ct, et], colors[1]);
          if (index < 2) face([a, e, et, at], colors[2]);
          else face([b, c, ct, bt], colors[2]);
        }
      }

      function visibleFace(points, color) {
        const projected = points.map(point => projectModel(...point));
        const area = projected.reduce((sum, [x, y], i) => {
          const next = projected[(i + 1) % projected.length];
          return sum + x * next[1] - y * next[0];
        }, 0);
        if (area > 0) face(points, color);
      }

      function sculpt(x, y, sections, shades) {
        const ring = [[-.36,-1],[.36,-1],[.79,-.79],[1,-.36],[1,.36],[.79,.79],
          [.36,1],[-.36,1],[-.79,.79],[-1,.36],[-1,-.36],[-.79,-.79]];
        const rings = sections.map(([z, w, d, dx = 0, dy = 0]) =>
          ring.map(([a, b]) => [x + dx + a * w / 2, y + dy + b * d / 2, z]));
        for (let level = 1; level < rings.length; level++) {
          const lower = rings[level - 1], upper = rings[level];
          for (let i = 0; i < ring.length; i++) {
            const next = (i + 1) % ring.length;
            const shade = i >= 5 && i <= 7 ? 0 : i >= 3 && i <= 9 ? 2 : 1;
            visibleFace([lower[next], lower[i], upper[i], upper[next]], shades[shade]);
          }
        }
        visibleFace(rings.at(-1), shades[0]);
      }

      function tailoredFigure(unit, x, y, stride, armor, coat, tint, dark, steel) {
        const skin = {
          rook: ['#c48e70', '#a3705b', '#8b594e'],
          iven: ['#edd3c8', '#c29e92', '#a6827d'],
          nera: ['#ae7962', '#88594c', '#754a44'],
          tarn: ['#d3a782', '#a67c61', '#916854'],
          vey: ['#d2a07e', '#ac7d62', '#8b604f'],
          cairn: ['#c58f68', '#9d6c50', '#805643'],
          sable: ['#d4a391', '#af7f71', '#8f6261'],
          lumen: ['#a67158', '#825440', '#664234']
        }[unit.id] ?? [unit.appearance.skin, unit.appearance.skin, '#805649'];
        const hair = {
          rook: ['#523743', '#342331', '#251d2a'],
          iven: ['#e2e7f1', '#a9bbce', '#8292ac'],
          nera: ['#594157', '#3c2b40', '#2d2132'],
          tarn: ['#685249', '#4f3e37', '#3a302f'],
          vey: ['#664957', '#45303d', '#342634'],
          cairn: ['#544335', '#392e28', '#2b2321'],
          sable: ['#70546b', '#51384e', '#3b2a41'],
          lumen: ['#513745', '#3a2736', '#2b1d2c']
        }[unit.id] ?? ['#4d404a', '#221d2a', '#38303a'];
        const faceted = (cx, cy, sections, shades) => sculpt(x + cx, y + cy, sections, shades);
        const nightwatch = unit.cosmetics?.outfit === 'nightwatch';
        const silver = ['#ebe7f7', '#9f9bb0', '#c6bdd1'];
        const broad = ['iven', 'tarn', 'cairn'].includes(unit.id) || ['Greatsword', 'Shield', 'Hammer'].includes(unit.branch);
        const leg = broad ? 0.128 : 0.101;
        for (const side of [-1, 1]) {
          const hip = side * (broad ? 0.093 : 0.076);
          const step = -side * stride;
          faceted(hip, step + 0.033, [[0.02, leg, 0.19], [0.07, leg, 0.19], [0.14, leg * 0.82, 0.12, 0, -0.035]], dark);
          faceted(hip, step / 2, [[0.10, leg * 0.8, 0.12], [0.21, leg * 0.85, 0.13], [0.29, leg, 0.15]], coat);
          if (broad) faceted(hip, step / 2 + 0.067, [[0.10, leg * 0.74, 0.035], [0.21, leg, 0.048]], steel);
          const shoulder = side * (armor / 2 + 0.046);
          faceted(shoulder, 0, [[0.27, 0.065, 0.075, side * 0.025, 0.045], [0.37, 0.091, 0.102],
            [0.49, 0.11, 0.14]], coat);
          faceted(shoulder, 0.045, [[0.27, 0.075, 0.083], [0.33, 0.091, 0.102]], dark);
          if (broad || nightwatch && side < 0) {
            faceted(shoulder, -0.01, [[0.415, 0.135, 0.18], [0.495, 0.158, 0.20], [0.55, 0.096, 0.145]],
              nightwatch && side < 0 ? silver : steel);
          }
        }
        faceted(0, 0, [[0.24, armor * 0.87, 0.23], [0.34, armor * 0.8, 0.20],
          [0.48, armor, 0.24], [0.54, armor * 0.73, 0.19]], coat);
        faceted(0, 0, [[0.257, armor * 0.93, 0.245], [0.307, armor * 0.89, 0.235]], dark);
        box(x - 0.036, y + 0.118, 0.265, 0.072, 0.025, 0.034, nightwatch ? silver : steel);
        for (const side of [-1, 1]) {
          const beltX = x + side * armor * 0.37 - 0.026;
          box(beltX, y + 0.095, 0.23, 0.052, 0.053, 0.074, dark);
          box(beltX + 0.006, y + 0.15, 0.27, 0.04, 0.008, 0.022, steel);
          const ear = side * 0.082;
          faceted(ear, 0.013, [[0.636, 0.028, 0.04], [0.676, 0.03, 0.043], [0.691, 0.017, 0.025]], skin);
        }
        box(x - 0.024, y + 0.076, 0.602, 0.048, 0.012, 0.007, [skin[2], skin[2], skin[1]]);
        if (nightwatch || unit.appearance?.hair === 'hood' || ['rook', 'nera', 'sable', 'lumen'].includes(unit.id)) {
          const hem = nightwatch ? 0.055 : ['nera', 'lumen'].includes(unit.id) ? 0.16 : 0.195;
          for (const side of [-1, 1]) {
            const shift = side * (nightwatch ? 0.09 : 0.047);
            faceted(shift, -0.103, [[hem + (nightwatch && side > 0 ? 0.065 : 0), armor * 0.59, 0.095, side * 0.04, -0.065],
              [0.31, armor * 0.52, 0.092], [0.475, armor * 0.5, 0.065]], coat);
          }
          if (nightwatch) box(x - armor / 3, y + 0.123, 0.32, 0.022, 0.016, 0.14, silver);
        }
        if (unit.id === 'iven') {
          faceted(0, 0.09, [[0.31, 0.24, 0.07], [0.40, 0.33, 0.11], [0.50, 0.32, 0.09]], ['#b4d8e5','#698696','#547289']);
        } else if (unit.id === 'tarn') {
          for (const z of [0.34, 0.405, 0.47]) faceted(0, 0.09, [[z, 0.29, 0.083], [z + 0.05, 0.34, 0.096]], steel);
        } else if (unit.id === 'nera') {
          faceted(-0.16, -0.01, [[0.22, 0.10, 0.16], [0.37, 0.13, 0.17]], coat);
          box(x - 0.205, y + 0.067, 0.308, 0.092, 0.025, 0.028, [tint, tint, tint]);
        } else if (unit.id === 'vey') {
          faceted(0, 0.09, [[0.30, 0.25, 0.06], [0.49, 0.26, 0.10]], ['#a49a69', '#6b6248', '#514b3d']);
          for (const offset of [-0.080, 0, 0.080]) box(x + offset - 0.025, y + 0.126, 0.315, 0.05, 0.044, 0.085, dark);
          box(x - 0.17, y - 0.19, 0.33, 0.25, 0.085, 0.15, steel);
        } else if (unit.id === 'cairn') {
          faceted(0, 0.10, [[0.31, 0.24, 0.09], [0.43, 0.37, 0.105], [0.51, 0.30, 0.08]],
            ['#ae9779', '#806a54', '#5e5146']);
          box(x - 0.182, y + 0.16, 0.349, 0.364, 0.026, 0.045, silver);
        } else if (unit.id === 'sable') {
          faceted(0, 0, [[0.49, 0.21, 0.23], [0.59, 0.163, 0.176]], ['#894e65', '#563245', '#673e52']);
          faceted(0.13, -0.137, [[0.29, 0.11, 0.065, 0.05, -0.06], [0.55, 0.078, 0.05]], [tint, '#844244', '#aa5760']);
        } else if (unit.id === 'lumen') {
          faceted(0, 0.085, [[0.27, 0.26, 0.07], [0.43, 0.31, 0.10], [0.49, 0.24, 0.07]],
            ['#8e829b', '#5a4f69', '#736782']);
          box(x + 0.115, y + 0.118, 0.347, 0.093, 0.063, 0.095, [tint, coat[1], coat[2]]);
        } else {
          faceted(0, 0, [[0.48, 0.163, 0.19], [0.562, 0.151, 0.174]], [tint, '#894a3e', '#aa5d4d']);
          faceted(-0.12, -0.14, [[0.35, 0.083, 0.05, -0.06, -0.05], [0.54, 0.082, 0.04]], [tint, '#894a3e', '#aa5d4d']);
        }
        faceted(0, 0.013, [[0.52, 0.092, 0.101], [0.582, 0.105, 0.113]], skin);
        faceted(0, 0.012, [[0.56, 0.091, 0.119, 0, 0.015], [0.625, 0.158, 0.16],
          [0.715, 0.169, 0.164], [0.755, 0.126, 0.128]], skin);
        for (const side of [-1, 1]) box(x + side * 0.034 - 0.014, y + 0.094, 0.666, 0.028, 0.007, 0.012, dark);
        faceted(0, 0.103, [[0.627, 0.02, 0.029], [0.659, 0.029, 0.034], [0.687, 0.015, 0.013]], skin);
        faceted(0, -0.025, [[0.675, 0.173, 0.12], [0.737, 0.197, 0.184], [0.793, 0.126, 0.132]], hair);
        if (unit.appearance?.hair === 'hood') {
          faceted(0, -.049, [[.57,.18,.14], [.69,.219,.203], [.75,.208,.208], [.817,.126,.14]], coat);
          for (const side of [-1, 1]) {
            faceted(side * .089, .02, [[.57,.038,.107], [.70,.04,.144], [.76,.043,.13]], coat);
          }
        } else if (unit.appearance?.hair === 'braid') {
          faceted(.059, -.087, [[.61,.124,.096], [.74,.158,.113], [.789,.102,.09]], hair);
          for (let i = 0; i < 4; i++) {
            const z = .67 - i * .051;
            faceted(.077 + (i % 2) * .022, -.112 - i * .01,
              [[z - .06,.044,.059], [z,.064,.07]], hair);
          }
        } else if (unit.appearance?.hair === 'crest') {
          faceted(-.035, .022, [[.69,.066,.146,0,.035], [.799,.13,.15], [.855,.045,.089,.03,-.035]], hair);
        } else if (unit.appearance?.hair === 'crop') {
          faceted(0, .015, [[.725,.176,.167], [.766,.189,.177], [.793,.141,.119]], hair);
        } else if (unit.id === 'nera') {
          faceted(0, -0.104, [[0.51, 0.185, 0.084], [0.64, 0.208, 0.105], [0.751, 0.177, 0.119]], hair);
          for (const side of [-1, 1]) faceted(side * 0.081, 0.011, [[0.565, 0.045, 0.083], [0.745, 0.079, 0.11]], hair);
        } else if (unit.id === 'vey') {
          faceted(-0.042, 0.042, [[0.669, 0.061, 0.092, -0.008, 0.035],
            [0.77, 0.102, 0.139], [0.819, 0.062, 0.097, 0.048]], hair);
          box(x - 0.078, y + 0.098, 0.655, 0.157, 0.024, 0.020, ['#d7c294', '#74684b', '#a38a5d']);
        } else if (unit.id === 'cairn') {
          faceted(0, -0.011, [[0.728, 0.164, 0.160], [0.773, 0.155, 0.142]], hair);
          faceted(0, 0.084, [[0.552, 0.074, 0.058], [0.609, 0.127, 0.071], [0.631, 0.139, 0.045]], hair);
        } else if (unit.id === 'sable') {
          faceted(0.063, 0.039, [[0.682, 0.065, 0.107, 0.025, 0.032], [0.776, 0.119, 0.137],
            [0.837, 0.069, 0.09, -0.045]], hair);
          faceted(-0.042, -0.101, [[0.655, 0.061, 0.063, -0.029, -0.024], [0.763, 0.090, 0.101]], hair);
        } else if (unit.id === 'lumen') {
          faceted(0, -0.103, [[0.66, 0.161, 0.104], [0.767, 0.174, 0.128]], hair);
          for (const [z, offset] of [[0.66, 0.005], [0.60, -0.02], [0.54, 0.005]]) {
            faceted(0.061 + offset, -0.126, [[z, 0.058, 0.078], [z + 0.072, 0.100, 0.109]], hair);
          }
        } else if (unit.id !== 'tarn') {
          for (const lane of [-1, 0, 1]) {
            const sweep = unit.id === 'iven' ? -0.025 : 0.037;
            faceted(lane * 0.057, 0.055, [[0.68 + lane * sweep, 0.032, 0.043, sweep, 0.023],
              [0.771, 0.074, 0.116], [0.818 - Math.abs(lane) * 0.017, 0.041, 0.073, -sweep]], hair);
          }
        } else {
          faceted(0, 0.081, [[0.563, 0.087, 0.060], [0.605, 0.126, 0.058], [0.628, 0.142, 0.026]], hair);
        }
        if (unit.cosmetics?.outfit === 'silverline') {
          faceted(0, 0.025, [[0.39, armor * 0.84, 0.248], [0.48, armor * 1.17, 0.27], [0.525, armor * 0.77, 0.19]], silver);
        } else if (unit.cosmetics?.outfit === 'cinder') {
          for (const side of [-1, 1]) faceted(side * (armor / 2 + 0.037), 0.045,
            [[0.267, 0.084, 0.098], [0.365, 0.122, 0.138]], [tint, coat[1], coat[2]]);
        }
        if (unit.cosmetics?.outfit === 'pumpjacket') {
          const trim = ['#dfbb77', '#836b43', '#b58d56'];
          for (const side of [-1, 1]) {
            faceted(side * (armor * 0.5 + 0.032), 0.015,
              [[0.31, 0.101, 0.178], [0.44, 0.109, 0.19], [0.49, 0.069, 0.13]], coat);
            faceted(side * armor * 0.31, -0.13, [[0.32, 0.066, 0.025], [0.36, 0.066, 0.025]], trim);
          }
          faceted(0, 0.014, [[0.473, armor * 0.83, 0.212], [0.548, armor * 0.76, 0.18]], coat);
        }
      }

      function model(unit, x, y, pose, elevation) {
        const tint = unit.id === 'iron-sentinel' ? '#d7aaff' : unit.side === 'enemy' ? '#ff967c' : palette[unit.spirit] ?? '#78e4cb';
        const dark = ['#414451', '#23242e', '#30323d'];
        const steel = ['#a0a3ae', '#606470', '#767987'];
        const heavy = ['Shield', 'Hammer', 'Axe'].includes(unit.branch);
        const armor = { rook: 0.25, iven: 0.40, tarn: 0.38, nera: 0.24, vey: 0.30,
          cairn: 0.37, sable: 0.23, lumen: 0.27, 'iron-sentinel': .42 }[unit.id] ?? (heavy ? 0.38 : 0.28);
        const coat = globalThis.Silver?.cosmetics[unit.cosmetics?.outfit]?.colors ?? (unit.side === 'enemy' ?
          (unit.id==='iron-sentinel'?['#9a8aae','#30243b','#6c5b86']:['#827062', '#302831', '#554149']) : unit.appearance ?
            [unit.appearance.uniform, '#262937', unit.appearance.uniform] : ['#596272', '#242b38', '#3a4253']);
        const weaponStyle = globalThis.Silver?.cosmetics[unit.cosmetics?.effect]?.colors;
        const stride = time < 1 && lastActors.get(unit.id)?.x !== undefined &&
          (lastActors.get(unit.id).x !== unit.x || lastActors.get(unit.id).y !== unit.y)
          ? Math.sin(time * 14) * 0.11 : 0;
        x += 0.5;
        y += 0.46;
        const fall = pose.fall ?? 0;
        opacity = 1 - fall ** 2;
        projectModel = (px, py, z) => project(px + (pose.dx ?? 0) * z * pose.tilt,
          py + (pose.dy ?? 0) * z * pose.tilt + z * fall * 0.6,
          z * (1 - pose.crouch) * (1 - fall * 0.83) + pose.lift + elevation);
        if (unit.side === 'enemy' && !unit.civilian) {
          const sentinel = unit.id === 'iron-sentinel';
          const helmet = sentinel?['#b7a3cb','#30243c','#6d598b']:['#908581', '#392e36', '#60505a'];
          const boss = environment?.boss?.x === unit.x && environment?.boss?.y === unit.y;
          const trim = sentinel?['#e7c5ff','#644b83','#a18bc5']:boss ? ['#efbe7f', '#6a4432', '#ae7752'] : steel;
          const visor = sentinel?['#f7cfff','#614183','#cc97f2']:['#ffac8a', '#772d31', '#cc584e'];
          for (const side of [-1, 1]) {
            const leg = x + side * 0.085;
            sculpt(leg, y + side * stride, [[0.015, .108, .19], [.09, .105, .17], [.25, .09, .11]], dark);
            sculpt(leg, y + .067 + side * stride, [[.09, .07, .035], [.20, .09, .045]], helmet);
            const shoulder = x + side * (armor / 2 + .04);
            sculpt(shoulder, y, [[.265, .076, .09, 0, .04], [.415, .096, .11], [.51, .108, .12]], coat);
            sculpt(shoulder, y - .015, [[.42, .11, .13], [.49, heavy ? .19 : .14, .19], [.55, .092, .12]], trim);
          }
          sculpt(x, y, [[.23, armor * .78, .21], [.34, armor * .83, .23], [.49, armor, .26],
            [.56, armor * .64, .18]], coat);
          sculpt(x, y + .105, [[.31, armor * .56, .052], [.41, armor * .83, .098], [.49, armor * .74, .07]], helmet);
          sculpt(x, y, [[.54, .135, .14], [.61, .197, .189], [.722, .211, .185], [.774, .132, .11]], helmet);
          box(x - .075, y + .092, .655, .15, .023, .030, visor);
          box(x - .044, y + .097, .585, .088, .023, .059, dark);
          if(enhanced && !boss){
            if(['Gun','Carbine','Railgun','Crossbow'].includes(unit.branch)){
              box(x+.058,y+.101,.678,.057,.036,.042,visor);
              box(x+.074,y-.018,.71,.045,.035,.095,trim);
            }else if(['Shield','Hammer','Greatsword','Axe'].includes(unit.branch)){
              box(x-armor*.53-.05,y-.09,.445,.13,.20,.12,trim);
              box(x+armor*.53-.08,y-.09,.445,.13,.20,.12,trim);
            }else if(unit.branch==='Staff'){
              sculpt(x,y-.012,[[.76,.15,.13],[.82,.115,.10],[.88,.048,.05]],trim);
            }
          }
          if (sentinel) {
            sculpt(x,y+.133,[[.365,.16,.07],[.44,.22,.08],[.51,.16,.05]],trim);
            box(x-.042,y+.19,.421,.084,.035,.062,visor);
            sculpt(x,y-.125,[[.13,.37,.06,0,-.12],[.51,.33,.06]],['#6c5c91','#332741','#4f406d']);
            for(const a of [-.12,.12])box(x+a-.036,y-.02,.74,.072,.085,.12,trim);
          } else if (boss) {
            sculpt(x, y - .15, [[.08, .40, .06, 0, -.12], [.50, .30, .05]], ['#9b5556','#4a252f','#713d47']);
            sculpt(x, y, [[.766, .182, .127], [.824, .152, .107], [.861, .065, .073]], trim);
          }
        } else {
          if (unit.civilian && (['annex', 'gallery', 'freightyard'].includes(environment?.site) || unit.episode === 'secondsignal')) {
            const workwear = ['#9d7960', '#453e47', '#69534e'];
            const vest = ['#e0ad70', '#765847', '#b58050'];
            box(x - 0.13, y - 0.08 + stride, 0.02, 0.10, 0.18, 0.22, dark);
            box(x + 0.03, y - 0.08 - stride, 0.02, 0.10, 0.18, 0.22, dark);
            box(x - 0.16, y - 0.11, 0.23, 0.32, 0.24, 0.27, workwear);
            box(x - 0.14, y + 0.115, 0.26, 0.28, 0.035, 0.23, vest);
            box(x - 0.11, y + 0.15, 0.38, 0.22, 0.018, 0.045, ['#ffe3a1', '#a88d6e', '#debd88']);
            box(x - 0.08, y - 0.08, 0.50, 0.16, 0.16, 0.16, ['#ceb5a3', '#876c62', '#ab8c7b']);
            box(x - 0.11, y - 0.10, 0.64, 0.22, 0.24, 0.037, vest);
            box(x - 0.085, y - 0.09, 0.677, 0.17, 0.18, 0.065, vest);
            box(x + 0.17, y + 0.02, 0.16, 0.12, 0.19, 0.18, steel);
            return;
          }
          if (unit.appearance || ['rook', 'iven', 'nera', 'tarn', 'vey', 'cairn', 'sable', 'lumen'].includes(unit.id)) {
            tailoredFigure(unit, x, y, stride, armor, coat, tint, dark, steel);
          } else {
            box(x - 0.13, y - 0.08 + stride, 0.02, 0.10, 0.19, 0.23, dark);
            box(x + 0.03, y - 0.08 - stride, 0.02, 0.10, 0.19, 0.23, dark);
            box(x - armor / 2, y - 0.11, 0.24, armor, 0.23, 0.28, coat);
            const outfit = unit.cosmetics?.outfit;
            if (outfit === 'nightwatch') {
              const left = x - armor / 2;
              const right = x + armor / 2;
              const hem = y - 0.27;
              const hemBase = 0.08;
              const silver = ['#e1e1ee', '#a2a0b3', '#bdbaca'];
              face([[left, y - 0.12, 0.45], [right, y - 0.12, 0.45],
                [right + 0.07, hem, hemBase + 0.03], [left - 0.08, hem, hemBase]], coat[1], coat[2]);
              face([[left - 0.08, hem, hemBase], [right + 0.07, hem, hemBase + 0.03],
                [right + 0.06, hem + 0.005, hemBase + 0.055], [left - 0.07, hem + 0.005, hemBase + 0.025]], '#a2a0b3');
              box(left - 0.10, y - 0.125, 0.44, 0.17, 0.24, 0.105, coat);
              box(left - 0.115, y - 0.08, 0.485, 0.03, 0.17, 0.045, silver);
              box(left + 0.018, y + 0.124, 0.29, 0.026, 0.018, 0.17, silver);
            } else if (outfit === 'silverline') {
              box(x - armor / 2 - 0.065, y - 0.12, 0.45, armor + 0.13, 0.24, 0.08, coat);
            } else if (outfit === 'cinder') {
              box(x - armor / 2 - 0.06, y + 0.05, 0.21, 0.105, 0.15, 0.17, coat);
              box(x + armor / 2 - 0.045, y + 0.05, 0.21, 0.105, 0.15, 0.17, coat);
            }
            box(x - armor / 2 + 0.035, y + 0.12, 0.38, armor - 0.07, 0.028, 0.032,
              [tint, tint, '#65616b']);
            box(x - 0.085, y - 0.09, 0.52, 0.17, 0.18, 0.19,
              unit.side === 'enemy' ? ['#b2a5a4', '#51424a', '#7a6264'] : ['#d5c8be', '#8e7d78', '#a99a92']);
            box(x - 0.10, y - 0.10, 0.67, 0.20, 0.20, 0.07, dark);
            box(x - armor / 2 - 0.075, y - 0.09, 0.30, 0.075, 0.14, 0.19, steel);
            box(x + armor / 2, y - 0.09, 0.30, 0.075, 0.14, 0.19, steel);
          }
        }
        if (!unit.civilian && unit.side !== 'enemy') {
          if (unit.cosmetics?.outfit === 'commandweave') {
            // Lavender command tabs and paired gold service stripes sit above the coat.
            const tabs=['#dfc8ff','#66517d','#ac91cb'],ribbon=['#ffe5aa','#8b704b','#d6b77d'];
            for (const side of [-1,1]) {
              box(x+side*(armor*.5+.018)-.048,y-.09,.453,.096,.16,.053,tabs);
              box(x+side*armor*.28-.019,y+.14,.352,.038,.024,.074,ribbon);
            }
          }
          if (unit.cosmetics?.outfit === 'glasslinecoat') {
            const trim=['#e3d8ff','#6b6089','#a79acb'];
            for(const side of [-1,1]) {
              box(x+side*armor*.42-.025,y+.145,.30,.05,.025,.16,trim);
              box(x+side*armor*.42-.05,y-.10,.455,.10,.16,.038,trim);
            }
            box(x-.055,y+.17,.265,.11,.025,.045,trim);
          }
          if (unit.cosmetics?.outfit === 'gauntletcoat') {
            const enamel=['#eee2ff','#52476c','#bba2e6'],metal=['#f8d9a1','#8b7351','#c4a373'];
            for(const side of [-1,1]){
              box(x+side*armor*.42-.044,y-.13,.46,.088,.19,.052,enamel);
              box(x+side*armor*.33-.027,y+.15,.28,.054,.025,.17,metal);
              box(x+side*armor*.32-.027,y-.16,.29,.054,.025,.14,metal);
            }
            box(x-.065,y+.175,.35,.13,.025,.065,enamel);
          }
          // Functional loadout parts sit above the existing cosmetic outfit.
          const fabric = ['#66758d','#28364b','#425671'];
          const plating = ['#a6b5c6','#526477','#76899f'];
          const armorId = unit.gear?.armor;
          if (armorId === 'reinforced-vest') {
            for (const side of [-1,1]) {
              sculpt(x+side*armor*.37,y+.118,[[.31,.105,.06],[.43,.139,.085],[.49,.108,.06]],plating);
            }
            box(x-armor*.35,y+.158,.36,armor*.7,.025,.034,[tint,fabric[1],fabric[2]]);
          } else if (armorId === 'scout-harness') {
            for (const side of [-1,1]) box(x+side*armor*.28-.017,y+.133,.29,.043,.035,.21,fabric);
            box(x-.06,y+.155,.35,.12,.04,.044,plating);
          } else if (armorId === 'fieldweave') {
            sculpt(x,y+.025,[[.26,armor*.91,.232],[.40,armor*1.03,.262],[.49,armor*.84,.235]],fabric);
            box(x-.026,y+.163,.30,.052,.025,.15,[tint,fabric[1],fabric[2]]);
          }
          const moduleId=unit.gear?.module;
          if (moduleId === 'targeting-lens') {
            box(x+.062,y+.088,.643,.051,.041,.046,['#b8e9fc','#355970','#57849a']);
            box(x+.069,y+.128,.653,.036,.011,.025,['#d5f7ff','#739fb3','#83bad4']);
          } else if (moduleId === 'guard-matrix') {
            box(x-armor*.54,y+.051,.34,.073,.123,.106,plating);
            box(x-armor*.54+.012,y+.172,.369,.048,.012,.038,[tint,tint,tint]);
          } else if (moduleId === 'mobility-actuator') {
            for (const side of [-1,1]) box(x+side*.083-.03,y+.071,.075,.06,.042,.141,[tint,fabric[1],fabric[2]]);
          }
          for(let rank=1;rank<(unit.tier??1);rank++) box(x-.075+rank*.05,y+.16,.275,.03,.016,.031,
            ['#f7d7a2','#b48056','#dec093']);
        }
        if (unit.civilian) return;
        const hand = x + armor / 2 + 0.07;
        const finish = weaponStyle ?? steel;
        if (pose.weapon) {
          const projectBody = projectModel;
          const cos = Math.cos(pose.weapon), sin = Math.sin(pose.weapon);
          projectModel = (px, py, z) => {
            const height = z - 0.36;
            const front = py - y - 0.05;
            return projectBody(px, y + 0.05 + front * cos + height * sin, 0.36 + height * cos - front * sin);
          };
        }
        if (['Gun', 'Railgun', 'Carbine'].includes(unit.branch)) {
          const rail = unit.branch === 'Railgun';
          const reach = rail ? 0.46 : unit.branch === 'Carbine' ? .37 : .31;
          box(hand - 0.015, y - 0.04, 0.33, 0.072, 0.13, 0.085, dark);
          box(hand - 0.02, y - 0.09, 0.39, 0.10, reach, 0.086, weaponStyle ?? dark);
          box(hand, y + reach - 0.11, 0.41, 0.06, 0.107, 0.043, finish);
          box(hand + 0.004, y + 0.03, 0.476, 0.049, 0.10, 0.024, rail ? [tint, tint, tint] : steel);
        } else if (unit.branch === 'Crossbow') {
          box(hand - .034, y - .10, .395, .068, .39, .065, finish);
          box(hand - .165, y + .16, .415, .33, .055, .034, finish);
          for (const side of [-1, 1]) {
            face([[hand, y - .025, .461],[hand + side * .16,y + .18,.452],
              [hand + side * .16,y + .18,.461]], '#ede1cb');
          }
          box(hand - .008,y + .04,.461,.015,.265,.019,steel);
        } else if (unit.branch === 'Staff') {
          box(hand - .017, y + .052, .065, .034, .034, .72, finish);
          sculpt(hand, y + .068, [[.73,.045,.045],[.81,.11,.105],[.89,.075,.075],[.94,.008,.008]],
            [tint, finish[1], finish[2]]);
        } else if (unit.branch === 'Shield') {
          box(hand - 0.045, y + 0.08, 0.20, 0.22, 0.055, 0.245, finish);
          box(hand + 0.025, y + 0.132, 0.275, 0.085, 0.024, 0.083, [tint, tint, tint]);
        } else if (unit.branch === 'Hammer' || unit.branch === 'Axe') {
          box(hand, y + 0.038, 0.19, 0.045, 0.042, 0.43, dark);
          if (unit.branch === 'Hammer') {
            box(hand - 0.056, y - 0.018, 0.57, 0.170, 0.145, 0.125, finish);
            box(hand - 0.064, y + 0.001, 0.59, 0.018, 0.107, 0.081, steel);
          } else {
            visibleFace([[hand - 0.12, y + 0.083, 0.66], [hand + 0.052, y + 0.083, 0.62],
              [hand + 0.052, y + 0.083, 0.55], [hand - 0.12, y + 0.083, 0.51]], finish[0]);
            box(hand - 0.105, y + 0.035, 0.55, 0.14, 0.048, 0.075, finish);
          }
        } else {
          const length = { Sword: 0.40, Greatsword: 0.53, Daggers: 0.19, Lance: 0.58 }[unit.branch];
          const blade = (grip, reach) => {
            sculpt(grip, y + .062, [[.23, .034, .039], [.35, .038, .043]], dark);
            const start = unit.branch === 'Lance' ? .61 : .34;
            if (unit.branch === 'Lance') box(grip - .012, y + .044, .12, .023, .025, .50, dark);
            const wide = unit.branch === 'Greatsword' ? 1.65 : 1;
            const tip = unit.branch === 'Lance' ? .93 : .25 + reach + .12;
            sculpt(grip, y + .062, [[start, .04 * wide, .022], [start + .045, .066 * wide, .039],
              [tip - .08, .039 * wide, .027], [tip, .003, .005]], finish);
          };
          if (!length) return;
          blade(hand, length);
          if (['Sword', 'Greatsword'].includes(unit.branch)) box(hand - 0.059, y + 0.034, 0.338, 0.15, 0.055, 0.037, finish);
          if (unit.branch === 'Daggers') blade(x - armor / 2 - 0.115, length);
        }
      }

      if(studio && enhanced && tiles.length===1){
        const tile=tiles[0], x=tile.x+.5,y=tile.y+.5;
        const rim=Array.from({length:8},(_,i)=>{
          const a=Math.PI/8+i*Math.PI/4;
          return [x+Math.cos(a)*.77,y+Math.sin(a)*.77,-.05];
        });
        const low=rim.map(([a,b])=>[a,b,-.15]);
        for(let i=0;i<8;i++){
          const j=(i+1)%8;
          outline([rim[i],rim[j],low[j],low[i]].map(p=>project(...p)),'#273449','#75859f',.8);
        }
        outline(rim.map(p=>project(...p)),'#3a465c','#baabc9',1.3);
        const inner=rim.map(([a,b])=>project(x+(a-x)*.88,y+(b-y)*.88,-.045));
        outline(inner,null,'#d4c0f1',1.5);
      }
      // A structural plinth sits below the map; it never changes tile elevation or hit regions.
      if (enhanced && !studio && tiles.length >= 77 && !['room','camp'].includes(environment?.site)) {
        const left = Math.min(...tiles.map(tile => tile.x)), right = Math.max(...tiles.map(tile => tile.x)) + 1;
        const top = Math.min(...tiles.map(tile => tile.y)), bottom = Math.max(...tiles.map(tile => tile.y)) + 1;
        const steep=index===0 || index===3;
        const deckTop=steep?-.075:-.15, deckBase=steep?-.22:-.46;
        const deck = [[left-.035,top-.035,deckTop],[right+.035,top-.035,deckTop],[right+.035,bottom+.035,deckTop],[left-.035,bottom+.035,deckTop]];
        const [cx,cy] = project((left+right)/2,(top+bottom)/2,deckBase);
        light(ctx,cx,cy+13,Math.min(400,(right-left)*33)*(view.zoom??1),'#030610',.83,.47);
        for (const [a,b] of [[deck[2],deck[3]], index < 2 ? [deck[3],deck[0]] : [deck[1],deck[2]]]) {
          const bottomA=[a[0],a[1],deckBase],bottomB=[b[0],b[1],deckBase];
          outline([a,b,bottomB,bottomA].map(p=>project(...p)),'#171c29','#536078',1.1);
          const count=Math.round(Math.hypot(b[0]-a[0],b[1]-a[1]));
          for(let i=0;i<count;i++){
            const at=(i+.10)/count,bt=(i+.89)/count;
            const edge=(t,z)=>project(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,z);
            const depth=deckTop-deckBase, rail=deckTop-depth*.12, low=deckBase+depth*.23;
            outline([edge(at,rail),edge(bt,rail),edge(bt,low),edge(at,low)],'#232b3b','#3c4a60',.8);
            if(i%3===0)outline([edge(at,rail),edge(bt,rail),edge(bt,rail-depth*.11),edge(at,rail-depth*.11)],accent+'b5');
          }
        }
        outline(deck.map(p=>project(...p)),'#253044','#7586a3',1.3);
      }

      for (const tile of tiles) {
        const { x, y } = tile;
        const variation = (x * 73 + y * 47 + x * y * 13) % 101;
        opacity = fadedWalls.has(tile) ? 0.24 : 1;
        const elevation = heightAt(tile);
        const tint = tile.water ? '#214d62' : tile.wall ? '#25272f' : tile.path ? '#615082' : tile.fire ? '#684135' :
          environment?.site === 'junction' ? '#282d38' :
          environment?.site === 'annexcommander' ? (environment.alarm ? '#4c392f' : tile.highGround ? '#5a7792' : '#293749') :
          environment?.site === 'northannex' ? (tile.highGround ? '#647f98' : '#303842') :
          environment?.site === 'recovery-spire' ? (tile.highGround ? '#6c5b89' : '#343042') :
          environment?.site === 'recovery-flood' ? '#344b58' :
          environment?.site === 'recovery-bastion' ? (tile.highGround ? '#536c92' : '#293b51') :
          environment?.site === 'glassline-vault' ? '#393048' :
          environment?.site === 'glassline-bridge' ? '#293d51' :
          environment?.site === 'glassline-gantry' ? '#493345' :
          environment?.site === 'deepworks-switchyard' ? (tile.highGround?'#756b62':'#383239') :
          environment?.site === 'deepworks-foundry' ? (tile.highGround?'#55728b':'#243a4b') :
          environment?.site === 'deepworks-sentinel' ? (tile.highGround?'#75618d':'#30283f') :
          floorColor[Math.floor(x * 3 + y) % floorColor.length];
        outline(corners(x, y, elevation, 0.025).map(point => project(...point)), tile.gridSurge ? '#614524' : tile.pulseMarked ? '#653951' : tint,
          tile.selected ? '#ffe09b' : tile.gridSurge ? '#ffca69' : tile.pulseMarked ? '#ff9cba' : tile.aim === 'attack' ? '#ffa996' : tile.aim === 'aid' ? '#9ee4d1' : tile.aim === 'overwatch' ? '#ffd28b' : tile.threat ? '#d58b82' : tile.path ? '#a891d0' : '#555664',
          tile.selected ? 4 : tile.gridSurge || tile.pulseMarked || tile.aim ? 3 : 1);
        if (!tile.wall && !tile.water && !tile.fire) {
          const seam = elevation + .001;
          plate(x + .065, y + .07, .87, .014, seam, '#dee8ff24');
          plate(x + .068, y + .09, .016, .81, seam, '#92bbda22');
          plate(x + .13 + variation / 520, y + .62, .42, .017, seam, '#080d1548');
          for (const offset of [.11, .84]) {
            plate(x + offset, y + .13, .027, .027, seam, '#c5d1d552');
            plate(x + offset, y + .83, .027, .027, seam, '#0a0d16a0');
          }
          if (enhanced && !tile.path && !tile.selected && !tile.aim) {
            const seamTint = accent + '22';
            if ((x+y)%2===0) {
              plate(x+.16,y+.15,.65,.012,seam+.0001,seamTint);
              plate(x+.16,y+.15,.013,.66,seam+.0001,seamTint);
            }
            if (variation>50) {
              plate(x+.22,y+.72,.23,.018,seam+.0001,'#0d15205b');
              plate(x+.34,y+.76,.29,.009,seam+.0001,'#d8e1ef35');
            }
            if (tile.highGround || tile.coverFacing) {
              const c=tile.coverFacing;
              const mark=c==='west'?[.035,.17,.045,.66]:c==='east'?[.92,.17,.045,.66]:
                c==='north'?[.17,.035,.66,.045]:[.17,.92,.66,.045];
              plate(x+mark[0],y+mark[1],mark[2],mark[3],seam+.004,'#f6d295');
            }
          }
          if (variation > 68 && !tile.path && !tile.selected) {
            plate(x + .22, y + .09, .49, .13, seam, '#10172075');
            for (let bar = 0; bar < 5; bar++) {
              plate(x + .24 + bar * .09, y + .12, .046, .047, seam, '#aab5c142');
            }
          }
        }
        if (tile.water || tile.fire) {
          const color = tile.water ? '#84d7e346' : '#ffd08165';
          for (let line = 0; line < 3; line++) {
            const offset = (variation + line * 19 + time * 23) % 52 / 100;
            plate(x + .12 + offset, y + .21 + line * .22, .18 + line * .045, .03, elevation + .001, color);
          }
        }
        if (tile.selected) outline(corners(x, y, elevation + 0.002, 0.09).map(point => project(...point)),
          null, '#2c2034', 2);
        if (tile.site) estateTile(tile, box, plate);
        if (environment?.site?.startsWith('glassline-')) glasslineTile(tile,environment,time,box,plate,face,enhanced);
        if (environment?.site?.startsWith('deepworks-')) deepworksTile(tile,environment,time,box,plate,face,enhanced);
        if (environment?.site?.startsWith('recovery-')) recoveryTile(tile, environment, time, box, plate, face, enhanced);
        if (environment?.site === 'switching') switchingTile(tile, environment, box, plate);
        if (environment?.site === 'platform') platformTile(tile, environment, box, plate);
        if (environment?.site === 'departure') departureTile(tile, environment, time, box, plate);
        if (environment?.site === 'junction') junctionTile(tile, environment.gates, box, plate, face);
        if (tile.gridSurge) {
          // Angular amber lightning glyph, independent of target and path overlays.
          const bolt=[[.55,.18],[.32,.52],[.52,.52],[.42,.82],[.73,.43],[.53,.43]];
          const poly=bolt.map(([dx,dy])=>project(x+dx,y+dy,elevation+.026));
          outline(poly,'#ffcf73','#fff1bd',1.4);
        }
        if (tile.gridControl) {
          // Low-profile floor console: no geometry obstruction, and glyph differs by function.
          const color=tile.gridControl.used?'#777386':'#d7b9ff';
          const points=[[.14,.14],[.86,.14],[.86,.86],[.14,.86]].map(([dx,dy])=>project(x+dx,y+dy,elevation+.029));
          outline(points,'#322941',color,2.4);
          const paths=tile.gridControl.used?[[[.24,.24],[.76,.76]],[[.76,.24],[.24,.76]]]:
            tile.gridControl.id==='ground'?[[[.50,.24],[.50,.71]],[[.27,.71],[.73,.71]]]:
            [[[.26,.38],[.74,.38],[.58,.23]],[[.74,.62],[.26,.62],[.42,.77]]];
          for(const path of paths){
            ctx.beginPath();
            path.forEach(([dx,dy],i)=>{const point=project(x+dx,y+dy,elevation+.031);if(i)ctx.lineTo(...point.slice(0,2));else ctx.moveTo(...point.slice(0,2));});
            ctx.strokeStyle=color;ctx.lineWidth=3;ctx.stroke();
          }
        }
        if (environment?.site === 'annexcommander' || environment?.site === 'deepworks-sentinel') {
          if(environment.site==='annexcommander') northAnnexTile(tile, environment, time, box, plate, enhanced);
          if (tile.shieldRelay) {
            const lamp = tile.relayPowered ? '#78d8ff' : '#68717d';
            box(x + .25, y + .25, elevation, .50, .50, .33, ['#879eaf', '#304159', '#536b82']);
            box(x + .38, y + .38, elevation + .33, .24, .24, .25, [lamp, lamp, lamp]);
          }
          if (tile.pulseMarked) {
            const mark = [[x + .3, y + .3], [x + .7, y + .7], [x + .7, y + .3], [x + .3, y + .7]];
            for (let i = 0; i < mark.length; i += 2) {
              const pair = mark.slice(i, i + 2).map(([px, py]) => project(px, py, elevation + .016));
              ctx.beginPath();
              ctx.moveTo(...pair[0].slice(0, 2));
              ctx.lineTo(...pair[1].slice(0, 2));
              ctx.strokeStyle = '#ffb1c8';
              ctx.lineWidth = 2;
              ctx.stroke();
            }
          }
        }
        if (environment?.site === 'northannex') northAnnexTile(tile, environment, time, box, plate, enhanced);
        if (environment?.site === 'freightyard') freightYardTile(tile, environment, time, box, plate);
        if (environment?.site === 'gallery') galleryTile(tile, environment.powered, time, box, plate, face, enhanced);
        if (environment?.site === 'exchange') exchangeTile(tile, environment.alarm, box, plate, face);
        if (environment?.site === 'transfer') transferTile(tile, environment.crate, box, plate, face);
        if (environment?.site === 'command') commandTile(tile, box, plate);
        if (environment?.site === 'pump') pumpTile(tile, environment.open, box, plate, face);
        if (environment?.site === 'annex') annexTile(tile, box, plate, face);
        if (environment?.site === 'vault') vaultTile(tile, environment.opened, box, plate, enhanced);
        if (environment?.site === 'freight') {
          const rise = environment.departed ? 0.95 * time * time * (3 - 2 * time) : 0;
          freightTile(tile, environment, rise, box, plate);
        }
        if (!environment && !tile.wall && (y === 6 || y === 3)) {
          plate(x + 0.10, y + 0.80, 0.80, 0.036, 0.004, '#91816a');
          if (y === 6 && x % 2) {
            for (let stripe = 0; stripe < 4; stripe++) {
              plate(x + 0.15 + stripe * 0.19, y + 0.84, 0.08, 0.076, 0.004, '#a48357');
            }
          }
        }
        if (!environment && tile.wall) {
          const rim = x === 0 || y === 0 || x === 10 || y === 7;
          box(x + 0.035, y + 0.035, 0, 0.93, 0.93, rim ? 0.20 : 0.54,
            ['#484a56', '#21222b', '#30323d']);
          if (!rim) {
            box(x + 0.14, y + 0.14, 0.54, 0.72, 0.72, 0.045, ['#676a75', '#383a46', '#40424e']);
            box(x + 0.13, y + 0.95, 0.20, 0.74, 0.028, 0.08, ['#888172', '#6c5d4d', '#615a53']);
            if ((x + y) % 2) {
              box(x + 0.29, y + 0.96, 0.32, 0.24, 0.045, 0.045, ['#fff0b6', '#f4bb7e', '#947151']);
            }
          }
        }
        if (!environment && tile.cover) box(x + 0.09, y + 0.10, 0, 0.24, 0.78, 0.30, ['#737883', '#3b4250', '#484d57']);
        if (tile.pickup) box(x + 0.46, y + 0.48, 0.015, 0.28, 0.28, 0.20, ['#b2dfc8', '#3a6758', '#557d70']);
        if (!['junction', 'departure', 'pump', 'freightyard', 'northannex'].includes(environment?.site) && (tile.gate || tile.breaker || tile.station)) {
          const signal = tile.gateState === 'damaged' && tile.gate ? '#ef8174' :
            tile.gateState === 'offline' ? '#eabc72' : '#81e1c2';
          plate(x + 0.08, y + 0.74, 0.84, 0.11, 0.009, signal);
          if (tile.gate && tile.gateState !== 'open') {
            box(x + 0.14, y + 0.16, 0.01, 0.72, 0.68, 0.46, [signal, '#42434f', '#50535d']);
          } else if (!tile.gate) {
            box(x + 0.24, y + 0.23, 0.02, 0.51, 0.33, 0.29, [signal, '#414854', '#57606b']);
          }
        }
        if (!['annex', 'departure', 'pump', 'transfer', 'exchange', 'gallery', 'freightyard', 'northannex'].includes(environment?.site) && (tile.search || tile.extraction)) {
          const signal = tile.extraction ? '#81e1c2' : tile.searched ? '#788387' : '#eabc72';
          plate(x + 0.10, y + 0.12, 0.80, 0.76, 0.009, '#343b41');
          plate(x + 0.10, y + 0.77, 0.80, 0.075, 0.010, signal);
          box(x + 0.28, y + 0.23, 0.03, 0.44, 0.22, 0.16, [signal, '#4c575e', '#637077']);
        }
        if (!environment && (tile.vault || tile.relay)) {
          plate(x + 0.10, y + 0.70, 0.80, 0.13, 0.005, '#cc9f63');
          box(x + 0.14, y + 0.14, 0, 0.72, 0.57, 0.16, ['#8b7962', '#4b4039', '#645340']);
          box(x + 0.32, y + 0.22, 0.16, 0.34, 0.25, 0.32, tile.relay ? ['#c4b4ff', '#63558f', '#8a76bd'] : ['#ffe2a3', '#9d7052', '#c19765']);
        }
        if (!environment && (tile.power || tile.lift)) {
          const signal = tile.powered ? '#a9dfcd' : '#f9bb78';
          plate(x + 0.08, y + 0.10, 0.84, 0.78, 0.006, '#4b4240');
          plate(x + 0.12, y + 0.80, 0.76, 0.055, 0.007, signal);
          if (tile.power) {
            box(x + 0.25, y + 0.22, 0.025, 0.45, 0.42, 0.28, ['#858692', '#464853', '#575968']);
            box(x + 0.36, y + 0.31, 0.30, 0.22, 0.20, 0.03, [signal, signal, signal]);
          } else {
            box(x + 0.10, y + 0.09, 0.02, 0.80, 0.14, 0.29, ['#777781', '#444551', '#525360']);
          }
        }
        if (tile.fire) {
          for (const [dx, dy, h] of [[0.30, 0.44, 0.26], [0.51, 0.40, 0.36], [0.67, 0.56, 0.23]]) {
            face([[x + dx - 0.12, y + dy, 0], [x + dx + 0.13, y + dy, 0],
              [x + dx, y + dy, h]], '#f6ad6b');
            if(enhanced){
              face([[x+dx-.073,y+dy+.016,0],[x+dx+.075,y+dy+.016,0],[x+dx+.02,y+dy+.016,h*.64]],'#ffe9ac');
              face([[x+dx-.105,y+dy-.025,0],[x+dx+.02,y+dy-.025,h*.84],[x+dx+.14,y+dy-.025,0]],'#b96547');
            }
          }
        }
      }

      opacity = 1;
      if(enhanced && !studio && !['room','camp'].includes(environment?.site)){
        for(const tile of tiles.filter(t=>t.cover || (t.wall && t.x>0&&t.x<10&&t.y>0&&t.y<7))){
          const [px,py]=project(tile.x+.57,tile.y+.74,heightAt(tile)+.009);
          light(ctx,px,py,30*(view.zoom??1),'#060a11',.22,.52);
        }
      }
      const labels = [];
      const actors = tiles.filter(tile => tile.actor);
      if (time < 1) {
        for (const attack of attacks) {
          const fallen = attack.fallen;
          if (fallen && !actors.some(tile => tile.actor.id === fallen.id)) actors.push({ actor: fallen });
        }
      }
      for (const tile of actors) {
        const unit = tile.actor;
        let [x, y, z] = position(unit, ease);
        const pose = battlePose(unit, attacks, time);
        x += pose.x;
        y += pose.y;
        const team = unit.civilian ? '#78e4cb' : unit.side === 'ally' ? '#c5adff' : '#ffab95';
        const [sx, sy] = project(x + .55, y + .56, z);
        const scale = (sy - project(x + .55, y + .56, z + 1)[1]) / size;
        light(ctx, sx + 5 * scale, sy + 3, 31 * scale, '#05070c', .87, .46);
        if (!studio) {
          const ring = Array.from({ length: 24 }, (_, i) => {
            const angle = i * Math.PI / 12;
            return project(x + .5 + Math.cos(angle) * .31, y + .5 + Math.sin(angle) * .31, z + .007);
          });
          outline(ring, team + '20', tile.active ? '#fff4d8' : tile.carriesLog ? '#ffd595' : team + 'ad',
            tile.active || tile.carriesLog ? 2.5 : 1.3);
        }
        model(unit, x, y, pose, z);
        projectModel = project;
        if (!hideLabels && unit.hp !== 0) labels.push({ unit, team, x, y, z, carriesLog: tile.carriesLog, active: tile.active });
      }

      faces.sort((a, b) => a.depth - b.depth);
      for (const layer of faces) {
        ctx.globalAlpha = layer.opacity;
        outline(layer.pixels, layer.color, layer.edge);
      }
      ctx.globalAlpha = 1;
      for (const tile of tiles) {
        if (!tile.fire && !tile.relayPowered && !tile.lift && !tile.extraction) continue;
        const [px, py] = project(tile.x + .50, tile.y + .50, heightAt(tile) + .08);
        light(ctx, px, py, 36, tile.fire ? '#fc8e52' : '#84f1ec', .27, .60);
      }
      if (['annexcommander','deepworks-sentinel'].includes(environment?.site) && environment.boss && !environment.alarm) {
        const boss = environment.boss;
        const [bx, by] = project(boss.x + .5, boss.y + .46, .55);
        for (const relay of tiles.filter(tile => tile.relayPowered)) {
          const [rx, ry] = project(relay.x + .5, relay.y + .5, heightAt(relay) + .55);
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(bx, by);
          ctx.globalAlpha = .55;
          ctx.strokeStyle = '#55bfff';
          ctx.lineWidth = 5;
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#cff4ff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        const shield = Array.from({ length: 12 }, (_, index) => {
          const angle = index * Math.PI / 6;
          return [bx + Math.cos(angle) * 21, by + Math.sin(angle) * 31];
        });
        outline(shield, null, '#9eeaff', 2);
      }
      if (view.route?.length > 1) {
        const points = view.route.map(tile => project(tile.x + 0.5, tile.y + 0.5, heightAt(tile) + 0.025));
        ctx.beginPath();
        ctx.moveTo(points[0][0], points[0][1]);
        for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
        ctx.strokeStyle = '#2c2034';
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.strokeStyle = '#e4caff';
        ctx.lineWidth = 3;
        ctx.stroke();
        for (const [x, y] of points.slice(1)) {
          ctx.fillStyle = '#fff0d1';
          ctx.fillRect(x - 3, y - 3, 6, 6);
        }
      }

      if (!studio && !hideLabels) {
        for (const tile of tiles) {
          if (tile.actor || tile.wall || tile.water) continue;
          const mark = tile.engineeringMark?[tile.engineeringMark,tile.engineeringMark==='✓'?'#9deee0':tile.engineeringMark==='×'?'#ffad8b':'#e4caff']:tile.signalMark?[tile.signalMark,tile.signalMark==='✓'?'#9deee0':tile.signalMark==='×'?'#ffad8b':'#e4caff']:tile.keyLocked||tile.lockedExit ? ['×','#ffad8b'] : tile.controlZone ? ['◎',tile.controlZone.held?'#d6c4ff':'#e9b877'] : tile.logHere ? ['◆','#ffe4a4'] : tile.extraction || tile.lift ? ['↥','#9deee0'] :
            tile.traceOnline ? ['✓','#9deee0'] : tile.vault || tile.relay || tile.power || tile.station || tile.tracePanel || tile.shieldRelay || tile.breaker ? ['◇','#ffd590'] :
            tile.search ? [tile.searched?'✓':'?','#e4caff'] : tile.pickup ? ['+','#9deee0'] : null;
          if (!mark) continue;
          const [px,py]=project(tile.x+.5,tile.y+.5,heightAt(tile)+.44);
          outline([[px,py-11],[px+11,py],[px,py+11],[px-11,py]],'#121a26e8',mark[1],1.4);
          ctx.fillStyle=mark[1];ctx.textAlign='center';ctx.font='bold 13px system-ui';ctx.fillText(mark[0],px,py+4);
        }
      }

      if (environment?.site === 'pump' && !hideLabels) {
        for (const tile of tiles.filter(tile => tile.gate || tile.extraction)) {
          const [px, py] = project(tile.x + 0.5, tile.y + 0.5, tile.gate ? 0.84 : 0.16);
          const label = tile.gate ? 'SERVICE EXIT' : 'EXTRACTION';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#18242e';
          ctx.fillRect(px - 43, py - 11, 86, 15);
          ctx.fillStyle = environment.open ? '#aaf3dd' : '#ffd295';
          ctx.fillText(label, px, py);
        }
      }

      for (const { unit, team, x, y, z, carriesLog, active } of labels) {
        const [px, py] = project(x + 0.5, y + 0.43, z + 0.91);
        if (unit.hp == null) {
          ctx.fillStyle = '#fff4de';
          ctx.font = 'bold 15px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText(unit.name, px, py - 3);
          continue;
        }
        const plateWidth=42;
        outline([[px-plateWidth/2+4,py-11],[px+plateWidth/2-4,py-11],[px+plateWidth/2,py-7],
          [px+plateWidth/2,py+11],[px-plateWidth/2,py+11],[px-plateWidth/2,py-7]],'#101724f0',active?'#fff0cb':team+'92',active?2:1);
        if(active){
          outline([[px-5,py+12],[px+5,py+12],[px,py+18]],'#fff0cb');
        }
        ctx.fillStyle = team;
        ctx.font = 'bold 12px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText((unit.civilian && unit.name.startsWith('Crew ') ? unit.name.slice(-1) : unit.name[0]) + ' ' + unit.hp, px, py + 4);
        ctx.fillStyle='#354052';ctx.fillRect(px-18,py+7,36,3);
        ctx.fillStyle = unit.hp/unit.maxHP<=.3 ? '#ffa897' : team;
        ctx.fillRect(px-18,py+7,36*Math.max(0,Math.min(1,unit.hp/unit.maxHP)),3);
        const glyphs = [['burn', '▲', '#ffc78c'], ['poison', '●', '#eea4d4'],
          ['root', '◆', '#9ee5f7'], ['stun', '✦', '#e4bcff'], ['pendingSlow', '▼', '#9ee5f7'], ['slow','▼','#9ee5f7'], ['smoke', '▧', '#e0dfea']];
        if (carriesLog) {
          ctx.fillStyle = '#432e1d';
          ctx.fillRect(px + 19, py - 8, 16, 17);
          ctx.fillStyle = '#ffd99b';
          ctx.fillText('◆', px + 27, py + 4);
        }
        let glyphX = px - 14;
        for (const [key, icon, color] of glyphs) {
          if (!unit.status?.[key]) continue;
          ctx.fillStyle = color;
          ctx.fillText(icon, glyphX, py - 12);
          glyphX += 9;
        }
        if(unit.guard || unit.overwatch){
          ctx.fillStyle='#f6d59b';
          ctx.fillText(unit.guard && unit.overwatch?'▣ ◎':unit.guard?'▣':'◎',px+19,py-13);
        }
      }
      for (const attack of attacks) {
        if (time >= 1) break;
        const [ax, ay] = project(attack.from.x + 0.5, attack.from.y + 0.5, heightAt(attack.from) + 0.49);
        const [bx, by] = project(attack.to.x + 0.5, attack.to.y + 0.5, heightAt(attack.to) + 0.49);
        const phase = strikeProgress(attack, time);
        if(attack.aid){
          if(phase<=0 || phase>=1)continue;
          const scale=(view.zoom??1);
          ctx.globalAlpha=Math.sin(phase*Math.PI);
          const radius=(12+phase*26)*scale;
          light(ctx,bx,by,radius+15,'#a1eede',.65,.78);
          const ring=Array.from({length:24},(_,i)=>{
            const a=i*Math.PI/12;
            return [bx+Math.cos(a)*radius,by+Math.sin(a)*radius*.63];
          });
          outline(ring,null,'#a6f2dc',2);
          for(let i=0;i<6;i++){
            const t=i*Math.PI/3+phase;
            const x=bx+Math.cos(t)*radius*.82,y=by+Math.sin(t)*radius*.47-phase*18;
            ctx.fillStyle='#d8fff1';ctx.fillRect(x-2,y-2,4,4);
          }
          if(!studio && phase>.25){
            ctx.font='bold 16px system-ui';ctx.textAlign='center';ctx.fillStyle='#d7fff2';
            const text=attack.healing?'+'+attack.healing+' HP':attack.aidLabel||'SUPPORT';
            const labelX=Math.max(75,Math.min(width-75,bx)),rise=Math.max(19,by-44-phase*30);
            if(ctx.strokeText){ctx.lineWidth=4;ctx.strokeStyle='#121b27';ctx.strokeText(text,labelX,rise);}
            ctx.fillText(text,labelX,rise);
            if(attack.healing&&attack.aidLabel){ctx.font='bold 11px system-ui';ctx.fillText(attack.aidLabel,labelX,rise+14);}
          }
          ctx.globalAlpha=1;
          continue;
        }
        const peak = strikeStyle(attack).peak;
        if (phase <= peak * 0.5 || phase >= 1) continue;
        const projectile = attack.ranged && !['Sword', 'Lance', 'Hammer', 'Greatsword', 'Staff'].includes(attack.branch);
        ctx.globalAlpha = Math.sin(phase * Math.PI);
        ctx.strokeStyle = attack.color;
        ctx.lineWidth = projectile ? 2.5 : 5;
        const impact = Math.max(0, Math.min(1, (phase - peak * 0.5) / (peak * 0.5)));
        const offset = attack.damage ? 0 : 20;
        const endX = bx + offset, endY = by - offset / 2;
        const zoom = (studio ? 1.65 : 1) * (view.zoom ?? 1);
        if (projectile) {
          const headX = ax + (endX - ax) * impact;
          const headY = ay + (endY - ay) * impact;
          light(ctx, headX, headY, (attack.branch === 'Railgun' ? 29 : 17) * zoom, attack.color, .75);
          light(ctx, ax, ay, 22 * zoom, '#ffe4b8', (1 - impact) * .8);
        }
        if (phase >= peak && attack.damage) {
          const burst = (phase - peak) / (1 - peak);
          light(ctx, bx, by, (18 + 26 * burst) * zoom, attack.color, .65 * (1 - burst));
          for (let i = 0; i < 8; i++) {
            const direction = (i * 2.399 + peak) % (2 * Math.PI);
            const scatter = (6 + burst * (19 + i * 2)) * zoom;
            const dx = Math.cos(direction), dy = Math.sin(direction) * .68;
            ctx.beginPath();
            ctx.moveTo(bx + dx * scatter * .68, by + dy * scatter * .68 - burst * 10);
            ctx.lineTo(bx + dx * scatter, by + dy * scatter - burst * 10);
            ctx.strokeStyle = i % 2 ? attack.color : '#fff4d7';
            ctx.lineWidth = Math.max(.6, 2.5 * (1 - burst)) * zoom;
            ctx.stroke();
          }
          ctx.strokeStyle = attack.color;
          ctx.lineWidth = projectile ? 2.5 : 5;
        }
        if (attack.finish === 'violetflare') {
          violetTrail(ctx, attack, phase, ax, ay, endX, endY, studio ? 1.65 : 1);
        } else {
          ctx.beginPath();
          const thrust = attack.branch === 'Lance';
          ctx.moveTo(projectile ? ax : thrust ? endX - (bx - ax) * 0.32 : endX - 15,
            projectile ? ay : thrust ? endY - (by - ay) * 0.32 : endY + 12);
          ctx.lineTo(projectile ? ax + (endX - ax) * impact : thrust ? endX : endX + 15,
            projectile ? ay + (endY - ay) * impact : thrust ? endY : endY - 13);
          ctx.stroke();
          if (['Sword', 'Greatsword'].includes(attack.branch)) {
            outline([[endX - 22, endY + 13], [endX - 14, endY - 9],
              [endX + 9, endY - 20], [endX + 20, endY - 9]], null, attack.color, 3);
          }
          if (attack.branch === 'Hammer' && phase > 0.45) {
            outline([[endX - 18, endY + 8], [endX, endY - 3], [endX + 18, endY + 8],
              [endX, endY + 16]], null, attack.color, 3);
          }
          if (attack.branch === 'Daggers' && !attack.ranged) {
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(endX - 14, endY - 9);
            ctx.lineTo(endX + 10, endY + 12);
            ctx.stroke();
          }
        }
        if (attack.finish === 'salvagespark' && impact >= 1) {
          const scale = (studio ? 1.65 : 1) * phase;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (const [dx, dy] of [[-23, -6], [-13, -21], [5, -25], [21, -13], [24, 5]]) {
            ctx.moveTo(endX + dx * scale * 0.55, endY + dy * scale * 0.55);
            ctx.lineTo(endX + dx * scale, endY + dy * scale);
          }
          ctx.stroke();
        }
        if (attack.finish === 'distinction' && impact >= 1) {
          const radius=10+20*phase;
          ctx.lineWidth=2;
          for (const side of [-1,1]) {
            outline([[endX+side*radius,endY-8],[endX+side*(radius*.55),endY-20],
              [endX+side*(radius*.2),endY-11]],null,'#d9bcff',2);
          }
          outline([[endX,endY-radius],[endX+radius,endY],[endX,endY+radius],[endX-radius,endY]],null,'#fff0c4',2);
        }
        if (attack.damage && Object.hasOwn(palette, attack.element)) {
          elementalImpact(ctx, attack.element, bx, by, phase, zoom);
        }
        if (attack.blocked && phase > 0.22) {
          outline([[bx - 11, by - 11], [bx + 11, by - 11], [bx + 11, by + 4],
            [bx, by + 14], [bx - 11, by + 4]], null, '#fff2c9', 2);
        }
        if (attack.effect && phase > 0.22) {
          const radius = 12 + 24 * phase;
          outline([[bx, by - radius], [bx + radius, by], [bx, by + radius], [bx - radius, by]],
            null, attack.color, 2);
        }
        if (!studio && phase > Math.max(0.35, peak)) {
          const label = (attack.retaliation ? 'COUNTER · ' : '') +
            (attack.damage ? (attack.critical ? 'CRITICAL · ' : '') + (attack.blocked ? 'GUARD · ' : '') + '−' + attack.damage : 'DODGE');
          ctx.fillStyle = attack.critical ? '#ffe29d' : '#fff4de';
          ctx.font = 'bold 17px system-ui';
          ctx.textAlign = 'center';
          const rise = Math.max(20,by - 37 - 29 * phase);
          const labelX = Math.max(100,Math.min(width-100,bx));
          if (ctx.strokeText) {
            ctx.strokeStyle = '#11101a';
            ctx.lineWidth = 4;
            ctx.strokeText(label, labelX, rise);
          }
          ctx.fillText(label, labelX, rise);
          if (attack.effect) {
            ctx.fillStyle = attack.color;
            ctx.font = 'bold 12px system-ui';
            ctx.fillText(attack.effect.toUpperCase(), labelX, rise + 15);
          }
        }
        ctx.globalAlpha = 1;
      }
      if (animate && time < 1) frame = requestAnimationFrame(render);
    }
    render(first);
    return () => cancelAnimationFrame(frame);
  }

  function paintEstate(canvas, site, items) {
    const columns = site === 'camp' ? 3 : 4;
    const rows = site === 'camp' ? 2 : 3;
    const tiles = Array.from({ length: columns * rows }, (_, index) => ({
      x: 5.5 - columns / 2 + index % columns,
      y: 4 - rows / 2 + Math.floor(index / columns),
      site, ...items[index]
    }));
    return paint(canvas, 1, tiles, [], [], new Map(), false, false, true, { site }, 1, { zoom: 2.35 });
  }

  function paintCommand(canvas, roster) {
    const models = new Map(roster.map((unit, index) => {
      const x = 6 - roster.length + index * 2;
      return [x, { ...unit, x, y: 4, side: 'ally', hp: null }];
    }));
    const tiles = Array.from({ length: 36 }, (_, index) => {
      const x = 1 + index % 9;
      const y = 2 + Math.floor(index / 9);
      return { x, y, actor: y === 4 ? models.get(x) : null };
    });
    return paint(canvas, 1, tiles, [], [], new Map(), false, false, true, { site: 'command' });
  }

  function paintArmory(canvas, angle, recruit, playAttack, view = {}) {
    const actor = { ...recruit, x: 5, y: 4, side: 'ally' };
    const ranged = ['Gun', 'Railgun', 'Carbine', 'Crossbow'].includes(actor.branch);
    const target = { x: ranged ? 7 : 6, y: 4 };
    const tiles = (playAttack ? [4, 5, 6, 7] : [5]).map(x => ({ x, y: 4, actor: x === 5 ? actor : null }));
    const element = playAttack === 'spirit' ? actor.spirit : '';
    const finish = element ? null : actor.cosmetics?.effect;
    const color = palette[element] ?? globalThis.Silver?.cosmetics[finish]?.colors[0] ?? '#eee3ff';
    const attacks = playAttack ? [{
      attacker: actor.id, from: actor, to: target, color, ranged, finish, element, branch: actor.branch, damage: 1
    }] : [];
    const animate = Boolean(playAttack) && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return paint(canvas, angle, tiles, [], attacks, new Map(), animate, true, true, null, playAttack ? 0.37 : 1,
      { ...view, center: playAttack ? 6.15 : 5.5, focus: 0.37 });
  }

  function paintComparison(canvas, angle, roster, reveal) {
    const models = roster.map((unit, index) => ({
      ...unit, x: 4 + 2 * index, y: 4, side: 'ally', branch: 'Gun',
      cosmetics: { outfit: 'nightwatch' }, hp: null, status: {}
    }));
    const tiles = Array.from({ length: 33 }, (_, index) => {
      const x = index % 11, y = 3 + Math.floor(index / 11);
      return { x, y, actor: models.find(model => model.x === x && model.y === y) };
    });
    return paint(canvas, angle, tiles, [], [], new Map(), false, false, !reveal);
  }

  return { width, height, angles, camera, hitRegion, obscuresUnit, paint, paintCommand, paintArmory, paintComparison, paintEstate, palette };
})();
