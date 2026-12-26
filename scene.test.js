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

test('Recovery Circuit environments paint distinct terrain, active objectives and finite hit geometry', () => {
  const scene=loadScene({performance:{now:()=>0}});
  const profile=E.newProfile();
  profile.annexAftermath='command';
  profile.clears={rescue:1,annexcommander:1,ordertrace:1,recoveryroute:1,recoveryflood:1};
  const environments=[
    {site:'recovery-spire',alarm:true},
    {site:'recovery-flood',powered:true},
    {site:'recovery-bastion',panel:'N',integrity:7,capacity:8}
  ];
  const signatures=new Set();
  for(const [index,id] of E.recoveryEpisodes.entries()){
    const battle=E.start(profile,id);
    const mission=E.episodes[id];
    const tiles=mission.map.flatMap((row,y)=>[...row].map((symbol,x)=>{
      const terrain=E.yardTerrain(x,y,id);
      return {x,y,wall:symbol==='#',water:symbol==='W',stairs:symbol==='U',cover:symbol==='C',
        highGround:terrain?.high,coverFacing:terrain?.cover,elevation:terrain?.high?.25:symbol==='W'?-.28:symbol==='P'?.16:0,
        booth:symbol==='D',logHere:symbol==='D',power:symbol==='P',controlRoom:symbol==='P',
        search:symbol==='S',extraction:symbol==='X',relay:symbol==='R',tracePanel:mission.tracePanels?.[symbol]?symbol:'',
        actor:E.unitAt(battle,x,y)};
    }));
    const points=[],fills=[],labels=[];
    const context={beginPath(){},moveTo(x,y){points.push([x,y]);},lineTo(x,y){points.push([x,y]);},closePath(){},
      stroke(){},fill(){fills.push(this.fillStyle);},setTransform(){},clearRect(){},fillRect(){},fillText(t){labels.push(t);}};
    const canvas={isConnected:true,getContext:()=>context};
    scene.paint(canvas,1,tiles,[],[],new Map(),false,false,false,environments[index]);
    assert.ok(points.length>1000,id);
    assert.ok(points.every(pair=>pair.every(Number.isFinite)),id);
    assert.ok(labels.includes(E.active(battle).name[0]+' '+E.active(battle).hp),id);
    signatures.add(JSON.stringify(fills));
  }
  assert.equal(signatures.size,3);
});

test('Enhanced graphics add environment material detail; Performance preserves labels and hit geometry',()=>{
  const scene=loadScene({performance:{now:()=>0}});
  const profile=E.newProfile(),battle=E.start(profile);
  const tiles=E.map.flatMap((row,y)=>[...row].map((symbol,x)=>({
    x,y,wall:symbol==='#',fire:symbol==='~',vault:symbol==='V',cover:symbol==='C',actor:E.unitAt(battle,x,y)
  })));
  const draw=detail=>{
    let paths=0;const fills=[],labels=[];
    const gradient=()=>({addColorStop(){}});
    const ctx={beginPath(){},moveTo(x,y){assert.ok(Number.isFinite(x)&&Number.isFinite(y));paths++;},
      lineTo(x,y){assert.ok(Number.isFinite(x)&&Number.isFinite(y));paths++;},closePath(){},stroke(){},
      fill(){fills.push(this.fillStyle);},setTransform(){},clearRect(){},fillRect(){},save(){},restore(){},
      translate(){},scale(){},createRadialGradient:gradient,createLinearGradient:gradient,fillText(x){labels.push(x);}};
    const canvas={isConnected:true,getContext:()=>ctx};
    scene.paint(canvas,1,tiles,[],[],new Map(),false,false,false,{site:'vault'},1,{detail});
    return {width:canvas.width,height:canvas.height,paths,labels,fills};
  };
  const enhanced=draw('enhanced'),performance=draw('performance');
  assert.equal(enhanced.width,scene.width*2);assert.equal(performance.width,scene.width);
  assert.ok(enhanced.paths>performance.paths);
  assert.deepEqual(enhanced.labels,performance.labels);
  assert.ok(enhanced.labels.includes('◇'));
  for(let angle=0;angle<4;angle++){
    const a=scene.camera(angle,false,{detail:'enhanced'}),b=scene.camera(angle,false,{detail:'performance'});
    assert.deepEqual(scene.hitRegion(a,2,3,true,.25),scene.hitRegion(b,2,3,true,.25));
  }
});

