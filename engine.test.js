const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./engine');

function fixture() {
  const state = E.start(E.newProfile());
  const rook = state.units.find(unit => unit.id === 'rook');
  const watch = state.units.find(unit => unit.id === 'watch');
  Object.assign(rook, { x: 4, y: 3 });
  Object.assign(watch, { x: 5, y: 3 });
  state.index = state.order.indexOf(rook.id);
  rook.activations = 1;
  return { state, rook, watch };
}

test('Speed order locks until next round and ties break by ID', () => {
  const profile = E.newProfile();
  profile.units.nera.branch = 'Lance';
  const state = E.start(profile);
  assert.equal(state.order[0], 'iven');
  assert.ok(state.order.indexOf('nera') < state.order.indexOf('rook'));
  const rook = state.units.find(unit => unit.id === 'rook');
  const order = [...state.order];
  E.applyStatus(rook, 'slow', 1);
  assert.deepEqual(state.order, order);
  assert.equal(E.stats(rook).speed, 7);
  while (state.round === 1) E.finishTurn(state);
  assert.equal(state.initiative.rook, 3);
  assert.equal(E.stats(rook).move, 3);
  while (E.active(state) !== rook) E.finishTurn(state);
  E.finishTurn(state);
  assert.equal(E.stats(rook).speed, 7);
});

test('Opening miss keeps a counter; a missed retaliation spends it', () => {
  const { state, watch } = fixture();
  assert.equal(E.attack(state, watch, '', () => 0.999), true);
  assert.equal(watch.counter, true);
  state.turn.acted = false;
  const rolls = [0, 0.999, 0.999];
  E.attack(state, watch, '', () => rolls.shift());
  assert.equal(watch.counter, false);
  assert.match(state.log[0], /counters and misses/);
});

test('Range, survival, Stun, and explicit counter immunity gate retaliation', () => {
  const { state, rook, watch } = fixture();
  assert.equal(E.forecast(rook, watch, null, state).counter, true);
  assert.equal(E.forecast(rook, watch, E.skills['Ember Dash'], state).counter, false);
  E.applyStatus(watch, 'root', 1);
  assert.equal(E.forecast(rook, watch, null, state).counter, true);
  E.applyStatus(watch, 'stun', 1);
  assert.equal(E.forecast(rook, watch, null, state).counter, false);
  delete watch.status.stun;
  watch.hp = 1;
  assert.equal(E.forecast(rook, watch, null, state).counter, false);
  watch.hp = 18;
  rook.branch = 'Gun';
  rook.x = 3;
  assert.equal(E.inRange(rook, watch, E.stats(rook).range), true);
  assert.equal(E.forecast(rook, watch, null, state).counter, false);
});

test('Stun skips one activation, then resists until a normal activation completes', () => {
  const profile = E.newProfile();
  profile.units.nera.branch = 'Lance';
  const state = E.start(profile);
  const nera = state.units.find(unit => unit.id === 'nera');
  E.applyStatus(nera, 'stun', 1);
  while (!nera.resistant) E.finishTurn(state);
  assert.notEqual(E.active(state).id, 'nera');
  assert.equal(nera.resistant, true);
  assert.equal(E.applyStatus(nera, 'stun', 1), false);
  while (E.active(state) !== nera) E.finishTurn(state);
  E.finishTurn(state);
  assert.equal(nera.resistant, false);
  assert.equal(E.applyStatus(nera, 'stun', 1), true);
});

test('Burn and Poison stack turns and tick once each through Stun', () => {
  const profile = E.newProfile();
  profile.units.nera.branch = 'Lance';
  const state = E.start(profile);
  const nera = state.units.find(unit => unit.id === 'nera');
  const hp = nera.hp;
  for (const [effect, turns] of [['burn', 2], ['burn', 1], ['poison', 1], ['poison', 1], ['stun', 1]]) {
    E.applyStatus(nera, effect, turns);
  }
  while (!nera.resistant) E.finishTurn(state);
  assert.equal(nera.hp, hp - 3 - Math.ceil(nera.maxHP * 0.15));
  assert.equal(nera.status.burn, 2);
  assert.equal(nera.status.poison, 1);
});

test('Stockpile limits, quartermaster, adjacent handoff, and full cleanse', () => {
  const profile = E.newProfile();
  for (const item of profile.stock.slice(0, E.capacity(profile, 'rook'))) assert.equal(E.transfer(profile, 'rook', item), true);
  assert.equal(E.capacity(profile, 'rook'), 6);
  profile.stock.push('Medkit');
  assert.equal(E.transfer(profile, 'rook', 'Medkit'), false);
  profile.support = 'mira';
  assert.equal(E.start(profile), null);
  assert.equal(E.transfer(profile, 'rook', 'Medkit', true), true);
  const state = E.start(profile);
  const rook = state.units.find(unit => unit.id === 'rook');
  const nera = state.units.find(unit => unit.id === 'nera');
  state.index = state.order.indexOf('rook');
  assert.equal(E.itemAction(state, nera, 0, true), true);
  assert.equal(nera.items.length, 1);
  assert.equal(E.itemAction(state, nera, 0, true), false);
  E.applyStatus(nera, 'burn', 7);
  state.turn.acted = false;
  assert.equal(E.itemAction(state, nera, rook.items.indexOf('Dressing')), true);
  assert.equal(nera.status.burn, undefined);
});

test('Root prevents normal movement and allows a legal forced displacement', () => {
  const { state, watch, rook } = fixture();
  const tarn = state.units.find(unit => unit.id === 'tarn');
  state.index = state.order.indexOf('tarn');
  Object.assign(tarn, { x: 4, y: 3, activations: 1 });
  rook.x = 3;
  E.applyStatus(watch, 'root', 1);
  assert.deepEqual(E.reachable(state, watch), []);
  assert.equal(E.attack(state, watch, 'Fault Line', () => 0.5), true);
  assert.equal(watch.x, 6);
  assert.equal(watch.status.root, 1);
});

test('Cooldown availability counts scheduled activations', () => {
  const { state, rook, watch } = fixture();
  E.attack(state, watch, 'Cinder Cut', () => 0.5);
  assert.equal(rook.cooldowns['Cinder Cut'], 4);
  for (let expected = 2; expected >= 0; expected--) {
    E.finishTurn(state);
    while (E.active(state) !== rook) E.finishTurn(state);
    assert.equal(E.ready(rook, 'Cinder Cut'), expected);
  }
});

test('Pickup swap, retry restoration, and one-time rewards survive branch switches', () => {
  const profile = E.newProfile();
  for (const name of [...profile.stock]) E.transfer(profile, 'rook', name);
  const state = E.start(profile);
  state.index = state.order.indexOf('rook');
  const rook = E.active(state);
  Object.assign(rook, { x: 3, y: 4 });
  assert.equal(E.interact(state, 3, 5), false);
  assert.equal(E.interact(state, 3, 5, 5), true);
  assert.equal(rook.items[5], 'Medkit');
  assert.equal(state.pickup, 'Antidote');
  const retry = E.start(state.snapshot);
  assert.equal(retry.units.find(unit => unit.id === 'rook').items[5], 'Antidote');
  assert.equal(retry.pickup, 'Medkit');
  state.turn.acted = false;
  Object.assign(rook, { x: 9, y: 2 });
  assert.equal(E.interact(state, 9, 1), true);
  const won = E.settle(state);
  assert.equal(E.settle(state), null);
  assert.equal(won.units.rook.items[5], 'Medkit');
  assert.ok(won.units.rook.unlocked.includes('Rescue Bond'));
  assert.ok(E.tierUnlocked(won.units.rook, 'Sword'));
  won.units.rook.branch = 'Daggers';
  won.units.rook.traits.push('Rescue Bond');
  const second = E.start(won);
  assert.ok(second.units.find(unit => unit.id === 'rook').traits.includes('Rescue Bond'));
  won.units.rook.branch = 'Sword';
  assert.ok(E.tierUnlocked(won.units.rook, 'Sword'));
  assert.equal(profile.wins, 0);
});

test('Solo incapacitation triggers failure and does not settle', () => {
  const profile = E.newProfile();
  for (const [id, unit] of Object.entries(profile.units)) unit.deployed = id === 'rook';
  const state = E.start(profile);
  while (E.active(state).id !== 'rook') E.finishTurn(state);
  const rook = E.active(state);
  rook.hp = 1;
  E.applyStatus(rook, 'burn', 2);
  E.finishTurn(state);
  assert.equal(state.phase, 'failure');
  assert.equal(E.settle(state), null);
  assert.equal(E.start(state.snapshot).units.find(unit => unit.id === 'rook').hp, 25);
});

