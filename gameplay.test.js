const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const E = require('./engine');

const saveKey = 'silver-city-rescue-v1';

function openGame(file, storage = new Map()) {
  const html = fs.readFileSync(path.join(__dirname, file), 'utf8');
  const handlers = {};
  const timers = new Map();
  let timerId = 0;
  const panel = {
    innerHTML: '',
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: (key, handler) => { handlers[key] = handler; }
  };
  const context = vm.createContext({
    document: { querySelector: () => panel, documentElement: { dataset: { edition: file.startsWith('web/') ? 'web' : '' } } },
    location: { protocol: 'file:' },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    setTimeout: callback => { timers.set(++timerId, callback); return timerId; },
    clearTimeout: id => timers.delete(id)
  });
  const run = code => vm.runInContext(code, context);
  for (const [, script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) run(script);
  function click(action, value = '') {
    const button = [...panel.innerHTML.matchAll(/<button[^>]*>/g)].find(([tag]) =>
      tag.includes('data-action="' + action + '"') && tag.includes('data-value="' + value + '"'));
    assert.ok(button && !button[0].includes(' disabled'), action + ' ' + value);
    handlers.click({ target: { closest: () => ({ dataset: { action, value } }) } });
  }
  function change(operation, value, id) {
    handlers.change({ target: { dataset: { change: operation, id }, value } });
  }
  function drainEnemyTurns() {
    while (timers.size) {
      const [id, callback] = timers.entries().next().value;
      timers.delete(id);
      callback();
    }
  }
  return { panel, run, click, change, storage, drainEnemyTurns, checkpoint: () => JSON.parse(storage.get(saveKey)) };
}

for (const file of ['Play-Silver-City.html', 'web/silver-city/play/index.html']) {
  test(file + ' resumes a confirmed move after reload and clears the checkpoint on abort', () => {
    let game = openGame(file);
    game.click('continue-campaign');
    assert.match(game.panel.innerHTML, /How to unlock Episodes/);
    assert.match(game.panel.innerHTML, /First clear recruit · Dove/);
    game.click('deploy');
    const tile = game.run("E.reachable(state, E.active(state))[0].x + ',' + E.reachable(state, E.active(state))[0].y");
    game.click('tile', tile);
    game.click('confirm-move');
    game.click('dismiss-rescue-tips');
    assert.equal(game.checkpoint().suspended.battle.turn.moved, true);
    game = openGame(file, game.storage);
    game.click('resume-battle');
    assert.equal(game.run("E.active(state).x + ',' + E.active(state).y"), tile);
    assert.match(game.panel.innerHTML, /Show mission tips/);
    game.click('show-rescue-tips');
    game.click('abort');
    assert.equal(game.checkpoint().suspended, undefined);
    game.click('deploy');
    assert.equal(game.checkpoint().suspended.battle.turn.moved, false);
  });

  test(file + ' completes both aftermath outcomes from targeted scenarios', () => {
    for (const [choice, route] of Object.entries(E.aftermathRoutes)) {
      const profile = E.newProfile();
      profile.clears = Object.fromEntries(Object.keys(E.episodes)
        .filter(id => !E.episodes[id].expedition && !E.episodes[id].aftermath && !E.episodes[id].recovery).map(id => [id, 1]));
      let game = openGame(file, new Map([[saveKey, JSON.stringify(profile)]]));
      assert.match(game.panel.innerHTML, /Continue to the freight yard/);
      game.click('yard-open');
      game.click('yard-choice', choice);
      game.click('yard-confirm');
      game = openGame(file, game.storage);
      assert.match(game.panel.innerHTML, new RegExp(E.episodes[route.episode].title));
      game.click('continue-campaign');
      game.click('deploy');
      assert.equal(game.checkpoint().annexAftermath, choice);
      assert.equal(game.checkpoint().suspended.battle.episode, route.episode);
      if (choice === 'broadcast') {
        game.run(`state.index = state.order.indexOf('rook');
          Object.assign(E.active(state), { x: 8, y: 1 });
          render();`);
        game.click('mode', 'interact');
        game.click('tile', '8,2');
        game.click('commit');
        game.run(`while (state.round < 2) E.finishTurn(state);
          for (const worker of state.units.filter(unit => unit.civilian)) {
            Object.assign(worker, { x: 1, y: 4 });
            state.index = state.order.indexOf(worker.id);
            E.finishTurn(state);
          }
          render();`);
      } else {
        game.run(`for (const enemy of state.units.filter(unit => unit.side === 'enemy')) enemy.hp = 0;
          state.index = state.order.indexOf('rook');
          Object.assign(E.active(state), { x: 6, y: 1 });
          render();`);
        game.click('mode', 'interact');
        game.click('tile', '7,1');
        game.click('commit');
        game.run(`Object.assign(E.active(state), { x: 6, y: 6 });
          state.turn.acted = false;
          render();`);
        game.click('tile', '7,6');
        game.click('commit');
      }
      assert.match(game.panel.innerHTML, /Lower Section arc complete/);
      assert.equal(game.checkpoint().clears[route.episode], 1);
      assert.equal(game.checkpoint().suspended, undefined);
      game.click('results-home');
      assert.match(game.panel.innerHTML, /Lower Section arc complete/);
    }
  });

  test(file + ' isolates training and offers difficulty-filtered Field Operations', () => {
    const profile = E.newProfile();
    profile.wins = 1;
    const game = openGame(file, new Map([[saveKey, JSON.stringify(profile)]]));
    game.click('menu', 'training');
    game.change('training-branch', 'Gun');
    game.click('training-start', 'supplies');
    assert.equal(game.run('E.active(state).branch'), 'Gun');
    game.click('mode', 'use');
    game.click('tile', '4,4');
    game.click('commit');
    assert.equal(game.run('E.active(state).hp === E.active(state).maxHP'), true);
    assert.equal(game.checkpoint().suspended, undefined);
    game.click('training-exit');
    game.click('menu', 'operations');
    game.change('field-difficulty', 'recruit');
    assert.doesNotMatch(game.panel.innerHTML, /Deploy · Agent/);
    const operation = Object.keys(E.operations).find(id => id.endsWith('-recruit'));
    game.click('operation-deploy', operation);
    assert.equal(game.checkpoint().suspended.battle.episode, operation);
  });
}

test('a repeatable operation advances Workshop and expedition rewards without duplicate claims', () => {
  const profile = E.newProfile();
  profile.wins = 1;
  profile.credits = 500;
  let game = openGame('Play-Silver-City.html', new Map([[saveKey, JSON.stringify(profile)]]));
  game.click('menu', 'camp');
  game.click('camp-select', 'workshop');
  game.click('camp-plot', '0');
  game.click('camp-queue', 'medical');
  game.click('menu', 'expeditions');
  game.click('expedition-select', 'dove');
  game.click('expedition-send', 'freight');
  assert.equal(game.checkpoint().expedition.remaining, 2);

  function clearRelayOperation() {
    game.run('Math.random = () => .01');
    game.click('menu', 'operations');
    game.click('operation-deploy', 'field-relay-recruit');
    for (let turn = 0; turn < 16; turn++) {
      game.drainEnemyTurns();
      if (game.run("state.phase !== 'battle'")) break;
      game.click('guard');
      game.click('end');
    }
    assert.equal(game.run('state.phase'), 'victory');
    game.click('prep');
  }

  clearRelayOperation();
  assert.equal(game.checkpoint().camp.job.remaining, 0);
  assert.equal(game.checkpoint().expedition.remaining, 1);
  game.click('menu', 'camp');
  game.click('camp-claim');
  assert.equal(game.checkpoint().camp.job, undefined);
  clearRelayOperation();
  assert.equal(game.checkpoint().expedition.remaining, 0);
  game.click('menu', 'expeditions');
  game.click('expedition-claim');
  assert.equal(game.checkpoint().expeditionClears.freight, 1);
  const snapshot = game.checkpoint();
  game = openGame('Play-Silver-City.html', game.storage);
  game.click('menu', 'expeditions');
  assert.doesNotMatch(game.panel.innerHTML, /Claim expedition rewards/);
  assert.deepEqual(game.checkpoint(), snapshot);

  game.click('menu', 'summons');
  game.run("let fixedRolls = [.5, 0, .5, 0]; Math.random = () => fixedRolls.shift();");
  game.click('summon');
  game.click('summon');
  assert.equal(game.checkpoint().units.cairn.promotion, 1);
  assert.equal(game.run(`readBackup(JSON.stringify({
    format: 'silver-city-3d-save', version: 1, profile
  })).units.cairn.promotion`), 1);
});

for (const file of ['Play-Silver-City.html', 'web/silver-city/play/index.html']) {
  test(file + ' displays operation gates, mastery, threat previews and preserves new checkpoints', () => {
    const profile = E.newProfile();
    profile.wins = 1;
    const storage = new Map([[saveKey, JSON.stringify(profile)]]);
    let game = openGame(file, storage);
    game.click('menu', 'operations');
    assert.match(game.panel.innerHTML, /Locked · Clear Relay Under Siege/);
    assert.match(game.panel.innerHTML, /Mastery reward · 80 Credits \+ 15 Style Tokens/);
    assert.match(game.panel.innerHTML, /Threat roster · 2 enemies/);
    assert.throws(() => game.click('operation-deploy', 'field-crossing-standard'));
    profile.clears = { rescue: 1, service: 1, siege: 1, blackout: 1 };
    storage.set(saveKey, JSON.stringify(profile));
    game = openGame(file, storage);
    game.click('menu', 'operations');
    game.click('operation-deploy', 'field-cache-recruit');
    assert.equal(game.checkpoint().suspended.battle.episode, 'field-cache-recruit');
    game = openGame(file, storage);
    game.click('resume-battle');
    assert.equal(game.run('state.episode'), 'field-cache-recruit');
    game.run(`state.index = state.order.indexOf('rook');
      Object.assign(E.active(state), {x:7,y:3}); E.interact(state,7,2);
      Object.assign(E.active(state), {x:1,y:1}); E.finishTurn(state); render();`);
    assert.ok(game.checkpoint().records['field-cache-recruit']);
    assert.equal(game.checkpoint().suspended, undefined);
    game = openGame(file, storage);
    game.click('menu', 'operations');
    assert.match(game.panel.innerHTML, /1 \/ 4 cleared/);
    assert.match(game.panel.innerHTML, /Best clear/);
  });
}

for (const file of ['Play-Silver-City.html', 'web/silver-city/play/index.html']) {
  test(file + ' plays Recovery Circuit objectives, reloads a suspended countdown and archives the campaign', () => {
    const profile=E.newProfile();
    profile.clears=Object.fromEntries(Object.keys(E.episodes).filter(id=>!E.episodes[id].recovery&&!E.episodes[id].expedition&&!E.episodes[id].aftermath).map(id=>[id,1]));
    profile.annexAftermath='command'; profile.clears.ordertrace=1;
    let game=openGame(file,new Map([[saveKey,JSON.stringify(profile)]]));
    assert.match(game.panel.innerHTML,/0 \/ 3 missions cleared/);
    game.click('recovery-open','recoveryroute');
    assert.match(game.panel.innerHTML,/Service Spire/);
    assert.match(game.panel.innerHTML,/Clear Service Spire/);
    game.change('recon-enemy','spire-disruptor');
    assert.match(game.panel.innerHTML,/Frost Pin/);
    game.click('deploy');
    game.run(`state.index=state.order.indexOf('rook'); Object.assign(E.active(state),{x:7,y:2});
      E.interact(state,8,2); render();`);
    const deadline=game.checkpoint().suspended.battle.lockdownDeadline;
    assert.match(game.panel.innerHTML,/Loading deck closes at end of round/);
    game=openGame(file,game.storage);
    game.click('resume-battle');
    assert.equal(game.run('state.lockdownDeadline'),deadline);
    game.run(`Object.assign(state.units.find(unit=>unit.id==='iven'),{x:2,y:2});
      Object.assign(E.active(state),{x:1,y:3}); E.finishTurn(state); render();`);
    assert.equal(game.checkpoint().clears.recoveryroute,1);
    assert.match(game.panel.innerHTML,/Floodgate Relief unlocked/);
    game.click('next'); game.click('deploy');
    game.run(`for(const unit of state.units.filter(unit=>unit.side==='enemy')) unit.hp=0;
      state.index=state.order.indexOf('rook'); Object.assign(E.active(state),{x:7,y:2}); E.interact(state,8,2);
      state.turn.acted=false; Object.assign(E.active(state),{x:8,y:5}); E.interact(state,9,5);
      for(let turn=0; turn<20 && state.round===1;turn++) E.finishTurn(state);
      for(const worker of state.units.filter(unit=>unit.civilian)) {
        Object.assign(worker,{x:1,y:1}); state.index=state.order.indexOf(worker.id); E.finishTurn(state);
      } render();`);
    assert.equal(game.checkpoint().clears.recoveryflood,1);
    game.click('next'); game.click('deploy');
    game.run(`for(const unit of state.units.filter(unit=>unit.side==='enemy'))unit.hp=0;
      state.index=state.order.indexOf('rook'); Object.assign(E.active(state),{x:5,y:1}); E.interact(state,6,1);
      for(let turn=0;turn<100 && state.phase==='battle';turn++) E.finishTurn(state); render();`);
    assert.equal(game.checkpoint().clears.recoverybastion,1);
    assert.match(game.panel.innerHTML,/Recovery Circuit complete/);
    game.click('results-home');
    assert.match(game.panel.innerHTML,/3 \/ 3 missions cleared/);
    game=openGame(file,game.storage);
    assert.match(game.panel.innerHTML,/Circuit complete/);
    for (const id of E.recoveryEpisodes) assert.ok(game.checkpoint().runHistory[id][0].won);
    // Export/import reader must accept the new campaign checkpoints using the existing save version.
    assert.equal(game.run("readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile})).clears.recoverybastion"),1);
  });
}

for (const file of ['Play-Silver-City.html', 'web/silver-city/play/index.html']) {
  test(file + ' equips, reloads, imports and uses mastered loadouts; rejects invalid gear and tier data', () => {
    const profile = E.newProfile();
    profile.units.rook.level = 5; profile.units.rook.progress.Sword = 4; profile.credits = 200;
    let game = openGame(file, new Map([[saveKey, JSON.stringify(profile)]]));
    game.click('menu', 'squad');
    assert.match(game.panel.innerHTML, /Sword mastery/);
    assert.match(game.panel.innerHTML, /Measured Cut/);
    assert.match(game.panel.innerHTML, /Tier 3 · \+2 Attack/);
    assert.match(game.panel.innerHTML, /Equipment · Empty \/ Empty/);
    game.click('gear-buy', 'rook|reinforced-vest');
    game.click('gear-buy', 'rook|mobility-actuator');
    game.change('tier', '3', 'rook');
    assert.equal(game.checkpoint().credits, 80);
    assert.equal(game.checkpoint().units.rook.tier, 3);
    assert.match(game.panel.innerHTML, /Equipment · Reinforced Vest \/ Mobility Actuator/);
    const data = game.checkpoint();
    assert.equal(game.run("readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile})).units.rook.gear.armor"), 'reinforced-vest');
    for (const mutation of [
      "profile.units.rook.gear.module='reinforced-vest'",
      "profile.units.rook.gearOwned=[]",
      "profile.units.rook.skills.push('Measured Cut')",
      'profile.units.rook.progress.Sword=0'
    ]) {
      assert.throws(() => game.run("(()=>{const original=E.copy(profile);try{"+mutation+";readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile}));}finally{profile=original;}})()"), /Invalid save data/);
    }
    game = openGame(file, game.storage);
    game.click('menu', 'squad');
    game.click('gear-remove', 'rook|armor');
    game.click('gear-equip', 'rook|reinforced-vest');
    assert.deepEqual(game.checkpoint().units.rook.gear, data.units.rook.gear);
    assert.equal(game.checkpoint().credits, 80);
    game.click('menu', 'campaign'); game.click('deploy');
    game.run("state.index=state.order.indexOf('rook');render();");
    assert.match(game.panel.innerHTML, /Measured Cut · Technique/);
    assert.equal(game.run("E.active(state).gear.armor"), 'reinforced-vest');
    game = openGame(file, game.storage); game.click('resume-battle');
    assert.equal(game.run("state.units.find(u=>u.id==='rook').tier"), 3);
    assert.ok(game.run("state.units.find(u=>u.id==='rook').skills.includes('Measured Cut')"));
  });
}

test('Legacy levelled checkpoint can resume unchanged, then earns mastery and equipment on the next clear', () => {
  const profile = E.newProfile();
  profile.units.rook.level = 2; profile.units.rook.progress.Sword = 1;
  let game = openGame('Play-Silver-City.html', new Map([[saveKey, JSON.stringify(profile)]]));
  game.click('continue-campaign'); game.click('deploy');
  const stored = game.checkpoint();
  // A prior-build checkpoint carried only its learned Spirit moves and no equipment fields.
  assert.equal(stored.suspended.battle.units.find(unit => unit.id === 'rook').skills.length, 3);
  assert.equal(stored.units.rook.gear, undefined);
  game = openGame('Play-Silver-City.html', game.storage); game.click('resume-battle');
  game.run("state.index=state.order.indexOf('rook');Object.assign(E.active(state),{x:9,y:2});E.interact(state,9,1);render();");
  assert.match(game.panel.innerHTML, /Measured Cut unlocked/);
  assert.match(game.panel.innerHTML, /Guard Matrix available/);
  game.click('results-home'); game.click('menu','squad');
  assert.match(game.panel.innerHTML, /Ready · bonus combat skill/);
  assert.equal(game.checkpoint().units.rook.skills.length, 3);
});

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' saves graphics preference and shows actual critical, technique and support outcomes',()=>{
    const profile=E.newProfile();profile.clears={rescue:1};E.updateRoster(profile);
    profile.units.rook.level=3;profile.units.rook.progress.Sword=2;
    profile.units.dove.level=3;profile.units.dove.progress.Staff=2;
    E.setDeployment(profile,'tarn',false);E.setDeployment(profile,'dove',true);
    let game=openGame(file,new Map([[saveKey,JSON.stringify(profile)]]));
    game.click('continue-campaign');game.click('deploy');
    assert.match(game.panel.innerHTML,/3D graphics quality/);
    game.change('scene-detail','performance');
    assert.equal(JSON.parse(game.storage.get('silver-city-battle-camera')).sceneDetail,'performance');
    assert.equal(game.checkpoint().sceneDetail,undefined);
    game=openGame(file,game.storage);game.click('resume-battle');
    assert.equal(game.run('sceneDetail'),'performance');
    game.run(`state.index=state.order.indexOf('rook');
      const attacker=E.active(state), target=state.units.find(u=>u.side==='enemy');
      Object.assign(attacker,{x:4,y:3,activations:1});Object.assign(target,{x:5,y:3});
      E.attack(state,target,'Measured Cut',()=>0);render();`);
    assert.match(game.panel.innerHTML,/Measured Cut · Critical/);
    assert.equal(game.run('combatReport[0].element'),'');
    assert.equal(game.run('combatReport[0].critical'),true);
    game.run(`state.turn.acted=false;state.index=state.order.indexOf('dove');
      Object.assign(E.active(state),{activations:1});E.active(state).hp-=4;
      E.attack(state,E.active(state),'Field Ward');render();`);
    assert.match(game.panel.innerHTML,/Field Ward · \+4 HP · CONCEAL/);
    assert.equal(game.run('combatReport[0].aid'),true);
    game.change('scene-detail','enhanced');
    assert.equal(game.run('sceneDetail'),'enhanced');
    game.click('view');assert.equal(game.run('flatView'),true);
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' Deepworks controls track dual panels, exact checkpoint, rewards, refinement and specialization',()=>{
    const p=E.newProfile();
    p.clears=Object.fromEntries(Object.keys(E.episodes).filter(id=>!E.episodes[id].recovery&&!E.episodes[id].expedition&&!E.episodes[id].aftermath).map(id=>[id,1]));
    p.annexAftermath='command';p.clears.ordertrace=1;
    for(const id of E.recoveryEpisodes)p.clears[id]=1;
    p.credits=500;p.alloy=2;
    p.units.rook.level=5;p.units.rook.progress.Sword=4;
    E.placeFacility(p,'workshop',0);E.upgradeFacility(p,'workshop');
    let game=openGame(file,new Map([[saveKey,JSON.stringify(p)]]));
    assert.match(game.panel.innerHTML,/Deepworks Trials/);
    game.click('menu','squad');
    game.change('specialization','vanguard','rook');
    assert.equal(game.checkpoint().units.rook.specialization,'vanguard');
    game.click('gear-buy','rook|reinforced-vest');
    game.click('gear-refine','rook|reinforced-vest');
    assert.equal(game.checkpoint().alloy,0);
    assert.deepEqual(game.checkpoint().units.rook.gearRefined,['reinforced-vest']);
    game.click('menu','home');
    game.click('deepworks-open','deepworkssurvey');
    assert.match(game.panel.innerHTML,/Switchyard Survey/);assert.match(game.panel.innerHTML,/Clear Switchyard Survey/);
    game.click('deploy');
    game.run(`for(const u of state.units.filter(u=>u.side==='enemy'))u.hp=0;
      state.index=state.order.indexOf('rook');Object.assign(E.active(state),{x:3,y:1});E.interact(state,4,1);
      state.turn.acted=false;Object.assign(E.active(state),{x:7,y:3});E.interact(state,7,4);render();`);
    assert.match(game.panel.innerHTML,/Bays searched 2\/3/);
    game.run("state.turn.acted=false;Object.assign(E.active(state),{x:6,y:5});E.interact(state,6,6);render();");
    assert.equal(game.checkpoint().clears.deepworkssurvey,1);
    assert.equal(game.checkpoint().alloy,3);assert.match(game.panel.innerHTML,/Field Alloy recovered/);
    game.click('next');game.click('deploy');
    game.run("state.index=state.order.indexOf('rook');Object.assign(E.active(state),{x:2,y:1});E.interact(state,3,1);render();");
    assert.match(game.panel.innerHTML,/Activate both panels · 1\/2 online/);
    assert.deepEqual(game.checkpoint().suspended.battle.traceActivated,['N']);
    assert.equal(game.checkpoint().suspended.battle.traceStart,undefined);
    game=openGame(file,game.storage);game.click('resume-battle');
    assert.match(game.panel.innerHTML,/Activate both panels · 1\/2 online/);
    game.run(`for(const u of state.units.filter(u=>u.side==='enemy'))u.hp=0;
      state.index=state.order.indexOf('rook');state.turn.acted=false;Object.assign(E.active(state),{x:2,y:6});E.interact(state,3,6);
      for(let turn=0;turn<100&&state.phase==='battle';turn++)E.finishTurn(state);render();`);
    assert.equal(game.checkpoint().clears.deepworksfoundry,1);assert.equal(game.checkpoint().alloy,6);
    game.click('next');game.click('deploy');
    assert.match(game.panel.innerHTML,/Disable the shield relays/);
    game.run(`state.index=state.order.indexOf('rook');Object.assign(E.active(state),{x:4,y:1});E.interact(state,5,1);
      state.turn.acted=false;Object.assign(E.active(state),{x:3,y:6});E.interact(state,4,6);
      const boss=state.units.find(u=>u.id==='iron-sentinel');boss.hp=1;
      Object.assign(E.active(state),{x:7,y:3});state.turn.acted=false;E.attack(state,boss,'',()=>0);render();`);
    assert.equal(game.checkpoint().clears.deepworkssentinel,1);
    assert.equal(game.checkpoint().alloy,9);
    assert.match(game.panel.innerHTML,/Deepworks Trials completed/);
    game.click('results-home');
    assert.match(game.panel.innerHTML,/Trials complete/);
    assert.equal(game.run("readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile})).alloy"),9);
    for(const mutation of [
      "profile.alloy=-1","profile.alloy=1000","profile.bonds={'rook|iven':1}",
      "profile.units.rook.specialization='bogus'","profile.units.rook.gearRefined=['targeting-lens']"
    ])assert.throws(()=>game.run("(()=>{const orig=E.copy(profile);try{"+mutation+";readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile}));}finally{profile=orig;}})()"),/Invalid save data/);
    game=openGame(file,game.storage);
    assert.match(game.panel.innerHTML,/Trials complete/);
    game.click('menu','squad');
    assert.match(game.panel.innerHTML,/Refined · <span class="gain">\+1 DEF/);
    assert.match(game.panel.innerHTML,/Specialization &amp; squad bonds · Vanguard/);
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' confirms Tactical Orders, resumes exact charge and route, and persists new Mission Honors',()=>{
    const p=E.newProfile();
    p.clears={rescue:1};p.credits=1000;
    E.placeFacility(p,'command',0);E.upgradeFacility(p,'command');
    let game=openGame(file,new Map([[saveKey,JSON.stringify(p)]]));
    assert.match(game.panel.innerHTML,/Mission Honors/);
    game.click('menu','campaign');
    game.click('episode','rescue');game.click('deploy');
    assert.match(game.panel.innerHTML,/Tactical orders/);
    assert.match(game.panel.innerHTML,/2 \/ 2/);
    const tile=()=>game.run("E.reachable(state,E.active(state)).map(p=>p.x+','+p.y)[0]");
    game.click('tile',tile());game.click('confirm-move');
    if(game.panel.innerHTML.includes('data-action="dismiss-rescue-tips"'))game.click('dismiss-rescue-tips');
    game.click('mode','order-advance');game.click('order-advance');
    assert.equal(game.checkpoint().suspended.battle.tactical.used.length,1);
    assert.equal(game.checkpoint().suspended.battle.turn.advanceLimit,2);
    game=openGame(file,game.storage);game.click('resume-battle');
    assert.match(game.panel.innerHTML,/1 \/ 2/);
    assert.equal(game.run('state.turn.acted'),true);
    assert.ok(game.run('E.reachable(state,E.active(state)).every(p=>E.movementPath(state,p.x,p.y).length<=3)'));
    game.click('tile',tile());game.click('confirm-move');
    assert.equal(game.run('state.turn.moved'),true);
    game.run(`state.round=2;state.index=state.order.indexOf('rook');state.turn={moved:false,acted:false,reposition:false};
      Object.assign(E.active(state),{x:2,y:4});const ally=state.units.find(u=>u.id==='tarn');
      Object.assign(ally,{x:3,y:4});ally.hp-=5;ally.status.root=1;ally.status.stun=1;resetControls();render();`);
    game.click('mode','order-aid');game.click('tile','3,4');
    assert.match(game.panel.innerHTML,/Restore 5 HP/);
    game.click('commit');
    assert.match(game.panel.innerHTML,/0 \/ 2/);
    assert.equal(game.run("state.units.find(u=>u.id==='tarn').hp===state.units.find(u=>u.id==='tarn').maxHP"),true);
    assert.ok(game.run("!state.units.find(u=>u.id==='tarn').status.root && !state.units.find(u=>u.id==='tarn').status.stun"));
    game.run("for(const u of state.units.filter(u=>u.civilian))u.extracted=true;state.phase='victory';render();");
    assert.match(game.panel.innerHTML,/Tactical orders issued/);
    assert.match(game.panel.innerHTML,/Emergency Aid/);
    assert.deepEqual(game.checkpoint().honors.rescue,['squad']);
    assert.deepEqual(game.checkpoint().runHistory.rescue[0].orders.map(o=>o.id),['advance','aid']);
    assert.equal(game.checkpoint().runHistory.rescue[0].summary.ordersUsed,2);
    game.click('results-home');
    assert.equal(game.run("readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile})).honors.rescue[0]"),'squad');
    for(const mutation of ["profile.honors.rescue=['elite']","profile.runHistory.rescue[0].summary.ordersUsed=3",
      "delete profile.runHistory.rescue[0].orders","profile.runHistory.rescue[0].won=false"]){
      assert.throws(()=>game.run("(()=>{const orig=E.copy(profile);try{"+mutation+";readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile}));}finally{profile=orig;}})()"),/Invalid save data/);
    }
    game=openGame(file,game.storage);
    assert.match(game.panel.innerHTML,/1 earned/);
    game.click('menu','archive');
    assert.match(game.panel.innerHTML,/Everyone Home/);
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' exposes directive eligibility, save/resume, retry, reward, Archive and backup validation',()=>{
    const p=E.newProfile(),id='field-supply-standard';
    p.clears={rescue:1};p.records={[id]:{rounds:8,standing:3,deployed:3,suppliesUsed:0,crewExtracted:0,squadBoarded:0}};
    p.units.rook.items=['Medkit'];
    let game=openGame(file,new Map([[saveKey,JSON.stringify(p)]]));
    assert.match(game.panel.innerHTML,/Field Directives/);
    game.click('menu','operations');game.change('field-directive','reinforced');
    assert.match(game.panel.innerHTML,/Directive Sentry/);
    assert.throws(()=>game.click('operation-deploy','field-supply-recruit'));
    game.change('field-directive','surge');game.click('operation-deploy',id);
    assert.match(game.panel.innerHTML,/Unstable Grid/);
    assert.match(game.panel.innerHTML,/grid-surge/);
    const marked=game.run("E.gridHazards(state).join(' ')");
    const round=game.checkpoint().suspended.battle.round;
    assert.equal(game.checkpoint().suspended.battle.directive,'surge');
    game=openGame(file,game.storage);game.click('resume-battle');
    assert.equal(game.run("E.gridHazards(state).join(' ')"),marked);
    assert.equal(game.checkpoint().suspended.battle.round,round);
    game.run("state.phase='victory';render();");
    assert.match(game.panel.innerHTML,/First clearance · \+20 Style Tokens/);
    assert.deepEqual(game.checkpoint().directiveClears[id],['surge']);
    assert.equal(game.checkpoint().runHistory[id][0].directiveReward,20);
    game.click('prep');game.change('field-directive','sealed');game.click('operation-deploy',id);
    game.run("state.index=state.order.indexOf('rook');state.turn={moved:false,acted:false,reposition:false};render();");
    assert.match(game.panel.innerHTML,/Use item · sealed/);
    assert.throws(()=>game.click('mode','use'));
    game.run("state.phase='failure';render();");
    assert.match(game.panel.innerHTML,/Not cleared/);
    game.click('retry');assert.equal(game.run('state.directive'),'sealed');
    game.click('abort');assert.equal(game.checkpoint().suspended,undefined);
    assert.deepEqual(game.checkpoint().directiveClears[id],['surge']);
    game.click('menu','archive');game.change('archive-mission',id);
    assert.match(game.panel.innerHTML,/Unstable Grid/);assert.match(game.panel.innerHTML,/Sealed Supply Kits/);
    assert.equal(game.run("readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile})).directiveClears['field-supply-standard'][0]"),'surge');
    for(const mutation of ["profile.directiveClears['field-supply-standard']=['surge','surge']","profile.runHistory['field-supply-standard'][0].directiveReward=20","profile.runHistory['field-supply-standard'][1].directive='sealed'"]){
      assert.throws(()=>game.run("(()=>{const orig=E.copy(profile);try{"+mutation+";readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile}));}finally{profile=orig;}})()"),/Invalid save data/);
    }
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' Glassline briefing, objective markers, exact checkpoint, sequential victory and earned cosmetic',()=>{
    const p=E.newProfile();
    p.clears=Object.fromEntries(Object.keys(E.episodes).filter(id=>!E.episodes[id].recovery&&!E.episodes[id].expedition&&!E.episodes[id].aftermath).map(id=>[id,1]));
    p.annexAftermath='command';p.clears.ordertrace=1;
    for(const id of [...E.recoveryEpisodes,...E.deepworksEpisodes])p.clears[id]=1;
    let game=openGame(file,new Map([[saveKey,JSON.stringify(p)]]));
    assert.match(game.panel.innerHTML,/Glassline Circuit/);
    game.click('glassline-open','glasslinecache');
    assert.match(game.panel.innerHTML,/Keyline Recovery/);
    assert.match(game.panel.innerHTML,/Clear Keyline Recovery/);
    game.click('deploy');
    assert.match(game.panel.innerHTML,/Terminal keys 0\/2/);
    assert.match(game.panel.innerHTML,/objective-locked/);
    game.run("state.index=state.order.indexOf('rook');Object.assign(E.active(state),{x:2,y:1});E.interact(state,3,1);render();");
    assert.match(game.panel.innerHTML,/Terminal keys 1\/2/);
    game=openGame(file,game.storage);game.click('resume-battle');
    assert.match(game.panel.innerHTML,/Terminal keys 1\/2/);
    game.run("state.index=state.order.indexOf('rook');state.turn.acted=false;Object.assign(E.active(state),{x:6,y:5});E.interact(state,7,5);state.turn.acted=false;Object.assign(E.active(state),{x:8,y:2});E.interact(state,9,2);render();");
    assert.match(game.panel.innerHTML,/Extract by end of round/);
    const deadline=game.checkpoint().suspended.battle.lockdownDeadline;
    game=openGame(file,game.storage);game.click('resume-battle');
    assert.equal(game.checkpoint().suspended.battle.lockdownDeadline,deadline);
    game.run("state.index=state.order.indexOf('rook');Object.assign(E.active(state),{x:1,y:1});E.finishTurn(state);render();");
    assert.equal(game.checkpoint().clears.glasslinecache,1);
    game.click('next');game.click('deploy');
    assert.match(game.panel.innerHTML,/Consecutive round-end holds 0\//);
    assert.match(game.panel.innerHTML,/control-zone/);
    game.run(`for(const u of state.units.filter(u=>u.side==='enemy'))u.hp=0;
      Object.assign(state.units.find(u=>u.id==='rook'),{x:4,y:1});
      Object.assign(state.units.find(u=>u.id==='iven'),{x:6,y:5});
      state.index=state.order.length-1;E.finishTurn(state);render();`);
    assert.match(game.panel.innerHTML,/Consecutive round-end holds 1\//);
    assert.match(game.panel.innerHTML,/zone-held/);
    game=openGame(file,game.storage);game.click('resume-battle');
    assert.equal(game.checkpoint().suspended.battle.controlHeld,1);
    game.run("for(let i=0;i<25&&state.phase==='battle';i++)E.finishTurn(state);render();");
    assert.equal(game.checkpoint().clears.glasslinewatch,1);
    game.click('next');game.click('deploy');
    assert.match(game.panel.innerHTML,/exits locked/);
    game.run("state.units.find(u=>u.id==='aperture-warden').hp=0;state.index=state.order.indexOf('rook');Object.assign(E.active(state),{x:1,y:1});E.finishTurn(state);render();");
    assert.match(game.panel.innerHTML,/Squad evacuated 1\//);
    const evacStart=game.checkpoint().suspended.battle.evacStart;
    game=openGame(file,game.storage);game.click('resume-battle');
    assert.equal(game.checkpoint().suspended.battle.evacStart,evacStart);
    game.run(`for(const u of state.units.filter(u=>u.side==='ally'&&!u.extracted)){
      state.index=state.order.indexOf(u.id);state.turn={moved:false,acted:false,reposition:false};
      Object.assign(u,{x:1,y:2});E.finishTurn(state);
    }render();`);
    assert.equal(game.checkpoint().clears.glasslineexit,1);
    assert.match(game.panel.innerHTML,/Glassline Fieldcoat unlocked/);
    assert.ok(game.checkpoint().cosmeticsOwned.includes('glasslinecoat'));
    game.click('results-home');assert.match(game.panel.innerHTML,/Circuit complete/);
    game.click('menu','archive');game.change('archive-mission','glasslinewatch');
    assert.match(game.panel.innerHTML,/Consecutive hold rounds/);
    assert.equal(game.run("readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile})).clears.glasslineexit"),1);
    assert.throws(()=>game.run("(()=>{const orig=E.copy(profile);try{delete profile.clears.glasslinewatch;readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile}));}finally{profile=orig;}})()"),/Invalid save data/);
    for(const mutation of ["profile.runHistory.glasslinecache[0].summary.keysCollected=1","profile.runHistory.glasslinewatch[0].summary.controlHeld=99","profile.runHistory.glasslineexit[0].summary.squadBoarded=0"]){
      assert.throws(()=>game.run("(()=>{const orig=E.copy(profile);try{"+mutation+";readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile}));}finally{profile=orig;}})()"),/Invalid save data/);
    }
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' registers, suspends, resumes, advances and abandons a Gauntlet, with backup validation',()=>{
    const p=E.newProfile();
    p.clears={rescue:1,siege:1,blackout:1};
    p.records=Object.fromEntries(E.gauntlets.supplyline.legs.map(leg=>[leg.operation,{rounds:10,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0}]));
    let game=openGame(file,new Map([[saveKey,JSON.stringify(E.updateRoster(p))]]));
    assert.match(game.panel.innerHTML,/Field Command Gauntlets/);
    game.click('menu','gauntlets');
    assert.match(game.panel.innerHTML,/Supplyline Traverse/);
    assert.match(game.panel.innerHTML,/Relay Crossing/);
    game.click('gauntlet-start','supplyline');
    assert.equal(game.checkpoint().gauntletRun.team.length,4);
    game.click('gauntlet-squad');game.click('menu','gauntlets');
    game.click('gauntlet-deploy');
    assert.match(game.panel.innerHTML,/Supplyline Traverse · Leg 1\/3/);
    assert.match(game.panel.innerHTML,/6 shared uses left/);
    assert.equal(game.checkpoint().suspended.battle.gauntlet.leg,0);
    game.click('suspend-battle');
    game=openGame(file,game.storage);game.click('resume-battle');
    assert.match(game.panel.innerHTML,/6 shared uses left/);
    game.run("state.units.find(u=>u.id==='rook').hp-=7;state.suppliesUsed=2;state.phase='victory';render()");
    assert.match(game.panel.innerHTML,/Leg cleared · 4 shared uses remain/);
    game.click('prep');
    assert.match(game.panel.innerHTML,/Injury carryover/);
    assert.match(game.panel.innerHTML,/2 HP deficit next deployment/);
    assert.equal(game.run("readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile})).gauntletRun.legs.length"),1);
    assert.throws(()=>game.run("(()=>{const bad=E.copy(profile);bad.gauntletRun.legs[0].supplies=99;return readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile:bad}));})()"),/Invalid save data/);
    game.click('gauntlet-deploy');
    assert.match(game.panel.innerHTML,/Supplyline Traverse · Leg 2\/3/);
    assert.equal(game.run("state.units.find(u=>u.id==='rook').maxHP-state.units.find(u=>u.id==='rook').hp"),2);
    game.run("state.index=state.order.indexOf('rook');E.active(state).items=['Medkit'];state.turn.acted=false;state.suppliesUsed=4;render()");
    assert.match(game.panel.innerHTML,/Use item · budget exhausted/);
    game.click('abort');
    assert.equal(game.checkpoint().gauntletRun,undefined);
    assert.equal(game.checkpoint().suspended,undefined);
    game.click('gauntlet-start','supplyline');
    game.click('gauntlet-ask');game.click('gauntlet-cancel');
    assert.ok(game.checkpoint().gauntletRun);
    game.click('gauntlet-deploy');game.click('suspend-battle');
    game=openGame(file,game.storage);game.click('ask-discard');
    assert.match(game.panel.innerHTML,/Abandoning ends the registered tour/);
    game.click('confirm-discard');
    assert.equal(game.checkpoint().gauntletRun,undefined);
    assert.equal(game.checkpoint().suspended,undefined);
    game.click('menu','gauntlets');game.click('gauntlet-start','supplyline');
    for(let leg=0;leg<3;leg++){
      game.click('gauntlet-deploy');game.run("state.phase='victory';render()");
      if(leg===2)assert.match(game.panel.innerHTML,/Tour complete · First tour reward \+70 Credits and 25 Style Tokens/);
      game.click('prep');
    }
    assert.equal(game.checkpoint().gauntletRecords.supplyline.clears,1);
    assert.match(game.panel.innerHTML,/Clears 1 · Best/);
    assert.equal(game.run("readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile})).gauntletRecords.supplyline.clears"),1);
    game.click('menu','archive');
    game.run("archiveMission='field-relay-standard';render()");
    assert.match(game.panel.innerHTML,/Supplyline Traverse · Leg 3 · completed/);
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' selects, forecasts, confirms and resumes squad links; records both maneuvers and rejects malformed backup history',()=>{
    const p=E.newProfile();
    p.clears={rescue:1,siege:1};p.bonds={'iven|rook':3,'nera|rook':3};
    let game=openGame(file,new Map([[saveKey,JSON.stringify(E.updateRoster(p))]]));
    game.click('menu','campaign');game.click('episode','rescue');
    assert.match(game.panel.innerHTML,/Squad links · <strong>2 \/ 2/);
    game.click('deploy');
    game.run("state.index=state.order.indexOf('rook');state.turn={moved:false,acted:false,reposition:false};Object.assign(E.active(state),{x:4,y:2});Object.assign(state.units.find(u=>u.id==='iven'),{x:4,y:3});resetControls();render()");
    assert.match(game.panel.innerHTML,/Squad link maneuvers/);
    game.click('mode','link-exchange');game.click('tile','4,3');
    assert.match(game.panel.innerHTML,/Cover Exchange · Iven/);
    assert.match(game.panel.innerHTML,/retains their normal activation/);
    game.click('commit');
    assert.equal(game.checkpoint().suspended.battle.links.used[0].outcome,'exchanged');
    assert.equal(game.run('E.active(state).y'),3);
    assert.equal(game.run('state.turn.moved&&state.turn.acted'),true);
    game.click('suspend-battle');
    game=openGame(file,game.storage);game.click('resume-battle');
    assert.match(game.panel.innerHTML,/1 \/ 2/);
    assert.match(game.panel.innerHTML,/Link issued this round/);
    assert.equal(game.run('E.active(state).y'),3);
    game.run("state.round=2;state.index=state.order.indexOf('rook');state.turn={moved:false,acted:false,reposition:false};Object.assign(E.active(state),{x:4,y:2});Object.assign(state.units.find(u=>u.id==='iven'),{x:4,y:3});Object.assign(state.units.find(u=>u.id==='nera'),{x:1,y:2,counter:true});Object.assign(state.units.find(u=>u.id==='watch'),{x:3,y:2,hp:100,maxHP:100,counter:false});resetControls();render()");
    game.click('mode','link-assault');game.click('tile','3,2');
    assert.match(game.panel.innerHTML,/Linked assault forecast/);
    assert.match(game.panel.innerHTML,/Opening basic attack/);
    assert.match(game.panel.innerHTML,/Confirm with Nera/);
    assert.doesNotMatch(game.panel.innerHTML,/Confirm with Iven/);
    game.click('suspend-battle');game=openGame(file,game.storage);game.click('resume-battle');
    assert.match(game.panel.innerHTML,/Confirm with Nera/);
    game.run('Math.random=()=>0');
    game.click('confirm-link-assault','nera');
    assert.equal(game.checkpoint().suspended.battle.links.used[1].outcome,'followup-hit');
    assert.match(game.panel.innerHTML,/All links spent/);
    assert.equal(game.run("state.units.find(u=>u.id==='nera').counter"),false);
    game.run("state.phase='victory';render()");
    assert.match(game.panel.innerHTML,/Squad link maneuvers/);
    const latest=game.checkpoint().runHistory.rescue[0];
    assert.deepEqual(latest.links.map(l=>l.id),['exchange','assault']);
    assert.equal(latest.summary.linksUsed,2);
    game.click('results-home');game.click('menu','archive');
    assert.match(game.panel.innerHTML,/Positions exchanged/);
    assert.match(game.panel.innerHTML,/Follow-up hit/);
    assert.equal(game.run("readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile})).runHistory.rescue[0].links.length"),2);
    for(const mutation of ["bad.runHistory.rescue[0].links[1].actor='iven'","bad.runHistory.rescue[0].links[1].target='not-real'","bad.runHistory.rescue[0].summary.linksUsed=1"]){
      assert.throws(()=>game.run("(()=>{const bad=E.copy(profile);"+mutation+";return readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile:bad}));})()"),/Invalid save data/);
    }
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' displays Reserve Activation timing, resumes exact initiative, and validates portable archive history',()=>{
    const p=E.newProfile();p.clears={rescue:1,siege:1};p.credits=1000;
    E.placeFacility(p,'command',0);E.upgradeFacility(p,'command');
    let game=openGame(file,new Map([[saveKey,JSON.stringify(E.updateRoster(p))]]));
    game.click('menu','campaign');game.click('episode','rescue');
    assert.match(game.panel.innerHTML,/Reserve Activations · 2 per deployment/);
    game.click('deploy');
    assert.match(game.panel.innerHTML,/aria-label="Reserve Activation"/);
    const actor=game.run('E.active(state).id'),name=game.run('E.active(state).name');
    const after=game.run("E.reserveTargets(state).find(u=>u.side==='enemy').id");
    const afterName=game.run("state.units.find(u=>u.id==='"+after+"').name");
    assert.match(game.panel.innerHTML,/Choose a later activation/);
    assert.ok(game.panel.innerHTML.includes('Hold until after '+afterName));
    assert.match(game.panel.innerHTML,/\(hostile\)/);
    game.click('reserve-activation',after);
    const checkpoint=game.checkpoint().suspended.battle;
    assert.deepEqual(checkpoint.reserve.used,[{round:1,actor,after}]);
    assert.match(game.panel.innerHTML,/initiative-reserved/);
    assert.match(game.panel.innerHTML,/Reserve Activation used this round/);
    assert.match(game.panel.innerHTML,new RegExp(name+' reserved until after '+afterName));
    assert.ok(E.validTacticalState(checkpoint));
    game.click('suspend-battle');game=openGame(file,game.storage);game.click('resume-battle');
    assert.deepEqual(game.checkpoint().suspended.battle.order,checkpoint.order);
    assert.deepEqual(game.checkpoint().suspended.battle.reserve,checkpoint.reserve);
    assert.match(game.panel.innerHTML,/initiative-reserved/);
    assert.throws(()=>game.click('reserve-activation',after));
    game.run("Math.random=()=>0.99");
    // Play the intervening ally activations and allow the real enemy timer
    // to execute the selected enemy's turn.
    for(let i=0;i<8&&game.run('E.active(state).id')!==actor;i++){
      if(game.run("E.active(state).side")==='ally'){
        game.click('guard');game.click('end');
      }
      game.drainEnemyTurns();
    }
    assert.equal(game.run('E.active(state).id'),actor);
    assert.deepEqual(game.checkpoint().suspended.battle.turn,{moved:false,acted:false,reposition:false});
    assert.equal(game.checkpoint().suspended.battle.round,1);
    game.click('guard');game.click('end');
    // Finish round one without manufacturing extra activations.
    game.run("while(state.phase==='battle'&&state.round===1){if(E.active(state).side==='enemy')E.enemyTurn(state,()=>0.99);else E.finishTurn(state);}resetControls();render()");
    assert.equal(game.run('state.round'),2);
    const nextAfter=game.run('E.reserveTargets(state).at(-1).id');
    game.click('reserve-activation',nextAfter);
    assert.equal(game.checkpoint().suspended.battle.reserve.used.length,2);
    assert.match(game.panel.innerHTML,/All Reserve Activations spent/);
    // Exercise the normal victory/result/archive handlers; a separate
    // legal-action mission test qualifies a full combat victory.
    game.run("state.phase='victory';render()");
    assert.match(game.panel.innerHTML,/Reserve Activations used/);
    assert.match(game.panel.innerHTML,/holds until after/);
    const run=game.checkpoint().runHistory.rescue[0];assert.equal(run.summary.reservesUsed,2);
    game.click('results-home');game.click('menu','archive');
    assert.match(game.panel.innerHTML,/Reserve Activations/);
    assert.ok(game.panel.innerHTML.includes(name+' holds until after '+afterName));
    assert.equal(game.run("readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile})).runHistory.rescue[0].reserves.length"),2);
    for(const mutation of ["bad.runHistory.rescue[0].reserves[0].after='not-real'","bad.runHistory.rescue[0].summary.reservesUsed=1","bad.runHistory.rescue[0].reserves[1].round=1"]){
      assert.throws(()=>game.run("(()=>{const bad=E.copy(profile);"+mutation+";return readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile:bad}));})()"),/Invalid save data/);
    }
  });
}

for (const file of ['Play-Silver-City.html','web/silver-city/play/index.html']) {
  test(file+' position planner compares legal moves without spending movement or action and resets preview on reload',()=>{
    let game=openGame(file);
    game.click('continue-campaign');game.click('deploy');
    const initial=game.checkpoint().suspended.battle;
    assert.doesNotMatch(game.panel.innerHTML,/aria-label="Tactical Position Planner"/);
    game.click('position-planner');
    assert.match(game.panel.innerHTML,/aria-label="Tactical Position Planner"/);
    assert.match(game.panel.innerHTML,/Preview only/);
    const dest=game.run('E.reachable(state,E.active(state))[0]');
    const key=dest.x+','+dest.y;
    game.click('tile',key);
    assert.match(game.panel.innerHTML,/Proposed · 1 step/);
    assert.match(game.panel.innerHTML,/Incoming estimates/);
    assert.match(game.panel.innerHTML,/Available attacks/);
    assert.deepEqual(game.checkpoint().suspended.battle,initial);
    game.click('view');
    assert.match(game.panel.innerHTML,/Proposed · 1 step/);
    game.click('cancel-move');
    assert.doesNotMatch(game.panel.innerHTML,/Proposed ·/);
    game.click('tile',key);game.click('confirm-move');
    assert.equal(game.checkpoint().suspended.battle.turn.moved,true);
    assert.equal(game.run('E.active(state).x+","+E.active(state).y'),key);
    assert.doesNotMatch(game.panel.innerHTML,/Proposed ·/);
    game.click('position-planner');
    assert.doesNotMatch(game.panel.innerHTML,/aria-label="Tactical Position Planner"/);
    game=openGame(file,game.storage);game.click('resume-battle');
    assert.doesNotMatch(game.panel.innerHTML,/aria-label="Tactical Position Planner"/);
    game.click('position-planner');
    assert.match(game.panel.innerHTML,/Position planner/);
    assert.equal(game.run('E.active(state).x+","+E.active(state).y'),key);
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' offers alternate patrol formation recon, exclusive directive selection, suspension, retry and archive',()=>{
    const p=E.newProfile(),id='field-supply-standard';
    p.clears={rescue:1};p.records={[id]:{rounds:10,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0}};
    let game=openGame(file,new Map([[saveKey,JSON.stringify(p)]]));
    game.click('menu','operations');
    assert.match(game.panel.innerHTML,/Patrol formations/);
    game.change('field-patrol','crossed');
    assert.match(game.panel.innerHTML,/Crossed Patrol · Standard replay rewards/);
    assert.match(game.panel.innerHTML,/class="patrol-map"/);
    assert.match(game.panel.innerHTML,/Depot Guard · Sword · 14 HP · Start 8,4 · Vanguard/);
    assert.throws(()=>game.click('operation-deploy','field-supply-recruit'));
    game.change('field-directive','surge');
    assert.equal(game.run('fieldPatrol'),'');
    game.change('field-patrol','staggered');
    assert.equal(game.run('fieldDirective'),'');
    game.click('operation-deploy',id);
    assert.equal(game.checkpoint().suspended.battle.patrol,'staggered');
    assert.equal(game.checkpoint().suspended.battle.enemyAI,2);
    assert.match(game.panel.innerHTML,/Staggered Watch/);
    const starts=game.run("JSON.stringify(state.units.filter(u=>u.side==='enemy').map(u=>[u.id,u.x,u.y]))");
    game=openGame(file,game.storage);
    assert.match(game.panel.innerHTML,/Patrol formation · Staggered Watch/);
    game.click('resume-battle');
    assert.equal(game.run("JSON.stringify(state.units.filter(u=>u.side==='enemy').map(u=>[u.id,u.x,u.y]))"),starts);
    game.run("inspected='depot-lookout';render();");
    assert.match(game.panel.innerHTML,/enemy-role-note/);
    assert.match(game.panel.innerHTML,/Ranged Watch/);
    game.run("state.phase='failure';render();");
    assert.match(game.panel.innerHTML,/Patrol formation · Staggered Watch/);
    game.click('retry');
    assert.equal(game.run('state.patrol'),'staggered');
    const before=game.run('profile.styleTokens');
    game.run("state.phase='victory';render();");
    assert.match(game.panel.innerHTML,/Cleared · Standard replay rewards/);
    assert.equal(game.checkpoint().styleTokens,before);
    assert.equal(game.checkpoint().runHistory[id][0].patrol,'staggered');
    assert.equal(game.checkpoint().runHistory[id][1].won,false);
    game.click('prep');
    game.click('menu','archive');game.change('archive-mission',id);
    assert.match(game.panel.innerHTML,/Patrol formation · Staggered Watch/);
    assert.match(game.panel.innerHTML,/Coordinated · Agent/);
    assert.equal(game.run("readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile})).runHistory['field-supply-standard'][0].patrol"),'staggered');
    for(const mutation of [
      "profile.runHistory['field-supply-standard'][0].enemyAI=7",
      "profile.runHistory['field-supply-standard'][0].patrol='unknown'",
      "delete profile.runHistory['field-supply-standard'][0].enemyAI",
      "profile.runHistory['field-supply-standard'][0].firstClear=true"
    ])assert.throws(()=>game.run("(()=>{const orig=E.copy(profile);try{"+mutation+";readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile}));}finally{profile=orig;}})()"),/Invalid save data/);
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' shows specialist abilities, Recruit lock, exact cooldown, medic role and preserved backup',()=>{
    const p=E.newProfile(),id='field-supply-standard';
    p.clears={rescue:1};
    const record={rounds:10,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0};
    p.records={[id]:record,'field-supply-recruit':record};
    let game=openGame(file,new Map([[saveKey,JSON.stringify(p)]]));
    game.click('menu','operations');game.change('field-patrol','specialists');
    assert.match(game.panel.innerHTML,/Specialist Patrol/);
    assert.match(game.panel.innerHTML,/Breach Strike/);assert.match(game.panel.innerHTML,/Suppressor Bolt/);
    assert.match(game.panel.innerHTML,/Unavailable · Agent, Veteran or Commander only/);
    assert.throws(()=>game.click('operation-deploy','field-supply-recruit'));
    game.change('field-directive','sealed');assert.equal(game.run('fieldPatrol'),'');
    game.change('field-patrol','support');assert.equal(game.run('fieldDirective'),'');
    assert.match(game.panel.innerHTML,/Support Detail/);
    assert.match(game.panel.innerHTML,/Field Stabilizer/);
    assert.match(game.panel.innerHTML,/Range 1–2 · Cooldown · 3 subsequent activations/);
    game.click('operation-deploy',id);
    assert.equal(game.checkpoint().suspended.battle.patrol,'support');
    game.run("inspected='depot-lookout';render();");
    assert.match(game.panel.innerHTML,/Field Medic/);assert.match(game.panel.innerHTML,/Field Stabilizer/);
    assert.match(game.panel.innerHTML,/Ready \(if in reach\)/);
    game.run("(()=>{const unit=state.units.find(u=>u.id==='depot-lookout');unit.activations=1;unit.cooldowns['Field Stabilizer']=4;render()})()");
    assert.match(game.panel.innerHTML,/Ready in 3 activations/);
    // A confirmed checkpoint retains the specialist identity and its exact cooldown.
    game.click('suspend-battle');
    assert.equal(game.checkpoint().suspended.battle.units.find(u=>u.id==='depot-lookout').cooldowns['Field Stabilizer'],4);
    game=openGame(file,game.storage);
    assert.match(game.panel.innerHTML,/Patrol formation · Support Detail/);
    game.click('resume-battle');game.run("inspected='depot-lookout';render()");
    assert.match(game.panel.innerHTML,/Ready in 3 activations/);
    game.run("state.phase='failure';render();");
    game.click('retry');assert.equal(game.run('state.patrol'),'support');
    assert.equal(game.run("E.ready(state.units.find(u=>u.id==='depot-lookout'),'Field Stabilizer')"),0);
    game.run("state.phase='victory';render()");
    assert.equal(game.checkpoint().runHistory[id][0].patrol,'support');
    assert.equal(game.checkpoint().runHistory[id][0].firstClear,false);
    game.click('prep');game.click('menu','archive');game.change('archive-mission',id);
    assert.match(game.panel.innerHTML,/Patrol formation · Support Detail/);
    assert.equal(game.run("readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile})).runHistory['field-supply-standard'][0].patrol"),'support');
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' Grid Control deployment recon, accessible tiles, explicit commit, reload, results, archive and backup',()=>{
    const p=E.newProfile(),id='field-sweep-standard';
    p.clears={rescue:1};p.records={[id]:{rounds:12,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0}};
    let game=openGame(file,new Map([[saveKey,JSON.stringify(p)]]));
    game.click('menu','operations');game.change('field-directive','gridcontrol');
    assert.match(game.panel.innerHTML,/Grid control recon/);
    assert.match(game.panel.innerHTML,/Grounding Station/);assert.match(game.panel.innerHTML,/Phase Switch/);
    assert.throws(()=>game.click('operation-deploy','field-sweep-recruit'));
    game.click('operation-deploy',id);
    assert.match(game.panel.innerHTML,/2\/2 controls remaining/);
    assert.match(game.panel.innerHTML,/Current round: 3,3/);
    assert.match(game.panel.innerHTML,/Next round: 4,2/);
    assert.match(game.panel.innerHTML,/grid-control-tile/);
    assert.match(game.panel.innerHTML,/aria-label="[^"]*Grounding Station · Ready[^"]*3,1/);
    game.run("state.index=state.order.indexOf('rook');Object.assign(E.active(state),{x:2,y:1});state.turn={moved:false,acted:false,reposition:false};render();");
    game.click('mode','interact');game.click('tile','3,1');
    assert.match(game.panel.innerHTML,/Costs this action/);
    assert.match(game.panel.innerHTML,/No marked tiles until round 3/);
    assert.equal(game.checkpoint().suspended.battle.gridControlsUsed.length,0);
    game.click('commit');
    assert.match(game.panel.innerHTML,/Grounded through round 2/);
    assert.match(game.panel.innerHTML,/1\/2 controls remaining/);
    let checkpoint=game.checkpoint();
    assert.equal(checkpoint.suspended.battle.gridControlsUsed[0].actor,'rook');
    assert.equal(checkpoint.suspended.battle.turn.acted,true);
    game=openGame(file,game.storage);game.click('resume-battle');
    assert.match(game.panel.innerHTML,/Grounded through round 2/);
    assert.equal(game.run('E.gridHazards(state).length'),0);
    assert.match(game.panel.innerHTML,/Grounding Station · Spent/);
    game.run("state.phase='victory';render();");
    assert.match(game.panel.innerHTML,/First clearance · \+20 Style Tokens/);
    assert.match(game.panel.innerHTML,/Grid control · 1\/2 used/);
    assert.match(game.panel.innerHTML,/Round 1 · Grounding Station · Rook/);
    assert.deepEqual(game.checkpoint().directiveClears[id],['gridcontrol']);
    assert.equal(game.checkpoint().runHistory[id][0].summary.gridControlsUsed,1);
    game.click('prep');game.change('field-directive','gridcontrol');game.click('operation-deploy',id);
    assert.match(game.panel.innerHTML,/2\/2 controls remaining/);
    game.run("state.phase='failure';render();");
    assert.match(game.panel.innerHTML,/Not cleared · no directive reward/);
    game.click('retry');assert.equal(game.checkpoint().suspended.battle.gridControlsUsed.length,0);
    game.click('abort');game.click('menu','archive');game.change('archive-mission',id);
    assert.match(game.panel.innerHTML,/Grid control · 1\/2 used/);
    assert.match(game.panel.innerHTML,/Round 1 · Grounding Station · Rook/);
    assert.equal(game.run("readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile})).runHistory['field-sweep-standard'].some(r=>r.summary.gridControlsUsed===1)"),true);
    for(const mutation of [
      "delete profile.runHistory['field-sweep-standard'][1].gridControlsUsed",
      "profile.runHistory['field-sweep-standard'][1].gridControlsUsed[0].actor='bay-guard'",
      "profile.runHistory['field-sweep-standard'][1].summary.gridControlsUsed=2"
    ])assert.throws(()=>game.run("(()=>{const orig=E.copy(profile);try{"+mutation+";readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile}));}finally{profile=orig;}})()"),/Invalid save data/);
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' Phase Switch previews affected hostiles and redirects without immediate damage, locks other control for round',()=>{
    const p=E.newProfile(),id='field-sweep-standard';
    p.clears={rescue:1};p.records={[id]:{rounds:12,standing:4,deployed:4,suppliesUsed:0,crewExtracted:0,squadBoarded:0}};
    let game=openGame(file,new Map([[saveKey,JSON.stringify(p)]]));
    game.click('menu','operations');game.change('field-directive','gridcontrol');game.click('operation-deploy',id);
    game.run("state.index=state.order.indexOf('rook');Object.assign(E.active(state),{x:8,y:6});Object.assign(state.units.find(u=>u.id==='bay-guard'),{x:4,y:2});state.turn={moved:false,acted:false,reposition:false};render();");
    game.click('mode','interact');game.click('tile','8,6');
    const hp=game.run("state.units.find(u=>u.id==='bay-guard').hp");
    assert.match(game.panel.innerHTML,/New marked tiles: 4,2 \/ 4,3 \/ 7,5 \/ 8,5/);
    assert.match(game.panel.innerHTML,/Currently on the new marked tiles: Bay Guard/);
    assert.equal(game.checkpoint().suspended.battle.gridControlsUsed.length,0);
    game.click('commit');
    assert.match(game.panel.innerHTML,/Phase switched for this round/);
    assert.match(game.panel.innerHTML,/Control already used this round/);
    assert.match(game.panel.innerHTML,/Current round: 4,2 · 4,3 · 7,5 · 8,5/);
    assert.equal(game.run("state.units.find(u=>u.id==='bay-guard').hp"),hp);
    game=openGame(file,game.storage);game.click('resume-battle');
    assert.match(game.panel.innerHTML,/Phase switched for this round/);
    assert.equal(game.run("E.gridHazards(state).join(' ')"),'4,2 4,3 7,5 8,5');
    assert.equal(game.checkpoint().suspended.battle.gridControlsUsed[0].id,'phase');
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' distinguishes coordinated deployments from legacy adaptive checkpoints and restores exact AI marker',()=>{
    const p=E.newProfile();p.clears={rescue:1};
    const id='field-supply-standard',storage=new Map([[saveKey,JSON.stringify(p)]]);
    let game=openGame(file,storage);game.click('menu','operations');
    assert.match(game.panel.innerHTML,/Coordinated · Agent/);
    assert.match(game.panel.innerHTML,/Coordinated · Veteran/);
    assert.match(game.panel.innerHTML,/Coordinated · Commander/);
    assert.match(game.panel.innerHTML,/Classic enemies/);
    game.click('operation-deploy',id);
    const saved=game.checkpoint();assert.equal(saved.suspended.battle.enemyAI,2);
    game=openGame(file,storage);assert.match(game.panel.innerHTML,/Coordinated · Agent/);
    game.click('resume-battle');
    game.run("inspected='depot-lookout';render();");
    assert.match(game.panel.innerHTML,/Maintains room and firing space/);
    assert.match(game.panel.innerHTML,/Behavior is a tendency, not a guaranteed action/);
    // Resume a synthetic version-1 checkpoint, retaining its exact prior generation.
    const legacy=E.copy(saved);legacy.suspended.battle.enemyAI=1;
    const oldStore=new Map([[saveKey,JSON.stringify(legacy)]]);
    let old=openGame(file,oldStore);assert.match(old.panel.innerHTML,/Adaptive enemies/);
    old.click('resume-battle');assert.equal(old.run('state.enemyAI'),1);
    old.run("inspected='depot-lookout';render();");
    assert.match(old.panel.innerHTML,/Ranged Watch/);assert.doesNotMatch(old.panel.innerHTML,/Behavior is a tendency/);
    old.run("state.phase='failure';render();");old.click('retry');assert.equal(old.run('state.enemyAI'),2);
    assert.equal(old.checkpoint().runHistory[id][0].enemyAI,1);
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' after-action measured results, exact resume, comparable archive, legacy outcome and backup validation',()=>{
    let game=openGame(file);game.click('continue-campaign');game.click('deploy');
    game.run("state.index=state.order.indexOf('rook');state.turn={moved:false,acted:false,reposition:false};Object.assign(E.active(state),{x:4,y:2});Object.assign(state.units.find(u=>u.id==='watch'),{x:3,y:2,hp:1});E.attack(state,state.units.find(u=>u.id==='watch'),'',()=>0);render()");
    const checkpoint=game.checkpoint().suspended.battle.combatTelemetry;
    assert.equal(checkpoint.recruits.rook.damageDealt,1);assert.equal(checkpoint.recruits.rook.hits,1);
    game=openGame(file,game.storage);game.click('resume-battle');
    assert.deepEqual(game.checkpoint().suspended.battle.combatTelemetry,checkpoint);
    game.run("state.phase='victory';render()");
    assert.match(game.panel.innerHTML,/Tactical performance/);assert.match(game.panel.innerHTML,/Recruit combat performance/);
    assert.match(game.panel.innerHTML,/Movement and support breakdown/);
    const measured=game.checkpoint().runHistory.rescue[0];assert.equal(measured.combat.recruits.rook.damageDealt,1);
    game.click('results-home');
    game.run("const older=E.copy(profile.runHistory.rescue[0]);delete older.combat;delete older.journalSequence;older.difficulty='veteran';profile.runHistory.rescue.push(older);save();render()");
    game.click('menu','archive');
    assert.match(game.panel.innerHTML,/After-action analysis/);assert.match(game.panel.innerHTML,/Comparable recent outcomes/);
    assert.match(game.panel.innerHTML,/Measured squad totals/);assert.match(game.panel.innerHTML,/Fastest retained clear/);
    assert.match(game.panel.innerHTML,/Detailed combat telemetry was not recorded/);
    game.change('archive-context','1');assert.match(game.panel.innerHTML,/No detailed combat measurements in this comparison group yet/);
    game.change('archive-context','0');assert.match(game.panel.innerHTML,/Measured squad totals/);
    assert.equal(game.run("readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile})).runHistory.rescue[0].combat.recruits.rook.damageDealt"),1);
    assert.throws(()=>game.run("(()=>{const p=E.copy(profile);p.runHistory.rescue[0].combat.recruits.rook.hits=999;return readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile:p}));})()"),/Invalid save data/);
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' journal navigation, spoiler-safe dossier, search and exact archive linkage',()=>{
    let game=openGame(file);game.click('menu','journal');
    assert.match(game.panel.innerHTML,/Campaign Journal/);
    assert.match(game.panel.innerHTML,/Finish a field attempt to start your journal/);
    game.click('journal-section','dossiers');
    assert.match(game.panel.innerHTML,/Lower Section Rescue/);
    assert.doesNotMatch(game.panel.innerHTML,/North Control Annex|Last Aperture|Freight Yard Ambush/);
    game.click('journal-dossier','rescue');
    assert.match(game.panel.innerHTML,/Debrief becomes available on the first clear/);
    assert.doesNotMatch(game.panel.innerHTML,/The door moved/);
    game.click('journal-section','codex');
    assert.match(game.panel.innerHTML,/Lower Section/);assert.doesNotMatch(game.panel.innerHTML,/Transit Authority|Deepworks Trials/);
    game.change('journal-query','<script>alert(1)</script>');
    assert.match(game.panel.innerHTML,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.doesNotMatch(game.panel.innerHTML,/<script>alert/);
    assert.match(game.panel.innerHTML,/No entries match these filters/);
    game.click('journal-reset');
    game.click('journal-section','dossiers');game.click('journal-dossier','rescue');
    game.click('journal-briefing','rescue');game.click('deploy');
    // Resume a real confirmed checkpoint and settle it once.
    const before=game.checkpoint();assert.equal(before.journal,undefined);
    game=openGame(file,game.storage);game.click('resume-battle');
    game.run("state.phase='victory';render()");
    assert.match(game.panel.innerHTML,/View campaign journal/);
    game.click('results-journal');
    assert.match(game.panel.innerHTML,/Attempt 1 · Campaign/);
    assert.match(game.panel.innerHTML,/First clear/);
    assert.equal(game.checkpoint().journal.total,1);
    game.click('journal-dossier','rescue');assert.match(game.panel.innerHTML,/The door moved/);
    game.click('journal-section','timeline');
    game.change('journal-outcome','failed');assert.match(game.panel.innerHTML,/No records match these filters/);
    game.click('journal-reset');
    game.click('journal-archive','rescue:1');assert.match(game.panel.innerHTML,/After-Action Archive/);
    assert.match(game.panel.innerHTML,/Journal attempt 1/);assert.equal(game.run('archiveMission'),'rescue');
    assert.equal(game.run('archiveContextIndex'),0);
    assert.equal(game.checkpoint().journal.total,1);
    game.click('menu','journal');game.click('journal-section','dossiers');
    game.click('journal-dossier','service');game.click('journal-briefing','service');game.click('deploy');
    game.run("state.phase='failure';render()");
    game.click('results-journal');
    assert.match(game.panel.innerHTML,/Attempt 2 · Campaign/);assert.match(game.panel.innerHTML,/Failed/);
    game=openGame(file,game.storage);game.click('menu','journal');
    assert.match(game.panel.innerHTML,/Attempt 2 · Campaign/);assert.match(game.panel.innerHTML,/Attempt 1 · Campaign/);
    game.change('journal-difficulty','commander');assert.match(game.panel.innerHTML,/No records match these filters/);
    game.click('journal-reset');game.change('journal-query','Service Line');
    assert.match(game.panel.innerHTML,/Attempt 2 · Campaign/);assert.doesNotMatch(game.panel.innerHTML,/Attempt 1 · Campaign/);
    assert.equal(game.run("readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile})).journal.total"),2);
    assert.throws(()=>game.run("(()=>{const p=E.copy(profile);p.journal.entries[0].n=99;return readBackup(JSON.stringify({format:'silver-city-3d-save',version:1,profile:p}));})()"),/Invalid save data/);
  });

  test(file+' journal pagination, old save migration, and suspended snapshot relationship',()=>{
    let p=E.newProfile(),s=E.start(p);s.phase='victory';p=E.settle(s);
    delete p.career;delete p.journal;delete p.runHistory.rescue[0].journalSequence;
    let game=openGame(file,new Map([[saveKey,JSON.stringify(p)]]));
    game.click('menu','journal');
    assert.match(game.panel.innerHTML,/Earlier detailed records \(not ordered\)/);
    assert.match(game.panel.innerHTML,/Older records remain in the mission archive/);
    assert.equal(game.run('profile.journal'),undefined);
    game.run("for(let i=0;i<14;i++){const s=E.start(profile,i%2?'rescue':'service');s.phase='failure';profile=E.archiveFailure(s)}save();render()");
    assert.match(game.panel.innerHTML,/Page 1 of 2/);
    assert.match(game.panel.innerHTML,/Attempt 14/);assert.doesNotMatch(game.panel.innerHTML,/Attempt 1 · Campaign/);
    game.click('journal-page','next');assert.match(game.panel.innerHTML,/Page 2 of 2/);
    assert.match(game.panel.innerHTML,/Attempt 1 · Campaign/);
    assert.match(game.panel.innerHTML,/detailed report is no longer retained/);
    game.click('journal-archive','service:1');assert.equal(game.run('archiveMission'),'service');
    game.click('menu','journal');game.click('journal-section','dossiers');
    game.click('journal-dossier','service');game.click('journal-briefing','service');game.click('deploy');
    const checkpoint=game.checkpoint();
    assert.equal(checkpoint.journal.total,14);
    assert.equal(checkpoint.suspended.battle.snapshot.journal.total,14);
    assert.equal(game.run("sameJournalCheckpoint(suspendedBattle.battle,profile)"),true);
    game=openGame(file,game.storage);game.click('resume-battle');game.click('abort');
    assert.equal(game.checkpoint().journal.total,14);
    game.click('deploy');const modified=game.checkpoint();
    modified.suspended.battle.snapshot.journal.entries[0].rounds+=1;
    const tampered=openGame(file,new Map([[saveKey,JSON.stringify(modified)]]));
    assert.equal(tampered.run('suspendedBattle'),null);
    assert.equal(tampered.run('profile.journal.total'),14);
  });
}

for (const file of ['Play-Silver-City.html','web/silver-city/play/index.html']) {
  test(file+' configures and preserves exact workshop presets, plays isolated measured simulation and reloads',()=>{
    const original=E.newProfile();
    const save=new Map([[saveKey,JSON.stringify(original)]]);
    let game=openGame(file,save);
    game.click('menu','workshop');
    assert.match(game.panel.innerHTML,/Tactical Challenge Workshop/);
    assert.match(game.panel.innerHTML,/No completed simulations yet/);
    game.change('workshop-formation','ranged');
    game.change('workshop-count','2');
    game.change('workshop-objective','survive');
    game.change('workshop-rounds','4');
    game.change('workshop-difficulty','recruit');
    game.change('workshop-supplies','kit');
    game.change('workshop-condition','wounded');
    game.change('workshop-deployment','spread');
    const expected={formation:'ranged',count:2,deployment:'spread',objective:'survive',rounds:4,supplies:'kit',condition:'wounded',difficulty:'recruit'};
    assert.match(game.panel.innerHTML,/Sim Crossbow 2/);
    game.click('workshop-store','A');
    assert.deepEqual(game.checkpoint().workshop.presets.A,expected);
    game.change('workshop-count','4');
    game.click('workshop-store','A');
    assert.match(game.panel.innerHTML,/Replace Scenario A\?/);
    game.click('workshop-cancel');
    assert.deepEqual(game.checkpoint().workshop.presets.A,expected);
    game.click('workshop-load','A');
    game.change('workshop-count','5'); // rejected by the closed catalog
    game.click('workshop-start');
    assert.equal(game.run('state.episode'),'workshop');
    assert.equal(game.run('state.workshop.count'),2);
    assert.match(game.panel.innerHTML,/Keep at least one recruit standing for 4 full rounds/);
    assert.doesNotMatch(game.panel.innerHTML,/Suspend battle/);
    assert.equal(game.checkpoint().suspended,undefined);
    // Actual simulated activations, including opposing AI, through completion.
    game.run(`while(state.phase==='battle'){
      if(E.active(state).side==='enemy')E.enemyTurn(state,()=>.5);
      else{E.guard(state);E.finishTurn(state);}
    } render();`);
    assert.match(game.panel.innerHTML,/Practice objective (complete|not met)/);
    assert.match(game.panel.innerHTML,/Recruit combat performance/);
    const result=game.checkpoint();
    assert.equal(result.workshop.total,1);assert.equal(result.workshop.recent[0].rounds,4);
    assert.deepEqual(result.workshop.recent[0].config,expected);
    const {workshop,...campaign}=result;
    assert.deepEqual(campaign,original);
    game.run('render()');assert.equal(game.checkpoint().workshop.total,1);
    game.click('workshop-exit');
    assert.match(game.panel.innerHTML,/Recent simulations/);
    game=openGame(file,game.storage);
    game.click('menu','workshop');assert.match(game.panel.innerHTML,/Recent simulations/);
    assert.deepEqual(game.checkpoint().workshop,result.workshop);
    // Version-1 backup validates the complete new optional record and rejects malformed data.
    assert.equal(game.run('E.validWorkshop(readBackup(JSON.stringify({format:"silver-city-3d-save",version:1,profile})))'),true);
    assert.throws(()=>game.run('readBackup(JSON.stringify({format:"silver-city-3d-save",version:1,profile:{...profile,workshop:{...profile.workshop,total:42}}}))'),/Invalid save data/);
    game.click('workshop-delete','A');game.click('workshop-confirm');
    assert.equal(game.checkpoint().workshop.presets.A,undefined);
    assert.equal(game.checkpoint().workshop.total,1);
  });

  test(file+' workshop restart/exit is not a campaign checkpoint or completed attempt',()=>{
    const initial=E.newProfile();
    const game=openGame(file,new Map([[saveKey,JSON.stringify(initial)]]));
    game.click('menu','workshop');
    game.click('workshop-start');
    const initialHP=game.run('state.units.find(u=>u.id==="rook").hp');
    game.run('state.units.find(u=>u.id==="rook").hp=1;render()');
    assert.deepEqual(game.checkpoint(),initial);
    game.click('workshop-retry');
    assert.equal(game.run('state.units.find(u=>u.id==="rook").hp'),initialHP);
    game.click('workshop-exit');
    assert.deepEqual(game.checkpoint(),initial);
    game.click('menu','campaign');game.click('deploy');
    assert.equal(game.checkpoint().suspended.battle.episode,'rescue');
    assert.equal(game.checkpoint().suspended.battle.workshop,undefined);
    game.click('abort');
    assert.equal(game.checkpoint().suspended,undefined);
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
 test(file+' escalation briefing, forecast, live wave status, suspended wave resume and abort',()=>{
   const p=E.newProfile();p.clears={rescue:1};
   let game=openGame(file,new Map([[saveKey,JSON.stringify(p)]]));
   assert.match(game.panel.innerHTML,/Reinforcement &amp; Escalation Operations/);
   game.click('escalation-open','escalationgate');assert.match(game.panel.innerHTML,/Reinforcement forecast/);
   assert.match(game.panel.innerHTML,/Wave 1 · Round 2/);assert.match(game.panel.innerHTML,/Reserve entry/);
   game.change('mission-difficulty','commander');assert.match(game.panel.innerHTML,/end of round 14/);
   game.click('deploy');assert.match(game.panel.innerHTML,/Arrival phase/);
   game.run(`while(state.round<2&&state.phase==='battle'){
     for(const foe of state.units.filter(u=>u.side==='enemy'))foe.hp=0;
     E.finishTurn(state);
   } render();`);
   assert.equal(game.run('state.escalationEvents.length'),2);
   assert.match(game.panel.innerHTML,/Wave 1 · 2\/2 arrived/);
   game.click('suspend-battle');const saved=game.checkpoint().suspended.battle;
   assert.equal(saved.escalationEvents.length,2);
   game=openGame(file,game.storage);game.click('resume-battle');
   assert.equal(game.run('state.escalationEvents.length'),2);assert.match(game.panel.innerHTML,/Wave 1 · 2\/2 arrived/);
   assert.equal(game.run('E.validTacticalState(state)'),true);game.click('abort');
   assert.equal(game.checkpoint().suspended,undefined);assert.equal(game.checkpoint().clears.escalationgate,undefined);
 });
 test(file+' settled escalation result, next-stage unlock, archive arrival history and backup validation',()=>{
   const p=E.newProfile();p.clears={rescue:1};
   const game=openGame(file,new Map([[saveKey,JSON.stringify(p)]]));
   game.click('escalation-open','escalationgate');game.click('deploy');
   game.run(`while(state.phase==='battle'){
      for(const u of state.units.filter(u=>u.side==='enemy'))u.hp=0;
      E.finishTurn(state);
   } render();`);
   assert.match(game.panel.innerHTML,/All concourse waves defeated/);
   assert.match(game.panel.innerHTML,/Reinforcement history/);assert.match(game.panel.innerHTML,/Prep for Signal Vault/);
   const result=game.checkpoint();assert.equal(result.clears.escalationgate,1);
   assert.equal(result.runHistory.escalationgate[0].escalationEvents.length,4);
   assert.equal(game.run('E.validCampaignProgression(readBackup(JSON.stringify({format:"silver-city-3d-save",version:1,profile})))'),true);
   assert.throws(()=>game.run('readBackup(JSON.stringify({format:"silver-city-3d-save",version:1,profile:{...profile,runHistory:{...profile.runHistory,escalationgate:[{...profile.runHistory.escalationgate[0],escalationEvents:[]}]}}}))'),/Invalid save data/);
   game.click('next');assert.match(game.panel.innerHTML,/Signal Vault/);assert.match(game.panel.innerHTML,/terminal records/);
   game.click('menu','archive');game.change('archive-mission','escalationgate');
   assert.match(game.panel.innerHTML,/Reinforcement history/);assert.match(game.panel.innerHTML,/Waves arrived/);
 });
}

for (const file of ['Play-Silver-City.html','web/silver-city/play/index.html']) {
  test(file+' Academy lesson routes, live checklist, private settlement and portable progression',()=>{
    const baseline=E.newProfile();const storage=new Map([[saveKey,JSON.stringify(baseline)]]);
    let game=openGame(file,storage);
    game.click('menu','workshop');game.click('menu','academy');
    assert.match(game.panel.innerHTML,/0 \/ 12/);assert.match(game.panel.innerHTML,/Pass the preceding lesson/);
    const locked=[...game.panel.innerHTML.matchAll(/<button[^>]*>/g)].find(([tag])=>tag.includes('data-action="academy-start"')&&tag.includes('data-value="capstone"'));
    assert.ok(locked&&locked[0].includes('disabled'));
    game.run('Math.random=()=>0.5');game.click('academy-start','cover');
    game.drainEnemyTurns();
    assert.match(game.panel.innerHTML,/Live lesson objectives/);
    assert.match(game.panel.innerHTML,/Pending · Moved to cover and guarded/);
    assert.doesNotMatch(game.panel.innerHTML,/data-action="suspend-battle"/);
    assert.equal(game.checkpoint().suspended,undefined);
    const cover=game.run('E.reachable(state,E.active(state)).find(z=>E.tile(z.x,z.y,state.episode)==="C")');
    assert.ok(cover,'cover tile reachable by opening ally');
    game.click('tile',cover.x+','+cover.y);game.click('confirm-move');game.click('guard');
    assert.match(game.panel.innerHTML,/Lesson complete/);
    assert.match(game.panel.innerHTML,/Met · Moved to cover and guarded/);
    assert.equal(game.checkpoint().academy.lessons.cover.passes,1);
    const saved=game.checkpoint(),{academy,...campaign}=saved;
    assert.deepEqual(campaign,baseline);
    game.run('render()');assert.equal(game.checkpoint().academy.lessons.cover.attempts,1);
    game.click('academy-next','actions');assert.equal(game.run('state.academy.lesson'),'actions');
    game.click('academy-retry');assert.equal(game.run('state.academy.lesson'),'actions');
    game.click('academy-exit');assert.equal(game.run('state'),null);
    assert.deepEqual(game.checkpoint(),saved);
    game=openGame(file,storage);game.click('menu','academy');
    assert.match(game.panel.innerHTML,/1 \/ 12/);assert.match(game.panel.innerHTML,/Replay lesson/);
    const roundTrip=game.run('readBackup(JSON.stringify({format:"silver-city-3d-save",version:1,profile}))');
    assert.deepEqual(JSON.parse(JSON.stringify(roundTrip.academy)),academy);
    assert.throws(()=>game.run('readBackup(JSON.stringify({format:"silver-city-3d-save",version:1,profile:{...profile,academy:{version:1,lessons:{capstone:{attempts:1,passes:1,bestRounds:1,last:{rounds:1,outcome:"complete",met:[true,true]}}}}}}))'),/Invalid save data/);
  });

  test(file+' Academy capstone offers equivalent free-form Workshop settings without overwriting scenario presets',()=>{
    const baseline=E.newProfile();
    baseline.academy={version:1,lessons:Object.fromEntries(E.academyBasicOrder.slice(0,-1).map(id=>[id,{attempts:1,passes:1,bestRounds:1,last:{rounds:1,outcome:'complete',met:E.academyLessons[id].checks.map(()=>true)}}]))};
    const p=E.saveWorkshopPreset(baseline,'A',E.workshopDefault);
    let game=openGame(file,new Map([[saveKey,JSON.stringify(p)]]));
    game.click('menu','academy');game.click('academy-start','capstone');
    // Controlled final-strike fixture; real attack and objective resolution, not direct victory assignment.
    game.run(`const finalFoe=state.units.filter(u=>u.side==='enemy').at(-1);
      for(const u of state.units.filter(u=>u.side==='enemy'&&u!==finalFoe))u.hp=0;
      Object.assign(finalFoe,{x:8,y:2,hp:1});
      const trainee=state.units.find(u=>u.id==='rook');Object.assign(trainee,{x:7,y:2});
      state.index=state.order.indexOf('rook');state.turn={moved:false,acted:false,reposition:false};
      E.attack(state,finalFoe,'',()=>0);render();`);
    assert.match(game.panel.innerHTML,/Lesson complete/);
    assert.equal(game.checkpoint().academy.lessons.capstone.passes,1);
    assert.deepEqual(game.checkpoint().workshop,p.workshop);
    game.click('academy-workshop');
    assert.match(game.panel.innerHTML,/Tactical Challenge Workshop/);
    assert.deepEqual(JSON.parse(game.run('JSON.stringify(workshopDraft)')),E.academyConfig('capstone'));
    assert.deepEqual(game.checkpoint().workshop,p.workshop);
    assert.equal(game.checkpoint().academy.lessons.capstone.attempts,1);
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  const prepared=before=>{
    const p=E.newProfile();
    p.academy={version:1,lessons:Object.fromEntries(E.academyOrder.slice(0,E.academyOrder.indexOf(before)).map(id=>[id,{attempts:1,passes:1,bestRounds:1,last:{rounds:1,outcome:'complete',met:E.academyLessons[id].checks.map(()=>true)}}]))};
    return p;
  };
  test(file+' advanced movement lesson uses styled order and move controls, then saves only Academy progress',()=>{
    const p=prepared('advance'),game=openGame(file,new Map([[saveKey,JSON.stringify(p)]]));
    game.click('menu','academy');assert.match(game.panel.innerHTML,/Advanced Command/);
    assert.match(game.panel.innerHTML,/6 \/ 12/);
    game.click('academy-start','advance');game.drainEnemyTurns();
    assert.match(game.panel.innerHTML,/Tactical orders/);assert.doesNotMatch(game.panel.innerHTML,/aria-label="Reserve Activation"/);
    const tile=()=>game.run('E.reachable(state,E.active(state))[0].x+","+E.reachable(state,E.active(state))[0].y');
    game.click('tile',tile());game.click('confirm-move');game.click('mode','order-advance');game.click('order-advance');
    assert.equal(game.run('state.phase'),'battle');assert.match(game.panel.innerHTML,/Pending · Completed additional order movement/);
    game.click('tile',tile());game.click('confirm-move');
    assert.match(game.panel.innerHTML,/Lesson complete/);assert.match(game.panel.innerHTML,/Training orders issued/);
    assert.equal(game.checkpoint().academy.lessons.advance.passes,1);
    const saved=game.checkpoint();delete saved.academy;const expected=E.copy(p);delete expected.academy;assert.deepEqual(saved,expected);
    game.click('academy-next','support');game.click('academy-exit');
    const reloaded=openGame(file,game.storage);reloaded.click('menu','academy');assert.match(reloaded.panel.innerHTML,/7 \/ 12/);
  });

  test(file+' command qualification stages, reserve control, link and certificate use isolated real actions',()=>{
    const p=prepared('commander'),game=openGame(file,new Map([[saveKey,JSON.stringify(p)]]));
    game.click('menu','academy');game.click('academy-start','commander');game.drainEnemyTurns();
    assert.match(game.panel.innerHTML,/Stage 1 \/ 4 · Command/);
    assert.doesNotMatch(game.panel.innerHTML,/aria-label="Reserve Activation"|aria-label="Squad link maneuvers"/);
    game.click('mode','order-brace');let tile=game.run('E.active(state).x+","+E.active(state).y');game.click('tile',tile);game.click('commit');
    assert.match(game.panel.innerHTML,/Stage 2 \/ 4 · Initiative/);assert.doesNotMatch(game.panel.innerHTML,/aria-label="Squad link maneuvers"/);
    game.click('end');game.drainEnemyTurns();const actor=game.run('E.active(state).id');
    const after=game.run('E.reserveTargets(state)[0].id');game.click('reserve-activation',after);
    assert.equal(game.run('state.reserve.used[0].actor'),actor);game.drainEnemyTurns();
    for(let i=0;i<12&&game.run('E.active(state).id')!==actor;i++){game.click('guard');game.click('end');game.drainEnemyTurns();}
    assert.equal(game.run('E.active(state).id'),actor);
    game.click('guard');game.click('end');game.drainEnemyTurns();assert.match(game.panel.innerHTML,/Stage 3 \/ 4 · Coordination/);
    // Choose a legal adjacent partner on the real arena grid. If needed, advance
    // until a recruit with a legal exchange is available; do not alter stage flags.
    for(let i=0;i<12&&!game.run('E.linkPartners(state,"exchange").length');i++){game.click('guard');game.click('end');game.drainEnemyTurns();}
    tile=game.run('E.linkPartners(state,"exchange")[0].x+","+E.linkPartners(state,"exchange")[0].y');
    game.click('mode','link-exchange');game.click('tile',tile);game.click('commit');
    assert.match(game.panel.innerHTML,/Stage 4 \/ 4 · Clearance/);
    assert.doesNotMatch(game.panel.innerHTML,/aria-label="Squad link maneuvers"/);
    // Controlled final strike fixture; actual damage resolves objective.
    game.run(`const finalFoe=state.units.filter(u=>u.side==='enemy').at(-1);
      for(const u of state.units.filter(u=>u.side==='enemy'&&u!==finalFoe))u.hp=0;
      Object.assign(finalFoe,{x:8,y:2,hp:1});const trainee=state.units.find(u=>u.id==='rook');Object.assign(trainee,{x:7,y:2});
      // Finish the current round before setting the final-strike fixture, preserving reserve queue validation.
      if(state.round===state.reserve.used[0].round){while(state.round===state.reserve.used[0].round&&state.phase==='battle')E.finishTurn(state);}
      state.index=state.order.indexOf('rook');state.turn={moved:false,acted:false,reposition:false};
      E.attack(state,finalFoe,'',()=>0);render();`);
    assert.match(game.panel.innerHTML,/Command qualified · Academy certificate earned/);
    assert.equal(game.checkpoint().academy.lessons.commander.passes,1);
    assert.equal(game.checkpoint().suspended,undefined);
    const actual=game.checkpoint();delete actual.academy;const expected=E.copy(p);delete expected.academy;assert.deepEqual(actual,expected);
    game.click('academy-exit');assert.match(game.panel.innerHTML,/Command qualified/);
  });
}

for (const file of ['Play-Silver-City.html','web/silver-city/play/index.html']) {
  test(file+' Recon & Recovery cards, prerequisites, objective navigation and exact suspended checkpoints',()=>{
    let p=E.newProfile();p.clears={rescue:1};
    let game=openGame(file,new Map([[saveKey,JSON.stringify(p)]]));game.click('menu','operations');
    for(const label of ['Conduit Survey','Lockbox Recovery','Breakwater Extraction'])assert.match(game.panel.innerHTML,new RegExp(label));
    assert.match(game.panel.innerHTML,/Locked · Clear/);
    for(const group of ['recon','recovery','extraction']){
      const tag=[...game.panel.innerHTML.matchAll(/<button[^>]*>/g)].find(([s])=>s.includes('data-value="field-'+group+'-standard"')&&s.includes('data-action="operation-deploy"'));
      assert.ok(tag?.[0].includes('disabled'));
    }
    p.clears={rescue:1,service:1,siege:1,missing:1,blackout:1};
    p=E.editCommandObjective(p,'operation:field-recovery-standard','short');
    game=openGame(file,new Map([[saveKey,JSON.stringify(p)]]));game.click('menu','objectives');
    game.click('objective-open','operation:field-recovery-standard');
    assert.equal(game.run('menu'),'operations');
    game.change('field-difficulty','agent');
    assert.match(game.panel.innerHTML,/Recon &amp; Recovery/);assert.doesNotMatch(game.panel.innerHTML,/Deploy · Commander/);
    for(const [group,hud] of [['recon',/Survey sites checked 0\/3/],['recovery',/Terminal keys 0\/2/],['extraction',/Defeat the Breakwater Warden/]]){
      const mid='field-'+group+'-standard';game.click('operation-deploy',mid);
      assert.match(game.panel.innerHTML,hud);
      const before=game.checkpoint().suspended.battle;
      assert.equal(before.episode,mid);assert.equal(before.difficulty,'agent');
      game=openGame(file,game.storage);game.click('resume-battle');
      assert.equal(game.run('state.episode'),mid);
      assert.deepEqual(JSON.parse(game.run('JSON.stringify(state.searched)')),before.searched);
      assert.match(game.panel.innerHTML,hud);
      game.click('abort');
      assert.equal(game.checkpoint().suspended,undefined);
    }
    // A completed new record must round-trip through the existing v1 backup validator.
    const s=E.startOperation(p,'field-recon-standard');
    for(const e of s.units.filter(u=>u.side==='enemy'))e.hp=0;
    const rook=s.units.find(u=>u.id==='rook');
    for(const [x,y,ax,ay] of [[3,1,2,1],[9,1,8,1],[3,6,2,6]]){
      s.index=s.order.indexOf('rook');s.turn={moved:false,acted:false,reposition:false};Object.assign(rook,{x:ax,y:ay});assert.ok(E.interact(s,x,y));
    }
    assert.equal(s.phase,'victory');const saved=E.settle(s);assert.ok(saved);
    game.run('globalThis.newPackBackup='+JSON.stringify(JSON.stringify({format:'silver-city-3d-save',version:1,profile:saved})));
    assert.deepEqual(JSON.parse(game.run('JSON.stringify(readBackup(newPackBackup))')),E.copy(saved));
    const invalid=E.copy(saved);invalid.records[s.episode].sitesSurveyed=1;
    game.run('globalThis.newPackBackup='+JSON.stringify(JSON.stringify({format:'silver-city-3d-save',version:1,profile:invalid})));
    assert.throws(()=>game.run('readBackup(newPackBackup)'));
    game=openGame(file,new Map([[saveKey,JSON.stringify(saved)]]));game.click('menu','archive');
    assert.match(game.panel.innerHTML,/Conduit Survey/);
    game.run("archiveMission='field-recon-standard';render()");
    assert.match(game.panel.innerHTML,/Survey sites checked/);
    assert.match(game.panel.innerHTML,/3\/3/);
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
  test(file+' experimental WebGL2 is opt-in, persisted from Armory and battle, not in gameplay saves',()=>{
    let game=openGame(file);
    assert.equal(game.run('sceneDetail'),'enhanced');
    game.run("menu='cosmetics';render()");
    assert.match(game.panel.innerHTML,/Preview renderer/);
    game.change('scene-detail','gpu');
    assert.equal(game.run('sceneDetail'),'gpu');
    assert.equal(JSON.parse(game.storage.get('silver-city-battle-camera')).sceneDetail,'gpu');
    game=openGame(file,game.storage);
    assert.equal(game.run('sceneDetail'),'gpu');
    game.click('continue-campaign');game.click('deploy');
    assert.match(game.panel.innerHTML,/WebGL2 \(experimental\)/);
    assert.equal(game.checkpoint().sceneDetail,undefined);
    game.change('scene-detail','bogus');assert.equal(game.run('sceneDetail'),'enhanced');
    game.change('scene-detail','gpu');assert.equal(game.run('sceneDetail'),'gpu');
    game.change('scene-detail','performance');assert.equal(game.run('sceneDetail'),'performance');
  });
}

for(const file of ['Play-Silver-City.html','web/silver-city/play/index.html']){
 test(file+' facial preview buttons select portrait and reset to full figure without save changes',()=>{
  const game=openGame(file);game.run("menu='cosmetics';render()");
  assert.match(game.panel.innerHTML,/Facial performance previews/);
  const profile=game.run('JSON.stringify(profile)');
  game.click('armory-motion','blink');assert.equal(game.run('armoryZoom'),4.2);
  game.click('armory-frame','1.6');assert.equal(game.run('armoryZoom'),1.6);
  game.click('armory-motion','cinematic');assert.equal(game.run('armoryZoom'),4.2);
  game.click('armory-reset-view');assert.equal(game.run('armoryZoom'),1.6);
  assert.equal(game.run('JSON.stringify(profile)'),profile);
 });
}