test('All six equipped gear pieces produce distinct Armory silhouettes without replacing cosmetics',()=>{
  const scene=loadScene({performance:{now:()=>0}});
  const recruit={...E.recruits[0],branch:'Sword',tier:3,cosmetics:{outfit:'nightwatch'}};
  function render(gear){
    const points=[],fills=[];
    const ctx={beginPath(){},moveTo(x,y){points.push([x,y]);},lineTo(x,y){points.push([x,y]);},closePath(){},
      fill(){fills.push(this.fillStyle);},stroke(){},setTransform(){},clearRect(){},fillRect(){}};
    const canvas={isConnected:true,getContext:()=>ctx};
    scene.paintArmory(canvas,1,{...recruit,gear},'',{zoom:1.2});
    assert.ok(points.every(pair=>pair.every(Number.isFinite)));
    return JSON.stringify([points,fills]);
  }
  const none=render({});
  const samples=Object.entries(E.gearCatalog).map(([id,g])=>render({[g.slot]:id}));
  assert.equal(new Set([none,...samples]).size,7);
  assert.equal(recruit.cosmetics.outfit,'nightwatch');
});

test('Five Spirit impacts, criticals and support animations render distinct finite feedback',()=>{
  let next;
  const scene=loadScene({performance:{now:()=>0},requestAnimationFrame:fn=>{next=fn;return 1;},cancelAnimationFrame(){}});
  const actor={...E.start(E.newProfile()).units.find(u=>u.id==='rook')};
  const target={x:actor.x+1,y:actor.y};const labels=[],paths=[],fills=[];
  const ctx={beginPath(){},moveTo(x,y){paths.push([x,y]);},lineTo(x,y){paths.push([x,y]);},closePath(){},fill(){fills.push(this.fillStyle);},
    stroke(){fills.push(this.strokeStyle);},setTransform(){},clearRect(){},fillRect(){},fillText(t){labels.push(t);}};
  const canvas={isConnected:true,getContext:()=>ctx};const tiles=[{x:actor.x,y:actor.y,actor}];
  const samples=[];
  for(const element of Object.keys(scene.palette)){
    scene.paint(canvas,1,tiles,[],[{attacker:actor.id,from:actor,to:target,color:scene.palette[element],
      branch:'Sword',damage:4,critical:true,element}],new Map(),true);
    paths.length=0;fills.length=0;labels.length=0;next(300);
    assert.ok(labels.includes('CRITICAL · −4'));
    assert.ok(paths.every(pair=>pair.every(Number.isFinite)));
    samples.push(JSON.stringify([paths,fills]));
  }
  assert.equal(new Set(samples).size,5);
  scene.paint(canvas,1,tiles,[],[{attacker:actor.id,defender:actor.id,from:actor,to:actor,branch:'Staff',aid:true,healing:4,aidLabel:'CONCEAL'}],new Map(),true);
  labels.length=0;paths.length=0;next(280);
  assert.ok(labels.includes('+4 HP'));assert.ok(labels.includes('CONCEAL'));
  assert.ok(paths.every(pair=>pair.every(Number.isFinite)));
});