test('legacy rescue saves unlock Service Line and the lift requires power and occupation', () => {
  const fresh = E.newProfile();
  assert.equal(E.start(fresh, 'service'), null);
  fresh.wins = 1;
  const state = E.start(fresh, 'service');
  while (E.active(state).side === 'enemy') E.enemyTurn(state, () => 0.99);
  const actor = E.active(state);
  const finish = { x: 9, y: 1 };
  Object.assign(actor, finish);
  assert.equal(E.interact(state, finish.x, finish.y), false);
  Object.assign(actor, { x: 4, y: 6 });
  assert.equal(E.interact(state, 5, 6), true);
  assert.equal(state.powered, true);
  assert.equal(E.start(state.snapshot, state.episode).powered, false);
  state.turn.acted = false;
  Object.assign(actor, { x: 8, y: 1 });
  assert.equal(E.interact(state, finish.x, finish.y), false);
  Object.assign(actor, finish);
  actor.items.push('Dressing');
  assert.equal(E.interact(state, finish.x, finish.y), true);
  const saved = E.settle(state);
  assert.deepEqual(saved.clears, { rescue: 1, service: 1 });
  assert.deepEqual(saved.units[actor.id].items, ['Dressing']);
  assert.equal(E.settle(state), null);
});

test('siege unlocks from Service Line and ends at the third round boundary', () => {
  const profile = E.newProfile();
  profile.wins = 1;
  assert.equal(E.start(profile, 'siege'), null);
  profile.clears = { rescue: 1, service: 1 };
  const state = E.start(profile, 'siege');
  assert.equal(state.relayIntegrity, 6);
  while (state.round < 3) E.finishTurn(state);
  assert.equal(state.phase, 'battle');
  while (state.phase === 'battle') E.finishTurn(state);
  assert.equal(state.round, 3);
  assert.equal(state.phase, 'victory');
  assert.deepEqual(E.settle(state).clears, { rescue: 1, service: 1, siege: 1 });
  assert.equal(E.settle(state), null);
});

test('an enemy can destroy the relay and retry restores it', () => {
  const profile = E.newProfile();
  profile.clears = { rescue: 1, service: 1 };
  const state = E.start(profile, 'siege');
  while (E.active(state).side !== 'enemy') E.finishTurn(state);
  Object.assign(E.active(state), { x: 3, y: 3 });
  state.relayIntegrity = 1;
  E.enemyTurn(state);
  assert.equal(state.phase, 'failure');
  assert.equal(state.failureReason, 'Relay destroyed');
  assert.equal(E.settle(state), null);
  assert.equal(E.start(state.snapshot, state.episode).relayIntegrity, 6);
});

test('field kit grant is idempotent and repair consumes one patch and action', () => {
  const profile = E.newProfile();
  profile.clears = { rescue: 1, service: 1 };
  E.updateRoster(profile);
  assert.equal(profile.stock.filter(name => name === 'Relay Patch').length, 1);
  E.transfer(profile, 'rook', 'Relay Patch');
  const state = E.start(profile, 'siege');
  state.index = state.order.indexOf('rook');
  assert.equal(E.useRelayPatch(state, 3, 3, 0), false);
  state.relayIntegrity -= 2;
  assert.equal(E.useRelayPatch(state, 3, 3, 0), true);
  assert.equal(state.relayIntegrity, 5);
  assert.equal(state.suppliesUsed, 1);
  assert.equal(state.fieldKitUses[0].name, 'Relay Patch');
  assert.equal(E.useRelayPatch(state, 3, 3, 0), false);
});

test('gun overwatch fires once when an enemy ends a move in range', () => {
  const profile = E.newProfile();
  profile.units.rook.branch = 'Gun';
  const state = E.start(profile);
  const rook = state.units.find(unit => unit.id === 'rook');
  const watch = state.units.find(unit => unit.id === 'watch');
  const roll = () => 0;
  Object.assign(rook, { x: 2, y: 4 });
  state.index = state.order.indexOf('rook');
  assert.equal(E.overwatch(state), true);
  state.index = state.order.indexOf('watch');
  state.turn = {};
  const hp = watch.hp;
  assert.equal(E.move(state, 4, 4, roll), true);
  assert.ok(watch.hp < hp);
  assert.equal(rook.overwatch, false);
});

test('Transfer Station log drops on incapacitation and another recruit can extract it', () => {
  const profile = E.newProfile();
  assert.equal(E.episodeUnlocked(profile, 'transfer'), false);
  profile.clears = { secondsignal: 1 };
  assert.equal(E.episodeUnlocked(profile, 'transfer'), true);
  let battle = E.start(profile, 'transfer');
  battle.index = battle.order.indexOf('iven');
  const carrier = E.active(battle);
  const booth = E.episodes.transfer.stationLog;
  Object.assign(carrier, { x: booth.x, y: booth.y + 1 });
  assert.equal(E.interact(battle, booth.x, booth.y), true);
  assert.equal(battle.stationLog.carrier, carrier.id);
  assert.equal(battle.suppliesUsed, 0);

  Object.assign(carrier, { x: 4, y: 3, hp: 1 });
  E.applyStatus(carrier, 'burn', 1);
  E.finishTurn(battle);
  assert.deepEqual(battle.stationLog, { x: 4, y: 3, carrier: null, dropped: true });

  battle = JSON.parse(JSON.stringify(battle));
  battle.index = battle.order.indexOf('rook');
  const recovery = E.active(battle);
  Object.assign(recovery, { x: 3, y: 3 });
  assert.equal(E.interact(battle, 4, 3), true);
  assert.equal(battle.stationLog.carrier, recovery.id);
  Object.assign(recovery, { x: 1, y: 1 });
  assert.equal(battle.phase, 'battle');
  E.finishTurn(battle);
  assert.equal(battle.phase, 'victory');
});

test('campaign difficulty scales enemies and timed objectives while preserving Agent balance', () => {
  const profile = E.newProfile();
  profile.clears = Object.fromEntries(Object.keys(E.episodes).map(id => [id, 1]));
  profile.expeditionClears = { tunnels: 1, gallery: 1 };
  profile.annexAftermath = 'broadcast';
  for (const [id, episode] of Object.entries(E.episodes)) {
    const battles = Object.keys(E.difficulties).map(difficulty => E.start(episode.aftermath ? { ...profile, annexAftermath: episode.aftermath } : profile, id, undefined, difficulty));
    const enemy = state => state.units.find(unit => unit.side === 'enemy');
    assert.deepEqual(battles.map(E.battleDifficulty), Object.keys(E.difficulties));
    assert.equal(enemy(battles[1]).maxHP, episode.enemies[0].hp);
    for (let index = 1; index < battles.length; index++) {
      assert.ok(enemy(battles[index]).maxHP > enemy(battles[index - 1]).maxHP);
    }
  }
  const commander = E.start(profile, 'siege', undefined, 'commander');
  assert.equal(E.battleMission(commander).defense.rounds, 5);
  assert.equal(E.battleMission(E.start(profile, 'lastlight', undefined, 'recruit')).departure.rounds, 1);
  delete commander.difficulty;
  assert.equal(E.battleDifficulty(commander), 'agent');
});

test('legacy clears and Standard operation bonuses carry forward with new difficulties', () => {
  const profile = E.newProfile();
  profile.wins = 1;
  const oldId = 'field-supply-standard';
  profile.records = { [oldId]: E.missionSummary(E.startOperation(profile, oldId)) };
  assert.deepEqual(E.clearedDifficulties(profile, 'rescue'), ['agent']);
  assert.deepEqual(E.clearedDifficulties(profile, oldId), ['agent']);
  const operation = E.startOperation(profile, oldId);
  operation.phase = 'victory';
  const rewards = E.settle(operation);
  assert.equal(rewards.credits - profile.credits, E.operations[oldId].rewards.credits);
  assert.equal(rewards.runHistory[oldId][0].firstClear, false);
  const commander = E.start(profile, 'rescue', undefined, 'commander');
  commander.phase = 'victory';
  const cleared = E.settle(commander);
  assert.deepEqual(E.clearedDifficulties(cleared, 'rescue'), ['agent', 'commander']);
  assert.equal(cleared.runHistory.rescue[0].difficulty, 'commander');
  assert.equal(E.episodeUnlocked(cleared, 'service'), true);
});

test('Signal Origin waits for either access panel and counts complete hold rounds', () => {
  const profile = E.newProfile();
  assert.equal(E.episodeUnlocked(profile, 'signalorigin'), false);
  profile.clears = { transfer: 1 };
  for (const [difficulty, panel, rounds] of [['recruit', [4, 2], 2], ['commander', [4, 5], 5]]) {
    let battle = E.start(profile, 'signalorigin', undefined, difficulty);
    while (battle.round < 6) E.finishTurn(battle);
    assert.equal(battle.phase, 'battle');
    battle.index = battle.order.indexOf('iven');
    Object.assign(E.active(battle), { x: panel[0] - 1, y: panel[1] });
    assert.equal(E.interact(battle, ...panel), true);
    assert.equal(battle.tracePanel, E.tile(...panel, 'signalorigin'));
    assert.equal(battle.traceStart, 6);

    battle = JSON.parse(JSON.stringify(battle));
    const finalRound = battle.traceStart + rounds;
    while (battle.round < finalRound && battle.phase === 'battle') E.finishTurn(battle);
    assert.equal(battle.phase, 'battle');
    while (battle.phase === 'battle' && battle.round === finalRound) E.finishTurn(battle);
    assert.equal(battle.phase, 'victory');
    assert.equal(E.settle(battle).clears.signalorigin, 1);
  }
});

