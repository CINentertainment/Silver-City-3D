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
    'stabilization-fumegate': ['#4b3e46', '#18131c', '#f1b891'],
    'stabilization-coolantloop': ['#234653', '#09171e', '#a0e3ee'],
    'stabilization-vaporsump': ['#493650', '#120c1c', '#d2b5ef'],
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
      const dx = x - (studio ? (view.center ?? 6.15) : worldCenter[0]), dy = y - (studio ? 4.5 : worldCenter[1]);
      const depth = dx * sin + dy * cos;
      return [width / 2 + (view.panX ?? 0) + zoom * size * (dx * cos - dy * sin),
        height / 2 + (view.panY ?? 0) + zoom * size * (depth * (studio ? .15 : slope) - z + (view.focus ?? 0)),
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

  // Stop positions are in screen space, computed from the same projected
  // endpoints as the mesh. A flat swatch works on minimal canvas adapters.
  function ramp(ctx, a, b, colors) {
    if (!ctx.createLinearGradient) return colors[0];
    const gradient = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
    colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
    return gradient;
  }

  function line(ctx, points, color, weight = 1) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.lineWidth = weight;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  function arcPoints(center, radius, count, start = 0, span = Math.PI * 2) {
    return Array.from({ length: count + 1 }, (_, i) => {
      const angle = start + span * i / count;
      return [center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)];
    });
  }

  // Buildings, lamps and cloud bands stay anchored as the camera moves.
  function cityBackdrop(ctx, darkness, accent, index, view, site) {
    const drift = (index - 1.5) * 14 + (view.panX ?? 0) * .055;
    const moon = [121 + drift * .21, 51];
    light(ctx, moon[0], moon[1], 328, '#b5a6ff', .52, .74);
    light(ctx, moon[0], moon[1], 86, '#f6ecff', .62);
    line(ctx, arcPoints(moon, 30, 64), '#fcf8ffba', .8);
    ctx.fillStyle = ramp(ctx, [0, 26], [0, 87], ['#fffdf5', '#d7daff5c']);
    ctx.fill();
    for (let i = 0; i < 13; i++) {
      light(ctx, moon[0] - 135 + i * 23, 35 + i * 31 % 56, 67 + i % 4 * 16, darkness, .13, .042);
    }
    light(ctx, 750, 92, 350, accent, .28, .32);
    for (let i = 0; i < 110; i++) {
      const x = (i * 113 + i * i) % width, y = 4 + (i * 61) % 121;
      ctx.fillStyle = i % 6 ? '#efdeff44' : '#fff9deaa';
      ctx.fillRect(x, y, i % 6 ? .8 : 1.5, 1);
    }

    for (let layer = 0; layer < 3; layer++) {
      const step = [26, 53, 86][layer], bottom = [173, 248, 414][layer];
      const mass = ramp(ctx, [0, 30], [0, bottom], [
        [darkness + '7a', darkness + 'bc', '#0b0e19'][layer], darkness, '#080c16'
      ]);
      for (let i = -2; i < Math.ceil(width / step) + 2; i++) {
        const seed = ((i + 7) * 137 + layer * 71 + i * i * 13) % 101;
        const x = i * step + drift * (layer + 1) * .45 + seed % 9;
        const w = step * (.51 + seed % 15 / 33);
        const top = [42, 60, 158][layer] + seed * (layer ? 1.23 : .72);
        const roof = top - 5 - seed % 16;
        ctx.fillStyle = mass;
        ctx.fillRect(x, top, w, bottom - top);
        ctx.fillRect(x + w * .14, roof, w * .54, top - roof);
        if(layer){
          const depth=w*(layer===2?.27:.17);
          ctx.beginPath();ctx.moveTo(x+w,top);ctx.lineTo(x+w+depth,top-depth*.62);
          ctx.lineTo(x+w+depth,bottom-depth*.62);ctx.lineTo(x+w,bottom);ctx.closePath();
          ctx.fillStyle=layer===2?'#0c111d':'#141a2a';ctx.fill();
          ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x+depth,top-depth*.62);
          ctx.lineTo(x+w+depth,top-depth*.62);ctx.lineTo(x+w,top);ctx.closePath();
          ctx.fillStyle=accent+'29';ctx.fill();
          for(let mullion=1;mullion<4;mullion++){
            const xx=x+w*mullion/4;
            ctx.fillStyle=accent+'19';ctx.fillRect(xx,top+3,.8,bottom-top-3);
          }
        }
        if (seed % 4 < 2) {
          ctx.fillRect(x + w * .32, roof - 12, w * .16, 12);
          ctx.fillRect(x + w * .39, roof - 29, 1.5, 18);
          ctx.fillStyle = '#ffb79a';
          ctx.fillRect(x + w * .39, roof - 30, 1.5, 2);
          if (layer) light(ctx, x + w * .39, roof - 29, 7, '#ff824b', .54);
        }
        ctx.fillStyle = accent + ['23', '1e', '14'][layer];
        ctx.fillRect(x + w * .73, top, w * .27, bottom - top);
        ctx.fillRect(x + w * .72, top, 1, bottom - top);
        ctx.fillRect(x, top, w, 1);
        if (!layer) continue;
        if (seed % 3 === 0) {
          ctx.fillStyle = accent + '8e';
          ctx.fillRect(x + 4, top + 5, 1.6, 40);
          ctx.fillRect(x + 8, top + 5, .7, 32);
        }
        for (let j = 0; j < 11; j++) {
          const row = top + 9 + j * (6 + layer * 3);
          if (row > bottom - 10) break;
          const pick = (seed + j * 23 + j * j) % 13;
          if (pick < 4) continue;
          ctx.fillStyle = pick > 10 ? '#ffbc777d' : accent + (pick < 8 ? '57' : '2c');
          if(layer===2){
            // Recessed ribbon windows and mullions at near scale.
            ctx.fillStyle='#060b1480';ctx.fillRect(x+w*.13,row-1,w*.56,3.8);
            ctx.fillStyle=pick>10?'#ffc78b8c':accent+'61';
            for(let k=0;k<3;k++)if((seed+j+k)%4!==0)ctx.fillRect(x+w*(.16+k*.18),row,w*.11,1.9);
          }else ctx.fillRect(x + w * .32, row, w * .18, 1.3);
          if (pick % 2) ctx.fillRect(x + w * .57, row, w * .08, 1.3);
          if (pick % 3) ctx.fillRect(x + w * .79, row, 2.2, 2);
        }
      }
      const y = [139, 195, 337][layer];
      light(ctx, width / 2, y, width * .72, accent, layer ? .14 : .26, .11);
    }
    // A suspended transit line is visible through the mist below the deck.
    const rail = site === 'recovery-spire' ? 285 : 348;
    const steel = '#080c16';
    for (const x of [-84, 246, 576, 906]) {
      const pillar = x + drift;
      ctx.fillStyle = steel;
      ctx.fillRect(pillar, rail - 145, 9, 290);
      ctx.fillRect(pillar - 5, rail - 132, 19, 4);
      for (const sag of [84, 95]) {
        const cable = [];
        for (let i = 0; i <= 24; i++) {
          const t = i / 24;
          const point = [pillar + 4 + 330 * t, rail - 130 + 4 * sag * t * (1 - t)];
          cable.push(point);
          if (sag === 84 && i % 2 === 1) ctx.fillRect(point[0], point[1], 1.2, rail - point[1]);
        }
        line(ctx, cable, steel, 2);
      }
      ctx.fillStyle = '#ffd2a1';
      ctx.fillRect(pillar + 2, rail - 148, 4, 3);
      light(ctx, pillar + 4, rail - 146, 18, '#fa985d', .63);
    }
    ctx.fillStyle = steel;
    ctx.fillRect(0, rail, width, height - rail);
    ctx.fillStyle = accent + '4c';
    ctx.fillRect(0, rail + 4, width, 1);
    for (let i = 0; i < 26; i++) {
      const x = 38 * i + drift * .7;
      ctx.fillRect(x, rail + 10, 19, 2);
      if (i % 3 === 0) light(ctx, x + 10, rail + 23, 47, '#f6ae77', .14, 1.6);
    }
    ctx.fillStyle = ramp(ctx, [0, 230], [0, height], ['#090d1900', darkness + '51', '#050711']);
    ctx.fillRect(0, 230, width, height - 230);
  }

  function armoryBackdrop(ctx) {
    light(ctx, 410, 185, 410, '#9188d9', .29, .87);
    light(ctx, 595, 245, 260, '#f2bd88', .19, .72);
    light(ctx, 475, 415, 220, '#d1c8ff', .12, .19);
    for (const x of [88, 132, 806, 850]) {
      ctx.fillStyle = ramp(ctx, [0, 0], [0, 410], ['#13172056', '#05081092', '#0d101900']);
      ctx.fillRect(x - 21, 0, 41, 410);
      ctx.fillStyle = ramp(ctx, [0, 10], [0, 345], ['#d9d9ff00', '#c5cafa76', '#bccfff00']);
      ctx.fillRect(x, 0, 2, 345);
      light(ctx, x, 180, 18, '#bfc0ff', .15, 8);
    }
    light(ctx, 470, 440, 539, '#8675bc', .22, .14);
    for (let i = 0; i < 60; i++) {
      const x = 50 + (i * 137) % 840, y = 50 + (i * 47) % 342;
      ctx.fillStyle = i % 5 ? '#cfe6ff4d' : '#ffe2afa8';
      ctx.fillRect(x, y, i % 5 ? 1 : 1.8, i % 5 ? 1 : 1.8);
    }
  }

  function armoryPodium(ctx, project, outline, unit) {
    const x = unit.x + .5, y = unit.y + .5;
    const center = project(x, y);
    const scale = center[1] - project(x, y, 1)[1];
    const ring = (r, z) => arcPoints([x, y], r, 64).map(([a,b]) => project(a, b, z));
    light(ctx, center[0], center[1] + .071 * scale, .64 * scale, '#07060d', .98, .18);
    const metal = ramp(ctx, [center[0] - scale * .43, 0], [center[0] + scale * .43, 0],
      ['#484c69', '#1b2034', '#34354c', '#18192d', '#665a64']);
    outline(ring(.415, -.067), metal, '#746b90', 1);
    outline(ring(.43, -.043), '#171b29', '#ae98ea', 1.4);
    outline(ring(.43, -.017), metal, '#5d637c', 1);
    outline(ring(.407, 0), ramp(ctx, [center[0], center[1] - .08 * scale], [center[0], center[1] + .08 * scale],
      ['#8c88a5', '#47475e', '#302f43']), '#d5d5fa', 1);
    outline(ring(.375, .001), null, '#d1b7ff', 1.5);
    outline(ring(.348, .001), null, '#16172893', 1);
    for (let i = 0; i < 24; i++) {
      const angle = i * Math.PI / 12;
      const at = r => project(x + Math.cos(angle) * r, y + Math.sin(angle) * r, .002);
      line(ctx, [at(.35), at(.37)], i % 3 ? '#e5d6ef73' : '#ffe4bb', i % 3 ? 1 : 3);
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
        if (!detail) box(x + 0.12, y + 0.13, height, 0.76, 0.12, 0.028,
          (x + y) % 3 === 0 ? ['#ffbe76', '#784c36', '#ac794c'] : armor);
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
      if(!detail)box(x+.09,y+.11,z,.82,.78,.045,[alloy[2],alloy[1],alloy[2]]);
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
      if(!detail)box(x+.10,y+.10,.51,.8,.8,.045,alloy);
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
    const screen = ['#191e36', '#292544', '#25223c'];
    if (y === 5) box(x + .01, y + .96, -.22, .98, .04, .22, steel);
    if (x === 1) box(x + .01, y + .01, -.22, .04, .95, .22, steel);
    if (y === 2) {
      box(x + 0.03, y + 0.06, 0, 0.94, 0.20, 1.05, steel);
      if (x >= 3 && x <= 7) {
        box(x + 0.03, y + 0.26, 0.40, 0.94, 0.045, 0.51, screen);
        box(x + .08, y + .33, .85, .82, .02, .025, light);
        for (let col = 0; col < 8; col++) {
          const rise = .045 + ((x * 5 + col * 13) % 9) * .026;
          box(x + .12 + col * .10, y + .41, .54, .05, .02, rise,
            col % 3 ? ['#bbd9f1','#87b1cc','#557caa'] : ['#e2c8ff','#b690f2','#6d5d9b']);
        }
      } else {
        box(x + 0.43, y + 0.27, 0.19, 0.12, 0.035, 0.65, light);
      }
    }
    if (y === 3 && (x === 2 || x === 8)) {
      box(x + 0.09, y + 0.15, 0, 0.82, 0.55, 0.43, steel);
      box(x + .17, y + .23, .43, .66, .27, .022, screen);
      for (let i = 0; i < 4; i++) box(x + .22 + i * .15, y + .40, .46, .08, .05, .016, light);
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
        pose.attackProgress=progress;
        pose.attackPeak=style.peak;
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

  // Sample a presentation-only route. Distance, not frame count, drives the
  // gait; corners blend facing without rounding off the actual grid path.
  const smooth01 = v => { const t=Math.max(0,Math.min(1,v)); return t*t*(3-2*t); };
  const angleMix = (a,b,t) => a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
  function routePose(path, progress, fallback = 0) {
    const t=Math.max(0,Math.min(1,progress));
    const lengths=path.slice(1).map((b,i)=>Math.hypot(b.x-path[i].x,b.y-path[i].y));
    const total=lengths.reduce((a,b)=>a+b,0);
    if(!total || !path.length) return {x:path[0]?.x??0,y:path[0]?.y??0,segment:0,fraction:0,angle:fallback,step:0,bob:0,footLift:0,turn:0};
    const distance=t*total;
    let i=0, traversed=0;
    while(i<lengths.length-1 && (traversed+lengths[i]<=distance || !lengths[i]))traversed+=lengths[i++];
    const a=path[i],b=path[i+1],f=lengths[i]?Math.min(1,(distance-traversed)/lengths[i]):1;
    const face=(j)=>{const u=path[j],v=path[j+1];return -Math.atan2(v.x-u.x,v.y-u.y);};
    const heading=face(i);
    let angle=heading;
    if(f<.22 && i>0 && lengths[i-1])angle=angleMix(face(i-1),heading,.5+.5*smooth01(f/.22));
    if(f>.78 && i<lengths.length-1 && lengths[i+1])angle=angleMix(heading,face(i+1),.5*smooth01((f-.78)/.22));
    const amplitude=t===0||t===1?0:smooth01(distance/.22)*smooth01((total-distance)/.22);
    angle=angleMix(fallback,angle,amplitude);
    const cycle=distance*Math.PI*2*1.35;
    return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,segment:i,fraction:f,angle,
      step:Math.sin(cycle)*81*amplitude,bob:(.014+.020*Math.cos(cycle*2))*amplitude,
      footLift:Math.cos(cycle)*amplitude,turn:Math.sin(cycle)*amplitude};
  }

  // Characters are built in model space, in thousandths of standing height.
  // X spans the shoulders, Y points forward, Z points up. Both detail levels
  // share the skeleton, hand sockets, materials and wardrobe.
  const add3 = (a,b,s=1) => [a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s];
  const sub3 = (a,b) => add3(a,b,-1);
  const cross3 = ([x,y,z],[u,v,w]) => [y*w-z*v,z*u-x*w,x*v-y*u];
  const unit3 = ([x,y,z]) => {
    const d = Math.sqrt(x*x+y*y+z*z)||1;
    return [x/d,y/d,z/d];
  };
  const mid3 = (a,b,t=.5) => add3(a,sub3(b,a),t);
  const circleSamples = new Map();
  function circle(n) {
    if (!circleSamples.has(n)) circleSamples.set(n, Array.from({length:n},(_,i) =>
      [Math.cos(i*Math.PI*2/n), Math.sin(i*Math.PI*2/n)]));
    return circleSamples.get(n);
  }

  // A small per-actor depth buffer resolves crossing limbs, loose hair and
  // layered clothing. Only its visible rectangle is allocated. Reuse the
  // surface for stationary figures while other actors move on the board.
  const actorMeshCache={entries:new Map(),pixels:0,limit:3600000,count:80};
  const environmentMeshCache={entries:new Map(),pixels:0,limit:1800000,count:64};
  // Per-vertex light interpolation keeps organic forms smooth while retaining
  // deliberately sharp hard-surface silhouettes. Flat panels still use one ink.
  function drawFigure(triangles, scale, key, ctx, anchor, depth, opacity, faces, pool=actorMeshCache, gpu=false, viewport=false) {
    const figureCache=pool.entries;
    const buffer = globalThis.OffscreenCanvas;
    const canRaster = ctx.drawImage && (buffer || globalThis.document?.createElement);
    function queue(entry) {
      faces.push({depth, opacity, image:entry.image, x:anchor[0]+entry.x, y:anchor[1]+entry.y,
        width:entry.width, height:entry.height});
    }
    if (canRaster && key && figureCache.has(key)) {
      const entry = figureCache.get(key);
      figureCache.delete(key);
      figureCache.set(key,entry);
      queue(entry);
      return;
    }
    const tris = triangles();
    if (!tris.length) return;
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    for (const tri of tris) for(let i=0;i<3;i++){
      const p=tri[i];
      x0=Math.min(x0,p[0]); y0=Math.min(y0,p[1]);
      x1=Math.max(x1,p[0]); y1=Math.max(y1,p[1]);
    }
    x0=Math.floor(x0*scale)-1; y0=Math.floor(y0*scale)-1;
    let right=Math.ceil(x1*scale)+1,bottom=Math.ceil(y1*scale)+1;
    // Portrait captures crop the raster to the visible canvas before allocating.
    // Gameplay and ordinary armory sprites retain their existing full bounds.
    if(viewport){x0=Math.max(x0,Math.floor(-anchor[0]*scale)-1);y0=Math.max(y0,Math.floor(-anchor[1]*scale)-1);right=Math.min(right,Math.ceil((width-anchor[0])*scale)+1);bottom=Math.min(bottom,Math.ceil((height-anchor[1])*scale)+1);}
    const w=right-x0+1,h=bottom-y0+1;if(w<=0||h<=0)return;
    const image=canRaster && (buffer ? new buffer(w,h) : document.createElement('canvas'));
    if(image && !buffer){image.width=w;image.height=h;}
    const out=image && image.getContext('2d');
    if (!out?.createImageData || !out.putImageData) {
      // Canvas implementations without pixel access use the same triangles.
      for(const [a,b,c,color] of tris){
        const pixels=[a,b,c].map(p=>[p[0]+anchor[0],p[1]+anchor[1]]);
        faces.push({depth:depth+(a[2]+b[2]+c[2])/3000,opacity,pixels,
          color:'#'+color.toString(16).padStart(6,'0')});
      }
      return;
    }
    const accelerated=gpu&&globalThis.CINGpuMesh?.render(tris,scale,x0,y0,w,h,out);
    if(!accelerated){
    const pixels=out.createImageData(w,h);
    const data=pixels.data, zBuffer=new Float32Array(w*h).fill(-Infinity);
    for (const [a,b,c,color,vertexColors,surface,texture] of tris) {
      const ax=a[0]*scale-x0-.5, ay=a[1]*scale-y0-.5;
      const bx=b[0]*scale-x0-.5, by=b[1]*scale-y0-.5;
      const cx=c[0]*scale-x0-.5, cy=c[1]*scale-y0-.5;
      const left=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),top=Math.max(0,Math.ceil(Math.min(ay,by,cy)));
      const right=Math.min(w-1,Math.floor(Math.max(ax,bx,cx))),bottom=Math.min(h-1,Math.floor(Math.max(ay,by,cy)));
      const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
      if(Math.abs(det)<1e-7)continue;
      const ux=(cy-ay)/det, uy=(ax-cx)/det, vx=(ay-by)/det, vy=(bx-ax)/det;
      const [ca,cb,cc]=vertexColors??[color,color,color];
      const r0=ca>>16,g0=(ca>>8)&255,b0=ca&255;
      const dr1=(cb>>16)-r0,dg1=((cb>>8)&255)-g0,db1=(cb&255)-b0;
      const dr2=(cc>>16)-r0,dg2=((cc>>8)&255)-g0,db2=(cc&255)-b0;
      const bank=texture?.[3],ts=bank?.s,plane=bank?.plane,texBase=texture?texture[4]*7*plane:0;
      const tuv=texture?.[0],tu=texture?.[1],tv=texture?.[2];
      for(let y=top;y<=bottom;y++){
        let u=(left-ax)*ux+(y-ay)*uy, v=(left-ax)*vx+(y-ay)*vy;
        for(let x=left;x<=right;x++,u+=ux,v+=vx){
          if(u<-.00001 || v<-.00001 || u+v>1.00001) continue;
          const z=a[2]+(b[2]-a[2])*u+(c[2]-a[2])*v;
          const i=y*w+x;
          if(z<zBuffer[i])continue;
          zBuffer[i]=z;
          // Fine detail uses interpolated model-space coordinates so the
          // grain doesn't slide with the camera. Tactical meshes skip it.
          let material=0;
          if(surface){
            const [p,q,r,kind]=surface;
            const sx=p[0]+(q[0]-p[0])*u+(r[0]-p[0])*v;
            const sy=p[1]+(q[1]-p[1])*u+(r[1]-p[1])*v;
            const sz=p[2]+(q[2]-p[2])*u+(r[2]-p[2])*v;
            const ix=Math.floor(sx*.47),iy=Math.floor(sy*.47),iz=Math.floor(sz*.47);
            const hash=Math.imul(ix,73856093)^Math.imul(iy,19349663)^Math.imul(iz,83492791);
            const grain=((hash>>>5)&15)-7.5;
            material=kind===1?grain*.24:kind===2?grain*.39+(((ix+iz)&1)?1.8:-1.8):
              grain*.22+((iz%5+5)%5===0?2.7:0);
          }
          let red=r0+dr1*u+dr2*v+material,green=g0+dg1*u+dg2*v+material,blue=b0+db1*u+db2*v+material;
          if(texture){const U=tuv[0]+(tu[0]-tuv[0])*u+(tv[0]-tuv[0])*v,V=tuv[1]+(tu[1]-tuv[1])*u+(tv[1]-tuv[1])*v;
            const tx=(U-Math.floor(U))*ts,ty=(V-Math.floor(V))*ts,ix=Math.floor(tx),iy=Math.floor(ty),idx=texBase+iy*ts+ix;
            if(texture[5]){
              // Static desktop close-ups sample four wrapped texels. Moving
              // actors keep the bounded nearest-texel fast path.
              const right=texBase+iy*ts+(ix+1)%ts,bottom=texBase+((iy+1)%ts)*ts+ix,diagonal=texBase+((iy+1)%ts)*ts+(ix+1)%ts;
              const fx=tx-ix,fy=ty-iy,a=(1-fx)*(1-fy),b=fx*(1-fy),c=(1-fx)*fy,d=fx*fy;
              const raw=bank.raw;
              red*=(a*raw[idx]+b*raw[right]+c*raw[bottom]+d*raw[diagonal])/255;
              green*=(a*raw[idx+plane]+b*raw[right+plane]+c*raw[bottom+plane]+d*raw[diagonal+plane])/255;
              blue*=(a*raw[idx+2*plane]+b*raw[right+2*plane]+c*raw[bottom+2*plane]+d*raw[diagonal+2*plane])/255;
            }else{red*=bank.raw[idx]/255;green*=bank.raw[idx+plane]/255;blue*=bank.raw[idx+2*plane]/255;}
          }
          data[4*i]=red;data[4*i+1]=green;data[4*i+2]=blue;data[4*i+3]=255;
        }
      }
    }
    out.putImageData(pixels,0,0);
    }
    const entry={image,x:x0/scale,y:y0/scale,width:w/scale,height:h/scale};
    if(key){
      // Cap total surface area as well as entry count on mobile.
      while(figureCache.size && (pool.pixels+w*h>pool.limit || figureCache.size>=pool.count)){
        const oldest=figureCache.keys().next().value, prior=figureCache.get(oldest);
        pool.pixels-=prior.image.width*prior.image.height;
        figureCache.delete(oldest);
      }
      if(w*h<=pool.limit){figureCache.set(key,entry);pool.pixels+=w*h;}
    }
    queue(entry);
  }

  // Original role-specific anatomical proportions, in standing-height units.
  // The face is a continuous sculpted surface, not separate primitive cheeks,
  // nose and chin; both detail levels use the same landmark positions.
  const faceProfiles=Object.freeze({
    rook:[36,52,22,0,1,1], iven:[39,51,21,1,.91,1.10],
    nera:[31,49,23,1,.94,.91], tarn:[44,55,21,-2,1.17,1.12],
    vey:[34,50,22,-1,1.11,.95], cairn:[43,56,23,-1,1.05,1.13],
    lumen:[30,48,22,2,.90,.89], sable:[33,50,23,0,1.07,.98]
  });
  const bell=(x,z,cx,cz,wx,wz)=>Math.exp(-(((x-cx)/wx)**2+((z-cz)/wz)**2));
  function faceSculpt(id,heavy=false,slim=false) {
    const [jaw,cheek,eyeX,eyeLift,noseWidth,noseDepth]=faceProfiles[id]||
      [slim?31:heavy?42:36,slim?49:heavy?56:52,22,0,1,1];
    const eyeZ=915+eyeLift;
    // Each knot is [height, width, depth, forward offset].
    const knots=[[845,15,22,34],[851,jaw*.68,34,24],[861,jaw,43,17],
      [874,jaw+5,49,12],[888,cheek-2,54,9],[901,cheek,57,6],
      [913,cheek+1,57,6],[925,cheek-1,59,4],[937,cheek+1,61,2],
      [952,cheek,62,0],[969,47,55,0],[983,35,43,0],[992,17,25,0],[995,4,7,0]];
    function section(z){
      let i=0; while(i<knots.length-2&&z>knots[i+1][0])i++;
      const a=knots[i],b=knots[i+1],t=Math.max(0,Math.min(1,(z-a[0])/(b[0]-a[0])));
      return [1,2,3].map(k=>a[k]+(b[k]-a[k])*t);
    }
    function relief(x,z){
      const orbit=-5.6*bell(Math.abs(x),z,eyeX,eyeZ,14,8);
      const ridge=3.1*bell(Math.abs(x),z,eyeX,eyeZ+12,15,6);
      const zygoma=2.9*bell(Math.abs(x),z,cheek*.58,898,16,10);
      const nose=noseDepth*(6.0*bell(x,z,0,910,5.2*noseWidth,15)+
        11*bell(x,z,0,894,7.8*noseWidth,7)+4.4*bell(Math.abs(x),z,6*noseWidth,890,4,4.7));
      const muzzle=2.7*bell(x,z,0,875,17,8),chin=2.1*bell(x,z,0,859,18,6);
      return orbit+ridge+zygoma+nose+muzzle+chin;
    }
    function front(x,z){
      const [w,d,cy]=section(z);
      return cy+d*Math.sqrt(Math.max(0,1-(x/w)**2))+relief(x,z);
    }
    function sculpt([x,y,z]){
      const [w,d,cy]=section(z);
      // Fade into the unmodified profile at the temples and back of the skull.
      const f=Math.max(0,(y-cy)/d);
      return [x,y+relief(x,z)*Math.min(1,f*3.5),z];
    }
    return {eyeX,eyeZ,noseWidth,cheek,jaw,section,front,sculpt};
  }

  function figureMesh(unit, pose, step, angle, pitch, sizePx, fine, enhanced, boss, capture=null, lighting=null) {
    const tris=[], sine=Math.sin(angle), cosine=Math.cos(angle);
    // Close-up models use denser sculpted ring geometry; the tactical and
    // performance levels preserve the same silhouette, bone sockets and materials.
    const sides=[-1,1], rings=fine?(capture?20:24):enhanced?14:8;
    let group="body";
    const jointSite=(name,p)=>{if(capture)capture.joints[name]=p.slice();};
    const emit=(points,normals,color,gloss,double=false)=>{if(capture)capture.triangles.push({group,points,normals,color,gloss,double});};
    const localScale=sizePx/1000;
    const fall=(pose.fall||0)*1.47, roll=Math.sin(fall), rise=Math.cos(fall);
    function rotate([x,y,z]){
      const ahead=y+pose.tilt*z;
      const d=ahead*rise+z*roll, h=z*rise-ahead*roll;
      return [x*cosine-d*sine,x*sine+d*cosine,h];
    }
    function projectVertex(point){
      // Subtle pelvis transfer, shoulder counter-rotation and torso follow-through.
      // All attached clothing and weapon vertices share this presentation transform.
      let [px,py,pz]=point;
      const upper=smooth01((pz-430)/330),walk=pose.gaitTurn||0;
      const twist=upper*(walk*.12+Math.max(-.15,Math.min(.15,pose.weapon*.075)));
      const cos=Math.cos(twist),sin=Math.sin(twist);
      const weight=!step&&!pose.weapon&&!pose.crouch&&pose.dx===undefined&&!pose.fall?
        (['iven','nera','vey','sable'].includes(unit.id)?-1:1)*11:0;
      const drift=(walk*8+weight)*smooth01((pz-70)/430)*(1-.44*smooth01((pz-510)/450));
      const transformed=[px*cos-py*sin+drift,px*sin+py*cos,pz];
      const [x,d,h]=rotate(transformed);
      return [x*localScale,(d*pitch-h)*localScale,d+h*pitch];
    }
    // Warm key, cool sky fill and a narrow violet edge light. Material gloss
    // is deliberately stronger on enamel and steel than on skin and fabric.
    const colors = new Map();
    function shade(color,n,gloss,material,rough,metal,surfaceKind){
      let rgb=colors.get(color);
      if(rgb===undefined){rgb=parseInt(color.slice(1),16);colors.set(color,rgb);}
      if(gloss===2)return rgb;
      // Apply the same pose rotation as the surface, so falling and lunging
      // characters receive consistent light rather than sliding highlights.
      const [x,y,z]=unit3(rotate(n));
      if(lighting&&!capture&&globalThis.CINLighting)return CINLighting.shade(rgb,[x,y,z],rough??Math.max(.24,1-(gloss||0)),metal??0,surfaceKind??(lighting.portrait?(material===3?'skin':material===4?'hair':'surface'):(material===0?'skin':material===3?'hair':'surface')),lighting);
      const key=Math.max(0,-.55*x+.59*y+.59*z);
      const fill=Math.max(0,.62*x+.53*y+.37*z);
      const ambient=.39+.17*Math.max(0,z)+.075*Math.max(0,-y);
      const rim=Math.max(0,.86*x-.40*y+.32*z)**3;
      // A broad fabric/skin response and sharper, anisotropic-looking
      // enamel/steel highlights; never change emissive interface inks.
      const reflect=Math.max(0,-.27*x+.81*y+.52*z);
      const sheen=(gloss||0)*(material===3?55:material===2?112:76)*reflect**(material===3?8:9+(gloss||0)*17);
      const bounce=Math.max(0,.18*x+.63*y-.75*z)*.075;
      const diffuse=ambient+.77*key+.28*fill+bounce;
      const r=Math.min(255,(rgb>>16)*diffuse+rim*19+sheen+key*9+3);
      const g=Math.min(255,((rgb>>8)&255)*diffuse+rim*29+sheen+key*5+4);
      const b=Math.min(255,(rgb&255)*(diffuse+.045)+rim*43+sheen+fill*10+5);
      return (r<<16)|(g<<8)|Math.floor(b);
    }
    function panel(points,color,gloss=.08){
      const n=unit3(cross3(sub3(points[1],points[0]),sub3(points[2],points[0])));
      if(capture){for(let j=2;j<points.length;j++)emit([points[0],points[j-1],points[j]],[n,n,n],color,gloss,true);return;}
      const tint=shade(color,n[0]*sine+n[1]*cosine+n[2]*pitch<0?n.map(t=>-t):n,gloss);
      const v=points.map(projectVertex);
      for(let j=2;j<v.length;j++)tris.push([v[0],v[j-1],v[j],tint]);
    }
    // A loft is a series of elliptical cross sections along a bone.
    // Row format is [center, lateral radius, front radius].
    function loft(rows,color,gloss=.08,n=rings,axis=[0,0,1],deform=null){
      const along=unit3(axis);
      const right=Math.abs(along[0])>.93 ? unit3(cross3([0,0,1],along)) : unit3(cross3([0,1,0],along));
      const lateral=right[0]||right[1]||right[2]?right:[1,0,0];
      const front=unit3(cross3(along,lateral));
      const loop=circle(n);
      const rowPoints=rows.map(([center,w,d=w])=>loop.map(([x,y])=>
        {const point=add3(add3(center,lateral,x*w),front,y*d);return deform?deform(point):point;}));
      const normals=rowPoints.map((row,j)=>row.map((point,i)=>{
        const prev=(i+n-1)%n,next=(i+1)%n;
        const ringTangent=sub3(row[next],row[prev]);
        const axialTangent=sub3(rowPoints[Math.min(j+1,rows.length-1)][i],
          rowPoints[Math.max(0,j-1)][i]);
        let normal=unit3(cross3(ringTangent,axialTangent));
        if(!Math.hypot(...normal))normal=unit3(sub3(point,rows[j][0]));
        return normal;
      }));
      if(capture){
        for(let j=0;j<rows.length;j++){
          const r=rowPoints[j], rn=normals[j];
          if(j===0||j===rows.length-1){const cap=j===0?along.map(v=>-v):along;
            for(let i=2;i<n;i++){const a=j===0?i:i-1,b=j===0?i-1:i;emit([r[0],r[a],r[b]],[cap,cap,cap],color,gloss);}}
          if(!j)continue;
          const p=rowPoints[j-1],pn=normals[j-1];
          for(let i=0;i<n;i++){const k=(i+1)%n;
            emit([p[i],p[k],r[k]],[pn[i],pn[k],rn[k]],color,gloss);
            emit([p[i],r[k],r[i]],[pn[i],rn[k],rn[i]],color,gloss);}
        }return;
      }
      const projected=rowPoints.map(row=>row.map(projectVertex));
      const vertexInks=normals.map(row=>row.map(normal=>shade(color,normal,gloss)));
      const mean=(a,b,c)=>((Math.round(((a>>16)+(b>>16)+(c>>16))/3)<<16)|
        (Math.round((((a>>8)&255)+((b>>8)&255)+((c>>8)&255))/3)<<8)|
        Math.round(((a&255)+(b&255)+(c&255))/3));
      for(let j=0;j<rows.length;j++){
        const current=projected[j];
        if(j===0 || j===rows.length-1){
          const normal=j===0?along.map(v=>-v):along;
          const [nx,ny,nz]=rotate(normal);
          if(ny+nz*pitch>0){
            const ink=shade(color,normal,gloss);
            for(let i=2;i<n;i++)tris.push([current[0],current[i-1],current[i],ink]);
          }
        }
        if(!j)continue;
        const previous=projected[j-1],top=vertexInks[j-1],bottom=vertexInks[j];
        for(let i=0;i<n;i++){
          const k=(i+1)%n,a=previous[i],b=previous[k],c=current[k],d=current[i];
          if((b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0])<=0)continue;
          const material=fine&&gloss!==2?(color===skin?1:gloss<.16?2:3):0;
          const priorModel=rowPoints[j-1],currentModel=rowPoints[j];
          tris.push([a,b,c,mean(top[i],top[k],bottom[k]),[top[i],top[k],bottom[k]],
            material?[priorModel[i],priorModel[k],currentModel[k],material]:null],
            [a,c,d,mean(top[i],bottom[k],bottom[i]),[top[i],bottom[k],bottom[i]],
            material?[priorModel[i],currentModel[k],currentModel[i],material]:null]);
        }
      }
    }
    function shell(x,y,sections,color,gloss,n) {
      loft(sections.map(([z,w,d,dx=0,dy=0])=>[[x+dx,y+dy,z],w,d]),color,gloss,n);
    }
    function tube(a,b,w,r,color,gloss=.12,n=fine?16:enhanced?10:6){
      loft([[a,w],[b,r]],color,gloss,n,sub3(b,a));
    }
    function joint(center,w,d,h,color,gloss=.08,n=fine?20:enhanced?12:8){
      const [x,y,z]=center;
      shell(x,y,[[z-h,w*.45,d*.45],[z-h*.52,w*.91,d*.91],[z+h*.24,w,d],[z+h*.79,w*.69,d*.69],[z+h,w*.26,d*.26]],color,gloss,n);
    }
    const id=unit.id, branch=unit.branch||unit.branches?.[0];
    // Release-pinned original rig; unsupported variants and missing/invalid
    // model bytes intentionally take the established procedural route.
    const modelRuntime=globalThis.CINRoster??globalThis.CINRigged;
    if(!capture&&modelRuntime?.eligible(unit,boss,enhanced)){
      const baked=modelRuntime.render({unit,pose,step,fine,sizePx,project:projectVertex,shade});
      if(baked?.length)return baked;
    }
    const civilian=!!unit.civilian, enemy=unit.side==='enemy'&&!civilian;
    const sentinel=id==='iron-sentinel';
    const heavy=sentinel||boss||['iven','tarn','cairn'].includes(id)||['Hammer','Shield','Axe','Greatsword'].includes(branch);
    const slim=['nera','sable','lumen'].includes(id)||unit.appearance?.hair==='braid';
    const ranged=['Railgun','Carbine','Gun','Crossbow'].includes(branch);
    const outfit=unit.cosmetics?.outfit, gear=unit.gear||{};
    const styles=globalThis.Silver?.cosmetics||{};
    const uniform=styles[outfit]?.colors;
    const color=uniform?.[2]||unit.appearance?.uniform||(
      civilian?'#a6794d':enemy?(sentinel?'#664896':'#873c42'):
      ({rook:capture?'#514367':'#553b79',iven:'#3d6486',nera:'#71345d',tarn:'#69616b',vey:'#81714b',cairn:'#976e44',lumen:'#766198',sable:'#733952'})[id]||'#515974');
    const blend=(a,b,t)=>{
      const x=parseInt(a.slice(1),16),y=parseInt(b.slice(1),16);
      const rgb=[16,8,0].map(shift=>Math.round(((x>>shift)&255)*(1-t)+((y>>shift)&255)*t));
      return '#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('');
    };
    const cloth=uniform?.[1]||'#23263b', lining=uniform?.[0]||'#b7c7dc';
    const tint=sentinel?'#e6afff':enemy?'#ff715b':civilian?'#ffdb91':palette[unit.spirit]||'#b3ceff';
    const steel=enemy?'#71657a':outfit==='silverline'?'#c1cbdf':heavy?'#8596aa':'#74859e';
    const ink='#131624', boot='#292b3a', clasp=boss||outfit==='gauntletcoat'?'#efb86f':'#c2cadb';
    const skin=unit.appearance?.skin||({rook:'#cc9271',iven:'#edcbbc',nera:'#ad755a',tarn:'#d3a782',
      vey:'#d2a07e',cairn:'#c58f68',sable:'#d4a391',lumen:'#a67158'})[id]||'#c49077';
    const hair=({rook:'#462a32',iven:'#c3d6e4',nera:'#392039',tarn:'#5e443a',vey:'#583545',
      cairn:'#48312b',sable:'#763753',lumen:'#422538'})[id]||'#352636';
    const style=unit.appearance?.hair||(id==='rook'&&outfit==='rookfield'?'crop':null)||({nera:'long',lumen:'braid',tarn:'crop',cairn:'crop',sable:'crest'})[id]||'sweep';
    const waist=slim?70:heavy?90:77, chest=slim?99:heavy?126:108;
    const stance=heavy?90:slim?67:76;
    const hipWidth=slim?94:heavy?105:96;
    const bend=pose.crouch*670+Math.abs(step)*.13+Math.abs(pose.gaitTurn||0)*5;
    const hipZ=495-bend;
    jointSite("pelvis",[0,0,hipZ]);jointSite("spine",[0,0,598-bend]);jointSite("chest",[0,0,735-bend]);jointSite("head",[0,0,845-bend]);
    const swing=pose.weapon;
    const attack=pose.dx!==undefined;
    const idle=!attack&&!step&&!pose.fall&&!pose.crouch&&!swing;
    const stanceBias=['iven','nera','vey','sable'].includes(id)?-1:1;
    const height=z=>z-bend;

    // Solve the knees from planted ankles, then loft boots, calves and
    // thighs along the solved links. The trailing ankle lifts during a step.
    const knees=[];
    for(const s of sides){
      const suffix=s<0?"L":"R";group="leg"+suffix;
      const heel=-s*step-s*43+(idle?s*stanceBias*19:0);
      const lift=pose.footLift===undefined?Math.max(0,s*step*.41):Math.max(0,s*pose.footLift)*38;
      const footX=s*stance+(idle&&s===stanceBias?10*s:0);
      const hip=[s*(waist*.61),0,hipZ+(idle?s*stanceBias*5:0)],ankle=[footX,heel,74+lift];
      const span=sub3(ankle,hip), reach=Math.hypot(...span);
      const knee=add3(mid3(hip,ankle),unit3(cross3(span,[-1,0,0])),
        Math.sqrt(Math.max(0,217**2-reach**2/4)));
      knees.push(knee);
      jointSite("thigh"+suffix,hip);jointSite("calf"+suffix,knee);jointSite("foot"+suffix,ankle);
      const thigh=heavy?58:slim?46:51;
      const thighAxis=sub3(knee,hip);
      loft([[hip,thigh*.94,55],[mid3(hip,knee,.14),thigh+2,62],
        [mid3(hip,knee,.35),thigh,59],[mid3(hip,knee,.58),thigh*.85,51],
        [mid3(hip,knee,.83),thigh*.68,37],[knee,32,34]],cloth,.035,rings,thighAxis);
      loft([[ankle,26,30],[mid3(ankle,knee,.18),27,32],[mid3(ankle,knee,.42),36,42],
        [mid3(ankle,knee,.65),39,43],[mid3(ankle,knee,.84),35,38],[knee,31,34]],boot,.12,rings,sub3(knee,ankle));
      group="rigid:foot"+suffix;
      const sole=[[0,35,76,5*s,28],[9,37,78,5*s,28],[15,37,77,5*s,28]];
      shell(footX,heel,sole.map(([z,...row])=>[z+lift,...row]),ink);
      shell(footX,heel,[[lift+15,36,77,5*s,28],[lift+26,36,76,5*s,28],
        [lift+39,35,68,4*s,24],[lift+52,31,52,2*s,11],[lift+73,28,39],
        [lift+101,29,34]],boot,.20);
      group="leg"+suffix;
      const k=add3(knee,[0,27,0]), guard=heavy||enemy?steel:'#495571';
      joint(k,29,14,35,guard,.26, fine?24:12);
      if(enhanced){
        if(fine){
          const seamA=add3(mid3(hip,knee,.17),[s*(thigh-6),17,0]);
          const seamB=add3(mid3(hip,knee,.72),[s*(thigh*.60),16,0]);
          tube(seamA,seamB,1.8,1.3,'#454758',.025);
          // Compressed fabric creases above the bent knee, not a rigid band.
          for(const f of [.60,.70,.79]){
            const a=add3(mid3(hip,knee,f),[-s*17,42,2]);
            const b=add3(mid3(hip,knee,f+.045),[s*17,37,-1]);
            tube(a,b,2.0,1.2,'#393c50',.02);
          }
        }
        const shin=add3(mid3(ankle,knee,.75),[0,39,0]);
        loft([[add3(ankle,[0,30,10]),15,10],[mid3(add3(ankle,[0,30,10]),shin,.42),21,12],
          [mid3(add3(ankle,[0,30,10]),shin,.80),24,14],[shin,26,13]],guard,.52,rings,sub3(shin,ankle));
        tube(mid3(ankle,knee,.58),mid3(ankle,knee,.69),42,44,color);
        tube(mid3(knee,hip,.31),mid3(knee,hip,.36),thigh*.82,thigh*.87,ink,.04);
        if(fine){
          tube(add3(k,[-12,14,3]),add3(k,[12,14,3]),1.8,1.8,clasp,.35);
          for(const level of [46,60,82])tube([footX-23,heel+100-level*.8,level+lift],[footX+23,heel+100-level*.8,level+lift],4,4,'#575971');
        }
      }
      if(gear.module==='mobility-actuator'){
        const socket=add3(ankle,[s*34,0,12]);
        tube(socket,add3(knee,[s*40,0,-34]),17,19,steel,.8);
        tube(add3(socket,[0,15,0]),add3(knee,[s*40,17,-40]),6,6,tint,2);
      }
    }
    group="body";
    function body(sections,material,gloss,n,deform=null){
      loft(sections.map(([z,w,d,dx=0,dy=0])=>[[dx,dy,height(z)],w,d]),
        material,gloss,n,[0,0,1],deform);
    }
    const at=(x,y,z)=>[x,y,height(z)];
    // Split coat panels are flared clear of the moving legs.
    if(!civilian&&(boss||sentinel||outfit==='nightwatch'||style==='hood'||['rook','nera','sable','lumen'].includes(id)||['commandweave','gauntletcoat','glasslinecoat'].includes(outfit))){
      const hem=outfit==='nightwatch'||boss||sentinel?110:outfit==='glasslinecoat'?190:295;
      for(const s of sides){
        const tail=hem+(s>0?60:0)+Math.abs(step)*.28;
        const clothAt=(t,z)=>{
          const fold=(562-z)/(562-tail);
          const drape=Math.sin(t*Math.PI*5)*fold*12+Math.sin(t*Math.PI*2+.4)*fold*8;
          return at(s*(7+t*(94+72*fold)),(-80-128*fold)+(62+68*fold)*t*t+
            fold*(s*step*.28+drape),z);
        };
        const slices=fine?12:enhanced?8:5;
        for(let i=0;i<slices;i++){
          const u=i/slices,v=(i+1)/slices,mid=tail+(562-tail)*.44;
          panel([clothAt(u,562),clothAt(v,562),clothAt(v,mid),clothAt(u,mid)],color,.04);
          panel([clothAt(u,mid),clothAt(v,mid),clothAt(v,tail),clothAt(u,tail)],color,.04);
          if(fine&&i%3===0)tube(clothAt(u,mid),clothAt(u,tail),1.4,.8,cloth,.025,6);
        }
        tube(clothAt(1,562),clothAt(1,tail),2.2,2.4,cloth,.07);
        if(enhanced)for(let i=0;i<slices;i++)tube(clothAt(i/slices,tail),clothAt((i+1)/slices,tail),1.4,1.4,cloth,.05,6);
      }
    }
    body([[449,waist*.82,47],[478,hipWidth,64],[506,hipWidth,72],
      [535,waist+8,68],[557,waist+2,61]],cloth,.04);
    body([[517,waist+5,65],[553,waist+1,63],[592,waist,62],[629,waist+7,65],
      [663,chest*.86,72],[702,chest*.97,83],[737,chest,87],[766,chest*.98,78],
      [790,chest*.83,65],[811,chest*.56,49],[825,40,40]],color,.05);
    const armored=enemy||heavy||gear.armor==='reinforced-vest'||outfit==='silverline';
    if(!civilian){
      const bib=armored?blend(steel,cloth,.12):gear.armor==='fieldweave'?'#485e7a':blend(color,cloth,.24);
      body([[642,chest*.68,75],[675,chest*.91,85],[710,chest+1,87],
        [745,chest+3,87],[771,chest*.95,83],[795,chest*.77,66],[814,49,47]],bib,armored?.24:.045,rings,
        ([x,y,z])=>{
          const h=z+bend,front=Math.max(0,y/80);
          const chestShape=3.5*bell(Math.abs(x),h,chest*.43,734,chest*.40,34)-3.7*bell(x,h,0,736,12,41);
          return [x,y+Math.min(1,front)*chestShape,z];
        });
      for(const s of sides){
        const width=chest*.90;
        // Tailored chest panel and narrow piping follow the curved chest.
        // Previously a wide planar polygon cut through the curved bib.
        const seamPoints=[at(s*12,91,742),at(s*44,85,754),at(s*72,77,767),at(s*width,54,782)];
        for(let i=1;i<seamPoints.length;i++)
          tube(seamPoints[i-1],seamPoints[i],3.1,2.6,armored?color:cloth,.19);
        if(enhanced){
          const lower=[at(s*10,89,701),at(s*46,83,704),at(s*74,74,716)];
          for(let i=1;i<lower.length;i++)tube(lower[i-1],lower[i],2.2,1.5,armored?'#52677e':'#53596d',.18);
        }
        if(enhanced&&armored){
          tube(at(s*width,56,781),at(s*72,78,767),3.5,3,clasp,.42);
          for(let i=0;i<3;i++){
            const z=574+i*27;
            const y=65+i*3,wide=waist*.78;
            panel([at(s*6,y+3,z),at(s*wide,49,z+5),at(s*wide,50,z+23),at(s*6,y+5,z+20)],
              blend(steel,cloth,.48),.23);
            tube(at(s*6,y+5,z+20),at(s*wide,50,z+23),1.2,1.0,cloth,.04,6);
          }
        }
        if(gear.armor==='scout-harness'||outfit==='glasslinecoat')
          tube(at(s*59,77,556),at(s*72,93,783),10,15,lining,.4);
        if(gear.armor==='reinforced-vest')
          joint(at(s*51,84,701),43,20,59,'#8396ab',.68);
        if(outfit==='gauntletcoat'||outfit==='commandweave')
          tube(at(s*waist,47,560),at(s*chest,61,780),6,10,outfit==='gauntletcoat'?'#e3ba80':lining,.64);
      }
      if(gear.armor==='fieldweave')tube(at(0,91,557),at(0,106,711),5,7,tint,2);
      if(fine){
        // Curved raised seams are attached to the torso across locomotion.
        for(const side of sides){
          const points=[at(side*31,55,566),at(side*40,60,596),at(side*44,67,626),at(side*51,76,654)];
          for(let j=1;j<points.length;j++){
            tube(points[j-1],points[j],1.5,1.3,lining,.13,8);
            const seam=mid3(points[j-1],points[j],.5);
            tube(add3(seam,[-2,2,0]),add3(seam,[2,2,0]),1.3,1.3,clasp,.12,6);
          }
          const back=[at(side*31,-59,565),at(side*42,-68,648),at(side*65,-77,733),at(side*54,-54,791)];
          for(let j=1;j<back.length;j++)tube(back[j-1],back[j],2.4,1.8,cloth,.035,8);
        }
        for(let j=0;j<4;j++){
          const z=590+j*18;
          joint(at(0,76,z),4,4,4,clasp,.50,8);
        }
      }
      if(capture){
        // Tailored garment details specific to the baked Rook uniform. The
        // raised edging follows the existing curved vest, not planar decals.
        // This retains the recognizable purple silhouette but reduces toy-like
        // uniform saturation and adds layered construction.
        for(const side of sides){
          const trim=[at(side*16,92,717),at(side*42,86,731),at(side*67,74,746),at(side*91,47,763)];
          for(let k=1;k<trim.length;k++)tube(trim[k-1],trim[k],2.8,2.0,'#756887',.045,fine?10:6);
          const outer=[at(side*65,56,570),at(side*72,52,600),at(side*78,56,631),at(side*88,57,667)];
          for(let k=1;k<outer.length;k++)tube(outer[k-1],outer[k],2.8,2.2,'#3b344f',.06,fine?10:6);
          if(fine){
            for(let k=0;k<8;k++){const t=k/8,a=mid3(trim[1],trim[2],t);tube(add3(a,[-1.0,1.2,-1.2]),add3(a,[1.0,1.2,1.2]),.8,.8,'#a294ac',.035,6);}
            const pocket=[at(side*22,80,615),at(side*44,73,619),at(side*65,59,632)];
            for(let k=1;k<pocket.length;k++)tube(pocket[k-1],pocket[k],2.3,1.6,'#b5a7bc',.06,8);
            tube(at(side*24,81,612),at(side*24,82,620),2.1,1.9,'#aca1b5',.28,8);
          }
        }
        tube(at(0,79,562),at(0,82,637),3.5,3.0,'#312c40',.08,fine?10:6);
        if(fine){for(let k=0;k<9;k++){const z=565+k*8;tube(at(-3,82,z),at(3,82,z),.8,.8,'#8c8596',.27,6);}joint(at(0,85,637),3,2,5,'#aaa4b4',.30,8);}
      }
      joint(at(0,101,742),13,6,18,clasp,.48,8);
      joint(at(0,106,742),7,4,11,tint,.34,8);
      if(id==='vey'||id==='lumen'||gear.armor==='scout-harness')
        joint(at(0,-92,686),89,40,111,cloth,.12,8);
    }
    body([[517,waist+15,79],[555,waist+11,74]],ink,.25);
    joint(at(0,78,534),23,8,14,clasp,.45,10);
    tube(at(-12,86,535),at(12,86,535),4,4,ink);
    for(let j=1;j<Math.min(5,unit.tier||1);j++)
      tube(at(26+10*j,77,524),at(26+10*j,77,543),3,3,'#edc77f',2);
    for(const s of sides){
      const pouchX=s*(waist-9),pouchHeight=id==='nera'&&s<0?68:43;
      shell(pouchX,62,[[height(526-pouchHeight),17,13],[height(529-pouchHeight),24,20],
        [height(519),24,20],[height(531),20,17]],boot,.045, fine?12:8);
      if(fine)panel([at(pouchX-19,83,520),at(pouchX+19,83,520),
        at(pouchX+15,84,507),at(pouchX-16,84,507)],cloth,.03);
      if(enhanced)tube(at(pouchX-8,85,510),at(pouchX+8,85,510),2.7,2.7,clasp,.3);
    }

    // Arms pivot at the shoulder. Two-handed weapons share a second socket
    // along the fore-end. The grip is the pivot of the attack, including recoil.
    const twoHand=['Railgun','Carbine','Crossbow'].includes(branch);
    const aim=attack&&ranged;
    const palm=at(twoHand?84:chest+67+(heavy?21:0),
      (aim&&!twoHand?300:twoHand?139:132)+Math.sin(swing)*83+step*.46,
      (aim?twoHand?703:767:twoHand?625:ranged?573:521)+Math.abs(swing)*85);
    const tilt=aim?swing*.42:twoHand?-.32:-.44;
    const barrel=unit3([twoHand?-.63:.14,Math.cos(tilt),Math.sin(tilt)]);
    const muzzle=add3(palm,[0,0,42]);
    const other=twoHand?add3(add3(muzzle,barrel,218),[0,0,-33]):
      at(-chest-(idle?35:49),(branch==='Daggers'?136:45)-step*.48,(branch==='Daggers'?549:456));
    for(const s of sides){
      const suffix=s<0?"L":"R";group="arm"+suffix;
      const shoulder=at(s*(chest+7),0,772+(idle?s*stanceBias*5:0));
      const hand=s===1?palm:other;
      const span=sub3(hand,shoulder);
      const pole=[s*.52,-.67,-.79];
      const fold=unit3(cross3(span,cross3(pole,span)));
      const elbow=add3(mid3(shoulder,hand,.49),fold,Math.sqrt(Math.max(0,181**2-Math.hypot(...span)**2/4)));
      const wrist=mid3(elbow,hand,.82);
      jointSite("upper"+suffix,shoulder);jointSite("fore"+suffix,elbow);jointSite("hand"+suffix,wrist);
      if(s===1)jointSite("weapon",palm);
      const radius=heavy?41:slim?29:34;
      loft([[shoulder,radius*.88],[mid3(shoulder,elbow,.15),radius+4],
        [mid3(shoulder,elbow,.33),radius+5],[mid3(shoulder,elbow,.55),radius],
        [mid3(shoulder,elbow,.78),radius*.84],[elbow,radius*.69]],color,.045,rings,sub3(elbow,shoulder));
      joint(elbow,radius*.79,radius*.79,radius*.82,cloth);
      group="rigid:upper"+suffix;
      const pad=heavy||outfit==='pumpjacket'||enemy?49:31;
      const shoulderPlate=s<0&&outfit==='nightwatch'?clasp:armored?steel:color;
      const cap=add3(shoulder,[s*7,0,3]);
      shell(cap[0],0,[[cap[2]-36,pad*.90,pad*.95],[cap[2]-20,pad,pad*1.05],
        [cap[2]-3,pad,pad*1.02],[cap[2]+14,pad*.87,pad*.95,-s*4],
        [cap[2]+28,pad*.59,pad*.68,-s*10],[cap[2]+29,pad*.26,pad*.35,-s*16]],shoulderPlate,.32);
      if(!civilian){
        shell(cap[0],0,[[cap[2]-37,pad*.85,pad*.96],[cap[2]-32,pad*.90,pad]],outfit==='cinder'?tint:clasp,.43);
        tube(add3(cap,[s*pad*.82,8,11]),add3(cap,[s*pad*.10,pad*1.12,-4]),2.5,3.4,tint,2);
      }
      group="arm"+suffix;
      const armAxis=sub3(hand,elbow);
      loft([[elbow,radius*.73],[mid3(elbow,hand,.18),radius*.91],
        [mid3(elbow,hand,.38),radius*.94],[mid3(elbow,hand,.68),radius*.73],
        [wrist,18],[hand,18]],boot,.10,rings,armAxis);
      group="rigid:fore"+suffix;
      const guard=mid3(elbow,wrist,.19);
      if(!civilian)loft([[guard,radius*1.01,radius*1.08],[mid3(guard,wrist,.12),radius*1.11,radius*1.13],
        [mid3(guard,wrist,.48),radius*1.02,radius*1.05],[mid3(guard,wrist,.88),25,24],
        [wrist,22,22]],outfit==='cinder'?tint:steel,.43,rings,sub3(wrist,guard));
      tube(wrist,mid3(wrist,hand,.34),32,30,ink);
      const a=add3(guard,[s*radius*.87,13,0]),b=add3(wrist,[s*23,11,0]);
      if(enhanced){
        tube(a,b,7,4,cloth,.10);
        if(fine){
          for(let j=0;j<5;j++){
            const point=mid3(a,b,.15+j*.17);
            tube(add3(point,[-s*3,2,-1]),add3(point,[s*3,3,2]),1.25,1.0,'#bac3d4',.12,6);
          }
          const cuff=mid3(wrist,hand,.22);
          for(const side of sides)joint(add3(cuff,[side*24,7,0]),3.4,3.8,4.1,clasp,.61,8);
          group="arm"+suffix;
          const sleeveFrom=add3(mid3(shoulder,elbow,.35),[s*(radius+2),6,0]);
          const sleeveTo=add3(mid3(shoulder,elbow,.94),[s*(radius*.62),8,0]);
          tube(sleeveFrom,sleeveTo,2.1,1.5,cloth,.03,8);
        }
      }
      group="rigid:fore"+suffix;
      if(gear.module==='guard-matrix'&&s===-1){
        joint(mid3(a,b),20,33,45,steel,.8);
        tube(add3(a,[s*14,18,0]),add3(b,[s*14,18,0]),9,7,tint,2);
      }
      group="rigid:hand"+suffix;
      const free=civilian||(!twoHand&&s===-1&&branch!=='Daggers'&&branch!=='Shield');
      if(free){
        const along=unit3(sub3(hand,wrist)),right=unit3(cross3([0,1,0],along));
        const forward=unit3(cross3(along,right)),handColor=civilian?skin:boot;
        loft([[add3(hand,along,-15),17,13],[hand,19,13],[add3(hand,along,13),16,10]],handColor,.07,fine?16:10,along);
        if(fine)for(let j=0;j<4;j++){
          const base=add3(add3(hand,along,10),right,(j-1.5)*9);
          const tip=add3(add3(base,along,17-(j===0?3:0)),forward,6);
          tube(base,tip,4.1,3.6,handColor,.05,10);
          tube(tip,add3(add3(tip,along,7),forward,4),3.6,2.8,handColor,.05,8);
        }
        tube(add3(hand,right,s*15),add3(add3(hand,right,s*21),along,14),6.3,4.9,handColor,.06,10);
      }else joint(hand,23,24,29,civilian?skin:boot,.09);
      if(fine&&!free){
        for(let j=0;j<4;j++){
          const knuckle=add3(hand,[s*9,15,17-11*j]);
          const finger=add3(knuckle,[-s*13,7,-2]);
          tube(knuckle,finger,6.4,5.7,civilian?skin:'#3a3d4d');
          tube(finger,add3(finger,[-s*9,-4,-2]),5.7,4.8,civilian?skin:'#3a3d4d');
        }
        tube(add3(hand,[-s*14,1,22]),add3(hand,[-s*22,23,3]),10,8,civilian?skin:'#5a5b70');
      }
    }
    group="weapon";
    if(!civilian){
      const effect=styles[unit.cosmetics?.effect]?.colors;
      const metal=effect?.[0]||'#c6d6e6', accent=effect?.[2]||tint;
      if(ranged){
        const rail=branch==='Railgun', end=rail?416:twoHand?328:178;
        const point=(distance,z=0)=>add3(add3(muzzle,barrel,distance),[0,0,z]);
        tube(add3(palm,[0,-5,-49]),muzzle,16,20,ink,.18);
        tube(point(-51),point(end*.67),32,28,effect?.[1]||'#34384a',.55,8);
        tube(point(-51,22),point(end*.65,22),14,13,metal,.75,6);
        tube(point(end*.65),point(end),17,13,steel,.8);
        tube(point(end-24),point(end+5),21,20,ink,.6);
        tube(point(end-16),point(end-6),22,22,accent,2);
        if(twoHand){
          tube(point(-178),point(-46),35,20,cloth,.24);
          tube(point(90,-12),point(77,-94),22,18,boot);
          tube(point(34,49),point(128,49),20,17,ink,.47);
          tube(point(124,49),point(131,49),14,13,accent,2);
        }
        if(rail)for(const s of sides){
          const offset=[s*20,s*12,13];
          tube(add3(point(130),offset),add3(point(381),offset),9,8,accent,2);
        }
        if(branch==='Crossbow')for(const s of sides){
          const tip=add3(point(172),[s*159,s*95,18]);
          tube(point(278),tip,17,7,metal,.62);
          tube(tip,point(-27,33),2,2,'#ded8d1');
        }
      }else if(branch==='Shield'){
        const center=add3(palm,[0,54,0]);
        const vertices=[[-138,114],[-91,164],[85,164],[143,98],[108,-101],[0,-193],[-101,-105]];
        vertices.forEach(([x,z],i)=>{
          const [u,v]=vertices[(i+1)%vertices.length];
          const a=add3(center,[x,-20,z]),b=add3(center,[u,-20,v]);
          panel([a,b,add3(center,[0,49,0])],i%2?cloth:color,.45);
          tube(a,b,11,11,metal,.67);
        });
        joint(add3(center,[0,53,0]),42,19,54,accent,.8,6);
      }else{
        const implement=(origin,s)=>{
          const staff=branch==='Staff', spear=branch==='Lance', dual=branch==='Daggers';
          const hammer=branch==='Hammer',axe=branch==='Axe',great=branch==='Greatsword';
          const slash=(spear&&attack?1.23:staff||spear?.08:dual?.85:.26)+swing;
          const axis=unit3([s*(staff||spear?.10:.39),Math.sin(slash),Math.cos(slash)]);
          const guard=unit3(cross3([0,1,0],axis));
          const point=(length,offset=0)=>add3(add3(origin,axis,length),guard,offset);
          const bottom=staff||spear?-472:hammer||axe||great?-159:-74;
          tube(point(bottom),point(82),12,12,boot);
          tube(point(bottom-14),point(bottom+9),14,17,metal,.67);
          if(staff||spear||hammer||axe){
            const neck=staff?434:spear?412:362;
            tube(point(53),point(neck),12,16,steel,.66);
            for(const z of [75,92,neck-23])tube(point(z),point(z+12),17,17,accent,2);
            if(staff){
              joint(point(504),37,32,65,accent,2,6);
              for(const side of sides){
                tube(point(408),point(482,side*65),17,12,metal,.63);
                tube(point(482,side*65),point(571,side*45),12,1,metal,.63);
              }
            }
            if(spear)loft([[point(398),17],[point(458),41,19],[point(632),1]],metal,.75,6,axis);
            if(hammer){
              tube(point(346,-103),point(346,103),68,69,steel,.58,8);
              for(const side of sides)tube(point(346,side*76),point(346,side*104),81,77,metal,.8,8);
              tube(point(346,-12),point(346,12),74,74,accent,2,8);
            }
            if(axe){
              for(const side of sides){
                const a=point(439,side*121),b=point(235,side*147);
                panel([point(319),point(382),a,b],metal,.8);
                panel([a,b,point(346,side*176)],clasp,.84);
              }
            }
          }else{
            const length=great?612:dual?229:461, w=great?43:dual?17:26;
            tube(point(66,-w*2.5),point(66,w*2.5),11,10,metal,.7);
            const axis2=unit3(cross3(axis,guard));
            for(const side of sides){
              const edge=point(104,side*w),bevel=point(length*.8,side*w*.69);
              for(const depth of sides){
                const ridge=add3(point(64),axis2,depth*11);
                panel([ridge,edge,bevel,point(length)],side>0?metal:steel,.84);
              }
              tube(edge,bevel,3,2,accent,2);
            }
            joint(point(68),17,17,20,accent,2);
          }
        };
        implement(palm,1);
        if(branch==='Daggers')implement(other,-1);
      }
    }
    group="head";
    body([[791,42,40],[874,34,36]],skin);
    body([[781,70,62],[807,68,63],[833,56,54]],enemy?steel:id==='sable'?'#9a3653':color,.25);
    body([[809,68,64],[814,66,60]],civilian?lining:blend(tint,color,.35),.14);
    if(enemy){
      body([[841,44,48,0,15],[873,63,62,0,10],[929,68,69],[962,63,64],[995,39,39],[1001,17,25]],steel,.52);
      body([[872,57,63,0,18],[935,67,76,0,12]],ink,.25);
      for(const s of sides){
        tube(at(0,89,907),at(s*52,64,925),6,9,tint,2);
        panel([at(0,91,896),at(s*61,52,911),at(s*46,55,857),at(0,85,833)],cloth,.63);
        tube(at(s*57,47,917),at(s*46,55,861),12,9,steel,.5);
        if(sentinel||boss)tube(at(s*53,0,956),at(s*83,-29,1060),25,3,clasp,.8);
      }
      if(ranged)joint(at(-39,74,927),21,13,21,tint,2);
      if(branch==='Staff'||boss)tube(at(0,0,976),at(0,-37,1057),37,6,color);
    }else{
      const anatomy=faceSculpt(id,heavy,slim), {cheek,eyeX,eyeZ,noseWidth}=anatomy;
      const faceRows=Array.from({length:fine?51:enhanced?24:15},(_,i)=>{
        const z=845+150*i/((fine?51:enhanced?24:15)-1),[w,d,y]=anatomy.section(z);
        return [[0,y,height(z)],w,d];
      });
      loft(faceRows,skin,.035,fine?56:enhanced?24:12,[0,0,1],([x,y,z])=>{
        const q=anatomy.sculpt([x,y,z+bend]);return [q[0],q[1],height(q[2])];
      });
      const faceAt=(x,z,offset=1)=>at(x,anatomy.front(x,z)+offset,z);
      if(fine){
        for(const side of sides){
          const sign=side;
          joint(at(sign*(cheek-1),2,903),8,11,16,skin,.035,18);
          joint(at(sign*(cheek+2),7,903),3,5,9,'#a36e5c',.025,12);
          if(slim||id==='rook')joint(at(sign*(cheek+1),8,890),2.1,2.8,3.5,clasp,.45,12);
          // Eye surface is curved into the sculpted socket; facets follow the skin.
          const eye=(dx,dz,offset=2)=>faceAt(sign*(eyeX+dx),eyeZ+dz,offset);
          const outline=[[-11,-.1],[-6,3.2],[1,3.9],[8,2.4],[12,-.2],[6,-2.5],[-2,-2.8],[-8,-1.9]];
          const center=eye(0,0,2.7);
          for(let i=0;i<outline.length;i++){
            const a=outline[i],b=outline[(i+1)%outline.length];
            panel([center,eye(a[0],a[1]),eye(b[0],b[1])],'#cbbcb0',.025);
          }
          const ir=eye(-.8,-.2,3.8), iris=id==='iven'?'#71949e':id==='nera'?'#746444':id==='lumen'?'#765743':'#5b4940';
          joint(ir,4.6,2.9,4.2,iris,.045,16);
          joint(add3(ir,[0,2.2,0]),2.35,1.5,2.8,ink,.08,12);
          joint(add3(ir,[-1.1,3,1.5]),.85,.7,.85,'#fff2de',2,8);
          for(let j=0;j<outline.length;j++){
            const a=outline[j],b=outline[(j+1)%outline.length];
            tube(eye(...a,2.7),eye(...b,2.7),j<4?1.15:.62,j<4?1.0:.62,j<4?'#5b3f42':'#a16c61',.03,8);
          }
          const brow=[[-12,11],[-5,13],[3,13.5],[10,10.7],[15,8.9]];
          for(let i=1;i<brow.length;i++)tube(eye(...brow[i-1],1.6),eye(...brow[i],1.5),
            i===1?1.5:1.7,i===4?.55:1.5,id==='iven'?'#82777b':hair,.03,8);
          const lip=[faceAt(0,875,1.2),faceAt(sign*5,876,1.75),faceAt(sign*13,873.5,.95)];
          tube(lip[0],lip[1],1.3,1.4,'#93625b',.02,10);
          tube(lip[1],lip[2],1.4,.55,'#895954',.02,10);
          tube(faceAt(0,872.7,1.4),faceAt(sign*13,873.5,1.15),.82,.48,'#744c49',.02,10);
          tube(faceAt(0,869.2,1.6),faceAt(sign*10,870.9,1.3),1.45,.55,'#b07868',.03,10);
          // Subtle nostrils are on the sculpted nose rather than nose spheres.
          joint(faceAt(sign*5.6*noseWidth,889.7,.55),2.3,1.15,1.2,'#82594f',.02,12);
        }
        if(id==='vey'||gear.module==='targeting-lens'){
          const glass=gear.module==='targeting-lens'?'#88e4ff':'#f0d095';
          for(const s of id==='vey'?sides:[1]){
            joint(at(s*25,67,916),22,7,16,ink,.32,8);
            joint(at(s*25,72,916),17,5,12,glass,.84,8);
            tube(at(s*38,62,918),at(s*57,10,920),4,4,steel);
          }
        }
        if(id==='cairn'||id==='tarn'){
          // A fitted beard skin follows the jaw contour and tapers into
          // sideburns: no floating cone or oversized cylindrical moustache.
          const beardRows=Array.from({length:8},(_,i)=>{
            const z=848+i*2.8,[w,d,cy]=anatomy.section(z);
            return [[0,cy,height(z)],w+1.5,d+1.35];
          });
          loft(beardRows,hair,.025,32,[0,0,1],([x,y,z])=>{
            const h=z+bend,q=anatomy.sculpt([x,y,h]);return [q[0],q[1]+1.4,height(h)];
          });
          for(const side of sides){
            const points=[faceAt(side*(cheek-4),901,1),faceAt(side*(cheek-7),882,1),
              faceAt(side*(anatomy.jaw-4),867,2)];
            for(let j=1;j<points.length;j++)tube(points[j-1],points[j],4.1,3.0,hair,.025,12);
            tube(faceAt(side*2,882,1.5),faceAt(side*14,879,1.5),2.4,1.5,hair,.025,12);
            tube(faceAt(side*14,879,1.5),faceAt(side*20,873,1.4),1.5,.7,hair,.025,10);
          }
        }
      }else{
        for(const side of sides)tube(faceAt(side*(eyeX-9),eyeZ+1,1.8),
          faceAt(side*(eyeX+11),eyeZ+2,1.5),2.4,2.0,'#49333a',.03,8);
        if(gear.module==='targeting-lens')joint(at(25,65,916),19,9,17,'#88e4ff',2,6);
      }
      if(civilian){
        body([[931,64,78,0,8],[946,66,79,0,8],[980,53,64],[1000,29,42]],'#e6a75d',.42);
        body([[926,67,96,0,20],[935,68,94,0,20]],'#ffd48d');
      }else if(style==='hood'){
        body([[799,76,67,0,-30],[927,77,83,0,-24],[979,75,83,0,-13],[1029,29,55,0,-9]],color);
        for(const s of sides){
          tube(at(s*55,47,834),at(s*59,46,954),19,13,cloth);
          tube(at(s*63,57,938),at(0,73,982),11,9,lining);
        }
      }else{
        body([[881,43,42,0,-25],[920,54,60,0,-19],[944,58,65,0,-11],
          [965,59,67],[984,53,60],[1001,39,46],[1008,16,25],[1010,5,8]],hair,.12,fine?32:rings);
        for(const s of sides){
          tube(at(s*50,30,905),at(s*48,21,965),6,21,hair);
          if(style==='long'){
            // Three staggered tapered locks curve with the neck and shoulder.
            for(let j=0;j<3;j++){
              const x=s*(55+j*7),end=798+j*12;
              shell(x,0,[[height(end),3,4,s*9,29-j*8],[height(end+23),10,10,s*6,23-j*7],
                [height(868),18-j*2,14-j,0,12-j*5],[height(914),19-j*2,16-j,-s*3,5-j*4],
                [height(956),12,12,-s*6,-9]],hair,.13,fine?20:12);
            }
          }
        }
        if(style==='long')body([[727,74,36,0,-84],[879,71,49,0,-63],[967,55,52,0,-31]],hair);
        if(style==='braid'){
          for(let i=0;i<7;i++){
            joint(at(39+(i%2)*12,-70-i*7,941-i*32),35-i*3,31-i*2,36,hair);
          }
          tube(at(46,-116,723),at(53,-119,707),17,14,tint);
        }
        if(style!=='crop'){
          const dir=id==='iven'||id==='sable'?-1:1;
          for(let j=-5;j<=5;j++){
            const x=j*10+Math.sin(j*1.8)*2.0, z=991-Math.abs(j)*4+(style==='crest'?13:0)+Math.cos(j*1.7)*4;
            const tip=style==='braid'?957:949+j*2.5+Math.sin(j*1.4)*6;
            const strandColor=j%3===0?(id==='iven'?'#d0dce5':id==='sable'?'#804158':hair):hair;
            shell(x*dir,0,[[height(tip),1.4,1.8,-dir*12,65-j*j*.88],
              [height(tip+13),6,6,-dir*9,63-j*j*.88],
              [height(z-10),9,12,-dir*4,53-j*j*.9],
              [height(z+4),11,19,dir*4,34-j*j*.62],
              [height(z+12),10,22,dir*10,8],[height(z+13),3,6,dir*15,-17]],
              strandColor,.18,fine?20:10);
            if(fine){
              const path=[at(x*dir-dir*8,65-j*j*.87,tip+11),at(x*dir-dir*4,62-j*j*.85,z-15),
                at(x*dir+dir*6,50-j*j*.56,z+7),at(x*dir+dir*13,24,z+14)];
              for(let k=1;k<path.length;k++)tube(path[k-1],path[k],1.1,.8,strandColor,.38,8);
            }
          }
        }
        if(style==='crest')tube(at(-18,25,988),at(24,-41,1055),36,4,hair,.22);
      }
    }
    return tris;
  }

  function paint(canvas, index, tiles, previous, attacks, moves, animate, studio = false, hideLabels = studio, environment = null, stillTime = 1, view = {}) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const project = camera(index, studio, view);
    const enhanced = view.detail !== 'performance';
    const gpu=view.detail==='gpu';
    const resolution = enhanced ? 2 : 1;
    canvas.width = width * resolution;
    canvas.height = height * resolution;
    let frame = 0;
    const first = performance.now();
    const [horizon, darkness, accent] = scenery[environment?.site] ?? defaultScenery;
    const lighting=enhanced&&globalThis.CINLighting,lightAngle=(angles[index]+(view.orbit??0))*Math.PI/180,lightAccent=parseInt(accent.slice(1),16);
    const baseLight=lighting&&{...lighting.profile(lightAccent,studio,lightAngle),...(studio&&view.portraitMode?{portrait:true}:{})};
    const frameDuration = view.previewDuration ?? ((environment?.departed ? 1400 : duration) * (view.pace ?? 1));
    const lastActors = new Map(previous.map(unit => [unit.id, unit]));
    const protectedUnits = view.fadeWalls ? tiles.filter(tile => tile.actor && (tile.active || tile.selected)) : [];
    const fadedWalls = new Set(tiles.filter(tile => tile.wall &&
      protectedUnits.some(unit => obscuresUnit(project, tile, unit))));

    const wallKeys = enhanced && !studio ? new Set(tiles.filter(t => t.wall).map(t => t.x + ',' + t.y)) : null;
    // Only the tactical field uses the static environment pack. Preserve the
    // previous renderer for armory, estates, Performance and missing packets.
    const art=globalThis.CINEnvironment,zoom=view.zoom??1;
    const artEnabled=Boolean(art&&enhanced&&!studio&&tiles.length>=77&&!['room','camp'].includes(environment?.site)&&
      Number.isFinite(zoom)&&zoom>=.6&&zoom<=2.5&&ctx.drawImage&&(globalThis.OffscreenCanvas||globalThis.document?.createElement));
    const rearArt=artEnabled?art.rear(tiles,environment?.site):new Map();
    const artTiles=artEnabled?new Map(tiles.map(t=>[t.x+','+t.y,t])):null;
    const elevations = new Map(tiles.filter(tile => tile.elevation).map(tile => [tile.x + ',' + tile.y, tile.elevation]));
    const heightAt = ({ x, y }) => elevations.get(x + ',' + y) ?? 0;

    function position(unit, time) {
      const prior = lastActors.get(unit.id) ?? unit;
      const supplied = moves.get(unit.id);
      const path = supplied?.length > 1 ? supplied : [prior, unit];
      const fallback=studio?0:unit.side==='enemy'?.38:-.24;
      const motion=routePose(path,time,fallback);
      const a=path[motion.segment]??unit,b=path[motion.segment+1]??a;
      return [motion.x,motion.y,heightAt(a)+(heightAt(b)-heightAt(a))*motion.fraction,motion];
    }

    function paintBackdrop(ctx) {
      if (ctx.createLinearGradient) {
        const sky = ctx.createLinearGradient(0, 0, width * 0.24, height);
        sky.addColorStop(0, horizon);
        sky.addColorStop(0.66, darkness);
        sky.addColorStop(1, '#080c13');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, width, height);
        light(ctx, width * 0.23, 112, 360, accent, 0.19, 0.57);
        light(ctx, width * 0.82, height * 0.74, 250, accent, 0.11, 0.67);
        if (studio && enhanced) armoryBackdrop(ctx);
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
    }

    // Only an active animation benefits from retaining a full-size sky.
    // Repaint directly on older canvas implementations or still frames.
    let backdropLayer;
    if (animate && enhanced && ctx.drawImage && typeof OffscreenCanvas === 'function') {
      const buffer = new OffscreenCanvas(canvas.width, canvas.height);
      const surface = buffer.getContext('2d');
      if (surface) {
        surface.setTransform(resolution, 0, 0, resolution, 0, 0);
        paintBackdrop(surface);
        backdropLayer = buffer;
      }
    }

    function render(now) {
      if (!canvas.isConnected) return;
      const time = animate ? Math.min(1, (now - first) / frameDuration) : stillTime;
      const ease = 1 - (1 - time) ** 3;
      const faces = [],rearPlaced=new Set();
      let projectModel = project;
      let opacity = 1;
      ctx.setTransform(resolution, 0, 0, resolution, 0, 0);
      ctx.clearRect(0, 0, width, height);
      if (backdropLayer) ctx.drawImage(backdropLayer, 0, 0, width, height);
      else paintBackdrop(ctx);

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

      function model(unit,x,y,pose,elevation,motion){
        const step=motion.step;
        if(step||motion.footLift){
          pose.footLift=motion.footLift;
          pose.gaitTurn=motion.turn;
          // Roster rigs now carry their own pelvis and leg motion. Preserve
          // the established bob and tilt on Performance and procedural actors.
          if(!globalThis.CINRoster?.eligible(unit,environment?.boss?.x===unit.x&&environment?.boss?.y===unit.y,enhanced)){
            pose.lift+=motion.bob;
            pose.tilt+=Math.abs(step)*.00030;
          }
        }
        const boss=environment?.boss?.x===unit.x && environment?.boss?.y===unit.y;
        const zoom=(studio?2.7:1)*(view.zoom??1);
        const sizePx=zoom*size*(studio?1:unit.id==='iron-sentinel'?.99:unit.civilian?.83:.94);
        const pitch=studio?.15:slope;
        const direction=pose.dx!==undefined ? -Math.atan2(pose.dx,pose.dy) : motion.angle;
        const angle=(angles[index]+(view.orbit??0))*Math.PI/180+direction;
        const anchor=project(x+.5,y+.5,elevation+pose.lift);
        const fine=studio || (enhanced&&sizePx>=150);
        const pulse=lighting&&lighting.pulse(x,y,attacks,time,lightAngle,tiles);
        const actorLight=baseLight&&{...baseLight,pulse};
        const portrait=studio&&!!view.portraitMode;
        // Full-figure Armory uses the existing bounded portrait groom + fitted body.
        if(studio&&!portrait)pose.fullBodyArt=true;
        const stationary=!portrait&&!pulse?.dynamic&&!step&&!motion.footLift&&!pose.lift&&!pose.fall&&!pose.crouch&&!pose.weapon&&pose.dx===undefined&&pose.previewClip===undefined;
        // Static figures retain their full supersampling. Moving rigged models
        // use a lighter raster target to bound per-frame CPU/pixel work.
        const rigMotion=globalThis.CINRoster?.eligible(unit,boss,enhanced)&&!stationary;
        const scale=portrait?(view.portraitMode==='neutral'?2:1.5):rigMotion?(studio?1.5:2):(studio?2.5:enhanced?3:2);
        const key=stationary?JSON.stringify([unit.id,unit.side,unit.civilian,unit.branch||unit.branches?.[0],
          unit.appearance,unit.spirit,unit.gear,unit.tier,unit.cosmetics,pose.expression,boss,angle,sizePx,pitch,fine,enhanced,gpu,lighting?lightAccent:0,pulse,globalThis.CINDetail?.status().revision??0]):null;
        drawFigure(()=>figureMesh(unit,pose,step,angle,pitch,sizePx,fine,enhanced,boss,null,actorLight),scale,key,ctx,
          anchor,anchor[2]+.41,1-(pose.fall??0)**2,faces,actorMeshCache,gpu,portrait);
      }

      // Static environment sprites use true mesh depth within each object;
      // cache independently from actors. World placement remains decorative.
      function environmentMesh(id,x,y,z,fit,rot=0,ground=false){
        if(!artEnabled)return false;
        try{
          const lod=art.lod(zoom),anchor=project(x,y,z),m=art.model(id,lod);
          if(!m)return false;
          const projected=(a,b,c)=>{const v=project(x+a,y+b,z+c);return [v[0]-anchor[0],v[1]-anchor[1],v[2]-anchor[2]];};
          const haze=lighting?Math.max(0,Math.min(1,(4-y)/7)):0;
          const practical=lighting&&lighting.pulse(x-.5,y-.5,[],time,lightAngle,tiles);
          const rig=baseLight&&{...baseLight,depth:haze,pulse:practical};
          const key=JSON.stringify(['env',id,lod,index,view.orbit??0,zoom,fit,rot,accent,gpu,haze,practical]);
          const layers=ground?[]:faces,start=layers.length;
          drawFigure(()=>art.render(id,lod,projected,fit,rot,lightAccent,rig)??[],ground?1.5:2,key,ctx,anchor,
            anchor[2]+fit[1]*.50,opacity,layers,environmentMeshCache,gpu);
          if(layers.length===start)return false;
          if(ground){for(const layer of layers){if(layer.image)ctx.drawImage(layer.image,layer.x,layer.y,layer.width,layer.height);else outline(layer.pixels,layer.color,layer.edge);}}
          art.placed(id);return true;
        }catch{return false;}
      }

      // The cap and its bevels form a single opaque block. Queue the connected
      // faces at one depth so small grilles cannot sort behind their own lid.
      function bulkhead(x, y, z, w, d, h, colors) {
        if (w < .89 || d < .89 || h < .15 || opacity < 1) return box(x, y, z, w, d, h, colors);
        const tx=Math.floor(x),ty=Math.floor(y),tile=artTiles?.get(tx+','+ty);
        const rearID=rearArt.get(tx+','+ty);
        // Replace only a plain interior existing full-wall visual; keep a
        // low solid base and exact blocked footprint, not a new collision.
        const replacement=tile&&tx>0&&tx<10&&ty>0&&ty<7&&h>=.3&&h<=.72&&Math.abs(z-heightAt(tile))<.03?art.wall(tile,environment?.site):null;
        if(replacement){
          const depthFit=replacement==='station-facade'?.30:replacement==='ventilator'?.68:.60;
          const fit=[w*.90,h*.91,d*depthFit];
          if(environmentMesh(replacement,x+w/2,y+d*.60,z+h*.10,fit)){
            box(x,y,z,w,d,h*.12,colors);
            return;
          }
        }
        const depth = project(x + w / 2, y + d / 2, z + h * .62)[2];
        const at = (u, v, rise = h) => project(x + u * w, y + v * d, z + rise);
        const panel = (pixels, color, edge) => faces.push({ pixels, depth, color, edge, opacity });
        const cap = (s, rise = h) => {
          const t = 1 - s, c = .092;
          return [[s+c,s], [t-c,s], [t,s+c], [t,t-c], [t-c,t], [s+c,t], [s,t-c], [s,s+c]]
            .map(([u,v]) => at(u, v, rise));
        };
        const inset = (u, v, width, height, color) => panel([
          at(u,v), at(u+width,v), at(u+width,v+height), at(u,v+height)
        ], color);
        const seed = Math.floor(x) * 7 + Math.floor(y) * 11;
        const [base, front, side] = colors;
        const bottom = cap(0, 0), rim = cap(0, h * .84), top = cap(.045);
        const material = ramp(ctx, at(.5, .9, h), at(.5, .9, 0), [side, front, '#101321']);
        for (let i = 0; i < 8; i++) {
          const j = (i + 1) % 8;
          if (bottom[i][0] <= bottom[j][0]) continue;
          panel([bottom[i], bottom[j], rim[j], rim[i]], i === 4 ? material : i < 4 ? front : side);
          panel([rim[i], rim[j], top[j], top[i]], i === 4 ? side : base);
        }
        const fascia = (u, length, low, high, color) => panel([
          at(u,1,h*low),at(u+length,1,h*low),at(u+length,1,h*high),at(u,1,h*high)
        ], color);
        fascia(.17,.66,.15,.68,'#111725aa');
        if (seed % 3 === 0) fascia(.24,.52,.44,.56,accent);
        if (h > .31) {
          for (const u of [.12,.78]) fascia(u,.10,.05,.8,side);
          for (const u of [.13,.79]) fascia(u,.02,.07,.8,base);
          if (seed % 3) for (let i = 0; i < 4; i++) fascia(.29+i*.12,.05,.2,.55,side);
        }
        panel(top, ramp(ctx, top[0], top[4], [base, side, front]), '#b3c7f047');
        panel(cap(.118), '#181f2e', '#080d19');
        panel(cap(.15), ramp(ctx, top[1], top[6], [front, side, base]), '#a7c9fd43');
        if (seed % 4 < 2) {
          for (let i = 0; i < 4; i++) inset(.25 + i * .135, .26, .08, .46, '#101622c9');
        } else {
          inset(.23,.34,.54,.022,'#d8e5ff40');
          inset(.23,.37,.54,.028,'#0d13247d');
          if (seed % 5 < 2) inset(.29,.56,.42,.046,accent);
        }
        if (seed % 3 === 0) {
          inset(.29,.76,.42,.065,'#141728');
          inset(.33,.77,.34,.036,'#ffe9bb');
        }
        const row = y < 1 || y > 7, column = x < 1 || x > 10;
        if (row || column) {
          // Flush conduits tie the outer walls together across tile joints.
          const run = (u, v, length, width, color) => row
            ? inset(u, v, length, width, color) : inset(v, u, width, length, color);
          run(-.06,.34,1.12,.31,'#141827');
          run(-.06,.36,1.12,.18,side);
          run(-.06,.37,1.12,.03,'#c7d3ef96');
          run(-.06,.56,1.12,.045,seed % 5 ? '#8696aa' : accent);
          for (const u of [.07,.84]) {
            run(u,.29,.09,.41,front);
            run(u,.29,.04,.41,base);
          }
          if (row && column) {
            const tower = y < 1 ? .56 : .13;
            const ring = (radius, height) => arcPoints([.5,.5], radius, 12).map(([u,v]) => at(u,v,h+height));
            const shaft = (r, low, high, tint) => {
              const a = ring(r, low), b = ring(r, high);
              for (let i = 0; i < 12; i++) {
                if (a[i][0] > a[i+1][0]) panel([a[i], a[i+1], b[i+1], b[i]], tint);
              }
              panel(b,base,'#131928');
            };
            const sheen = ramp(ctx, at(.23,.5), at(.77,.5), [front,base,side,'#151b2a',front]);
            shaft(.30,0,.07,sheen);
            shaft(.21,.07,tower,sheen);
            shaft(.17,tower,tower+.08,'#ffd596');
            shaft(.21,tower+.08,tower+.115,front);
          }
        }
        if(rearID && tile && Math.abs(z-heightAt(tile))<.03 && h<=.30){
          const fit=rearID==='utility-light'?[.25,.80,.30]:rearID==='station-facade'?[.90,.66,.23]:
            rearID==='service-gateway'?[.90,.62,.30]:rearID==='coolant-manifold'?[.88,.48,.52]:[.64,.60,.56];
          if(environmentMesh(rearID,x+w/2,y+d*.54,z+h+.008,fit))rearPlaced.add(tx+','+ty);
        }
      }

      const reflectedSky = enhanced && !studio
        ? ramp(ctx, project(.5, .5), project(10, 4),
          ['#07091557', '#a0b9e91d', '#ab94eb09', '#ffceac0d', '#070d1d56']) : null;

      function deckFinish(tile, pixels, elevation, variation) {
        const { x, y } = tile;
        const p = (u,v) => project(x + u, y + v, elevation);
        const steel = tile.water ? ['#80fff743', '#75e6fa18', '#0a12227a'] :
          tile.fire ? ['#341711ad', '#fa8f4d38', '#60271b69'] :
          ['#bac9fc1c', '#41465710', '#0a102255'];
        outline(pixels, ramp(ctx, pixels[0], pixels[2], steel));
        outline(pixels, reflectedSky);
        if(lighting&&lighting.receiver(tile,tile.x,tile.y,elevation))outline(pixels,accent+Math.round(Math.max(0,4-tile.y)*3).toString(16).padStart(2,'0'));
        if (tile.water || tile.fire) return;
        // Fine brushed metal and subtle diffuse wear, confined to the tile.
        // Never repaint movement/target/danger outlines.
        if (variation%2===0) {
          for(let i=0;i<5;i++){
            const y=.20+i*.11+(variation%5)*.007;
            line(ctx,[p(.12,y),p(.86,y-.024)],i%2?'#12172420':'#aebed018',.45);
          }
        }
        // Asymmetric contact shadows taper onto the receiving floor only.
        for (const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]) {
          if (!wallKeys.has((x + dx) + ',' + (y + dy))) continue;
          const from = .48, to = dx + dy < 0 ? .015 : .22;
          outline(pixels, ramp(ctx, p(.5 + dx * from, .5 + dy * from),
            p(.5 + dx * to, .5 + dy * to), ['#050710a1', '#060a1800']));
        }
        if (variation % 4 === 1) {
          const patina=[[.13,.21],[.57,.17],[.81,.46],[.66,.81],[.33,.76]].map(([u,v])=>p(u,v));
          outline(patina,ramp(ctx,p(.18,.2),p(.79,.8),['#33241a00','#7c6b4030','#070d1300']));
        }
        if (variation % 3 === 0) {
          for (let i = 0; i < 3; i++) {
            const u = .19 + (variation * 7 + i * 13) % 35 / 100;
            const v = .29 + (variation * 3 + i * 11) % 38 / 100;
            line(ctx, [p(u, v), p(u + .14 + i * .03, v - .055)], '#d4deef28', .52);
          }
        }
      }

      const stabilizationTheme=environment?.site?.startsWith('stabilization-');
      const genericTerrain=!environment||stabilizationTheme;
      const soloPodium = studio && enhanced && tiles.length === 1;
      if (soloPodium) armoryPodium(ctx, project, outline, tiles[0]);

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
          const edge = (t,z) => project(a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, z);
          const count = Math.round(Math.hypot(b[0]-a[0], b[1]-a[1]));
          const depth = deckTop-deckBase, rail = deckTop-depth*.12, low = deckBase+depth*.23;
          const steel = ramp(ctx, edge(0,0), edge(1,0), ['#263047','#465169','#21293a']);
          outline([a,b,bottomB,bottomA].map(p=>project(...p)),steel,'#495978',.8);
          for (let i = 0; i < count; i++) {
            const left = (i+.04)/count, right = (i+.96)/count, mid = (left+right)*.5;
            outline([edge(left,rail),edge(right,rail),edge(right,low),edge(left,low)],'#0b101d','#151621',.8);
            line(ctx, [edge(left,rail),edge(mid,low),edge(right,rail)], '#475268', steep ? 1 : 2);
            if (i%3 === 0) {
              const p = edge(mid, rail);
              line(ctx,[edge(left,rail),edge(right,rail)],accent,1.4);
              light(ctx,p[0],p[1],43*(view.zoom??1),accent,.24,.45);
            }
          }
        }
        outline(deck.map(p=>project(...p)),'#253044','#7586a3',1.3);
      }

      for (const tile of tiles) {
        if (soloPodium) continue;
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
          stabilizationTheme?(environment.site==='stabilization-coolantloop'?'#294550':
            environment.site==='stabilization-fumegate'?'#473c3c':'#393447'):
          floorColor[Math.floor(x * 3 + y) % floorColor.length];
        const ground = corners(x, y, elevation, 0.025).map(point => project(...point));
        const border=tile.selected ? '#ffe09b' : tile.gridSurge ? '#ffca69' : tile.pulseMarked ? '#ff9cba' : tile.aim === 'attack' ? '#ffa996' : tile.aim === 'aid' ? '#9ee4d1' : tile.aim === 'overwatch' ? '#ffd28b' : tile.threat ? '#d58b82' : tile.path ? '#a891d0' : '#555664';
        const borderWidth=tile.selected ? 4 : tile.gridSurge || tile.pulseMarked || tile.aim ? 3 : 1;
        outline(ground, tile.gridSurge ? '#614524' : tile.pulseMarked ? '#653951' : tint,border,borderWidth);
        const modeled=artEnabled&&art.deck(tile)&&environmentMesh('drainage-deck',x+.5,y+.5,elevation-.006,[.92,.018,.92],0,true);
        if(modeled){
          // Static deck remains present beneath units and reachable/selected
          // cells; reapply the original tactical ink above the depth sprite.
          outline(ground,tile.path?'#615082aa':null,border,borderWidth);
        }else if (enhanced && !studio && !tile.wall && !tile.selected && !tile.path && !tile.aim &&
            !tile.threat && !tile.pulseMarked && !tile.gridSurge && !tile.gridControl) {
          deckFinish(tile, ground, elevation, variation);
        }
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
        const structure = enhanced && tile.wall ? bulkhead : box;
        if (tile.site) estateTile(tile, structure, plate);
        if (environment?.site?.startsWith('glassline-')) glasslineTile(tile,environment,time,structure,plate,face,enhanced);
        if (environment?.site?.startsWith('deepworks-')) deepworksTile(tile,environment,time,structure,plate,face,enhanced);
        if (environment?.site?.startsWith('recovery-')) recoveryTile(tile, environment, time, structure, plate, face, enhanced);
        if (environment?.site === 'switching') switchingTile(tile, environment, structure, plate);
        if (environment?.site === 'platform') platformTile(tile, environment, structure, plate);
        if (environment?.site === 'departure') departureTile(tile, environment, time, structure, plate);
        if (environment?.site === 'junction') junctionTile(tile, environment.gates, structure, plate, face);
        if(stabilizationTheme&&enhanced&&!tile.wall&&!tile.water&&!tile.fire&&!tile.actor&&!tile.selected&&!tile.path){
          // Flush pipes and drainage channels only; all markers remain in the
          // foreground and all tile interactions use unchanged coordinates.
          const cold=environment.site==='stabilization-coolantloop';
          const sump=environment.site==='stabilization-vaporsump';
          if(x%4===0&&!tile.stabilizationSite&&!tile.stabilizationControl){
            for(const offset of [.09,.15]){
              plate(x+offset,y+.05,.022,.90,elevation+.004,sump?'#35283e':'#1a202a');
              plate(x+offset+.022,y+.05,.015,.90,elevation+.005,cold?'#79b5c0':'#a79482');
            }
          }
          if((x+y)%5===0&&!tile.stabilizationSite&&!tile.stabilizationControl){
            for(let i=0;i<6;i++)plate(x+.49+i*.055,y+.70,.028,.17,elevation+.008,'#141623a5');
          }
        }
        if(tile.stabilizationHazard || tile.stabilizationNext){
          const live=tile.stabilizationHazard;
          const purple=tile.stabilizationDamage===2?'#e3c9ff':'#c899ff';
          const ring=arcPoints([x+.5,y+.5],.39,24).map(([a,b])=>project(a,b,elevation+.02));
          if(live){
            outline(ring,'#732d9899',purple,2.2);
            if(enhanced){
              const [px,py]=project(x+.5,y+.5,elevation+.12);
              light(ctx,px,py,33*(view.zoom??1),purple,.38,.78);
              // Layered translucent vapor, anchored to the exact current tile.
              for(let i=0;i<5;i++){
                const q=project(x+.48+.10*Math.sin(i*1.9+time),y+.49+.07*Math.cos(i),
                  elevation+.08+i*.052);
                light(ctx,q[0],q[1],(13+i*2.5)*(view.zoom??1),purple,.17-i*.018,.51);
              }
            }
            for(const dx of [-.18,0,.18]){
              const points=Array.from({length:12},(_,i)=>project(x+.5+dx+.046*Math.sin(i*.71+time*4),y+.53,elevation+.03+i*.023));
              line(ctx,points,purple,2.3);
            }
          }else for(let i=0;i+1<ring.length;i+=2)line(ctx,[ring[i],ring[i+1]],'#ceb8ed',1.8);
        }
        if(tile.stabilizationSite || tile.stabilizationControl){
          const ready=tile.stabilizationReady||tile.stabilizationSite?.stabilized;
          const color=ready?'#95ebff':tile.stabilizationSite?.locked?'#ffa78e':'#c899ff';
          const socket=arcPoints([x+.5,y+.5],.39,8).map(([a,b])=>project(a,b,elevation+.02));
          outline(socket,'#211932',color,2);
          if(!tile.actor){
            box(x+.28,y+.28,elevation+.02,.44,.44,.10,['#7c7792','#36354d','#4d4765']);
            box(x+.33,y+.33,elevation+.12,.34,.34,.10,['#696f83','#353c4b','#4a5062']);
            box(x+.36,y+.36,elevation+.22,.28,.28,.038,[color,'#575670','#786889']);
            if(enhanced){
              for(let j=0;j<3;j++)box(x+.39+j*.077,y+.39,elevation+.26,.032,.22,.016,
                ['#bec5d2','#51566a','#6d7285']);
            }
          }
        }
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
          if(environment.site==='annexcommander') northAnnexTile(tile, environment, time, structure, plate, enhanced);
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
        if (environment?.site === 'northannex') northAnnexTile(tile, environment, time, structure, plate, enhanced);
        if (environment?.site === 'freightyard') freightYardTile(tile, environment, time, structure, plate);
        if (environment?.site === 'gallery') galleryTile(tile, environment.powered, time, structure, plate, face, enhanced);
        if (environment?.site === 'exchange') exchangeTile(tile, environment.alarm, structure, plate, face);
        if (environment?.site === 'transfer') transferTile(tile, environment.crate, structure, plate, face);
        if (environment?.site === 'command') commandTile(tile, structure, plate);
        if (environment?.site === 'pump') pumpTile(tile, environment.open, structure, plate, face);
        if (environment?.site === 'annex') annexTile(tile, structure, plate, face);
        if (environment?.site === 'vault') vaultTile(tile, environment.opened, structure, plate, enhanced);
        if (environment?.site === 'freight') {
          const rise = environment.departed ? 0.95 * time * time * (3 - 2 * time) : 0;
          freightTile(tile, environment, rise, structure, plate);
        }
        if (genericTerrain && !tile.wall && (y === 6 || y === 3)) {
          plate(x + 0.10, y + 0.80, 0.80, 0.036, 0.004, '#91816a');
          if (y === 6 && x % 2) {
            for (let stripe = 0; stripe < 4; stripe++) {
              plate(x + 0.15 + stripe * 0.19, y + 0.84, 0.08, 0.076, 0.004, '#a48357');
            }
          }
        }
        if (genericTerrain && tile.wall) {
          const rim = x === 0 || y === 0 || x === 10 || y === 7;
          structure(x + 0.035, y + 0.035, 0, 0.93, 0.93, rim ? 0.20 : 0.54,
            stabilizationTheme?['#536174','#242c39','#374252']:['#484a56', '#21222b', '#30323d']);
          if (!rim && !enhanced) {
            box(x + 0.14, y + 0.14, 0.54, 0.72, 0.72, 0.045, ['#676a75', '#383a46', '#40424e']);
            box(x + 0.13, y + 0.95, 0.20, 0.74, 0.028, 0.08, ['#888172', '#6c5d4d', '#615a53']);
            if ((x + y) % 2) {
              box(x + 0.29, y + 0.96, 0.32, 0.24, 0.045, 0.045, ['#fff0b6', '#f4bb7e', '#947151']);
            }
          }
        }
        if (genericTerrain && tile.cover) box(x + 0.09, y + 0.10, 0, 0.24, 0.78, 0.30, ['#737883', '#3b4250', '#484d57']);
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
        if (!environment && !tile.stabilizationSite && !tile.stabilizationControl && (tile.power || tile.lift)) {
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
          const flame = (u,v,z) => project(x + u,y + v,elevation + z);
          const [cx,cy] = flame(.5,.5,.04);
          if (enhanced) light(ctx, cx, cy, 53 * (view.zoom ?? 1), '#ff8e46', .48, .67);
          for (const [dx, dy, h] of [[.3,.44,.26], [.51,.4,.39], [.67,.56,.23]]) {
            if (!enhanced) {
              face([[x+dx-.12,y+dy,0],[x+dx+.13,y+dy,0],[x+dx,y+dy,h]], '#f6ad6b');
              continue;
            }
            const curl = Math.sin(time * 11 + dx * 23) * .062;
            const color = ramp(ctx, flame(dx,dy,0), flame(dx,dy,h), ['#fff5bb', '#ffa149', '#fa5219']);
            const point = (u, z) => [x + dx + u, y + dy, elevation + h * z];
            face([point(-.12,0), point(-.14,.36), point(-.07+curl,.65), point(-.08,1.12),
              point(.058,.73),point(.09+curl,.39),point(.14,.13),point(.09,0)], color);
            face([point(-.07,.06),point(curl,.59),point(.09,.08)], '#fff5be');
            for (let i = 0; i < 2; i++) {
              const [px,py] = flame(dx+curl+i*.09,dy,h+.06+((dx+time*.44+i*.17)%.22));
              ctx.fillStyle = '#ffd593';
              ctx.fillRect(px,py,1.4,1.7);
            }
          }
        }
      }

      opacity = 1;
      if(artEnabled){
        for(const [key,id] of rearArt){
          if(!rearPlaced.has(key)||(id!=='utility-light'&&id!=='service-gateway'))continue;
          const t=artTiles.get(key);
          if(!t||fadedWalls.has(t))continue;
          const [px,py]=project(t.x+.5,t.y+.72,heightAt(t)+.018);
          light(ctx,px,py,66*zoom,'#e9bd84',.23,.46);
        }
      }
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
        let [x, y, z, motion] = position(unit, ease);
        const pose = battlePose(unit, attacks, time);
        if(!studio&&tile.active&&unit.side==='ally')pose.expression='focus';
        if(studio&&Number.isInteger(view.previewClip)){pose.previewClip=view.previewClip;pose.previewTime=time;}
        if(studio&&view.portraitMode){pose.portraitMode=view.portraitMode;pose.previewTime=time;}
        x += pose.x;
        y += pose.y;
        const team = unit.civilian ? '#78e4cb' : unit.side === 'ally' ? '#c5adff' : '#ffab95';
        const [sx, sy] = project(x + .5, y + .5, z);
        const scale = (sy - project(x + .5, y + .5, z + 1)[1]) / size;
        if(lighting&&!studio&&ctx.clip&&ctx.rotate){
          const receivers=tiles.filter(t=>lighting.receiver(t,x,y,z));
          if(receivers.length){
            ctx.save();ctx.beginPath();
            for(const t of receivers){const q=corners(t.x,t.y,z+.003).map(p=>project(...p));ctx.moveTo(...q[0].slice(0,2));for(const p of q.slice(1))ctx.lineTo(...p.slice(0,2));ctx.closePath();}
            ctx.clip();const dx=-lighting.key[0],dy=-lighting.key[1],wx=dx*Math.cos(lightAngle)+dy*Math.sin(lightAngle),wy=-dx*Math.sin(lightAngle)+dy*Math.cos(lightAngle);
            const [ex,ey]=project(x+.5+wx*.54,y+.5+wy*.54,z);ctx.translate((sx+ex)/2,(sy+ey)/2);ctx.rotate(Math.atan2(ey-sy,ex-sx));light(ctx,0,0,(studio?28:32)*scale,'#02040a',.41,.38);ctx.restore();
          }
        }
        if(enhanced){
          const [tx,ty]=project(x+.72,y+.68,z+.004);
          light(ctx,tx,ty+2,(studio?24:30)*scale,'#03050c',.36,studio?.17:.32);
          light(ctx,sx,sy+1,(studio?13:16)*scale,'#020308',.48,studio?.12:.24);
          light(ctx,sx-5*scale,sy+1,11*scale,'#02040a',.76,.29);
          light(ctx,sx+5*scale,sy+1,11*scale,'#02040a',.76,.29);
        }
        light(ctx, sx, sy + 1, (studio ? 16 : 22) * scale, '#05070c', enhanced?.69:.87, studio ? .18 : .46);
        if (!studio) {
          const ring = Array.from({ length: 24 }, (_, i) => {
            const angle = i * Math.PI / 12;
            return project(x + .5 + Math.cos(angle) * .31, y + .5 + Math.sin(angle) * .31, z + .007);
          });
          outline(ring, team + '20', tile.active ? '#fff4d8' : tile.carriesLog ? '#ffd595' : team + 'ad',
            tile.active || tile.carriesLog ? 2.5 : 1.3);
        }
        model(unit, x, y, pose, z, motion);
        projectModel = project;
        if (!hideLabels && unit.hp !== 0) labels.push({ unit, team, x, y, z, carriesLog: tile.carriesLog, active: tile.active });
      }

      faces.sort((a, b) => a.depth - b.depth);
      for (const layer of faces) {
        ctx.globalAlpha = layer.opacity;
        if(layer.image)ctx.drawImage(layer.image,layer.x,layer.y,layer.width,layer.height);
        else outline(layer.pixels, layer.color, layer.edge);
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
          const source=tile.stabilizationSite;
          const stabilized=source?.stabilized || tile.stabilizationReady;
          const mark = source||tile.stabilizationControl ? [tile.mark,stabilized?'#95ebff':source?.locked?'#ffa78e':'#e4caff'] :
            tile.stabilizationHazard?['≋','#e3b5ff']:tile.stabilizationNext?['·','#ceb8ed']:
            tile.engineeringMark?[tile.engineeringMark,tile.engineeringMark==='✓'?'#9deee0':tile.engineeringMark==='×'?'#ffad8b':'#e4caff']:tile.signalMark?[tile.signalMark,tile.signalMark==='✓'?'#9deee0':tile.signalMark==='×'?'#ffad8b':'#e4caff']:tile.keyLocked||tile.lockedExit ? ['×','#ffad8b'] : tile.controlZone ? ['◎',tile.controlZone.held?'#d6c4ff':'#e9b877'] : tile.logHere ? ['◆','#ffe4a4'] : tile.extraction || tile.lift ? ['↥','#9deee0'] :
            tile.traceOnline ? ['✓','#9deee0'] : tile.vault || tile.relay || tile.power || tile.station || tile.tracePanel || tile.shieldRelay || tile.breaker ? ['◇','#ffd590'] :
            tile.search ? [tile.searched?'✓':'?','#e4caff'] : tile.pickup ? ['+','#9deee0'] : null;
          if (!mark) continue;
          const [px,py]=project(tile.x+.5,tile.y+.5,heightAt(tile)+(tile.stabilizationNext?.06:tile.stabilizationHazard?.22:.44));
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

      // Keep HP tags clear of the neighboring figure when two ranks overlap.
      // Offsets are screen-space only. Picking still uses the tile projection.
      const occupied=labels.map(({x,y,z})=>{
        const [cx,feet]=project(x+.5,y+.5,z);
        const head=project(x+.5,y+.5,z+1)[1];
        return {cx,feet,head};
      });
      const tags=[];
      for (const [i,{ unit, team, x, y, z, carriesLog, active }] of labels.entries()) {
        const {cx,head}=occupied[i];
        const baseY=Math.max(16,head-15);
        const sign=index<2?1:-1;
        let px=cx,py=baseY;
        if(unit.hp!=null){
          const candidates=[[0,0],[sign*41,20],[-sign*41,20],[sign*42,44],[-sign*42,44],[sign*48,-8],[-sign*48,-8],[0,-29]];
          let best=Infinity;
          for(const [dx,dy] of candidates){
            const a=cx+dx,b=baseY+dy;
            if(a<25||a>width-25||b<14||b>height-15)continue;
            let score=Math.hypot(dx,dy)*.23;
            for(const {cx:x0,head:top,feet:bottom} of occupied){
              if(Math.abs(a-x0)<34 && b>top-12 && b<bottom+10)score+=50;
            }
            for(const [tx,ty] of tags)if(Math.abs(a-tx)<46&&Math.abs(b-ty)<25)score+=120;
            if(score<best){px=a;py=b;best=score;}
          }
          tags.push([px,py]);
          if(px!==cx||py!==baseY)line(ctx,[[cx,head-3],[px,py]],active?'#fff0cb':team,1.3);
        }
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
        if(active && px===cx && py===baseY){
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
    return paint(canvas, 1, tiles, [], [], new Map(), false, false, true, { site: 'command' }, 1, {zoom:1.55});
  }

  function paintArmory(canvas, angle, recruit, playAttack, view = {}) {
    const actor = { ...recruit, x: 5, y: 4, side: 'ally' };
    const clips={walk:0,idle:2,ready:3,brace:4,focus:5,resolve:6};
    const eligible=globalThis.CINRoster?.eligible(actor,false,true);
    if(['blink','cinematic'].includes(playAttack)&&!eligible)playAttack='';
    const facial=['blink','cinematic','focus','resolve'].includes(playAttack);
    if((view.portrait&&(!playAttack||facial||playAttack==='idle'))||(['blink','cinematic'].includes(playAttack)&&eligible)){
      const mode=eligible?(facial?playAttack:playAttack==='idle'?'cinematic':'neutral'):'neutral';
      const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const animate=mode!=='neutral'&&!reduced;
      return paint(canvas,angle,[{x:5,y:4,actor}],[],[],new Map(),animate,true,true,null,reduced&&mode==='blink'?0:reduced?.62:0,
        {...view,center:5.5,zoom:9.1,focus:.87,portraitMode:mode,previewDuration:mode==='cinematic'?4200:mode==='blink'?1250:1600});
    }
    if(Object.hasOwn(clips,playAttack)){
      const allowed=globalThis.CINRoster?.eligible(actor,false,true);
      const animate=allowed&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      return paint(canvas,angle,[{x:5,y:4,actor}],[],[],new Map(),animate,true,true,null,allowed ? .5 : 1,
        {...view,center:5.5,zoom:(view.zoom??1.36)*1.55,focus:.49,previewClip:allowed?clips[playAttack]:undefined,previewDuration:playAttack==='idle'?3000:1100});
    }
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
      { ...view, center: playAttack ? 6.15 : 5.5,
        zoom: playAttack ? (view.zoom ?? 1.35) : (view.zoom ?? 1.36) * 1.55,
        focus: playAttack ? .5 : Math.min(.84, .49 + Math.max(0,(view.zoom ?? 1.36)-1.76)*.30) });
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

  // Build-time only extraction of CIN's original sculpt in an unprojected
  // neutral pose. All triangles (including hidden faces) retain material and
  // bone-region metadata; the game does not regenerate the baked pilot mesh.
  function captureRook(fine=true){
    const capture={triangles:[],joints:{}};
    figureMesh({id:"rook",side:"ally",branch:"Sword",spirit:"Fire",tier:1},
      {x:0,y:0,lift:0,crouch:0,tilt:0,weapon:0},0,0,0,1000,fine,true,false,capture);
    return capture;
  }
  return { width, height, angles, camera, hitRegion, obscuresUnit, routePose, faceSculpt, paint, paintCommand, paintArmory, paintComparison, paintEstate, palette, captureRook };
})();