test('Deepworks switchyard, foundry and sentinel render distinct scenes with finite geometry and active panel/relay telegraphs',()=>{
  const scene=loadScene({performance:{now:()=>0}});
  const p=E.newProfile();p.annexAftermath='command';p.clears={rescue:1,annexcommander:1,ordertrace:1,
    ...Object.fromEntries(E.recoveryEpisodes.map(id=>[id,1])),deepworkssurvey:1,deepworksfoundry:1};
  const signatures=[];
  for(const [index,id] of E.deepworksEpisodes.entries()){
    const state=E.start(p,id),mission=E.battleMission(state);
    const tiles=mission.map.flatMap((row,y)=>[...row].map((symbol,x)=>{
      const terrain=E.yardTerrain(x,y,id);
      return {x,y,actor:E.unitAt(state,x,y),wall:symbol==='#',water:symbol==='W',
        highGround:terrain?.high,elevation:terrain?.high?.25:symbol==='W'?-.28:0,
        cover:symbol==='C',coverFacing:terrain?.cover,search:symbol==='Q',searched:symbol==='Q'&&x===4,
        stairs:symbol==='U',relay:symbol==='R',tracePanel:mission.tracePanels?.[symbol]?symbol:'',
        traceOnline:symbol==='N'&&index===1,shieldRelay:mission.commander?.relays[symbol],relayPowered:!!mission.commander?.relays[symbol],
        pulseMarked:index===2&&x===7&&y===3};
    }));
    const environment={site:['deepworks-switchyard','deepworks-foundry','deepworks-sentinel'][index],panels:['N'],
      integrity:10,capacity:10,boss:state.units.find(u=>u.id==='iron-sentinel'),alarm:false};
    const gradient=()=>({addColorStop(){}}),fills=[],labels=[];let count=0;
    const ctx={beginPath(){},moveTo(x,y){assert.ok(Number.isFinite(x)&&Number.isFinite(y));count++},
      lineTo(x,y){assert.ok(Number.isFinite(x)&&Number.isFinite(y));count++},closePath(){},stroke(){},
      fill(){fills.push(this.fillStyle)},setTransform(){},clearRect(){},fillRect(){},save(){},restore(){},
      translate(){},scale(){},createRadialGradient:gradient,createLinearGradient:gradient,fillText(t){labels.push(t)}};
    const canvas={isConnected:true,getContext:()=>ctx};
    scene.paint(canvas,1,tiles,[],[],new Map(),false,false,false,environment,1,{detail:'enhanced'});
    assert.ok(count>100);assert.equal(canvas.width,scene.width*2);
    assert.ok(labels.includes(index===0?'?':index===1?'✓':'◇'));
    signatures.push(JSON.stringify(fills));
    scene.paint(canvas,1,tiles,[],[],new Map(),false,false,false,environment,1,{detail:'performance'});
    assert.equal(canvas.width,scene.width);
  }
  assert.equal(new Set(signatures).size,3);
});

test('Honor outfit and Distinction Arc render unique finite geometry at every camera angle',()=>{
  let next;
  const scene=loadScene({Silver:E,performance:{now:()=>0},requestAnimationFrame:fn=>{next=fn;return 1;},cancelAnimationFrame(){}});
  const recruit={...E.recruits[0],branch:'Sword',tier:3};
  function render(angle,cosmetics,play=''){
    const paths=[],fills=[];
    const ctx={beginPath(){},moveTo(x,y){paths.push([x,y]);},lineTo(x,y){paths.push([x,y]);},closePath(){},
      fill(){fills.push(this.fillStyle);},stroke(){fills.push(this.strokeStyle);},setTransform(){},clearRect(){},fillRect(){},fillText(){}};
    const canvas={isConnected:true,getContext:()=>ctx};
    scene.paintArmory(canvas,angle,{...recruit,cosmetics},play);
    if(play)for(const t of [200,350,500,650])next(t);
    assert.ok(paths.length>0&&paths.every(pair=>pair.every(Number.isFinite)));
    return JSON.stringify([paths,fills]);
  }
  for(const angle of scene.angles.keys()){
    assert.notEqual(render(angle,{}),render(angle,{outfit:'commandweave'}));
    assert.notEqual(render(angle,{}),render(angle,{outfit:'glasslinecoat'}));
    assert.notEqual(render(angle,{outfit:'commandweave'}),render(angle,{outfit:'glasslinecoat'}));
    assert.notEqual(render(angle,{}),render(angle,{outfit:'gauntletcoat'}));
    assert.notEqual(render(angle,{outfit:'gauntletcoat'}),render(angle,{outfit:'glasslinecoat'}));
    assert.notEqual(render(angle,{},'weapon'),render(angle,{effect:'distinction'},'weapon'));
  }
});