test('Exchange countdown starts on either dispatch entry and persists through the final round', () => {
  const profile = E.newProfile();
  assert.equal(E.episodeUnlocked(profile, 'exchange'), false);
  profile.clears = { signalorigin: 1 };
  for (const [difficulty, start, entry, rounds] of [
    ['recruit', [5, 3], [7, 3], 7],
    ['commander', [9, 5], [9, 3], 4]
  ]) {
    let battle = E.start(profile, 'exchange', undefined, difficulty);
    while (battle.round < 3) E.finishTurn(battle);
    assert.equal(battle.lockdownDeadline, undefined);
    battle.index = battle.order.indexOf('iven');
    const carrier = E.active(battle);
    const warden = battle.units.find(unit => unit.id === 'lane-warden');
    Object.assign(warden, { x: 4, y: 2 });
    Object.assign(carrier, { x: start[0], y: start[1] });
    assert.equal(E.move(battle, ...entry), true);
    assert.equal(battle.lockdownDeadline, 3 + rounds);

    battle = JSON.parse(JSON.stringify(battle));
    while (battle.round < battle.lockdownDeadline) E.finishTurn(battle);
    assert.equal(battle.phase, 'battle');
    const missed = E.copy(battle);
    while (missed.phase === 'battle') E.finishTurn(missed);
    assert.equal(missed.failureReason, 'Exchange locked down');

    battle.index = battle.order.indexOf('iven');
    Object.assign(E.active(battle), { x: 9, y: 3 });
    assert.equal(E.interact(battle, 9, 2), true);
    Object.assign(E.active(battle), { x: 1, y: 3 });
    E.finishTurn(battle);
    assert.equal(battle.phase, 'victory');
  }
});

test('movement preview leaves the unit in place and matches the committed route', () => {
  const state = E.start(E.newProfile());
  const unit = E.active(state);
  const destinations = E.reachable(state, unit);
  const { x, y } = destinations.at(-1);
  const path = E.movementPath(state, x, y);
  assert.deepEqual(path[0], { x: unit.x, y: unit.y });
  assert.deepEqual(path.at(-1), { x, y });
  assert.equal(state.turn.moved, false);
  let played;
  state.onMove = (_, steps) => { played = steps; };
  assert.equal(E.move(state, x, y), true);
  assert.deepEqual(played, path);
  assert.equal(E.movementPath(state, x, y), null);
});

test('restock fills saved gaps without duplicating supplies or packing reserves', () => {
  const profile = E.newProfile();
  profile.support = 'mira';
  profile.units.rook.items = ['Medkit', 'Smoke Canister', 'Smoke Canister', 'Smoke Canister', 'Smoke Canister'];
  profile.units.iven.items = ['Dressing'];
  profile.units.tarn.deployed = false;
  profile.stock = ['Medkit', 'Dressing'];
  profile.supplyPlan = {
    rook: ['Medkit', 'Medkit'],
    iven: ['Dressing', 'Dressing', 'Dressing'],
    tarn: ['Medkit']
  };
  const first = E.restockSquad(profile);
  assert.deepEqual(first.find(row => row.name === 'Rook').missing, [{ item: 'Medkit', reason: 'no free slots' }]);
  assert.deepEqual(first.find(row => row.name === 'Iven').added, ['Dressing']);
  assert.deepEqual(first.find(row => row.name === 'Iven').missing, [{ item: 'Dressing', reason: 'out of stock' }]);
  assert.deepEqual(profile.stock, ['Medkit']);
  assert.deepEqual(profile.units.tarn.items, []);
  assert.ok(E.restockSquad(profile).every(row => row.added.length === 0));
});

test('Expeditions return reserves after eligible clears and award supplies once', () => {
  let profile = E.newProfile();
  assert.equal(E.sendExpedition(profile, 'freight', ['tarn']), false);
  const rescue = E.start(profile);
  rescue.phase = 'victory';
  profile = E.settle(rescue);

  assert.equal(E.sendExpedition(profile, 'freight', ['tarn']), false);
  assert.equal(E.setDeployment(profile, 'tarn', false), true);
  assert.equal(E.sendExpedition(profile, 'freight', ['tarn', 'tarn']), false);
  assert.equal(E.sendExpedition(profile, 'freight', ['tarn'], () => 0), true);
  assert.equal(E.sendExpedition(profile, 'outpost', ['tarn']), false);
  assert.equal(E.setDeployment(profile, 'tarn', true), false);
  assert.equal(E.claimExpedition(profile), null);

  const loss = E.start(profile);
  loss.phase = 'defeat';
  assert.equal(E.settle(loss), null);
  assert.equal(profile.expedition.remaining, 2);

  const replay = E.start(profile);
  replay.phase = 'victory';
  profile = E.settle(replay);
  assert.equal(profile.expedition.remaining, 1);
  assert.equal(E.settle(replay), null);
  assert.equal(E.expeditionAway(profile, 'tarn'), true);

  const operation = E.startOperation(profile, Object.keys(E.operations)[0]);
  operation.phase = 'victory';
  profile = E.settle(operation);
  assert.equal(profile.expedition.remaining, 0);
  assert.equal(E.expeditionAway(profile, 'tarn'), false);
  assert.equal(E.setDeployment(profile, 'tarn', true), true);

  const stockSize = profile.stock.length;
  assert.deepEqual(E.claimExpedition(profile), {
    route: 'freight', team: ['tarn'], items: ['Medkit', 'Dressing', 'Smoke Canister'],
    credits: 0, discovery: 'spur', styleTokens: 15, cosmetic: ''
  });
  assert.deepEqual(profile.stock.slice(stockSize), ['Medkit', 'Dressing', 'Smoke Canister']);
  assert.equal(E.claimExpedition(profile), null);
});

test('Expedition claims unlock routes and first-clear rewards once', () => {
  const profile = E.newProfile();
  profile.clears = { rescue: 1 };
  E.setDeployment(profile, 'tarn', false);
  const tokens = profile.styleTokens;
  assert.equal(E.sendExpedition(profile, 'spur', ['tarn']), false);
  assert.equal(E.unlockCosmetic(profile, 'salvagespark'), false);

  const finish = (route, bonusRoll = () => 1) => {
    assert.equal(E.sendExpedition(profile, route, ['tarn'], bonusRoll), true);
    profile.expedition.remaining = 0;
    return E.claimExpedition(profile);
  };
  assert.equal(finish('outpost').discovery, 'spur');
  assert.equal(finish('freight').discovery, '');
  assert.equal(profile.styleTokens, tokens + 35);
  assert.equal(finish('tunnels').discovery, 'gallery');
  assert.equal(E.expeditionRouteUnlocked(profile, 'gallery'), true);
  assert.equal(finish('spur').cosmetic, 'salvagespark');
  assert.equal(E.equipCosmetic(profile, 'rook', 'effect', 'salvagespark'), true);

  E.setDeployment(profile, 'tarn', true);
  assert.equal(E.redeployExpedition(profile), false);
  E.setDeployment(profile, 'tarn', false);
  assert.equal(E.redeployExpedition(profile, () => 0), true);
  assert.equal(profile.expedition.remaining, 3);
  assert.deepEqual(profile.expedition.team, ['tarn']);
  profile.expedition.remaining = 0;
  const repeat = E.claimExpedition(profile);
  assert.equal(repeat.cosmetic, '');
  assert.equal(repeat.styleTokens, 0);
  assert.deepEqual(repeat.items, ['Smoke Canister', 'Medkit', 'Trauma Kit']);
  assert.equal(profile.expeditionClears.spur, 2);
});