test('Unstable Grid shows a distinct amber bolt in both render settings at every camera angle',()=>{
  const scene=loadScene({performance:{now:()=>0}});
  const p=E.newProfile();p.clears={rescue:1};p.records={'field-supply-standard':{rounds:1}};
  const state=E.startOperation(p,'field-supply-standard',undefined,'surge');
  for(const detail of ['performance','enhanced'])for(const angle of scene.angles.keys()){
    const paths=[],fills=[],strokes=[];const gradient=()=>({addColorStop(){}});
    const ctx={beginPath(){},moveTo(x,y){paths.push([x,y]);},lineTo(x,y){paths.push([x,y]);},closePath(){},
      fill(){fills.push(this.fillStyle)},stroke(){strokes.push(this.strokeStyle)},setTransform(){},clearRect(){},fillRect(){},
      save(){},restore(){},translate(){},scale(){},createRadialGradient:gradient,createLinearGradient:gradient,fillText(){}};
    const canvas={isConnected:true,getContext:()=>ctx};
    const tiles=E.battleMission(state).map.flatMap((row,y)=>[...row].map((symbol,x)=>({x,y,wall:symbol==='#',cover:symbol==='C',
      gridSurge:E.gridHazards(state).includes(x+','+y)})));
    scene.paint(canvas,angle,tiles,[],[],new Map(),false,false,false,null,1,{detail});
    assert.equal(fills.filter(f=>f==='#ffcf73').length,3);
    assert.ok(strokes.includes('#fff1bd'));
    assert.ok(paths.every(pair=>pair.every(Number.isFinite)));
  }
});

test('Glassline environments, locked exits and station markers render at every angle in both settings',()=>{
  const scene=loadScene({performance:{now:()=>0}});
  const p=E.newProfile();p.annexAftermath='command';p.clears={rescue:1,annexcommander:1,ordertrace:1,
    ...Object.fromEntries([...E.recoveryEpisodes,...E.deepworksEpisodes,...E.glasslineEpisodes.slice(0,2)].map(id=>[id,1]))};
  const signatures=[];
  for(const [n,id] of E.glasslineEpisodes.entries()){
    const state=E.start(p,id),mission=E.battleMission(state);
    const tiles=mission.map.flatMap((row,y)=>[...row].map((symbol,x)=>{
      const terrain=E.yardTerrain(x,y,id);
      return {x,y,actor:E.unitAt(state,x,y),wall:symbol==='#',highGround:terrain?.high,elevation:terrain?.high?.25:0,
        cover:symbol==='C',coverFacing:terrain?.cover,stairs:symbol==='U',search:symbol==='Q',logHere:symbol==='D',
        keyLocked:symbol==='D',extraction:symbol==='X',lockedExit:n===2&&symbol==='X',
        controlZone:symbol==='Z'?{held:false}:undefined};
    }));
    for(const detail of ['performance','enhanced'])for(const angle of scene.angles.keys()){
      const fills=[],labels=[],paths=[];const gradient=()=>({addColorStop(){}});
      const ctx={beginPath(){},moveTo(x,y){paths.push([x,y]);},lineTo(x,y){paths.push([x,y]);},closePath(){},stroke(){},
        fill(){fills.push(this.fillStyle)},setTransform(){},clearRect(){},fillRect(){},save(){},restore(){},translate(){},scale(){},
        createRadialGradient:gradient,createLinearGradient:gradient,fillText(t){labels.push(t)}};
      const canvas={isConnected:true,getContext:()=>ctx};
      scene.paint(canvas,angle,tiles,[],[],new Map(),false,false,false,{site:['glassline-vault','glassline-bridge','glassline-gantry'][n]},1,{detail});
      assert.ok(paths.length>100&&paths.every(pair=>pair.every(Number.isFinite)));
      assert.ok(labels.includes(n===1?'◎':'×'));
      assert.ok(fills.includes(n===0?'#cdb6ff':n===1?'#9ed7f5':'#f4b1d0'));
      if(angle===0&&detail==='enhanced')signatures.push(JSON.stringify(fills));
    }
  }
  assert.equal(new Set(signatures).size,3);
});