test('Echoes Below unlocks from the gallery claim and requires both workers', () => {
  let profile = E.newProfile();
  profile.clears = { rescue: 1 };
  profile.expeditionClears = { tunnels: 1 };
  E.setDeployment(profile, 'tarn', false);
  assert.equal(E.start(profile, 'echoes'), null);
  assert.equal(E.sendExpedition(profile, 'gallery', ['tarn'], () => 1), true);
  profile.expedition.remaining = 0;
  assert.equal(E.start(profile, 'echoes'), null);
  E.claimExpedition(profile);
  assert.equal(E.episodeUnlocked(profile, 'echoes'), true);
  assert.equal(E.unlockCosmetic(profile, 'pumpjacket'), false);

  const takeTurn = (state, unit, x, y) => {
    Object.assign(unit, { x, y });
    state.index = state.order.indexOf(unit.id);
    state.turn.acted = false;
  };
  for (const [difficulty, window] of Object.entries(E.episodes.echoes.rescueWindow)) {
    const state = E.start(profile, 'echoes', undefined, difficulty);
    const recruit = E.active(state);
    assert.equal(E.reachable(state, recruit).some(tile => E.tile(tile.x, tile.y, 'echoes') === 'W'), false);
    takeTurn(state, recruit, 9, 4);
    assert.equal(E.interact(state, 9, 5), false);
    takeTurn(state, recruit, 8, 2);
    assert.equal(E.interact(state, 8, 1), true);
    assert.equal(state.rescueDeadline, state.round + window);
    assert.equal(E.interact(state, 8, 1), false);
    takeTurn(state, recruit, 9, 4);
    assert.equal(E.interact(state, 9, 5), true);
    const workers = state.units.filter(unit => unit.civilian);
    assert.equal(workers.length, 2);
    while (!state.order.includes(workers[0].id)) E.finishTurn(state);
    takeTurn(state, workers[0], 1, 3);
    E.finishTurn(state);
    assert.equal(state.phase, 'battle');
    assert.equal(E.missionSummary(state).crewExtracted, 1);
    takeTurn(state, workers[1], 1, 3);
    E.finishTurn(state);
    assert.equal(state.phase, 'victory');
    profile = E.settle(state);
    const latest = profile.runHistory.echoes[0];
    assert.equal(latest.summary.crewExtracted, 2);
    assert.equal(latest.cosmetic, difficulty === 'recruit' ? 'pumpjacket' : '');
  }
  assert.equal(profile.cosmeticsOwned.filter(id => id === 'pumpjacket').length, 1);
  assert.equal(E.equipCosmetic(profile, 'rook', 'outfit', 'pumpjacket'), true);

  const late = E.start(profile, 'echoes');
  const recruit = E.active(late);
  takeTurn(late, recruit, 8, 2);
  assert.equal(E.interact(late, 8, 1), true);
  while (late.phase === 'battle') E.finishTurn(late);
  assert.equal(late.failureReason, 'Lift shut down');
  assert.equal(late.round, late.rescueDeadline);

  const danger = E.start(profile, 'echoes');
  const rescuer = E.active(danger);
  takeTurn(danger, rescuer, 8, 2);
  E.interact(danger, 8, 1);
  takeTurn(danger, rescuer, 9, 4);
  E.interact(danger, 9, 5);
  danger.units.find(unit => unit.civilian).hp = 0;
  E.finishTurn(danger);
  assert.equal(danger.failureReason, 'A maintenance worker was lost');
});

test('enemy threat includes movement and respects stun, walls, and board occupancy', () => {
  const state = E.start(E.newProfile());
  const enemy = state.units.find(unit => unit.side === 'enemy');
  for (const unit of state.units.filter(unit => unit.side === 'enemy' && unit !== enemy)) unit.hp = 0;
  Object.assign(enemy, { x: 2, y: 1, branch: 'Sword' });
  assert.equal(E.inRange(enemy, { x: 4, y: 1 }, E.stats(enemy).range, state), false);
  const original = JSON.stringify(state);
  const threats = E.enemyThreats(state);
  assert.ok(threats.get('4,1').includes(enemy));
  assert.equal(threats.has('5,1'), false);
  assert.equal(JSON.stringify(state), original);
  enemy.status.stun = 1;
  assert.equal(E.enemyThreats(state).size, 0);
});

test('freight yard has two escort routes and requires both workers at extraction', () => {
  const profile = E.newProfile();
  assert.equal(E.start(profile, 'freightyard'), null);
  profile.clears = { exchange: 1 };
  for (const north of [false, true]) {
    const state = E.start(profile, 'freightyard', undefined, 'recruit');
    const rook = state.units.find(unit => unit.id === 'rook');
    const activate = unit => {
      state.index = state.order.indexOf(unit.id);
      state.turn = { moved: false, acted: false };
    };
    if (north) {
      activate(rook);
      Object.assign(rook, { x: 3, y: 1 });
      assert.equal(E.movementPath(state, 5, 1), null);
      assert.equal(E.interact(state, 4, 1), true);
      assert.equal(state.gates.A, 'open');
      activate(rook);
      assert.ok(E.movementPath(state, 5, 1));
      assert.equal(E.move(state, 5, 1), true);
    } else {
      activate(rook);
      Object.assign(rook, { x: 4, y: 4 });
      state.units.find(unit => unit.id === 'yard-gunner').hp = 0;
      assert.equal(E.move(state, 6, 4), true);
      assert.equal(state.gates.A, 'offline');
    }
    activate(rook);
    Object.assign(rook, { x: 8, y: 1 });
    assert.equal(E.interact(state, 8, 2), true);
    while (state.round < 2) E.finishTurn(state);
    const crew = state.units.filter(unit => unit.civilian);
    assert.equal(crew.length, 2);
    for (const [index, worker] of crew.entries()) {
      activate(worker);
      Object.assign(worker, { x: 1, y: 4 });
      E.finishTurn(state);
      assert.equal(state.phase, index === 0 ? 'battle' : 'victory');
    }
  }
});

test('freight yard reinforcement wave respects difficulty and waits for occupied entry tiles', () => {
  const profile = E.newProfile();
  profile.clears = { exchange: 1 };
  for (const [difficulty, round, count] of [['agent', 5, 0], ['veteran', 5, 1], ['commander', 4, 2]]) {
    const state = E.start(profile, 'freightyard', undefined, difficulty);
    const blockers = state.units.filter(unit => unit.side === 'ally').slice(0, 2);
    blockers.forEach((unit, index) => Object.assign(unit, { x: 8 + index, y: 6 }));
    while (state.round < round) E.finishTurn(state);
    assert.equal(state.reinforcementsArrived, undefined);
    blockers.forEach((unit, index) => Object.assign(unit, { x: 1 + index, y: 2 }));
    while (state.round < round + 2) E.finishTurn(state);
    assert.equal(state.units.filter(unit => unit.id.startsWith('yard-reinforcement-')).length, count);
  }
});

test('freight yard high ground and directional cover affect outgoing and counter hit rates', () => {
  const profile = E.newProfile();
  profile.clears = { exchange: 1 };
  const state = E.start(profile, 'freightyard');
  const shooter = state.units.find(unit => unit.id === 'rook');
  const guard = state.units.find(unit => unit.id === 'yard-gunner');
  Object.assign(shooter, { x: 8, y: 1, branch: 'Gun' });
  Object.assign(guard, { x: 8, y: 3, hp: 100, counter: true });
  assert.equal(E.inRange(shooter, guard, E.stats(shooter).range, state), true);
  const elevated = E.forecast(shooter, guard, null, state);
  assert.equal(elevated.terrain.highHit, 10);
  assert.equal(elevated.counterTerrain.highHit, 0);
  assert.equal(E.forecast(guard, shooter, null, state).counterTerrain.highHit, 10);
  assert.equal(E.forecast(shooter, { ...guard, x: 8, y: 2 }, null, state).terrain.highHit, 0);
  assert.equal(E.forecast(shooter, { ...guard, x: 6, y: 1 }, null, state).terrain.highHit, 0);
  state.index = state.order.indexOf(shooter.id);
  const rolls = [(elevated.hit - 0.5) / 100, 0.99, 0.99];
  assert.equal(E.attack(state, guard, '', () => rolls.shift() ?? 0.99), true);
  assert.ok(guard.hp < 100);

  Object.assign(guard, { x: 6, y: 4 });
  const exposed = E.forecast({ ...shooter, x: 4, y: 4 }, guard, null, state);
  const covered = E.forecast({ ...shooter, x: 8, y: 4 }, guard, null, state);
  assert.equal(exposed.terrain.flanked, true);
  assert.equal(covered.terrain.coverAvo, 12);
  assert.equal(exposed.hit - covered.hit, 12);
});

test('North Control Annex starts lockdown on pickup and supports either exit', () => {
  const profile = E.newProfile();
  assert.equal(E.start(profile, 'northannex'), null);
  profile.clears = { freightyard: 1 };
  for (const useService of [false, true]) {
    const state = E.start(profile, 'northannex', undefined, 'commander');
    const rook = state.units.find(unit => unit.id === 'rook');
    const iven = state.units.find(unit => unit.id === 'iven');
    for (const unit of state.units.filter(unit => unit.side === 'enemy')) unit.hp = 0;
    const activate = (unit, x, y) => {
      state.index = state.order.indexOf(unit.id);
      Object.assign(unit, { x, y });
      state.turn = { moved: false, acted: false };
    };
    activate(rook, 8, 1);
    assert.equal(state.lockdownDeadline, undefined);
    assert.deepEqual(state.gates, { A: 'offline', B: 'open', T: 'open' });
    assert.equal(E.interact(state, 8, 2), true);
    assert.equal(state.lockdownDeadline, state.round + 4);
    if (useService) {
      activate(iven, 8, 4);
      assert.equal(E.interact(state, 8, 5), true);
      activate(rook, 7, 6);
      assert.equal(E.move(state, 9, 6), true);
    } else {
      activate(rook, 2, 4);
      assert.equal(E.move(state, 1, 4), true);
    }
    E.finishTurn(state);
    assert.equal(state.phase, 'victory');
  }
});

test('Annex shutters close in order and the timer survives a dropped log', () => {
  const profile = E.newProfile();
  profile.clears = { freightyard: 1 };
  const state = E.start(profile, 'northannex', undefined, 'commander');
  const rook = state.units.find(unit => unit.id === 'rook');
  Object.assign(rook, { x: 8, y: 1 });
  state.index = state.order.indexOf(rook.id);
  assert.equal(E.interact(state, 8, 2), true);
  const deadline = state.lockdownDeadline;
  rook.status.burn = 2;
  rook.hp = 1;
  E.finishTurn(state);
  assert.equal(state.stationLog.dropped, true);
  const iven = state.units.find(unit => unit.id === 'iven');
  Object.assign(iven, { x: 7, y: 1 });
  state.index = state.order.indexOf(iven.id);
  state.turn = { moved: false, acted: false };
  assert.equal(E.interact(state, 8, 1), true);
  assert.equal(state.lockdownDeadline, deadline);
  while (state.round < deadline - 2) E.finishTurn(state);
  assert.equal(state.gates.B, 'sealed');
  assert.equal(state.gates.T, 'open');
  while (state.round < deadline - 1) E.finishTurn(state);
  assert.equal(state.gates.T, 'sealed');
  while (state.phase === 'battle') E.finishTurn(state);
  assert.equal(state.failureReason, 'Annex locked down');
});

test('Annex Commander shield, marked pulse, recovery bonus, and clear', () => {
  const profile = E.newProfile();
  assert.equal(E.start(profile, 'annexcommander'), null);
  profile.clears = { northannex: 1 };
  const state = E.start(profile, 'annexcommander');
  const boss = state.units.find(unit => unit.id === 'annex-command');
  const rook = state.units.find(unit => unit.id === 'rook');
  const iven = state.units.find(unit => unit.id === 'iven');
  function activate(unit, x = unit.x, y = unit.y) {
    Object.assign(unit, { x, y });
    state.index = state.order.indexOf(unit.id);
    state.turn = { moved: false, acted: false };
  }
  activate(rook, 7, 3);
  assert.equal(E.forecast(rook, boss, null, state).shielded, true);
  assert.equal(E.attack(state, boss, '', () => 0), false);
  assert.equal(state.turn.acted, false);
  activate(rook, 6, 1);
  assert.equal(E.interact(state, 7, 1), true);
  assert.equal(E.forecast(rook, boss, null, state).shielded, true);
  activate(iven, 7, 5);
  assert.equal(E.interact(state, 7, 6), true);
  assert.equal(E.forecast(rook, boss, null, state).shielded, false);

  Object.assign(rook, { x: 7, y: 3 });
  activate(boss);
  const hp = rook.hp;
  E.enemyTurn(state);
  assert.ok(state.commander.marked.includes('7,3'));
  assert.equal(rook.hp, hp);
  Object.assign(iven, { x: 6, y: 3 });
  const allyHp = iven.hp;
  // Move the marked recruit to safety while Iven stands his ground.
  activate(rook);
  assert.equal(E.move(state, 4, 3), true);
  activate(boss);
  E.enemyTurn(state);
  assert.equal(rook.hp, hp);
  assert.equal(iven.hp, allyHp - 6);
  assert.equal(state.commander.marked.length, 0);
  assert.equal(state.commander.recovering, true);

  activate(rook, 7, 3);
  const recovery = E.forecast(rook, boss, null, state);
  state.commander.recovering = false;
  assert.equal(recovery.damage, E.forecast(rook, boss, null, state).damage + 4);
  state.commander.recovering = true;
  assert.equal(recovery.counter, false);
  boss.hp = recovery.damage;
  assert.equal(E.attack(state, boss, '', () => 0), true);
  assert.equal(state.phase, 'victory');
});

test('Annex Aftermath saves one campaign decision and both routes have a playable objective', () => {
  const profile = E.newProfile();
  assert.equal(E.chooseAftermath(profile, 'broadcast'), null);
  profile.clears = { annexcommander: 1 };
  assert.equal(E.chooseAftermath(profile, 'invalid'), null);
  const broadcast = E.copy(E.chooseAftermath(profile, 'broadcast'));
  const command = E.copy(E.chooseAftermath(profile, 'command'));
  assert.equal(E.chooseAftermath(broadcast, 'command'), null);
  assert.equal(E.start(broadcast, 'ordertrace'), null);
  assert.equal(E.start(command, 'civilevac'), null);
  const evac = E.start(broadcast, 'civilevac');
  const trace = E.start(command, 'ordertrace');
  const activate = (battle, actor, x, y) => {
    battle.index = battle.order.indexOf(actor.id);
    Object.assign(actor, { x, y });
    battle.turn = { moved: false, acted: false };
  };
  const rook = evac.units.find(unit => unit.id === 'rook');
  activate(evac, rook, 8, 1);
  assert.equal(E.interact(evac, 8, 2), true);
  while (evac.round < 2) E.finishTurn(evac);
  const crew = evac.units.filter(unit => unit.civilian);
  assert.equal(crew.length, 2);
  for (const worker of crew) {
    activate(evac, worker, 1, 4);
    E.finishTurn(evac);
  }
  assert.equal(evac.phase, 'victory');
  assert.equal(E.settle(evac).annexAftermath, 'broadcast');

  const scout = trace.units.find(unit => unit.id === 'rook');
  for (const enemy of trace.units.filter(unit => unit.side === 'enemy')) enemy.hp = 0;
  activate(trace, scout, 6, 1);
  assert.equal(E.interact(trace, 7, 1), true);
  assert.equal(trace.phase, 'battle');
  activate(trace, scout, 6, 6);
  assert.equal(E.interact(trace, 7, 6), true);
  assert.equal(trace.phase, 'victory');
  assert.equal(E.settle(trace).annexAftermath, 'command');
});

test('base camp charges construction and upgrades once, applies mission bonuses, and completes one kit', () => {
  const profile = E.newProfile();
  profile.credits = 400;
  const ordinary = E.start(profile, 'rescue');
  assert.equal(E.placeFacility(profile, 'clinic', 0), true);
  assert.equal(profile.credits, 350);
  assert.equal(E.placeFacility(profile, 'command', 0), false);
  assert.equal(E.placeFacility(profile, 'clinic', 5), true);
  assert.equal(profile.credits, 350);
  assert.equal(E.upgradeFacility(profile, 'clinic'), true);
  assert.equal(E.upgradeFacility(profile, 'clinic'), false);
  assert.equal(profile.credits, 260);
  assert.equal(E.placeFacility(profile, 'command', 0), true);
  assert.equal(E.placeFacility(profile, 'workshop', 1), true);
  assert.equal(E.queueCampJob(profile, 'engineering'), false);
  assert.equal(E.upgradeFacility(profile, 'workshop'), true);
  assert.equal(E.queueCampJob(profile, 'engineering'), true);
  assert.equal(E.queueCampJob(profile, 'medical'), false);
  assert.equal(E.claimCampJob(profile), null);
  assert.equal(E.validCamp(JSON.parse(JSON.stringify(profile.camp))), true);
  const mission = E.start(profile, 'rescue');
  assert.equal(mission.units.find(unit => unit.id === 'rook').hp,
    ordinary.units.find(unit => unit.id === 'rook').hp + 4);
  assert.equal(E.settle(mission), null);
  mission.phase = 'victory';
  const settled = E.settle(mission);
  assert.equal(mission.campCredits, 8);
  assert.equal(settled.credits, profile.credits + 68);
  assert.equal(profile.camp.job.remaining, 1);
  assert.deepEqual(E.claimCampJob(settled), ['Relay Patch', 'Smoke Canister']);
  assert.equal(E.claimCampJob(settled), null);
  assert.equal(E.validCamp({ facilities: { clinic: { plot: 0, level: 1 }, workshop: { plot: 0, level: 1 } } }), false);
});

test('room decorations save per room and support replacing and removing items', () => {
  const profile = E.newProfile();
  assert.equal(E.decorateRoom(profile, 'quarters', 11, 'bed'), true);
  assert.equal(E.decorateRoom(profile, 'quarters', 11, 'rug'), true);
  assert.equal(E.decorateRoom(profile, 'lounge', 11, 'plant'), true);
  assert.equal(E.decorateRoom(profile, 'lounge', 12, 'lamp'), false);
  assert.equal(E.decorateRoom(profile, 'quarters', 11, ''), true);
  assert.deepEqual(E.copy(profile.rooms), { quarters: {}, lounge: { 11: 'plant' } });
  assert.equal(E.validRooms(profile.rooms), true);
  assert.equal(E.validRooms({ lounge: { '01': 'lamp' } }), false);
});

test('banner resolves each disclosed star tier and supplies valid loadouts for all recruits', () => {
  const profile = E.newProfile();
  assert.equal(E.summonPool.length, 33);
  assert.equal(E.bannerRoster(profile).length, 37);
  for (const [index, roll] of [0, .22, .50, .78, .94].entries()) {
    profile.credits = E.summonPrice;
    const { unit } = E.summon(profile, (() => {
      const rolls = [roll, 0];
      return () => rolls.shift();
    })());
    assert.equal(E.starsOf(unit), index + 1);
    assert.equal(profile.units[unit.id].skills.length, 3);
  }
  for (const unit of E.summonPool) {
    assert.equal(new Set(unit.branches).size, 3, unit.name);
    assert.ok(unit.learning.every(name => Object.hasOwn(E.skills, name)), unit.name);
    for (const branch of unit.branches) assert.ok(Number.isFinite(E.stats({
      ...unit, branch, status: {}, traits: []
    }).attack));
  }
});