test('Grid Control floor consoles and four surge glyphs render with distinct spent state at all angles in both settings',()=>{
  const scene=loadScene({performance:{now:()=>0}}),p=E.newProfile();
  p.clears={rescue:1};p.records={'field-sweep-standard':{rounds:12}};
  const state=E.startOperation(p,'field-sweep-standard',undefined,'gridcontrol');
  for(const detail of ['performance','enhanced'])for(const angle of scene.angles.keys()){
    const paths=[],strokes=[],fills=[];const gradient=()=>({addColorStop(){}});
    const ctx={beginPath(){},moveTo(x,y){paths.push([x,y]);},lineTo(x,y){paths.push([x,y]);},closePath(){},
      fill(){fills.push(this.fillStyle)},stroke(){strokes.push(this.strokeStyle)},setTransform(){},clearRect(){},fillRect(){},
      save(){},restore(){},translate(){},scale(){},createRadialGradient:gradient,createLinearGradient:gradient,fillText(){}};
    const canvas={isConnected:true,getContext:()=>ctx};
    for(const spent of [false,true]){
      paths.length=0;strokes.length=0;fills.length=0;
      const tiles=E.battleMission(state).map.flatMap((row,y)=>[...row].map((symbol,x)=>{
        const c=E.gridControls(state).find(c=>c.x===x&&c.y===y);
        return {x,y,wall:symbol==='#',cover:symbol==='C',gridSurge:!spent&&E.gridHazards(state).includes(x+','+y),
          gridControl:c?{...c,used:spent&&c.id==='ground'}:null};
      }));
      scene.paint(canvas,angle,tiles,[],[],new Map(),false,false,false,null,1,{detail});
      assert.equal(fills.filter(f=>f==='#ffcf73').length,spent?0:4);
      assert.ok(strokes.includes('#d7b9ff'));
      assert.equal(strokes.includes('#777386'),spent);
      assert.ok(paths.every(pair=>pair.every(Number.isFinite)));
    }
  }
});

test('smooth human meshes rasterize interpolated lighting, retain transparent silhouettes and reuse stationary surfaces',()=>{
  let allocations=0;
  const surfaces=[];
  function OffscreenCanvas(w,h){
    assert.ok(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w*h<3600000);
    allocations++;
    this.width=w;this.height=h;
    this.getContext=()=>({
      createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
      putImageData:image=>{this.image=image;}
    });
  }
  const scene=loadScene({performance:{now:()=>0},OffscreenCanvas,Silver:E});
  const gradient=()=>({addColorStop(){}});
  const context={
    beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){},setTransform(){},
    clearRect(){},fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){},
    createLinearGradient:gradient,createRadialGradient:gradient,
    drawImage(image){if(image.image)surfaces.push(image.image);}
  };
  const canvas={isConnected:true,getContext:()=>context};
  const recruit=E.start(E.newProfile()).units.find(u=>u.id==='rook');
  scene.paintArmory(canvas,1,recruit,null);
  assert.equal(surfaces.length,1);
  const image=surfaces[0],colors=new Set();let visible=0;
  for(let i=0;i<image.data.length;i+=4){
    assert.ok(image.data[i+3]===0||image.data[i+3]===255);
    if(image.data[i+3]===255){
      visible++;colors.add((image.data[i]<<16)|(image.data[i+1]<<8)|image.data[i+2]);
    }
  }
  assert.ok(visible>10000&&visible<image.width*image.height*.9);
  assert.ok(colors.size>400,'gradient interpolation should produce hundreds of lit tones');
  const count=allocations;
  scene.paintArmory(canvas,1,recruit,null);
  assert.equal(allocations,count);assert.equal(surfaces.at(-1),image);
  scene.paintArmory(canvas,3,recruit,null);
  assert.ok(allocations>count);assert.notEqual(surfaces.at(-1),image);
  const other=E.start(E.newProfile()).units.find(u=>u.id==='nera');
  scene.paintArmory(canvas,1,other,null);
  assert.notDeepEqual(surfaces.at(-1).data,image.data);
});