test('duplicates add exactly one promotion, carry stats into deployment, and refund only after the cap', () => {
  const profile = E.newProfile();
  profile.credits = 20 * E.summonPrice;
  delete profile.units.rook.promotion;
  E.updateRoster(profile);
  assert.equal(profile.units.rook.promotion, 0);
  const pull = () => {
    const rolls = [.98, 0];
    return E.summon(profile, () => rolls.shift());
  };
  const first = pull();
  E.setDeployment(profile, 'rook', false);
  E.setDeployment(profile, first.unit.id, true);
  const deployed = () => E.start(profile).units.find(unit => unit.id === first.unit.id);
  const before = deployed();
  for (let rank = 1; rank <= 10; rank++) {
    const balance = profile.credits;
    assert.equal(pull().promotion, rank);
    assert.equal(profile.credits, balance - E.summonPrice);
  }
  const balance = profile.credits;
  assert.ok(pull().capped);
  assert.equal(profile.credits, balance - E.summonPrice + E.duplicateCredits);
  assert.equal(E.updateRoster(E.copy(profile)).units[first.unit.id].promotion, 10);
  assert.equal(deployed().maxHP, before.maxHP + 10);
  assert.equal(E.stats(deployed()).attack, E.stats(before).attack + 3);
  assert.equal(E.stats(deployed()).defense, E.stats(before).defense + 2);
  assert.ok(E.maxRecruitHP({hp:24,stars:5}, {}) > E.maxRecruitHP({hp:24,stars:1}, {}));
});

test('new support skills heal and conceal allies and multi-turn root lasts two activations', () => {
  const state = E.start(E.newProfile());
  const actor = E.active(state);
  const ally = state.units.find(unit => unit.side === actor.side && unit.id !== actor.id);
  actor.skills = ['Triage Bloom', 'Signal Veil'];
  ally.hp -= 7;
  ally.status.burn = 2;
  ally.status.poison = 2;
  assert.ok(E.attack(state, ally, 'Triage Bloom'));
  assert.equal(ally.hp, ally.maxHP - 2);
  assert.equal(ally.status.burn, undefined);
  assert.equal(ally.status.poison, undefined);
  state.turn.acted = false;
  assert.ok(E.attack(state, ally, 'Signal Veil'));
  assert.equal(ally.status.smoke.expires, (ally.activations ?? 0) + 1);
  E.applyStatus(actor, 'root', 2);
  E.finishTurn(state);
  assert.equal(actor.status.root, 1);
  state.index = state.order.indexOf(actor.id);
  E.finishTurn(state);
  assert.equal(actor.status.root, undefined);
});

test('campaign milestones award reserves once and migrate previously cleared Episodes', () => {
  const profile = E.newProfile();
  const battle = E.start(profile);
  battle.phase = 'victory';
  const earned = E.settle(battle);
  assert.equal(earned.units.dove.deployed, false);
  assert.deepEqual(earned.units.dove.skills, ['Field Mend', 'Clearwater', 'Thorn Snare']);
  assert.equal(E.settle(battle), null);
  earned.units.dove.promotion = 4;
  earned.clears.service = 1;
  assert.equal(E.updateRoster(earned).units.gannet.branch, 'Shield');
  assert.equal(earned.units.dove.promotion, 4);
  assert.equal(E.updateRoster({ ...E.newProfile(), wins: 1 }).units.dove.branch, 'Staff');
});

test('training weapon and practice supplies leave the campaign loadout untouched', () => {
  const profile = E.newProfile();
  const state = E.startTraining(profile, 'supplies', 'rook', 'Gun');
  const rook = E.active(state);
  const startingHP = rook.hp;
  assert.equal(rook.branch, 'Gun');
  assert.equal(rook.status.burn, 2);
  assert.ok(E.itemAction(state, rook, 0));
  assert.equal(rook.hp, startingHP + 8);
  assert.equal(profile.units.rook.branch, 'Sword');
  assert.deepEqual(profile.units.rook.items, []);
  assert.equal(E.startTraining(profile, 'supplies', 'rook', 'Hammer'), null);
});

test('attack eligibility gives the same answers as committing the action', () => {
  const profile = E.newProfile();
  profile.clears = { northannex: 1 };
  const state = E.start(profile, 'annexcommander');
  const rook = state.units.find(unit => unit.id === 'rook');
  const boss = state.units.find(unit => unit.id === 'annex-command');
  state.index = state.order.indexOf(rook.id);
  assert.match(E.attackBlock(state, boss), /Shield active/);
  assert.equal(E.attack(state, boss), false);
  state.commander.relays = [];
  assert.match(E.attackBlock(state, boss), /tiles away/);
  Object.assign(rook, { x: 7, y: 3 });
  assert.match(E.attackBlock(state, boss, 'Frost Pin'), /not equipped/);
  assert.equal(E.attack(state, boss, 'Frost Pin'), false);
  assert.equal(E.attackBlock(state, boss), '');
  assert.equal(E.attack(state, boss, '', () => 0), true);
});

test('expanded field operations unlock only after their campaign prerequisites', () => {
  const profile = E.newProfile();
  assert.equal(E.startOperation(profile, 'field-crossing-standard'), null);
  profile.wins = 1;
  assert.ok(E.startOperation(profile, 'field-relay-standard'));
  for (const id of ['field-crossing-standard', 'field-cache-standard']) {
    assert.equal(E.operationUnlocked(profile, id), false);
    assert.equal(E.startOperation(profile, id), null);
  }
  profile.clears = { rescue: 1, service: 1, siege: 1 };
  assert.ok(E.startOperation(profile, 'field-crossing-standard'));
  assert.equal(E.startOperation(profile, 'field-cache-standard'), null);
  profile.clears.blackout = 1;
  assert.equal(Object.keys(E.operations).length, 116);
  for (const operation of Object.values(E.operations)) {
    const battle = E.startOperation(profile, operation.id);
    assert.ok(battle, operation.id);
    assert.ok(operation.map.every(row => row.length === 11));
    const positions = battle.units.map(unit => unit.x + ',' + unit.y);
    assert.equal(new Set(positions).size, positions.length);
    for (const unit of battle.units) assert.notEqual(E.tile(unit.x, unit.y, operation.id), '#');
  }
});

test('Crossing Watch holds a working relay and Signal Cache uses real collection and extraction rules', () => {
  const profile = E.newProfile();
  profile.clears = { rescue: 1, service: 1, siege: 1, blackout: 1 };
  const defense = E.startOperation(profile, 'field-crossing-recruit');
  assert.equal(defense.relayIntegrity, 7);
  // Advance actual turns and enemy AI with deterministic randomness.
  for (let turn = 0; turn < 24 && defense.phase === 'battle'; turn++) {
    if (E.active(defense).side === 'enemy') E.enemyTurn(defense, () => .01);
    else { E.guard(defense); E.finishTurn(defense); }
  }
  assert.equal(defense.phase, 'victory');
  assert.equal(defense.round, 2);
  const cargo = E.startOperation(profile, 'field-cache-recruit');
  // Targeted fixture: place a recruit beside the cache to exercise interaction/extraction.
  cargo.index = cargo.order.indexOf('rook');
  const carrier = E.active(cargo);
  Object.assign(carrier, { x: 7, y: 3 });
  assert.equal(E.interaction(cargo, 7, 2).kind, 'station-log');
  assert.ok(E.interact(cargo, 7, 2));
  assert.equal(cargo.stationLog.carrier, carrier.id);
  assert.equal(cargo.phase, 'battle');
  Object.assign(carrier, { x: 1, y: 1 });
  E.finishTurn(cargo);
  assert.equal(cargo.phase, 'victory');
  assert.ok(E.settle(cargo).records['field-cache-recruit']);
});

test('mastery awards once on the fourth unique difficulty, including legacy Standard records', () => {
  let profile = E.newProfile();
  profile.wins = 1;
  const old = 'field-supply-standard';
  profile.records = { [old]: { rounds: 3, standing: 4, deployed: 4, suppliesUsed: 0, crewExtracted: 0, squadBoarded: 0 } };
  assert.deepEqual(E.operationProgress(profile, old), { cleared: 1, total: 4, mastered: false });
  for (const suffix of ['recruit', 'veteran', 'commander', 'commander']) {
    const id = 'field-supply-' + suffix;
    const prior = E.operationProgress(profile, id);
    const state = E.startOperation(profile, id);
    state.phase = 'victory';
    const next = E.settle(state);
    const mastery = prior.cleared === 3;
    assert.equal(state.masteryEarned, mastery);
    assert.equal(next.styleTokens - profile.styleTokens, mastery ? 15 : 0);
    assert.equal(next.credits - profile.credits, E.operations[id].rewards.credits +
      (prior.mastered ? 0 : E.operationFirstClear.credits) + (mastery ? 80 : 0));
    assert.equal(next.runHistory[id][0].styleTokens, mastery ? 15 : 0);
    assert.equal(E.settle(state), null);
    profile = next;
  }
  assert.deepEqual(E.operationProgress(profile, old), { cleared: 4, total: 4, mastered: true });
});

test('new full-squad replay contracts award once and require a prior campaign clear', () => {
  for (const [episode, contractId] of [['service', 'service-team'], ['blackout', 'junction-ready']]) {
    let profile = E.newProfile();
    profile.clears = { rescue: 1, service: 1, siege: 1, missing: 1 };
    delete profile.clears[episode];
    const clear = () => {
      const battle = E.start(profile, episode);
      assert.ok(battle);
      battle.phase = 'victory';
      profile = E.settle(battle);
    };
    clear();
    assert.equal(profile.contracts[contractId], undefined);
    clear();
    assert.equal(profile.contracts[contractId], true);
    assert.ok(profile.runHistory[episode][0].contracts.includes(contractId));
    clear();
    assert.ok(!profile.runHistory[episode][0].contracts.includes(contractId));
  }
});

function recoveryProfile(route = 'broadcast') {
  const profile = E.newProfile();
  profile.clears = { rescue: 1, annexcommander: 1, [E.aftermathRoutes[route].episode]: 1 };
  profile.annexAftermath = route;
  return profile;
}

test('Recovery Circuit requires the chosen aftermath and unlocks missions in order on either route', () => {
  const profile = E.newProfile();
  for (const id of E.recoveryEpisodes) assert.equal(E.start(profile, id), null);
  for (const route of Object.keys(E.aftermathRoutes)) {
    let candidate = recoveryProfile(route);
    const chosen = E.aftermathRoutes[route].episode;
    delete candidate.clears[chosen];
    assert.equal(E.recoveryUnlocked(candidate), false);
    assert.equal(E.start(candidate, 'recoveryroute'), null);
    candidate.clears[chosen] = 1;
    for (const [index, id] of E.recoveryEpisodes.entries()) {
      assert.equal(E.episodeUnlocked(candidate, id), true);
      if (index < 2) assert.equal(E.start(candidate, E.recoveryEpisodes[index + 1]), null);
      const battle = E.start(candidate, id);
      assert.ok(battle);
      assert.ok(E.episodes[id].map.every(row => row.length === 11));
      const positions = battle.units.map(unit => unit.x + ',' + unit.y);
      assert.equal(new Set(positions).size, positions.length);
      for (const unit of battle.units) assert.ok(!['#','W'].includes(E.tile(unit.x,unit.y,id)));
      // Targeted settlement test; objective tests below exercise actual rules.
      battle.phase = 'victory'; candidate = E.settle(battle);
      assert.equal(candidate.clears[id], 1);
      assert.equal(candidate.runHistory[id][0].won, true);
    }
    assert.equal(candidate.annexAftermath, route);
  }
});

test('Service Spire collection starts its difficulty-specific timer and times out without extraction', () => {
  for (const difficulty of Object.keys(E.difficulties)) {
    const state = E.start(recoveryProfile(), 'recoveryroute', undefined, difficulty);
    assert.equal(state.lockdownDeadline, undefined);
    const rook = state.units.find(unit => unit.id === 'rook');
    state.index = state.order.indexOf(rook.id);
    Object.assign(rook, {x:7,y:2});
    assert.ok(E.interact(state, 8, 2));
    assert.equal(state.stationLog.carrier, 'rook');
    const deadline = state.round + E.episodes.recoveryroute.pickupDeadline[difficulty];
    assert.equal(state.lockdownDeadline, deadline);
    // Isolate countdown behavior from combat; advance real activation/round boundaries.
    for (const unit of state.units.filter(unit => unit.side === 'enemy')) unit.hp = 0;
    for (let turn=0;turn<100 && state.phase==='battle';turn++) E.finishTurn(state);
    assert.equal(state.phase,'failure');
    assert.equal(state.round,deadline);
    assert.equal(state.failureReason,'Loading deck sealed');
    assert.equal(E.settle(state),null);
  }
});

test('Service Spire permits recovery of a dropped module without resetting the countdown', () => {
  const state=E.start(recoveryProfile(),'recoveryroute');
  const rook=state.units.find(unit=>unit.id==='rook');
  const iven=state.units.find(unit=>unit.id==='iven');
  state.index=state.order.indexOf(rook.id);
  Object.assign(rook,{x:7,y:2});
  assert.ok(E.interact(state,8,2));
  const deadline=state.lockdownDeadline;
  rook.hp=0; E.finishTurn(state);
  assert.equal(state.stationLog.dropped,true);
  state.index=state.order.indexOf(iven.id); state.turn.acted=false;
  Object.assign(iven,{x:6,y:2});
  assert.ok(E.interact(state,7,2)); assert.equal(state.lockdownDeadline,deadline);
  Object.assign(iven,{x:1,y:3}); E.finishTurn(state);
  assert.equal(state.phase,'victory');
  const next=E.settle(state);
  assert.ok(next.stock.includes('Smoke Canister'));
  assert.equal(E.episodeUnlocked(next,'recoveryflood'),true);
});

test('Floodgate Relief requires power and both workers, and treats deep water as impassable', () => {
  const profile = recoveryProfile();
  profile.clears.recoveryroute = 1;
  const battle = E.start(profile,'recoveryflood');
  const rook=battle.units.find(unit=>unit.id==='rook');
  battle.index=battle.order.indexOf(rook.id); Object.assign(rook,{x:8,y:5});
  assert.match(E.interaction(battle,9,5).message,/Restore lift power/);
  Object.assign(rook,{x:3,y:2});
  assert.ok(!E.reachable(battle,rook).some(tile=>E.tile(tile.x,tile.y,battle.episode)==='W'));
  Object.assign(rook,{x:7,y:2}); assert.ok(E.interact(battle,8,2));
  assert.equal(battle.powered,true); assert.equal(battle.rescueDeadline,battle.round+9);
  battle.turn.acted=false; Object.assign(rook,{x:8,y:5});
  assert.ok(E.interact(battle,9,5));
  const workers=battle.units.filter(unit=>unit.civilian);
  assert.equal(workers.length,2);
  workers[0].hp=0;
  E.finishTurn(battle);
  assert.equal(battle.phase,'failure');
});

test('Signal Bastion holds precisely the required full rounds after either access panel powers the uplink', () => {
  for (const [x,y,adjacent] of [[6,1,{x:5,y:1}],[6,5,{x:5,y:5}]]) {
    const profile=recoveryProfile();
    Object.assign(profile.clears,{recoveryroute:1,recoveryflood:1});
    const battle=E.start(profile,'recoverybastion',undefined,'recruit');
    const rook=battle.units.find(unit=>unit.id==='rook');
    battle.index=battle.order.indexOf(rook.id);
    Object.assign(rook,adjacent);
    assert.ok(E.interact(battle,x,y));
    assert.equal(battle.traceStart,battle.round);
    const start=battle.round;
    for(const enemy of battle.units.filter(unit=>unit.side==='enemy')) enemy.hp=0;
    for(let turn=0;turn<50 && battle.phase==='battle';turn++) E.finishTurn(battle);
    assert.equal(battle.phase,'victory');
    assert.equal(battle.round,start+E.battleMission(battle).defense.rounds);
    assert.equal(E.settle(battle).clears.recoverybastion,1);
  }
});

test('directional cover protects west- and south-facing tiles as indicated by the map', () => {
  const profile=recoveryProfile(); Object.assign(profile.clears,{recoveryroute:1,recoveryflood:1});
  const state=E.start(profile,'recoverybastion');
  const a=state.units.find(unit=>unit.id==='rook');
  const b=state.units.find(unit=>unit.side==='enemy');
  for(const [defender,protectedSide,flank] of [
    [{x:9,y:2},{x:8,y:2},{x:9,y:3}],
    [{x:4,y:5},{x:4,y:6},{x:5,y:5}]
  ]) {
    assert.equal(E.forecast({...a,...protectedSide},{...b,...defender},null,state).terrain.coverAvo,12);
    assert.equal(E.forecast({...a,...flank},{...b,...defender},null,state).terrain.coverAvo,0);
  }
});