test('stabilization environment treatments are distinct, finite and preserve live/forecast markers in both detail levels',()=>{
  const scene=loadScene({performance:{now:()=>0}});
  const p=E.newProfile();p.clears={service:1,blackout:1,siege:1,rescue:1};
  const signatures=new Set();
  for(const id of ['fumegate','coolantloop','vaporsump']){
    const missionId='field-'+id+'-standard',state=E.startOperation(p,missionId),mission=E.operations[missionId];
    assert.ok(state);
    const status=E.stabilizationStatus(state);
    const tiles=mission.map.flatMap((row,y)=>[...row].map((c,x)=>{
      const key=x+','+y,source=status.sites.find(s=>s.key===key),hazard=status.hazards.includes(key),next=status.nextHazards.includes(key);
      return {x,y,wall:c==='#',cover:c==='C',actor:E.unitAt(state,x,y),
        stabilizationSite:source,stabilizationControl:status.console===key,stabilizationHazard:hazard,
        stabilizationNext:next,stabilizationDamage:hazard?4:0,mark:source?'S':status.console===key?'◇':undefined};
    }));
    for(const detail of ['enhanced','performance']){
      const labels=[],fills=[],points=[];
      const ctx={beginPath(){},moveTo(x,y){points.push(x,y);},lineTo(x,y){points.push(x,y);},closePath(){},
        fill(){fills.push(this.fillStyle);},stroke(){},setTransform(){},clearRect(){},fillRect(){},
        fillText(v){labels.push(v);}};
      scene.paint({isConnected:true,getContext:()=>ctx},1,tiles,[],[],new Map(),false,false,false,
        {site:'stabilization-'+id},1,{detail});
      assert.ok(points.length>1000&&points.every(Number.isFinite));
      assert.ok(labels.includes('S')&&labels.includes('≋')&&labels.includes('·')&&labels.includes('◇'));
      if(detail==='enhanced')signatures.add(JSON.stringify(fills));
    }
  }
  assert.equal(signatures.size,3);
});

test('route gait samples actual grid distance and eases facing through corners without changing endpoints',()=>{
  const S=loadScene(), path=[{x:2,y:2},{x:3,y:2},{x:3,y:4},{x:4,y:4}];
  const fallback=-.24, start=S.routePose(path,0,fallback),end=S.routePose(path,1,fallback);
  assert.deepEqual([start.x,start.y,start.angle,start.step,start.footLift],[2,2,fallback,0,0]);
  assert.deepEqual([end.x,end.y,end.angle,end.step===0,end.footLift===0],[4,4,fallback,true,true]);
  const quarter=S.routePose(path,.25,fallback),half=S.routePose(path,.50,fallback);
  assert.deepEqual([quarter.x,quarter.y],[3,2]);
  assert.deepEqual([half.x,half.y],[3,3]);
  const before=S.routePose(path,.25-1e-6,fallback),after=S.routePose(path,.25+1e-6,fallback);
  assert.ok(Math.abs(before.angle-after.angle)<.001);
  assert.ok(Math.abs(before.x-after.x)+Math.abs(before.y-after.y)<.00002);
  let positive=false,negative=false;
  for(let i=0;i<=100;i++){
    const q=S.routePose(path,i/100,fallback);
    assert.ok(Object.values(q).every(Number.isFinite));
    assert.ok(q.x>=2&&q.x<=4&&q.y>=2&&q.y<=4);
    assert.ok(q.x===3||q.y===2||q.y===4);
    assert.ok(Math.abs(q.step)<=81&&Math.abs(q.footLift)<=1);
    positive||=q.step>20;negative||=q.step< -20;
  }
  assert.ok(positive&&negative);
});

test('route pose handles zero-length and repeated steps, with the same endpoints for both profiles',()=>{
  const S=loadScene(), repeated=[{x:0,y:0},{x:0,y:0},{x:0,y:1},{x:0,y:1},{x:1,y:1}];
  for(const p of [[],[{x:5,y:3}],[{x:5,y:3},{x:5,y:3}],repeated])for(const time of [0,.01,.5,.99,1]){
    const r=S.routePose(p,time,0);
    assert.ok(Object.values(r).every(Number.isFinite));
    if(p.length&&time===0)assert.deepEqual([r.x,r.y],[p[0].x,p[0].y]);
    if(p.length&&time===1)assert.deepEqual([r.x,r.y],[p.at(-1).x,p.at(-1).y]);
  }
});