test('Equipment purchases are level-gated, permanent per recruit, and never double-charge', () => {
  const profile = E.newProfile(), rook = profile.units.rook;
  const before = E.copy(profile);
  assert.equal(E.purchaseGear(profile, 'rook', 'reinforced-vest'), false);
  assert.deepEqual(profile, before);
  rook.level = 4;
  profile.credits = 300;
  assert.equal(E.purchaseGear(profile, 'rook', 'unknown'), false);
  assert.equal(E.purchaseGear(profile, 'nobody', 'reinforced-vest'), false);
  assert.equal(E.purchaseGear(profile, 'rook', 'reinforced-vest'), true);
  assert.equal(profile.credits, 255);
  assert.equal(rook.gear.armor, 'reinforced-vest');
  assert.equal(E.purchaseGear(profile, 'rook', 'reinforced-vest'), false);
  assert.equal(E.equipGear(profile, 'iven', 'armor', 'reinforced-vest'), false);
  assert.equal(E.equipGear(profile, 'rook', 'module', 'reinforced-vest'), false);
  assert.equal(E.purchaseGear(profile, 'rook', 'fieldweave'), true);
  assert.equal(profile.credits, 180);
  assert.deepEqual(rook.gearOwned, ['reinforced-vest', 'fieldweave']);
  assert.equal(E.equipGear(profile, 'rook', 'armor', 'reinforced-vest'), true);
  assert.equal(E.equipGear(profile, 'rook', 'armor'), true);
  assert.equal(profile.credits, 180);
  assert.deepEqual(rook.gear, {});
  assert.equal(E.equipGear(profile, 'rook', 'armor', 'fieldweave'), true);
  profile.credits = 0;
  assert.equal(E.purchaseGear(profile, 'rook', 'targeting-lens'), false);
  assert.equal(E.validGear(rook), true);
  for (const bad of [
    { gear: { module: 'fieldweave' } }, { gearOwned: ['fieldweave','fieldweave'] },
    { gearOwned: [] }, { gear: { helmet:'fieldweave' } }, { gear: null }, { gearOwned: null }, { level:1 }
  ]) assert.equal(E.validGear({ ...rook, ...bad }), false);
  profile.expedition = { remaining:1, team:['rook'] };
  assert.equal(E.equipGear(profile, 'rook', 'armor'), false);
});

test('Equipment modifies actual battle HP, range of movement, and initiative without altering snapshots', () => {
  const profile = E.newProfile(), rook = profile.units.rook;
  rook.level = 4; profile.credits = 200;
  const plain = E.start(profile).units.find(unit => unit.id === 'rook');
  assert.ok(E.purchaseGear(profile, 'rook', 'reinforced-vest'));
  assert.ok(E.purchaseGear(profile, 'rook', 'mobility-actuator'));
  const state = E.start(profile), field = state.units.find(unit => unit.id === 'rook');
  assert.equal(field.maxHP, plain.maxHP + 4);
  assert.equal(field.hp, field.maxHP);
  for (const [stat, delta] of Object.entries({ defense:1, attack:-1, speed:-1, move:1 }))
    assert.equal(E.stats(field)[stat], E.stats(plain)[stat] + delta, stat);
  assert.equal(state.initiative.rook, E.stats(field).speed);
  assert.equal(E.maxRecruitHP(E.recruits[0], rook), field.maxHP);
  assert.ok(E.equipGear(profile, 'rook', 'module'));
  assert.equal(field.gear.module, 'mobility-actuator');
  assert.equal(state.snapshot.units.rook.gear.module, 'mobility-actuator');
});

test('Branch training unlocks unique bonus skills and Tier 3 only for the practiced branch', () => {
  let profile = E.newProfile();
  const branch = 'Sword', recruit = () => profile.units.rook;
  assert.equal(Object.keys(E.branchTechniques).length, Object.keys(E.weapons).length);
  assert.equal(new Set(Object.values(E.branchTechniques)).size, Object.keys(E.weapons).length);
  for (let clear = 0; clear < 4; clear++) {
    assert.equal(E.tierUnlocked(recruit(), branch, 3), false);
    assert.equal(E.techniqueUnlocked(recruit(), branch), clear >= 2);
    const state = E.start(profile);
    state.index = state.order.indexOf('rook');
    Object.assign(E.active(state), { x:9, y:2 });
    assert.ok(E.interact(state, 9, 1));
    profile = E.settle(state);
  }
  assert.equal(recruit().level, 5);
  assert.equal(E.tierUnlocked(recruit(), branch, 3), true);
  assert.equal(E.tierUnlocked(recruit(), 'Daggers', 3), false);
  assert.equal(E.techniqueUnlocked(recruit(), 'Daggers'), false);
  const tier1 = E.start(profile).units.find(unit => unit.id === 'rook');
  recruit().tier = 3;
  const state = E.start(profile), field = state.units.find(unit => unit.id === 'rook');
  assert.equal(E.stats(field).attack, E.stats(tier1).attack + 2);
  assert.deepEqual(field.skills, [...recruit().skills, 'Measured Cut']);
  assert.equal(recruit().skills.length, 3);
  assert.ok(state.units.filter(unit => unit.side === 'enemy').every(unit => !unit.skills.some(E.isTechnique)));
  state.index = state.order.indexOf('rook'); field.activations = 1;
  const watch = state.units.find(unit => unit.id === 'watch');
  Object.assign(field, { x:4, y:3 }); Object.assign(watch, { x:5, y:3 });
  assert.equal(E.attackBlock(state, watch, 'Measured Cut'), '');
  assert.ok(E.attack(state, watch, 'Measured Cut', () => 0));
  assert.equal(E.ready(field, 'Measured Cut'), 4);
  assert.equal(watch.counter, true);
  recruit().branch = 'Daggers'; recruit().tier = 1;
  assert.equal(E.start(profile).units.find(unit => unit.id === 'rook').skills.some(E.isTechnique), false);
});

test('Squad presets restore purchased equipment and Tier 3; legacy presets do not erase gear', () => {
  const profile = E.newProfile(), rook = profile.units.rook;
  rook.level = 5; rook.progress.Sword = 4; rook.tier = 3;
  assert.ok(E.purchaseGear(profile, 'rook', 'reinforced-vest'));
  const preset = E.captureSquad(profile);
  assert.equal(preset.units.rook.gear.armor, 'reinforced-vest');
  assert.ok(E.equipGear(profile, 'rook', 'armor'));
  const applied = E.applySquadPreset(profile, preset);
  assert.equal(applied.units.rook.gear.armor, 'reinforced-vest');
  assert.equal(applied.units.rook.tier, 3);
  assert.equal(applied.credits, profile.credits);
  const invalid = E.copy(preset);
  invalid.units.rook.gear.armor = 'fieldweave';
  assert.equal(E.applySquadPreset(profile, invalid), null);
  const legacy = E.copy(preset);
  delete legacy.units.rook.gear; legacy.units.rook.tier = 2;
  assert.equal(E.applySquadPreset(applied, legacy).units.rook.gear.armor, 'reinforced-vest');
  assert.equal(E.applySquadPreset(applied, { ...preset, units: { rook: { ...preset.units.rook, tier: 4 } } }), null);
});

test('Staff technique is an ally-only heal and conceal action and practice does not persist gear changes', () => {
  const profile = E.newProfile();
  profile.clears = { rescue:1 };
  E.updateRoster(profile);
  const dove = profile.units.dove;
  dove.level = 3; dove.progress.Staff = 2;
  assert.ok(E.setDeployment(profile, 'rook', false)); assert.ok(E.setDeployment(profile, 'dove', true));
  const state = E.start(profile), field = state.units.find(unit => unit.id === 'dove');
  state.index = state.order.indexOf('dove'); field.activations = 1; field.hp -= 5;
  assert.ok(field.skills.includes('Field Ward'));
  assert.ok(E.attack(state, field, 'Field Ward'));
  assert.equal(field.hp, field.maxHP - 1);
  assert.ok(field.status.smoke);
  const before = E.copy(profile);
  const drill = E.startTraining(profile, 'supplies', 'dove');
  assert.ok(drill);
  assert.equal(E.settle(drill), null);
  assert.deepEqual(profile, before);
});

test('Visual combat events carry authoritative critical and support outcomes without changing effects', () => {
  const { state, rook, watch }=fixture();
  const strikes=[];
  state.onStrike=(...args)=>strikes.push(args);
  const expected=E.forecast(rook,watch,null,state).critDamage;
  assert.ok(E.attack(state,watch,'',()=>0));
  const strike=strikes[0];
  assert.equal(strike[0],rook);
  assert.equal(strike[1],watch);
  assert.equal(strike[7],true);
  assert.equal(strike[3],expected);
  const profile=E.newProfile();
  profile.clears={rescue:1};E.updateRoster(profile);
  E.setDeployment(profile,'rook',false);E.setDeployment(profile,'dove',true);
  profile.units.dove.level=3;profile.units.dove.progress.Staff=2;
  const battle=E.start(profile), medic=battle.units.find(u=>u.id==='dove');
  battle.index=battle.order.indexOf('dove'); medic.activations=1;medic.hp-=6;
  let aid;
  battle.onAid=(from,to,detail)=>aid={from:from.id,to:to.id,...detail};
  assert.ok(E.attack(battle,medic,'Field Ward'));
  assert.deepEqual(aid,{from:'dove',to:'dove',name:'Field Ward',healing:4,clear:false,smoke:true,heal:true});
  assert.equal(medic.hp,medic.maxHP-2);
  assert.ok(medic.status.smoke);
  battle.turn.acted=false;medic.items=['Medkit'];
  assert.ok(E.itemAction(battle,medic,0));
  assert.equal(aid.name,'Medkit');assert.equal(aid.healing,2);assert.equal(medic.hp,medic.maxHP);
});