test('route-based gait and close-up material raster produce distinct finite frames while retaining stationary cache',()=>{
  let nextFrame, allocations=0;
  const frames=[];
  function OffscreenCanvas(w,h){
    assert.ok(w>0&&h>0&&w*h<=3600000); allocations++;
    this.width=w;this.height=h;
    this.getContext=()=>({...ctx,createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),putImageData:d=>{this.image=d;}});
  }
  const S=loadScene({performance:{now:()=>0},requestAnimationFrame:f=>{nextFrame=f;return 1;},cancelAnimationFrame(){},OffscreenCanvas,Silver:E});
  const gradient=()=>({addColorStop(){}});
  const ctx={save(){},restore(){},translate(){},scale(){},beginPath(){},moveTo(x,y){assert.ok(Number.isFinite(x)&&Number.isFinite(y));},lineTo(x,y){assert.ok(Number.isFinite(x)&&Number.isFinite(y));},closePath(){},fill(){},stroke(){},setTransform(){},clearRect(){},fillRect(){},fillText(){},createLinearGradient:gradient,createRadialGradient:gradient,drawImage(c){if(c.image)frames.push(c.image);}};
  const canvas={isConnected:true,getContext:()=>ctx};
  const recruit=E.start(E.newProfile()).units.find(u=>u.id==='rook');
  const actor={...recruit,x:6,y:4};
  const path=[{x:4,y:3},{x:5,y:3},{x:5,y:4},{x:6,y:4}];
  const tiles=path.map((p,i)=>({...p,actor:i===path.length-1?actor:null}));
  S.paint(canvas,1,tiles,[],[],new Map([[actor.id,path]]),true,true,true,null,1,{zoom:1.25});
  assert.ok(nextFrame);nextFrame(95);nextFrame(190);nextFrame(440);
  assert.ok(frames.length>=4&&allocations>=4);
  assert.notDeepEqual(frames[0].data,frames[1].data);
  assert.notDeepEqual(frames[1].data,frames[2].data);
  assert.notDeepEqual(frames[2].data,frames[3].data);
  for(const frame of frames)assert.ok(frame.data.some((v,i)=>i%4===3&&v===255));
});

test('Phase III face sculpt preserves differentiated anatomical profiles and continuous surfaces',()=>{
  const S=loadScene(), ids=['rook','iven','nera','tarn','vey','cairn','lumen','sable'];
  const signatures=new Set();
  for(const id of ids){
    const a=S.faceSculpt(id);
    const sig=[a.jaw,a.cheek,a.eyeX,a.eyeZ,a.noseWidth,a.front(0,894)].join(',');
    signatures.add(sig);
    for(let z=846;z<994;z+=2){
      const [w,d,cy]=a.section(z);
      assert.ok(w>0&&d>0&&Number.isFinite(cy));
      for(const f of [-.8,-.4,0,.4,.8]){
        const x=w*f,y=cy+d*Math.sqrt(1-f*f),p=a.sculpt([x,y,z]);
        assert.ok(p.every(Number.isFinite));
        assert.equal(p[0],x);assert.equal(p[2],z);
        assert.ok(Math.abs(p[1]-a.front(x,z))<1e-6);
        assert.ok(Math.abs(a.front(x,z+.001)-a.front(x,z))<.1);
      }
      const back=a.sculpt([0,cy-d,z]);
      assert.ok(Math.abs(back[1]-(cy-d))<1e-8);
    }
    assert.ok(a.front(0,894)>a.front(14,894),'nasal bridge relief is sculpted');
    assert.ok(a.front(a.eyeX,a.eyeZ)<a.front(a.eyeX,a.eyeZ+12),'orbit is recessed below brow');
  }
  assert.equal(signatures.size,8);
  assert.ok(S.faceSculpt('tarn').jaw>S.faceSculpt('nera').jaw);
});

test('Phase III full roster facial and apparel models have finite, distinct geometry at all camera angles',()=>{
  const S=loadScene({performance:{now:()=>0},Silver:E});
  const profile=E.newProfile();
  const roster=E.roster(profile);
  assert.ok(roster.length>=4);
  const distinct=new Set();
  for(const recruit of roster){
    for(let angle=0;angle<4;angle++){
      let count=0;const coords=[];
      const ctx={beginPath(){},moveTo(x,y){assert.ok(Number.isFinite(x)&&Number.isFinite(y));count++;if(coords.length<800)coords.push(x,y);},lineTo(x,y){assert.ok(Number.isFinite(x)&&Number.isFinite(y));count++;if(coords.length<800)coords.push(x,y);},closePath(){},fill(){},stroke(){},setTransform(){},clearRect(){},fillRect(){},fillText(){}};
      S.paintArmory({isConnected:true,getContext:()=>ctx},angle,recruit,null,{zoom:1.2});
      assert.ok(count>1000&&count<1500000);
      if(angle===1)distinct.add(JSON.stringify(coords)+':'+count);
    }
  }
  assert.ok(distinct.size>=4);
});
