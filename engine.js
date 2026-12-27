(function (root) {
  'use strict';
  const copy = value => JSON.parse(JSON.stringify(value));
  const map = [
    '###########',
    '#....#...V#',
    '#....#....#',
    '#..~......#',
    '#....###..#',
    '#..C.#....#',
    '#.........#',
    '###########'
  ];
  const items = {
    Medkit: { description: 'Restore 9 HP', heal: 9 },
    Dressing: { description: 'Clear all Burn turns', clear: 'burn' },
    Antidote: { description: 'Clear all Poison turns', clear: 'poison' },
    'Relay Patch': { description: 'Restore 1 integrity to an adjacent damaged relay', relay: true },
    'Trauma Kit': { description: 'Restore up to 12 HP to a wounded crew member', heal: 12, crewOnly: true },
    'Smoke Canister': { description: 'Give an ally +25 AVO until the end of their next activation', smoke: true }
  };
  const branchPerks = {
    Sword: 'Hold the Line · Guard gives +5 Defense instead of +3.',
    Daggers: 'Slip Past · Move through enemy tiles. End on an open tile.',
    Gun: 'Overwatch · Spend an action to take one shot at an enemy that ends a move in range before your next activation.'
  };
  const weapons = {
    Sword:   { attack: 7, defense: 4, speed: 0, dex: 0, move: 3, hit: 81, avo: 7, crit: 8, range: [1, 1] },
    Daggers: { attack: 4, defense: 0, speed: 5, dex: 4, move: 4, hit: 79, avo: 19, crit: 13, range: [1, 1] },
    Gun:     { attack: 5, defense: 1, speed: 2, dex: 2, move: 3, hit: 87, avo: 8, crit: 19, range: [2, 4] },
    Lance:   { attack: 6, defense: 3, speed: 0, dex: 0, move: 3, hit: 81, avo: 7, crit: 7, range: [1, 2] },
    Shield:  { attack: 4, defense: 6, speed: -1, dex: 0, move: 3, hit: 83, avo: 6, crit: 4, range: [1, 1] },
    Axe:     { attack: 8, defense: 2, speed: -1, dex: 0, move: 3, hit: 73, avo: 5, crit: 12, range: [1, 1] },
    Hammer:  { attack: 9, defense: 4, speed: -2, dex: 0, move: 3, hit: 73, avo: 5, crit: 7, range: [1, 1] },
    Carbine: { attack: 5, defense: 1, speed: 3, dex: 2, move: 4, hit: 84, avo: 9, crit: 11, range: [1, 3] },
    Crossbow: { attack: 7, defense: 0, speed: 0, dex: 1, move: 3, hit: 90, avo: 7, crit: 12, range: [2, 4] },
    Greatsword: { attack: 9, defense: 3, speed: -2, dex: 0, move: 3, hit: 76, avo: 7, crit: 11, range: [1, 2] },
    Staff: { attack: 3, defense: 2, speed: 1, dex: 3, move: 3, hit: 88, avo: 10, crit: 5, range: [1, 2] },
    Railgun: { attack: 9, defense: 0, speed: -3, dex: 0, move: 3, hit: 82, avo: 5, crit: 15, range: [3, 5] }
  };
  const skills = {
    'Cinder Cut': { range: [1, 2], power: 1, effect: ['burn', 2], cd: 2, description: 'Burn +2' },
    'Ember Dash': { range: [1, 1], power: 0, cd: 2, safe: true, reposition: true, description: 'Avoid counters and refresh movement after a hit' },
    'Flare Shot': { range: [2, 4], power: 0, effect: ['burn', 1], cd: 2, description: 'Burn +1' },
    'Whiteout': { range: [1, 3], power: -2, effect: ['stun', 1], cd: 3, description: 'Stun through next activation' },
    'Frost Pin': { range: [1, 3], power: 0, effect: ['root', 1], cd: 2, description: 'Root through next activation' },
    'Cold Wake': { range: [1, 3], power: 0, effect: ['slow', 1], cd: 2, description: '−4 Speed next round' },
    'Spore Dart': { range: [1, 3], power: -1, effect: ['poison', 2], cd: 2, description: 'Poison +2' },
    'Thorn Snare': { range: [1, 2], power: 0, effect: ['root', 1], cd: 2, description: 'Root through next activation' },
    'Clearwater': { range: [0, 2], clear: true, cd: 2, description: 'Clear all Burn and Poison on an ally' },
    'Fault Line': { range: [1, 2], power: 1, push: true, cd: 2, description: 'Push target one tile if clear' },
    'Stone Break': { range: [1, 1], power: 3, cd: 2, description: 'Heavy direct damage' },
    'Dust Burst': { range: [1, 3], power: 0, effect: ['slow', 1], cd: 2, description: '−4 Speed next round' }
  };
  // Existing effects, plus ally-targeted healing and concealment.
  Object.assign(skills, {
    'Hot Bolt': { range:[1,3], power:-1, effect:['burn',2], cd:2, description:'Burn +2 at short range' },
    'Static Tap': { range:[1,2], power:-1, effect:['slow',1], cd:1, description:'−4 Speed next round' },
    'Signal Veil': { range:[0,3], smoke:true, cd:3, description:'Give an ally +25 AVO through their next activation' },
    'Field Mend': { range:[0,2], heal:6, cd:2, description:'Restore up to 6 HP to an ally' },
    'Triage Bloom': { range:[0,2], heal:5, clear:true, cd:3, description:'Restore up to 5 HP and clear Burn and Poison' },
    'Heel Check': { range:[1,1], power:0, effect:['root',1], cd:1, description:'Root through next activation' },
    'Rime Jab': { range:[1,2], power:1, effect:['slow',1], cd:2, description:'−4 Speed next round' },
    'Short Circuit': { range:[1,2], power:-2, effect:['stun',1], cd:3, description:'Stun through next activation' },
    'Bitter Bolt': { range:[2,4], power:-1, effect:['poison',2], cd:2, description:'Poison +2 at range' },
    'Kiln Swing': { range:[1,2], power:2, effect:['burn',1], cd:2, description:'Heavy hit and Burn +1' },
    'Glaze Shot': { range:[2,4], power:0, effect:['root',1], cd:3, description:'Root through next activation' },
    'Shield Ram': { range:[1,1], power:0, push:true, safe:true, cd:2, description:'Push one tile and avoid counters' },
    'Brace Signal': { range:[0,1], smoke:true, clear:true, cd:3, description:'Clear Burn and Poison and give +25 AVO' },
    'Slipstream': { range:[1,2], power:-2, safe:true, reposition:true, cd:2, description:'Avoid counters and refresh movement after a hit' },
    'Gatefall': { range:[1,1], power:4, push:true, cd:3, description:'Heavy hit and push one tile' },
    'Venom Thread': { range:[1,2], power:0, effect:['poison',3], cd:3, description:'Poison +3' },
    'Needle Frost': { range:[2,3], power:1, effect:['slow',1], safe:true, cd:3, description:'Slow next round and avoid counters' },
    'Piercing Drive': { range:[1,3], power:2, safe:true, cd:3, description:'Heavy hit that avoids counters' },
    'Arc Lance': { range:[2,5], power:0, effect:['slow',1], cd:2, description:'Long-range hit and slow next round' },
    'Afterburn': { range:[1,2], power:1, effect:['burn',2], reposition:true, cd:3, description:'Burn +2 and refresh movement after a hit' },
    'Entangle': { range:[1,3], power:-2, effect:['root',2], cd:3, description:'Root for two activations' },
    'Linebreaker': { range:[1,2], power:2, push:true, effect:['slow',1], cd:3, description:'Push one tile and slow next round' },
    'Storm Verdict': { range:[1,3], power:2, effect:['stun',1], cd:4, description:'Heavy hit and Stun through next activation' },
    'Still Point': { range:[1,3], power:2, effect:['root',2], cd:4, description:'Heavy hit and Root for two activations' },
    'Ember Crown': { range:[1,2], power:2, effect:['burn',3], cd:4, description:'Heavy hit and Burn +3' }
  });
  // Enemy-only encounter abilities; no new player learning, actions, or status types.
  Object.assign(skills, {
    'Breach Strike': {range:[1,1],power:2,cd:2,enemyOnly:true,description:'Heavy close-range hit (+2 attack power).'},
    'Trip Cut': {range:[1,1],power:-1,safe:true,effect:['root',1],cd:3,enemyOnly:true,description:'Root through next activation; avoids counters.'},
    'Suppressor Bolt': {range:[2,4],power:-1,effect:['slow',1],cd:2,enemyOnly:true,description:'−4 Speed next round on a hit.'},
    'Bulwark Bash': {range:[1,1],power:-1,push:true,safe:true,cd:2,enemyOnly:true,description:'Push target one clear tile; avoids counters.'},
    'Field Stabilizer': {range:[1,2],heal:5,clear:true,cd:3,enemyOnly:true,description:'Restore up to 5 HP and clear Burn and Poison on another living hostile.'}
  });
  const specialistAbilities={vanguard:'Breach Strike',skirmisher:'Trip Cut',watch:'Suppressor Bolt',sentinel:'Bulwark Bash',medic:'Field Stabilizer'};
  const specialistPatrols=['specialists','support'];
  const specialistEncounter=patrol=>specialistPatrols.includes(patrol);
  // Physical weapon mastery is independent of Spirit learning and follows the equipped branch.
  const branchTechniques = {
    Sword: 'Measured Cut', Daggers: 'Evasive Lunge', Gun: 'Pinning Volley',
    Lance: 'Anchor Thrust', Shield: 'Bulwark Shove', Axe: 'Rending Strike',
    Hammer: 'Impact Wave', Carbine: 'Suppressive Volley', Crossbow: 'Binding Bolt',
    Greatsword: 'Long Arc', Staff: 'Field Ward', Railgun: 'Focused Discharge'
  };
  Object.assign(skills, {
    'Measured Cut': { range:[1,1], power:1, safe:true, cd:3, description:'Extra damage without retaliation' },
    'Evasive Lunge': { range:[1,1], power:-1, safe:true, reposition:true, cd:3, description:'Avoid counters and refresh movement after a hit' },
    'Pinning Volley': { range:[2,4], power:-1, effect:['root',1], cd:3, description:'Root through next activation' },
    'Anchor Thrust': { range:[1,2], power:0, effect:['root',1], cd:3, description:'Root through next activation' },
    'Bulwark Shove': { range:[1,1], power:-1, push:true, safe:true, cd:2, description:'Push one tile without retaliation' },
    'Rending Strike': { range:[1,1], power:3, cd:3, description:'Heavy direct damage' },
    'Impact Wave': { range:[1,1], power:0, push:true, effect:['slow',1], cd:3, description:'Push one tile and slow next round' },
    'Suppressive Volley': { range:[1,3], power:-1, effect:['slow',1], cd:2, description:'−4 Speed next round' },
    'Binding Bolt': { range:[2,4], power:0, effect:['root',1], cd:3, description:'Root through next activation' },
    'Long Arc': { range:[1,2], power:2, cd:3, description:'Heavy hit at up to two tiles' },
    'Field Ward': { range:[0,2], heal:4, smoke:true, cd:4, description:'Restore up to 4 HP and give an ally +25 AVO' },
    'Focused Discharge': { range:[3,5], power:1, safe:true, cd:3, description:'Long-range extra damage without retaliation' }
  });
  const gearSlots = ['armor', 'module'];
  const gearCatalog = {
    'reinforced-vest': { slot:'armor', name:'Reinforced Vest', level:2, price:45, bonuses:{ hp:4, defense:1, speed:-1 } },
    'scout-harness': { slot:'armor', name:'Scout Harness', level:2, price:45, bonuses:{ speed:1, avo:5, defense:-1 } },
    'fieldweave': { slot:'armor', name:'Fieldweave Jacket', level:4, price:75, bonuses:{ hp:3, avo:4 } },
    'targeting-lens': { slot:'module', name:'Targeting Lens', level:2, price:45, bonuses:{ hit:6, defense:-1 } },
    'guard-matrix': { slot:'module', name:'Guard Matrix', level:3, price:60, bonuses:{ defense:1, hit:-3 } },
    'mobility-actuator': { slot:'module', name:'Mobility Actuator', level:4, price:75, bonuses:{ move:1, attack:-1 } }
  };
  const refinementCost = { alloy: 2, credits: 40 };
  const refinementBonus = gear => gear.slot === 'armor' ? { defense: 1 } : { hit: 4 };
  const specializations = {
    vanguard: { name:'Vanguard', bonuses:{ hp:3, defense:1, speed:-1 }, detail:'Hold the line with extra durability.' },
    pathfinder: { name:'Pathfinder', bonuses:{ move:1, defense:-1 }, detail:'Reach objectives and flank faster at a defensive cost.' },
    marksman: { name:'Marksman', bonuses:{ hit:6, attack:1, hp:-3 }, detail:'Improve precise attacks at the cost of starting HP.' }
  };
  function specializationUnlocked(unit) {
    return unit.level >= 5 && Object.keys(weapons).reduce((sum, branch) => sum + (unit.progress?.[branch] ?? 0), 0) >= 4;
  }
  function validSpecialization(unit) {
    return unit.specialization === undefined || unit.specialization === '' ||
      (typeof unit.specialization === 'string' && Object.hasOwn(specializations, unit.specialization) && specializationUnlocked(unit));
  }
  function setSpecialization(profile, id, role) {
    const unit = Object.hasOwn(profile.units, id) && profile.units[id];
    if (!unit || typeof role !== 'string' || expeditionAway(profile, id) || !validSpecialization({ ...unit, specialization:role })) return false;
    unit.specialization = role;
    return true;
  }
  const isTechnique = name => Object.values(branchTechniques).includes(name);
  function techniqueUnlocked(unit, branch = unit.branch) {
    return Object.hasOwn(branchTechniques, branch) && unit.level >= 3 && (unit.progress?.[branch] ?? 0) >= 2;
  }
  function validGear(unit) {
    const owned = unit.gearOwned === undefined ? [] : unit.gearOwned;
    const equipped = unit.gear === undefined ? {} : unit.gear;
    if (!Array.isArray(owned) || new Set(owned).size !== owned.length ||
        !owned.every(id => typeof id === 'string' && Object.hasOwn(gearCatalog, id) && unit.level >= gearCatalog[id].level) ||
        !equipped || typeof equipped !== 'object' || Array.isArray(equipped)) return false;
    const refined = unit.gearRefined === undefined ? [] : unit.gearRefined;
    return Array.isArray(refined) && new Set(refined).size === refined.length &&
      refined.every(id => owned.includes(id) && unit.level >= 5) &&
      Object.entries(equipped).every(([slot, id]) =>
      gearSlots.includes(slot) && owned.includes(id) && gearCatalog[id].slot === slot);
  }
  function gearBonuses(unit) {
    const bonuses = {};
    if (!validGear(unit)) return bonuses;
    for (const id of Object.values(unit.gear ?? {})) {
      for (const [stat, value] of Object.entries(gearCatalog[id].bonuses)) {
        bonuses[stat] = (bonuses[stat] ?? 0) + value;
      }
      if (unit.gearRefined?.includes(id)) for (const [stat,value] of Object.entries(refinementBonus(gearCatalog[id]))) {
        bonuses[stat] = (bonuses[stat] ?? 0) + value;
      }
    }
    return bonuses;
  }
  function loadoutBonuses(unit) {
    const bonuses = gearBonuses(unit);
    if (validSpecialization(unit) && unit.specialization) {
      for (const [stat,value] of Object.entries(specializations[unit.specialization].bonuses)) {
        bonuses[stat] = (bonuses[stat] ?? 0) + value;
      }
    }
    return bonuses;
  }
  function canRefineGear(profile, recruitId, id) {
    const unit = Object.hasOwn(profile.units, recruitId) && profile.units[recruitId];
    return Boolean(unit && Object.hasOwn(gearCatalog, id) && validGear(unit) && unit.level >= 5 &&
      campLevel(profile, 'workshop') >= 2 && !expeditionAway(profile, recruitId) &&
      unit.gearOwned?.includes(id) && !unit.gearRefined?.includes(id) &&
      Number.isSafeInteger(profile.credits) && profile.credits >= refinementCost.credits &&
      Number.isSafeInteger(profile.alloy) && profile.alloy >= refinementCost.alloy);
  }
  function refineGear(profile, recruitId, id) {
    if (!canRefineGear(profile, recruitId, id)) return false;
    profile.credits -= refinementCost.credits;
    profile.alloy -= refinementCost.alloy;
    const unit = profile.units[recruitId];
    unit.gearRefined = [...(unit.gearRefined ?? []), id];
    return true;
  }
  function purchaseGear(profile, recruitId, id) {
    const unit = Object.hasOwn(profile.units, recruitId) && profile.units[recruitId];
    const gear = Object.hasOwn(gearCatalog, id) && gearCatalog[id];
    if (!unit || !gear || !validGear(unit) || expeditionAway(profile, recruitId) ||
        unit.level < gear.level || (unit.gearOwned ?? []).includes(id) ||
        !Number.isSafeInteger(profile.credits) || profile.credits < gear.price) return false;
    profile.credits -= gear.price;
    unit.gearOwned = [...(unit.gearOwned ?? []), id];
    unit.gear = { ...unit.gear, [gear.slot]: id };
    return true;
  }
  function equipGear(profile, recruitId, slot, id = '') {
    const unit = Object.hasOwn(profile.units, recruitId) && profile.units[recruitId];
    if (!unit || !gearSlots.includes(slot) || !validGear(unit) || expeditionAway(profile, recruitId)) return false;
    if (id && (!(unit.gearOwned ?? []).includes(id) || gearCatalog[id].slot !== slot)) return false;
    unit.gear = { ...unit.gear };
    if (id) unit.gear[slot] = id;
    else delete unit.gear[slot];
    return true;
  }
  const isAid = skill => Boolean(skill?.clear || skill?.heal || skill?.smoke);
  const traits = {
    'Steady Hand': { hit: 6, description: '+6 HIT' },
    'Quick Step': { avo: 5, description: '+5 AVO' },
    'Keen Eye': { crit: 5, description: '+5 crit' },
    'Rescue Bond': { defense: 2, description: '+2 Defense. Earn by clearing the rescue with Rook deployed.' }
  };
  const recruits = [
    { id: 'rook', name: 'Rook', spirit: 'Fire', hp: 25, attack: 4, speed: 7, dex: 2, branches: ['Sword', 'Daggers', 'Gun'], learning: ['Cinder Cut', 'Ember Dash', 'Flare Shot'], x: 1, y: 2 },
    { id: 'iven', name: 'Iven', spirit: 'Ice', hp: 23, attack: 3, speed: 8, dex: 2, branches: ['Lance', 'Shield', 'Gun'], learning: ['Whiteout', 'Frost Pin', 'Cold Wake'], x: 1, y: 3 },
    { id: 'nera', name: 'Nera', spirit: 'Bloom', hp: 22, attack: 3, speed: 7, dex: 3, branches: ['Gun', 'Daggers', 'Lance'], learning: ['Spore Dart', 'Thorn Snare', 'Clearwater'], x: 2, y: 2 },
    { id: 'tarn', name: 'Tarn', spirit: 'Stone', hp: 28, attack: 4, speed: 5, dex: 1, branches: ['Hammer', 'Axe', 'Railgun'], learning: ['Fault Line', 'Stone Break', 'Dust Burst'], x: 2, y: 3 }
  ];
  const technician = { id: 'vey', name: 'Vey', spirit: 'Spark', technician: true, hp: 23, attack: 3,
    speed: 6, dex: 2, branches: ['Shield', 'Gun', 'Hammer'], learning: ['Clearwater'], x: 1, y: 2 };
  const deploymentLimit = 4;
  const summonPool = [
    { id: 'cairn', name: 'Cairn', spirit: 'Stone', hp: 27, attack: 3, speed: 5, dex: 1,
      branches: ['Hammer', 'Shield', 'Lance'], learning: ['Fault Line', 'Stone Break', 'Dust Burst'] },
    { id: 'sable', name: 'Sable', spirit: 'Fire', hp: 22, attack: 4, speed: 8, dex: 2,
      branches: ['Daggers', 'Sword', 'Gun'], learning: ['Ember Dash', 'Cinder Cut', 'Flare Shot'] },
    { id: 'lumen', name: 'Lumen', spirit: 'Bloom', hp: 23, attack: 3, speed: 6, dex: 3,
      branches: ['Gun', 'Lance', 'Shield'], learning: ['Clearwater', 'Thorn Snare', 'Spore Dart'] }
  ];
  // HP, Attack, Speed and Dexterity define the base profile for each primary weapon.
  const recruitProfiles = {
    Crossbow:[22,3,6,3], Carbine:[23,3,7,2], Staff:[22,2,6,4],
    Axe:[27,4,5,2], Lance:[25,3,6,2], Daggers:[21,3,8,3],
    Greatsword:[26,4,5,2], Shield:[28,3,5,1], Railgun:[23,4,6,3],
    Sword:[24,4,7,2], Hammer:[28,4,4,1]
  };
  const appearances = ['#b37c62','#e6b397','#98614e','#bf906c','#78503e','#d2a28a'];
  const recruitExpansion = [
    ['ashby','Ashby',1,'Fire','Crossbow','Daggers/Sword','Hot Bolt/Ember Dash/Flare Shot','Patient trapper who counts every bolt twice.','hood','#7c4549'],
    ['brass','Brass',1,'Spark','Carbine','Gun/Shield','Static Tap/Signal Veil/Flare Shot','Talks through repairs as if the equipment can hear.','crop','#786342'],
    ['dove','Dove',1,'Bloom','Staff','Gun/Lance','Field Mend/Clearwater/Thorn Snare','A night-shift medic with an unexpectedly sharp sense of humor.','braid','#5e647e'],
    ['flint','Flint',1,'Stone','Axe','Hammer/Shield','Heel Check/Fault Line/Stone Break','Never takes credit for work the crew did together.','crest','#696270'],
    ['morrow','Morrow',1,'Ice','Lance','Crossbow/Shield','Rime Jab/Frost Pin/Cold Wake','Keeps a pocket journal of routes nobody else remembers.','hood','#3b647b'],
    ['piper','Piper',1,'Spark','Daggers','Carbine/Crossbow','Short Circuit/Signal Veil/Static Tap','Bets on everything, including which door is unlocked.','crest','#80634d'],
    ['briar','Briar',2,'Bloom','Crossbow','Staff/Gun','Bitter Bolt/Thorn Snare/Field Mend','Greets every stray cat by the same name.','braid','#656445'],
    ['cinder','Cinder',2,'Fire','Greatsword','Axe/Sword','Kiln Swing/Hot Bolt/Cinder Cut','Laughs when plans go wrong and starts drawing up another.','crop','#804635'],
    ['fable','Fable',2,'Ice','Carbine','Crossbow/Lance','Glaze Shot/Rime Jab/Cold Wake','Tells tall stories but gives uncannily accurate directions.','braid','#516384'],
    ['gannet','Gannet',2,'Stone','Shield','Hammer/Crossbow','Shield Ram/Heel Check/Brace Signal','Stands between arguments before they become fights.','hood','#79684e'],
    ['hush','Hush',2,'Spark','Daggers','Staff/Carbine','Short Circuit/Slipstream/Static Tap','Says little on comms and writes elaborate thank-you notes.','hood','#66607e'],
    ['maris','Maris',2,'Bloom','Staff','Lance/Shield','Triage Bloom/Field Mend/Clearwater','Insists everyone eats before the mission briefing.','crest','#53746d'],
    ['alden','Alden',3,'Stone','Greatsword','Shield/Hammer','Gatefall/Kiln Swing/Brace Signal','A former scaffold foreman who measures everything by eye.','crop','#826c54'],
    ['clove','Clove',3,'Bloom','Daggers','Crossbow/Staff','Venom Thread/Bitter Bolt/Slipstream','Remembers birthdays and forgets rank on purpose.','braid','#795469'],
    ['freya','Freya',3,'Ice','Crossbow','Carbine/Gun','Glaze Shot/Needle Frost/Rime Jab','A meticulous spotter who can find a joke in any report.','crest','#525f8d'],
    ['keel','Keel',3,'Stone','Lance','Shield/Axe','Shield Ram/Piercing Drive/Dust Burst','Breaks awkward silences with weather predictions.','hood','#706648'],
    ['nova','Nova',3,'Spark','Railgun','Carbine/Staff','Arc Lance/Static Tap/Short Circuit','Speaks faster when excited and slower when scared.','crop','#867447'],
    ['serein','Serein',3,'Fire','Sword','Carbine/Greatsword','Afterburn/Hot Bolt/Slipstream','An old courier who expects doors to have two exits.','braid','#854955'],
    ['cobalt','Cobalt',4,'Ice','Railgun','Crossbow/Lance','Needle Frost/Glaze Shot/Whiteout','Refuses to boast about a shot until the crew is home.','hood','#436486'],
    ['dahlia','Dahlia',4,'Bloom','Staff','Crossbow/Shield','Triage Bloom/Venom Thread/Entangle','A blunt field botanist who takes failing equipment personally.','braid','#72566c'],
    ['ferris','Ferris',4,'Stone','Hammer','Greatsword/Shield','Gatefall/Linebreaker/Shield Ram','Takes the longest jobs and leaves quiet notes for the next shift.','crop','#725a46'],
    ['kestrel','Kestrel',4,'Spark','Carbine','Daggers/Railgun','Arc Lance/Slipstream/Signal Veil','Never gambles on a teammate and never turns down a race.','crest','#7f7041'],
    ['oriel','Oriel',4,'Fire','Greatsword','Sword/Axe','Afterburn/Kiln Swing/Linebreaker','Keeps spare gloves on hand for rookies in the cold.','braid','#8a5040'],
    ['vesper','Vesper',4,'Ice','Lance','Shield/Staff','Needle Frost/Brace Signal/Piercing Drive','Speaks softly and makes decisions quickly.','hood','#585981'],
    ['aurelia','Aurelia',5,'Spark','Railgun','Staff/Carbine','Arc Lance/Storm Verdict/Signal Veil','A calm dispatcher who can cut through panic on a crowded channel.','crest','#938051'],
    ['bront','Bront',5,'Stone','Greatsword','Hammer/Shield','Gatefall/Linebreaker/Brace Signal','Folds paper animals for the people he extracts.','crop','#83725c'],
    ['eir','Eir',5,'Ice','Lance','Crossbow/Railgun','Still Point/Needle Frost/Piercing Drive','Demands clean exits, written plans, and very strong tea.','braid','#496686'],
    ['lyric','Lyric',5,'Bloom','Staff','Daggers/Crossbow','Triage Bloom/Entangle/Venom Thread','Remembers patients by the songs they request.','hood','#725976'],
    ['sirocco','Sirocco',5,'Fire','Daggers','Greatsword/Carbine','Afterburn/Ember Crown/Slipstream','Treats a bad situation like a puzzle and hates leaving one unfinished.','crest','#984f44'],
    ['solan','Solan',5,'Spark','Shield','Carbine/Staff','Storm Verdict/Shield Ram/Signal Veil','A steady rescue lead who takes the last seat on every transport.','crop','#687685']
  ].map(([id, name, stars, spirit, primary, alternate, moves, bio, hair, uniform], index) => {
    const [hp, attack, speed, dex] = recruitProfiles[primary];
    return { id, name, stars, spirit, hp: hp + index % 3, attack,
      speed: speed + Number(index % 4 === 0), dex: dex + Number(index % 4 === 1),
      branches: [primary, ...alternate.split('/')],
      learning: [...moves.split('/'), { Fire:'Cinder Cut', Ice:'Cold Wake', Bloom:'Clearwater', Stone:'Dust Burst', Spark:'Static Tap' }[spirit]].filter((move, i, all) => all.indexOf(move) === i),
      bio, appearance: { hair, uniform, skin: appearances[index % appearances.length] } };
  });
  summonPool.push(...recruitExpansion);
  const campaignRecruits = { rescue: 'dove', service: 'gannet', missing: 'vey' };
  const promotionMax = 10;
  const bannerOdds = [22, 28, 28, 16, 6];
  const starsOf = unit => unit.stars ?? 3;
  const bannerRoster = profile => [...summonPool, ...recruits, ...(profile.units.vey ? [technician] : [])];
  const starGrowth = unit => starsOf(unit) - 3;
  const promotionOf = unit => Number.isInteger(unit?.promotion) ?
    Math.max(0, Math.min(promotionMax, unit.promotion)) : 0;

  const cosmetics = {
    rookfield: { name: 'Rook Field Coat & Crop', slot: 'outfit', cost: 0, recruit: 'rook', colors: ['#b7c7dc','#23263b','#43566c'] },
    signalweave: { name: 'Signalweave Coat', slot: 'outfit', cost: 45, colors: ['#b892df','#3d3158','#775fa4'] },
    copperfield: { name: 'Copperfield Armor', slot: 'outfit', cost: 45, colors: ['#d69d66','#513b39','#987050'] },
    harborblue: { name: 'Harbor Blue Uniform', slot: 'outfit', cost: 45, colors: ['#83b2cd','#253c57','#507492'] },
    prismwake: { name: 'Prism Wake', slot: 'effect', cost: 35, colors: ['#f1a4d5','#6a3d7a','#ab77da'] },
    pumpjacket: { name: 'Pump Station Field Jacket', slot: 'outfit', mission: 'echoes', colors: ['#648884', '#263b42', '#3d625e'] },
    salvagespark: { name: 'Salvage Spark', slot: 'effect', expedition: true, colors: ['#ffc47e', '#8c4b49', '#ed8056'] },
    relaycrest: { name: 'Relay Crest', slot: 'effect', challenge: true, colors: ['#a8f6dc', '#3e9486', '#74cdb6'] },
    gauntletcoat: { name: 'Circuit Marshal', slot: 'outfit', gauntlets: true, colors: ['#c6c5da','#30273f','#846e9c'] },
    glasslinecoat: { name: 'Glassline Fieldcoat', slot: 'outfit', mission: 'glasslineexit', colors: ['#c2b2ed','#24283e','#7379a8'] },
    commandweave: { name: 'Command Weave', slot: 'outfit', honors: 12, colors: ['#e2cfff','#33283f','#9b84bc'] },
    distinction: { name: 'Distinction Arc', slot: 'effect', honors: 30, colors: ['#fff3cd','#76548d','#d5b4fb'] },
    nightwatch: { name: 'Nightwatch', slot: 'outfit', cost: 60, price: '$2.99', colors: ['#8770bd', '#342452', '#554174'] },
    silverline: { name: 'Silverline', slot: 'outfit', cost: 60, price: '$2.99', colors: ['#dce5f3', '#77869c', '#a8b6ce'] },
    cinder: { name: 'Cinder Patrol', slot: 'outfit', cost: 60, price: '$2.99', colors: ['#ca9569', '#5c322b', '#915943'] },
    violetflare: { name: 'Violet Flare', slot: 'effect', cost: 40, price: '$2.99', colors: ['#e5b3ff', '#8055a9', '#b57bdd'] },
    frostglow: { name: 'Frostglow', slot: 'effect', cost: 40, price: '$2.99', colors: ['#b2fcff', '#3b879a', '#78d9e1'] },
    goldtrace: { name: 'Gold Trace', slot: 'effect', cost: 40, price: '$2.99', colors: ['#ffe19a', '#9b632e', '#d99d55'] }
  };

  function unlockCosmetic(profile, id) {
    if (!Object.hasOwn(cosmetics, id) || profile.cosmeticsOwned.includes(id)) return false;
    const item = cosmetics[id];
    if (item.challenge || item.expedition || item.mission || item.honors || item.gauntlets || profile.styleTokens < item.cost) return false;
    profile.styleTokens -= item.cost;
    profile.cosmeticsOwned.push(id);
    return true;
  }

  function equipCosmetic(profile, recruit, slot, id) {
    if (!Object.hasOwn(profile.units, recruit) || !['outfit', 'effect'].includes(slot)) return false;
    if (id && (!profile.cosmeticsOwned.includes(id) || cosmetics[id]?.slot !== slot || (cosmetics[id]?.recruit && cosmetics[id].recruit!==recruit))) return false;
    const unit = profile.units[recruit];
    unit.cosmetics ??= {};
    unit.cosmetics[slot] = id;
    return true;
  }

  function saveLook(profile, recruit, slot, look) {
    const unit = Object.hasOwn(profile.units, recruit) && profile.units[recruit];
    if (!unit || !['1', '2'].includes(slot)) return false;
    for (const type of ['outfit', 'effect']) {
      const id = look[type];
      if (id && (!profile.cosmeticsOwned.includes(id) || cosmetics[id]?.slot !== type || (cosmetics[id]?.recruit && cosmetics[id].recruit!==recruit))) return false;
    }
    unit.looks ??= {};
    unit.looks[slot] = { outfit: look.outfit || '', effect: look.effect || '' };
    return true;
  }

  function applyLook(profile, recruit, slot) {
    if (!['1', '2'].includes(slot)) return false;
    const look = profile.units[recruit]?.looks?.[slot];
    if (!look || !saveLook(profile, recruit, slot, look)) return false;
    profile.units[recruit].cosmetics = { ...look };
    return true;
  }

  const summonPrice = 100;
  const duplicateCredits = 35;
  const supplyShop = { Medkit: 20, Dressing: 12, Antidote: 12, 'Relay Patch': 30,
    'Trauma Kit': 30, 'Smoke Canister': 25 };
  const contracts = [
    { id: 'fast-rescue', title: 'Against the Clock', episode: 'rescue', reward: 60,
      description: 'Replay Lower Section Rescue and clear within four rounds.', met: recap => recap.rounds <= 4 },
    { id: 'signal', title: 'Signal Intact', episode: 'siege', reward: 80,
      description: 'Replay Relay Under Siege and finish with all six relay integrity.', met: recap => recap.relayIntegrity === 6 },
    { id: 'headcount', title: 'Full Headcount', episode: 'missing', reward: 100,
      description: 'Replay The Missing Crew and extract both crew members.', met: recap => recap.crewExtracted === 2 },
    { id: 'service-team', title: 'All Present', episode: 'service', reward: 65,
      description: 'Replay Service Line with a full four-person squad and finish with everyone standing.',
      met: recap => recap.deployed === deploymentLimit && recap.standing === recap.deployed },
    { id: 'junction-ready', title: 'Resourceful', episode: 'blackout', reward: 85,
      description: 'Replay Blackout with a full squad, everyone standing, and at most one field supply used.',
      met: recap => recap.deployed === deploymentLimit && recap.standing === recap.deployed && recap.suppliesUsed <= 1 }
  ];
  const enemies = [
    { id: 'watch', name: 'Gate Watch', branch: 'Sword', hp: 18, attack: 1, speed: 6, dex: 1, x: 5, y: 3 },
    { id: 'shot', name: 'Ash Marksman', branch: 'Gun', hp: 16, attack: 1, speed: 5, dex: 1, x: 8, y: 3, aiSkill: 'Flare Shot' },
    { id: 'jail', name: 'Vault Warden', branch: 'Lance', hp: 21, attack: 2, speed: 4, dex: 1, x: 8, y: 2 }
  ];
  const episodes = {
    rescue: {
      title: 'Lower Section Rescue', location: 'Maintenance vault', map, enemies,
      pickup: { x: 3, y: 5, item: 'Medkit' },
      briefing: '“The relay sealed us in when the line blew. We can hear boots outside the vault.”',
      objective: 'Reach the vault relay and interact to release the crew.',
      route: 'Take the central breach or circle through the south service passage.',
      victory: 'Crew rescued', debrief: '“The door moved. We see your lights. We’re coming out.”'
    },
    service: {
      title: 'Service Line', requires: 'rescue', location: 'Freight lift',
      map: [
        '###########',
        '#...#....L#',
        '#...#..C..#',
        '#.........#',
        '#.###.##..#',
        '#..C...#..#',
        '#.~..P....#',
        '###########'
      ],
      enemies: [
        { id: 'runner', name: 'Line Runner', branch: 'Daggers', hp: 16, attack: 1, speed: 5, dex: 1, x: 4, y: 5 },
        { id: 'sentry', name: 'Freight Sentry', branch: 'Gun', hp: 18, attack: 1, speed: 5, dex: 1, x: 8, y: 3 },
        { id: 'warden', name: 'Lift Guard', branch: 'Shield', hp: 21, attack: 2, speed: 5, dex: 1, x: 8, y: 2 }
      ],
      pickup: { x: 3, y: 5, item: 'Dressing' },
      briefing: '“We made it out of the vault. The freight lift is dead. Power it from the south junction and we’ll follow your signal up.”',
      objective: 'Restore power at the south junction, then extract from the freight lift.',
      route: 'The central lane is exposed. The south passage leads to the power junction.',
      victory: 'Extraction complete', debrief: '“The lift is moving. Everyone from the vault is aboard.”'
    },
    siege: {
      title: 'Relay Under Siege', requires: 'service', location: 'Evacuation platform',
      map: [
        '###########',
        '#....#....#',
        '#...C.....#',
        '#..R..###.#',
        '#.....###.#',
        '#...C.....#',
        '#....#....#',
        '###########'
      ],
      deploy: { rook: { x: 3, y: 2 }, iven: { x: 4, y: 3 }, nera: { x: 2, y: 3 }, tarn: { x: 4, y: 4 } },
      defense: { x: 3, y: 3, integrity: 6, rounds: 3 },
      enemies: [
        { id: 'striker', name: 'North Striker', branch: 'Sword', hp: 19, attack: 2, speed: 6, dex: 1, x: 7, y: 2 },
        { id: 'gunner', name: 'North Gunner', branch: 'Gun', hp: 17, attack: 2, speed: 4, dex: 2, x: 9, y: 2 },
        { id: 'saboteur', name: 'South Saboteur', branch: 'Daggers', hp: 17, attack: 2, speed: 5, dex: 2, x: 7, y: 5 },
        { id: 'breaker', name: 'South Breaker', branch: 'Hammer', hp: 23, attack: 2, speed: 4, dex: 1, x: 9, y: 5 }
      ],
      pickup: { x: 2, y: 5, item: 'Medkit' },
      briefing: '“We’re off the lift. Keep that relay alive until we get the last crew through.”',
      objective: 'Keep the evacuation relay online for three full rounds.',
      route: 'Enemy units can spend their action to damage the relay from its tile or an adjacent tile.',
      victory: 'Evacuation secured', debrief: '“Last crew is through. You can pull back.”'
    },
    missing: {
      title: 'The Missing Crew', requires: 'siege', location: 'Maintenance Annex',
      map: [
        '###########',
        '#...#...S.#',
        '#...##....#',
        '#X........#',
        '#.#####...#',
        '#..C.C..S.#',
        '#..C......#',
        '###########'
      ],
      escort: { site: { x: 8, y: 5 }, count: 2 },
      enemies: [
        { id: 'annex-sentry', name: 'Annex Sentry', branch: 'Gun', hp: 19, attack: 2, speed: 4, dex: 2, x: 6, y: 3 },
        { id: 'annex-runner', name: 'Annex Runner', branch: 'Daggers', hp: 17, attack: 1, speed: 5, dex: 2, x: 9, y: 2 },
        { id: 'annex-guard', name: 'Annex Guard', branch: 'Shield', hp: 21, attack: 1, speed: 4, dex: 1, x: 9, y: 6 }
      ],
      pickup: { x: 3, y: 5, item: 'Medkit' },
      briefing: '“We’re two short. Check the north office and the south workshop before we close the platform.”',
      objective: 'Search the annex and escort at least one crew member to extraction.',
      route: 'The central lane is direct and exposed. The south corridor offers cover on the longer route back.',
      victory: 'Crew extracted', debrief: '“Extraction confirmed. We’ll take the crew from here.”'
    },
    blackout: {
      title: 'Blackout Junction', requires: 'missing', location: 'Distribution Junction',
      map: [
        '###########',
        '#..a.#...J#',
        '#....A.C..#',
        '#....#....#',
        '#....#....#',
        '#..b.B.C..#',
        '#.........#',
        '###########'
      ],
      gates: {
        A: { name: 'North', x: 5, y: 2 },
        B: { name: 'South', x: 5, y: 5 }
      },
      enemies: [
        { id: 'junction-sapper', name: 'Gate Saboteur', sabotage: true, branch: 'Daggers', hp: 18, attack: 2, speed: 4, dex: 2, x: 7, y: 3 },
        { id: 'junction-sentry', name: 'Junction Sentry', branch: 'Gun', hp: 20, attack: 2, speed: 5, dex: 2, x: 8, y: 2 },
        { id: 'junction-guard', name: 'Crossing Guard', branch: 'Shield', hp: 23, attack: 2, speed: 4, dex: 1, x: 8, y: 5 }
      ],
      pickup: { x: 3, y: 4, item: 'Medkit' },
      briefing: '“The junction is still dark. Feed both breaker lines, then bring the control station online.”',
      objective: 'Activate both breakers in either order, then interact with the control station.',
      route: 'Each breaker opens its gate for both sides. The south bypass stays open. Vey can repair sabotaged gates.',
      victory: 'Junction restored', debrief: '“Power is back. We have a route through the junction.”'
    },
    lastlight: {
      title: 'Last Light', requires: 'blackout', location: 'Departure Platform',
      map: [
        '###########',
        '#....#...F#',
        '#..C.#....#',
        '#.........#',
        '#.....#R.X#',
        '#..C..#C..#',
        '#.........#',
        '###########'
      ],
      departure: { x: 7, y: 4, rounds: 2, integrity: 5, crew: [{ x: 8, y: 2 }, { x: 9, y: 2 }] },
      enemies: [
        { id: 'platform-pursuer', name: 'Platform Pursuer', branch: 'Sword', hp: 19, attack: 2, speed: 6, dex: 1, x: 5, y: 3 },
        { id: 'platform-marksman', name: 'Platform Marksman', branch: 'Gun', hp: 17, attack: 1, speed: 4, dex: 1, x: 6, y: 6 },
        { id: 'platform-raider', name: 'Platform Raider', branch: 'Daggers', hp: 18, attack: 1, speed: 5, dex: 2, x: 3, y: 6 }
      ],
      pickup: { x: 3, y: 5, item: 'Smoke Canister' },
      briefing: '“Last transport is waiting at the platform. Clear the path and open the boarding lane from the far console.”',
      objective: 'Open the platform, protect the signal while the crew boards, then get your squad aboard.',
      route: 'The center lane is direct. The south approach gives you another route into the platform.',
      victory: 'Last transport away', debrief: '“We’re through. The Lower Section sealed behind us. Everyone who reached the transport is safe.”'
      },
    secondsignal: {
      title: 'Second Signal', requires: 'lastlight', location: 'Pump Service Station',
      map: [
        '###########',
        '#....#....#',
        '#..C.#..a.#',
        '#.........#',
        '##.##..C..#',
        '#XA....#..#',
        '##..~.....#',
        '###########'
      ],
      gates: { A: { name: 'Service exit', x: 2, y: 5 } },
      escort: { count: 1, caller: { x: 9, y: 2, name: 'Len' } },
      enemies: [
        { id: 'pump-sentry', name: 'Pump Sentry', branch: 'Gun', hp: 18, attack: 1, speed: 5, dex: 1, x: 6, y: 3 },
        { id: 'station-watch', name: 'Station Watch', branch: 'Shield', hp: 22, attack: 1, speed: 4, dex: 1, x: 8, y: 4 },
        { id: 'service-runner', name: 'Service Runner', branch: 'Daggers', hp: 16, attack: 1, speed: 5, dex: 1, x: 5, y: 6 }
      ],
      pickup: { x: 4, y: 5, item: 'Medkit' },
      briefing: '“Dispatch traced the call to the pump service station. The caller can reach us by radio, but the service exit won’t open.”',
      objective: 'Restore the service exit at the station console, then escort the caller to extraction.',
      route: 'The central corridor reaches the console. The southwest exit stays shut until the controls are restored.',
      victory: 'Caller extracted',
      debrief: '“Len, pump maintenance. That was me on the radio. A pressure trip sealed the station, and the exit stayed latched after the pumps stopped. I could reach the radio from the booth. That was about it.”'
    },
    transfer: {
      title: 'The Transfer Station', requires: 'secondsignal', location: 'Lower Section transfer station',
      map: [
        '###########',
        '#X#########',
        '#....#..D.#',
        '#..C...C..#',
        '###.#####.#',
        '###.#####.#',
        '###.......#',
        '###########'
      ],
      stationLog: { x: 8, y: 2 },
      enemies: [
        { id: 'cargo-watch', name: 'Cargo Watch', branch: 'Shield', hp: 23, attack: 1, speed: 4, dex: 1, x: 5, y: 3 },
        { id: 'booth-sentry', name: 'Booth Sentry', branch: 'Gun', hp: 18, attack: 2, speed: 5, dex: 1, x: 7, y: 2 },
        { id: 'maintenance-patrol', name: 'Maintenance Patrol', branch: 'Daggers', hp: 17, attack: 1, speed: 5, dex: 1, x: 6, y: 6 }
      ],
      pickup: { x: 3, y: 5, item: 'Smoke Canister' },
      briefing: '“The transfer station keeps a copy of every gate command. The log should tell us why the pump exit stayed shut.”',
      objective: 'Use Interact at the booth to collect the station log. End the carrier’s activation on extraction.',
      route: 'Cross the cargo floor or follow the longer south maintenance corridor around to the booth. If the carrier falls, recover the log with Interact.',
      victory: 'Station log extracted',
      debrief: '“The pressure trip stopped the pumps, but the exit stayed locked because of a remote hold. The command came through the transfer station. The originating terminal is missing from this copy.”'
    },
    signalorigin: {
      title: 'Signal Origin', requires: 'transfer', location: 'Lower Section switching room',
      map: [
        '###########',
        '#.........#',
        '#...N#C...#',
        '#..#..R...#',
        '#..#..#...#',
        '#...T.C...#',
        '#.........#',
        '###########'
      ],
      tracePanels: { N: 'north access panel', T: 'south access panel' },
      defense: { x: 6, y: 3, integrity: 7, rounds: 3 },
      enemies: [
        { id: 'switch-guard', name: 'Switch Guard', branch: 'Shield', hp: 22, attack: 2, speed: 4, dex: 1, x: 8, y: 3 },
        { id: 'line-sentry', name: 'Line Sentry', branch: 'Gun', hp: 17, attack: 1, speed: 4, dex: 1, x: 8, y: 1 },
        { id: 'conduit-patrol', name: 'Conduit Patrol', branch: 'Daggers', hp: 17, attack: 1, speed: 5, dex: 1, x: 8, y: 6 }
      ],
      pickup: { x: 3, y: 5, item: 'Relay Patch' },
      briefing: '“The transfer log points to a switching room. Power the trace from either access panel and keep the relay alive until it identifies the sending terminal.”',
      objective: 'Power the trace from either access panel, then protect the relay.',
      route: 'The north panel opens into the relay approach. The longer south route has a spare Relay Patch and cover near the chamber.',
      victory: 'Signal origin confirmed',
      debrief: '“The hold order came from an old dispatch terminal at the East Freight Exchange. The trace gives us a terminal, but the command carried no operator name.”'
    },
    exchange: {
      title: 'East Freight Exchange', requires: 'signalorigin', location: 'East Freight Exchange',
      map: [
        '###########',
        '#..C###OOO#',
        '#....##OOD#',
        '#X.....OOO#',
        '#..##.###U#',
        '#..C#.###C#',
        '#.........#',
        '###########'
      ],
      stationLog: { x: 9, y: 2 },
      cargoName: 'dispatch record',
      lockdown: { recruit: 7, agent: 6, veteran: 5, commander: 4 },
      enemies: [
        { id: 'lane-warden', name: 'Lane Warden', branch: 'Shield', hp: 24, attack: 2, speed: 4, dex: 1, x: 6, y: 3 },
        { id: 'dispatch-watch', name: 'Dispatch Watch', branch: 'Gun', hp: 19, attack: 2, speed: 5, dex: 1, x: 8, y: 2 },
        { id: 'stair-patrol', name: 'Stair Patrol', branch: 'Daggers', hp: 18, attack: 1, speed: 4, dex: 1, x: 8, y: 6 }
      ],
      pickup: { x: 9, y: 5, item: 'Smoke Canister' },
      briefing: '“We found the terminal that sent the order. The moment you enter dispatch, the exchange starts sealing its exits. Get the dispatch record out before it locks down.”',
      objective: 'Enter dispatch, recover the dispatch record, and extract before lockdown.',
      route: 'The loading lane is direct and exposed. The south service stairs approach dispatch from behind cover. Extraction is at the west end of the loading lane.',
      victory: 'Dispatch record secured',
      debrief: '“The authorization came from the Lower Section Transit Authority, North Control Annex. The terminal here only relayed it. We have the authorization site now.”'
    },
    echoes: {
      title: 'Echoes Below', expedition: 'gallery', location: 'Lower Pump Gallery',
      map: [
        '###########',
        '#..WW#KKPK#',
        '#..WW#KKKK#',
        '#X........#',
        '#..WWWW.C.#',
        '#..C...#US#',
        '#.........#',
        '###########'
      ],
      deploy: { rook: { x: 2, y: 2 }, iven: { x: 2, y: 3 }, nera: { x: 1, y: 2 }, tarn: { x: 2, y: 4 } },
      escort: { site: { x: 9, y: 5 }, count: 2 },
      rescueWindow: { recruit: 10, agent: 9, veteran: 8, commander: 7 },
      cosmetic: 'pumpjacket',
      enemies: [
        { id: 'pump-watch', name: 'Catwalk Watch', branch: 'Sword', hp: 19, attack: 2, speed: 5, dex: 1, x: 6, y: 3 },
        { id: 'pump-sentry', name: 'Control Room Sentry', branch: 'Gun', hp: 17, attack: 2, speed: 4, dex: 1, x: 8, y: 2 },
        { id: 'pump-patrol', name: 'Service Patrol', branch: 'Lance', hp: 20, attack: 2, speed: 4, dex: 1, x: 6, y: 6 }
      ],
      pickup: { x: 3, y: 5, item: 'Medkit' },
      briefing: '“We followed the gallery signal. Two maintenance workers are stranded past the pumps. Bring the lift online before you open their shelter.”',
      objective: 'Restore lift power in the control room, search the maintenance shelter, and escort both workers to the lift.',
      route: 'Take the center catwalk to the control room. The south service stairs approach the shelter.',
      victory: 'Maintenance crew evacuated',
      debrief: '“Both workers made it onto the lift. We can finally shut the pumps down from the surface.”'
    },
    freightyard: {
      title: 'Freight Yard Ambush', requires: 'exchange', location: 'Lower Section freight yard',
      map: [
        '###########',
        '#..UaAKKKK#',
        '#...##..S.#',
        '#...####..#',
        '#X.C..C...#',
        '#...##..C.#',
        '#..C...CEE#',
        '###########'
      ],
      deploy: { rook: { x: 2, y: 3 }, iven: { x: 1, y: 3 }, nera: { x: 2, y: 4 }, tarn: { x: 2, y: 5 } },
      escort: { site: { x: 8, y: 2 }, count: 2, requireAll: true },
      gates: { A: { name: 'Cargo', x: 5, y: 1 } },
      coverFacings: { '3,4': 'east', '6,4': 'east', '8,5': 'north', '3,6': 'east', '7,6': 'north' },
      reinforcements: { veteran: { round: 5, count: 1 }, commander: { round: 4, count: 2 } },
      enemies: [
        { id: 'yard-gunner', name: 'Lane Gunner', branch: 'Gun', hp: 17, attack: 2, speed: 5, dex: 1, x: 6, y: 4 },
        { id: 'yard-guard', name: 'Container Guard', branch: 'Shield', hp: 22, attack: 2, speed: 4, dex: 1, x: 7, y: 5 },
        { id: 'yard-watch', name: 'Freight Watch', branch: 'Sword', hp: 18, attack: 2, speed: 5, dex: 1, x: 9, y: 3 }
      ],
      pickup: { x: 3, y: 6, item: 'Medkit' },
      briefing: 'A stranded freight crew is sheltering behind the east stacks. Clear a route and get both workers out.',
      objective: 'Reach the crew shelter and escort both workers to the dispatch exit.',
      route: 'Cross the loading lane or use the north maintenance catwalk. The west console raises the cargo gate.',
      victory: 'Freight crew extracted',
      debrief: 'Both workers made it to dispatch. The yard is clear for evacuation.'
    },
    northannex: {
      title: 'North Control Annex', requires: 'freightyard', location: 'North Control Annex',
      map: [
        '###########',
        '#..UKKKK..#',
        '#.#.#..#D.#',
        '#....T.C..#',
        '#X.CB.....#',
        '#...##C#a##',
        '#....C..AH#',
        '###########'
      ],
      deploy: { rook: { x: 2, y: 3 }, iven: { x: 1, y: 3 }, nera: { x: 2, y: 4 }, tarn: { x: 2, y: 5 } },
      stationLog: { x: 8, y: 2 },
      cargoName: 'authorization log',
      logLockdown: { recruit: 7, agent: 6, veteran: 5, commander: 4 },
      gates: { A: { name: 'Service exit', x: 8, y: 6 }, B: { name: 'Main floor shutter', x: 4, y: 4 },
        T: { name: 'Records shutter', x: 5, y: 3 } },
      shutters: { B: 2, T: 1 },
      serviceExit: 'A',
      highGroundTiles: 'K',
      coverFacings: { '7,3': 'west', '3,4': 'east', '6,5': 'north', '5,6': 'east' },
      enemies: [
        { id: 'annex-observer', name: 'Deck Observer', branch: 'Gun', hp: 18, attack: 2, speed: 5, dex: 1, x: 7, y: 1 },
        { id: 'annex-warden', name: 'Records Warden', branch: 'Shield', hp: 23, attack: 2, speed: 4, dex: 1, x: 7, y: 3 },
        { id: 'annex-response', name: 'Response Officer', branch: 'Sword', hp: 19, attack: 2, speed: 5, dex: 1, x: 6, y: 5 }
      ],
      pickup: { x: 3, y: 5, item: 'Medkit' },
      briefing: 'The freight dispatch record points here. Take the original authorization log and get it out before the Annex seals.',
      objective: 'Recover the authorization log and extract its carrier.',
      route: 'Approach via the observation deck or records floor. An ally can open the southeast service exit at its console.',
      victory: 'Authorization log extracted',
      debrief: 'We have the original authorization. The dispatch terminal was following an order issued from this Annex.'
    },
    annexcommander: {
      title: 'Annex Commander', requires: 'northannex', location: 'Annex command chamber',
      map: [
        '###########',
        '#..UKKKN..#',
        '#....##...#',
        '#..C......#',
        '#.C.....C.#',
        '#....##...#',
        '#......T..#',
        '###########'
      ],
      deploy: { rook: { x: 2, y: 3 }, iven: { x: 2, y: 2 }, nera: { x: 2, y: 4 }, tarn: { x: 2, y: 5 } },
      highGroundTiles: 'KN',
      coverFacings: { '3,3': 'east', '2,4': 'east', '8,4': 'east' },
      commander: { id: 'annex-command', relays: { N: 'Upper deck', T: 'Control floor' },
        pulse: { recruit: 4, agent: 6, veteran: 8, commander: 10 } },
      enemies: [
        { id: 'annex-command', name: 'Annex Commander', branch: 'Lance', hp: 32, attack: 2, speed: 4, dex: 1, x: 8, y: 3 },
        { id: 'annex-aide', name: 'Relay Guard', branch: 'Sword', hp: 15, attack: 1, speed: 4, dex: 1, x: 6, y: 4 }
      ],
      pickup: { x: 3, y: 5, item: 'Medkit' },
      briefing: 'The authorization log led us to the officer who signed the lockdown. Two relays are feeding a shield around the commander.',
      objective: 'Disable both shield relays, then defeat the Annex Commander.',
      route: 'Split the squad between the upper observation deck and the south control floor. Leave marked tiles before the next pulse.',
      victory: 'Annex Commander defeated',
      debrief: 'The command chamber is secure. The lockdown order ends here.'
    },
    civilevac: {
      title: 'Open Corridor', requires: 'annexcommander', aftermath: 'broadcast', location: 'Freight overflow lane',
      map: [
        '###########',
        '#.........#',
        '#..###..S.#',
        '#.........#',
        '#X..C.....#',
        '#...##.C..#',
        '#.........#',
        '###########'
      ],
      deploy: { rook: { x: 2, y: 3 }, iven: { x: 1, y: 3 }, nera: { x: 2, y: 4 }, tarn: { x: 2, y: 5 } },
      escort: { site: { x: 8, y: 2 }, count: 2, requireAll: true },
      enemies: [
        { id: 'corridor-holdout', name: 'Yard Holdout', branch: 'Sword', hp: 15, attack: 1, speed: 4, dex: 1, x: 6, y: 4 },
        { id: 'corridor-watch', name: 'Lane Watch', branch: 'Gun', hp: 14, attack: 1, speed: 4, dex: 1, x: 7, y: 6 }
      ],
      pickup: { x: 3, y: 6, item: 'Medkit' },
      briefing: 'The broadcast reached the overflow lane. Two evacuees took shelter near the east stacks and are waiting for an escort.',
      objective: 'Find both evacuees and escort them to west dispatch.',
      route: 'Use Interact at the east shelter. End each evacuee’s activation on the west exit.',
      victory: 'Civilian corridor cleared',
      debrief: 'Both evacuees are through. Dispatch is passing their route to the next shift.'
    },
    ordertrace: {
      title: 'Order Trace', requires: 'annexcommander', aftermath: 'command', location: 'Freight dispatch annex',
      map: [
        '###########',
        '#......Q..#',
        '#...##....#',
        '#...C.....#',
        '#....##...#',
        '#...C.....#',
        '#......Q..#',
        '###########'
      ],
      deploy: { rook: { x: 2, y: 3 }, iven: { x: 1, y: 3 }, nera: { x: 2, y: 4 }, tarn: { x: 2, y: 5 } },
      sweep: true,
      enemies: [
        { id: 'trace-holdout', name: 'Dispatch Holdout', branch: 'Sword', hp: 16, attack: 1, speed: 4, dex: 1, x: 7, y: 3 },
        { id: 'trace-watch', name: 'Records Watch', branch: 'Gun', hp: 15, attack: 1, speed: 4, dex: 1, x: 8, y: 5 }
      ],
      pickup: { x: 3, y: 5, item: 'Medkit' },
      briefing: 'Field Command matched the log to two dispatch bays. Search both and clear the patrol before the remaining orders leave the yard.',
      objective: 'Search both dispatch bays and defeat the remaining patrol.',
      route: 'The bays sit on opposite sides of the dispatch annex. Either can be searched first.',
      victory: 'Dispatch annex secured',
      debrief: 'Both dispatch bays are secure. Field Command can now trace the remaining closure orders.'
    },
    recoveryroute: {
      title: 'Service Spire', recovery: true, location: 'Service spire · loading deck',
      map: [
        '###########',
        '#..UKKCK..#',
        '#...#...D.#',
        '#X..#..C..#',
        '#....C....#',
        '#.##.###..#',
        '#.........#',
        '###########'
      ],
      deploy: { rook: { x: 2, y: 3 }, iven: { x: 1, y: 3 }, nera: { x: 2, y: 4 }, tarn: { x: 1, y: 4 } },
      stationLog: { x: 8, y: 2 }, cargoName: 'relay module',
      pickupDeadline: { recruit: 8, agent: 7, veteran: 6, commander: 5 },
      highGroundTiles: 'K', coverFacings: { '6,1': 'east', '7,3': 'west', '5,4': 'east' },
      enemies: [
        { id: 'spire-anchor', name: 'Spire Anchor', branch: 'Shield', hp: 22, attack: 1, speed: 4, dex: 1, x: 7, y: 3 },
        { id: 'spire-disruptor', name: 'Disruptor', branch: 'Crossbow', hp: 19, attack: 1, speed: 4, dex: 2, x: 8, y: 1, aiSkill: 'Frost Pin', spirit: 'Ice' },
        { id: 'spire-runner', name: 'Lane Runner', branch: 'Daggers', hp: 17, attack: 1, speed: 5, dex: 2, x: 8, y: 6 }
      ],
      pickup: { x: 3, y: 4, item: 'Smoke Canister' },
      briefing: 'Field Command simulation: a spare relay module is trapped on the upper loading deck. The deck seals when the module is removed. Recover it and return to west extraction.',
      objective: 'Collect the relay module and extract before the loading deck closes.',
      route: 'The north catwalk offers height and cover; the middle floor and southern service lane are alternate approaches. Clear or distract the patrol before pickup.',
      victory: 'Relay module recovered',
      debrief: 'Module secured. The response team has traced a simulated distress signal to the floodgate. Prepare a rescue squad.'
    },
    recoveryflood: {
      title: 'Floodgate Relief', recovery: true, requires: 'recoveryroute', location: 'Floodgate service basin',
      map: [
        '###########',
        '#X..WW....#',
        '#...WW..P.#',
        '#...C.....#',
        '#.WWW..WW.#',
        '#..C...C.S#',
        '#.........#',
        '###########'
      ],
      deploy: { rook: { x: 2, y: 2 }, iven: { x: 1, y: 2 }, nera: { x: 2, y: 3 }, tarn: { x: 1, y: 3 } },
      escort: { site: { x: 9, y: 5 }, count: 2, requireAll: true },
      rescueWindow: { recruit: 10, agent: 9, veteran: 8, commander: 7 },
      enemies: [
        { id: 'flood-gatekeeper', name: 'Gatekeeper', branch: 'Greatsword', hp: 23, attack: 2, speed: 3, dex: 1, x: 6, y: 3 },
        { id: 'flood-disruptor', name: 'Frost Disruptor', branch: 'Carbine', hp: 18, attack: 1, speed: 5, dex: 2, x: 8, y: 3, aiSkill: 'Frost Pin', spirit: 'Ice' },
        { id: 'flood-skirmisher', name: 'Basin Skirmisher', branch: 'Crossbow', hp: 18, attack: 1, speed: 4, dex: 2, x: 6, y: 6, aiSkill: 'Spore Dart', spirit: 'Bloom' }
      ],
      pickup: { x: 3, y: 5, item: 'Trauma Kit' },
      briefing: 'The simulated distress signal has two workers trapped beyond the flooded channels. The recovered module will restore lift power, but the backup circuit is temporary.',
      objective: 'Restore lift power, search the shelter and escort both workers to the west lift.',
      route: 'Reach the northeast power console and east shelter via the central catwalk or lower causeway. Deep water is impassable.',
      victory: 'Floodgate crew evacuated',
      debrief: 'Both simulated workers reached safety. The final exercise tests whether the squad can protect a live emergency signal.'
    },
    recoverybastion: {
      title: 'Signal Bastion', recovery: true, requires: 'recoveryflood', location: 'Emergency uplink chamber',
      map: [
        '###########',
        '#...KKN...#',
        '#..C#....C#',
        '#......R..#',
        '#..###.##.#',
        '#...C.T...#',
        '#.........#',
        '###########'
      ],
      tracePanels: { N: 'upper access panel', T: 'lower access panel' },
      defense: { x: 7, y: 3, integrity: 8, rounds: 3 },
      highGroundTiles: 'KN', coverFacings: { '3,2': 'east', '9,2': 'west', '4,5': 'south' },
      enemies: [
        { id: 'bastion-warden', name: 'Bastion Warden', branch: 'Shield', hp: 25, attack: 2, speed: 3, dex: 1, x: 8, y: 2 },
        { id: 'bastion-breacher', name: 'Relay Breacher', branch: 'Hammer', hp: 24, attack: 2, speed: 4, dex: 1, x: 9, y: 3 },
        { id: 'bastion-interdictor', name: 'Interdictor', branch: 'Lance', hp: 20, attack: 1, speed: 5, dex: 2, x: 8, y: 6, aiSkill: 'Thorn Snare', spirit: 'Bloom' }
      ],
      pickup: { x: 3, y: 5, item: 'Relay Patch' },
      briefing: 'Final simulation: activate the uplink from either panel, then keep it online long enough to transmit the evacuation report. Enemies prioritise the relay once it activates.',
      objective: 'Activate either access panel and hold the emergency uplink.',
      route: 'The upper access panel has high ground. The lower maintenance passage has a spare Relay Patch. Establish a defensive formation around the uplink before starting the trace.',
      victory: 'Emergency uplink secured',
      debrief: 'Recovery Circuit completed. Your squad has demonstrated extraction, evacuation and relay defense readiness. Field Command will archive the results.'
    },
    deepworkssurvey: {
      title:'Switchyard Survey', recovery:true, deepworks:true, requires:'recoverybastion', location:'Deepworks · abandoned switchyard',
      map:[
        '###########',
        '#...Q.KK..#',
        '#..##...C.#',
        '#...C.....#',
        '#..#..#Q..#',
        '#..C......#',
        '#.....Q...#',
        '###########'
      ],
      deploy:{ rook:{x:2,y:3}, iven:{x:1,y:3}, nera:{x:2,y:4}, tarn:{x:1,y:4} },
      sweep:true, sweepCount:3, highGroundTiles:'K', coverFacings:{'8,2':'south','4,3':'east','3,5':'east'},
      enemies:[
        {id:'switchyard-keeper',name:'Switchyard Keeper',branch:'Shield',hp:27,attack:3,speed:5,dex:2,x:7,y:3},
        {id:'switchyard-marksman',name:'Switchyard Marksman',branch:'Railgun',hp:22,attack:3,speed:5,dex:2,x:8,y:1,spirit:'Spark',aiSkill:'Arc Lance'},
        {id:'switchyard-runner',name:'Switchyard Runner',branch:'Daggers',hp:22,attack:3,speed:7,dex:2,x:8,y:5,spirit:'Fire',aiSkill:'Heel Check'},
        {id:'switchyard-mender',name:'Switchyard Interdictor',branch:'Staff',hp:21,attack:2,speed:5,dex:3,x:5,y:6,spirit:'Ice',aiSkill:'Frost Pin'}
      ],
      pickup:{x:3,y:5,item:'Medkit'},
      briefing:'Field Command simulation: three switchyard bays contain salvage records. Recover all three and remove the training patrol.',
      objective:'Search all three survey bays and defeat the patrol.',
      route:'Use the north catwalk to approach the upper bay. The middle and southern lanes offer alternate access to the other two bays.',
      victory:'Switchyard survey complete',
      debrief:'All three records recovered. Use the survey to prepare the foundry transfer circuit.'
    },
    deepworksfoundry: {
      title:'Foundry Transfer', recovery:true, deepworks:true, requires:'deepworkssurvey', location:'Deepworks · transfer foundry',
      map:[
        '###########',
        '#..NKK....#',
        '#..#..C...#',
        '#.....R...#',
        '#..WW.....#',
        '#..W...C..#',
        '#..T..C...#',
        '###########'
      ],
      deploy:{rook:{x:2,y:3},iven:{x:1,y:3},nera:{x:2,y:4},tarn:{x:1,y:4}},
      tracePanels:{N:'upper transfer panel',T:'lower transfer panel'}, traceRequired:2,
      defense:{x:6,y:3,integrity:10,rounds:3}, highGroundTiles:'KN',
      coverFacings:{'6,2':'east','7,5':'west','6,6':'north'},
      enemies:[
        {id:'foundry-anchor',name:'Foundry Anchor',branch:'Hammer',hp:30,attack:3,speed:4,dex:2,x:8,y:3},
        {id:'foundry-bolt',name:'Foundry Bolt',branch:'Crossbow',hp:24,attack:3,speed:5,dex:3,x:8,y:1,spirit:'Ice',aiSkill:'Needle Frost'},
        {id:'foundry-hunter',name:'Foundry Hunter',branch:'Carbine',hp:23,attack:3,speed:7,dex:2,x:8,y:5,spirit:'Bloom',aiSkill:'Spore Dart'},
        {id:'foundry-breacher',name:'Foundry Breacher',branch:'Axe',hp:25,attack:3,speed:5,dex:1,x:9,y:6}
      ],
      pickup:{x:4,y:6,item:'Relay Patch'},
      briefing:'Restore the transfer circuit from both panels. Only when the second panel is activated does the relay come online and attract attacks.',
      objective:'Activate both transfer panels, then protect the relay for three full rounds.',
      route:'Power the two panels in either order. Position your squad around the relay or defeat the opposing units before activating the second panel.',
      victory:'Foundry transfer secured',
      debrief:'Transfer completed. The final trial is a confrontation against the simulated Iron Sentinel.'
    },
    deepworkssentinel: {
      title:'Iron Sentinel', recovery:true, deepworks:true, requires:'deepworksfoundry', location:'Deepworks · sentinel chamber',
      map:[
        '###########',
        '#.UKKN....#',
        '#...##..C.#',
        '#..C......#',
        '#.....C...#',
        '#..##.....#',
        '#...T..C..#',
        '###########'
      ],
      deploy:{rook:{x:2,y:3},iven:{x:1,y:3},nera:{x:2,y:4},tarn:{x:1,y:4}},
      highGroundTiles:'KN',coverFacings:{'8,2':'west','3,3':'east','6,4':'south','7,6':'west'},
      commander:{id:'iron-sentinel',relays:{N:'Upper conduit',T:'Lower conduit'},
        pulse:{recruit:5,agent:7,veteran:9,commander:11},surge:true},
      enemies:[
        {id:'iron-sentinel',name:'Iron Sentinel',branch:'Greatsword',hp:46,attack:4,speed:5,dex:3,x:8,y:3},
        {id:'sentinel-warden',name:'Conduit Warden',branch:'Shield',hp:28,attack:3,speed:4,dex:1,x:6,y:4},
        {id:'sentinel-scout',name:'Conduit Scout',branch:'Carbine',hp:22,attack:3,speed:7,dex:3,x:8,y:6,spirit:'Spark',aiSkill:'Static Tap'}
      ],
      pickup:{x:3,y:4,item:'Smoke Canister'},
      briefing:'The Iron Sentinel projects an invulnerable shield through two conduits. Once both are offline it cycles through marked pulses and recovery. At half health it marks a wider, stronger pulse.',
      objective:'Disable both shield conduits and defeat the Iron Sentinel.',
      route:'Split the squad to reach both conduits. Keep space between recruits when the Sentinel enters surge mode; marked tiles show where the next pulse lands.',
      victory:'Iron Sentinel defeated',
      debrief:'Deepworks Trials completed. Field Command has logged the squad’s simulation performance and fabrication materials.'
    },
    glasslinecache: {
      title:'Keyline Recovery', recovery:true, glassline:true, requires:'deepworkssentinel', location:'Glassline · signal vault',
      map:['###########','#X.Q.KKC..#','#..#....CD#','#.........#','#..##.##..#','#..C...Q..#','#.........#','###########'],
      deploy:{rook:{x:2,y:3},iven:{x:1,y:3},nera:{x:2,y:4},tarn:{x:1,y:4}},
      stationLog:{x:9,y:2},cargoName:'signal archive',cargoKeys:['3,1','7,5'],
      pickupDeadline:{recruit:9,agent:8,veteran:7,commander:6},
      highGroundTiles:'K',coverFacings:{'7,1':'south','8,2':'west','3,5':'east'},
      enemies:[
        {id:'keyline-warden',name:'Keyline Warden',branch:'Shield',hp:28,attack:3,speed:4,dex:2,x:7,y:3},
        {id:'keyline-spotter',name:'Vault Spotter',branch:'Crossbow',hp:24,attack:3,speed:5,dex:3,x:8,y:1,spirit:'Ice',aiSkill:'Needle Frost'},
        {id:'keyline-runner',name:'Vault Runner',branch:'Daggers',hp:24,attack:3,speed:6,dex:2,x:8,y:5},
        {id:'keyline-sentry',name:'Archive Sentry',branch:'Gun',hp:25,attack:3,speed:4,dex:2,x:9,y:6}
      ],
      pickup:{x:3,y:5,item:'Smoke Canister'},
      briefing:'Field Command simulation: two independent key terminals secure a portable signal archive. Recover both keys, collect the archive, and return to the west exit before the vault cycle closes.',
      objective:'Search both key terminals, then extract with the signal archive before lockdown.',
      route:'The two terminals sit on opposing routes. Search either first. The countdown begins only when the archive is collected; clear or evade the patrol.',
      victory:'Signal archive recovered',debrief:'Both keys and the simulated archive have been recovered. Next, test the squad’s ability to control separated stations.'
    },
    glasslinewatch: {
      title:'Crossline Watch', recovery:true, glassline:true, requires:'glasslinecache', location:'Glassline · observation bridge',
      map:['###########','#...Z..KK.#','#..C#...C.#','#.........#','#..#...#..#','#..C..Z.C.#','#.........#','###########'],
      deploy:{rook:{x:2,y:3},iven:{x:1,y:3},nera:{x:2,y:4},tarn:{x:1,y:4}},
      controlZones:[{x:4,y:1,name:'North station'},{x:6,y:5,name:'South station'}],
      controlRounds:{recruit:2,agent:2,veteran:3,commander:4},minSquad:2,
      highGroundTiles:'K',coverFacings:{'3,2':'east','8,2':'south','3,5':'north','8,5':'west'},
      enemies:[
        {id:'crossline-anchor',name:'Bridge Anchor',branch:'Hammer',hp:30,attack:3,speed:4,dex:2,x:8,y:3},
        {id:'crossline-pike',name:'Bridge Pike',branch:'Lance',hp:26,attack:3,speed:6,dex:2,x:8,y:2},
        {id:'crossline-scout',name:'Bridge Scout',branch:'Carbine',hp:24,attack:3,speed:6,dex:3,x:9,y:5,spirit:'Spark',aiSkill:'Static Tap'},
        {id:'crossline-mender',name:'Bridge Interdictor',branch:'Staff',hp:24,attack:2,speed:5,dex:3,x:6,y:6,spirit:'Bloom',aiSkill:'Spore Dart'}
      ],
      pickup:{x:3,y:5,item:'Medkit'},
      briefing:'Field Command simulation: hold both observation stations at the same time. At each round’s end, a living recruit must occupy each station. Leave either vacant, and the consecutive hold count resets.',
      objective:'Occupy both stations at the end of consecutive rounds.',
      route:'Assign at least two combat recruits. Clear the bridge patrol or split into a holding and supporting formation. A hostile or empty station does not count.',
      victory:'Observation bridge secured',debrief:'Both stations maintained continuous end-of-round coverage. The final exercise tests the squad’s withdrawal under pressure.'
    },
    glasslineexit: {
      title:'Last Aperture', recovery:true, glassline:true, requires:'glasslinewatch', location:'Glassline · exit gantry',
      map:['###########','#X..#..UKK#','#X.C#..C..#','#.........#','#..##.##..#','#...C.....#','#.........#','###########'],
      deploy:{rook:{x:2,y:3},iven:{x:1,y:3},nera:{x:2,y:4},tarn:{x:1,y:4}},
      evacuation:{target:'aperture-warden',windows:{recruit:6,agent:5,veteran:4,commander:4}},cosmetic:'glasslinecoat',
      highGroundTiles:'K',coverFacings:{'3,2':'south','7,2':'west','4,5':'east'},
      enemies:[
        {id:'aperture-warden',name:'Aperture Warden',branch:'Greatsword',hp:42,attack:4,speed:4,dex:3,x:8,y:3},
        {id:'aperture-support',name:'Gantry Support',branch:'Railgun',hp:25,attack:3,speed:5,dex:3,x:7,y:2,spirit:'Spark',aiSkill:'Arc Lance'},
        {id:'aperture-flanker',name:'Gantry Flanker',branch:'Daggers',hp:25,attack:3,speed:7,dex:2,x:7,y:5},
        {id:'aperture-anchor',name:'Gantry Anchor',branch:'Shield',hp:30,attack:3,speed:4,dex:2,x:9,y:6}
      ],
      pickup:{x:3,y:5,item:'Trauma Kit'},
      briefing:'Field Command simulation: defeat the Aperture Warden to open the west exits. When the first recruit withdraws, a timed evacuation begins. Every deployed recruit must exit alive; remaining patrols need not be eliminated.',
      objective:'Defeat the Aperture Warden, then evacuate every deployed recruit before the exit closes.',
      route:'Prepare your retreat before sending the first recruit out. End each recruit’s activation on either marked exit after the Warden falls. The checkpoint will preserve the evacuation timer.',
      victory:'Entire squad evacuated',debrief:'Glassline Circuit complete. Field Command records a full-squad withdrawal and issues the Glassline Fieldcoat, a simulation commendation.'
    }
  };
  // Optional replayable simulations; original campaign routes are unchanged.
  const escalationEpisodes=['escalationgate','escalationvault','escalationrelay'];
  const escalationDeploy={rook:{x:2,y:2},iven:{x:2,y:4},nera:{x:1,y:3},tarn:{x:3,y:3}};
  const escalationEnemy=(id,name,branch,hp,attack,speed,x,y)=>({id,name,branch,hp,attack,speed,dex:1,x,y});
  Object.assign(episodes,{
    escalationgate:{
      id:'escalationgate',title:'Gate Under Pressure',location:'West service concourse',requires:'rescue',escalation:true,minSquad:2,
      map:['###########','#.........#','#...C.....#','#.....#...#','#...C.....#','#.....#...#','#.........#','###########'],
      deploy:escalationDeploy,
      enemies:[escalationEnemy('gate-sentry','Concourse Sentry','Sword',15,0,3,7,2),escalationEnemy('gate-watch','Concourse Watch','Gun',13,0,3,8,4)],
      waveRounds:[2,4],entries:[[9,1],[9,3],[9,6],[8,6]],
      briefing:'Field Command simulation: a reserve column is arriving in two stages. Clear the opening defenders, prepare for the arrivals and neutralize every opposing unit.',
      objective:'Clear the initial patrol and every reinforcement wave before the exercise deadline.',
      route:'The eastern entry markers are forecast locations. Occupied entries delay arrivals; defeating the patrol early does not end the exercise.',
      victory:'All concourse waves defeated',debrief:'The concourse exercise is complete. Field Command has opened the next escalation simulation.'
    },
    escalationvault:{
      id:'escalationvault',title:'Signal Vault',location:'Maintenance switchyard',requires:'escalationgate',escalation:true,minSquad:2,
      map:['###########','#...Q.....#','#...C.#...#','#.........#','#..#...C..#','#.........#','#...Q.....#','###########'],
      deploy:escalationDeploy,
      enemies:[escalationEnemy('vault-guard','Vault Guard','Shield',17,1,3,7,2),escalationEnemy('vault-scout','Vault Scout','Daggers',14,0,4,8,4)],
      waveRounds:[2,5],entries:[[9,1],[9,3],[9,6],[8,6]],escalationBays:['4,1','4,6'],
      briefing:'Field Command simulation: the switchyard terminals remain locked until the final scheduled wave enters. Then recover both terminal records and clear all opposing units.',
      objective:'Repel reinforcement waves, then secure both terminal records and defeat the remaining defenders.',
      route:'Terminal records become accessible once every reinforcement has arrived. Use Interact from an adjacent tile.',
      victory:'Both vault records secured',debrief:'The switchyard exercise is complete. The relay defense simulation is now available.'
    },
    escalationrelay:{
      id:'escalationrelay',title:'Last Signal',location:'Transmission junction',requires:'escalationvault',escalation:true,minSquad:2,
      map:['###########','#.........#','#...C.....#','#...R.....#','#...C..#..#','#.........#','#.........#','###########'],
      deploy:escalationDeploy,
      enemies:[escalationEnemy('signal-vanguard','Signal Vanguard','Lance',16,1,4,7,2),escalationEnemy('signal-shot','Signal Marksman','Gun',14,0,3,8,5)],
      waveRounds:[2,4,6],entries:[[9,1],[9,3],[9,6],[8,6]],defense:{x:4,y:3,integrity:10,rounds:99},
      briefing:'Field Command simulation: preserve the transmission relay through three reinforcement stages, then eliminate the remaining attackers. Relay patches and technician repairs can maintain integrity.',
      objective:'Protect the relay and defeat every scheduled reinforcement before the exercise deadline.',
      route:'Do not abandon the relay while regrouping. The exercise is lost if integrity reaches zero, even after the final wave arrives.',
      victory:'Transmission junction secured',debrief:'All three escalation simulations are complete. Replay them at higher difficulty to complete the mastery board.'
    }
  });
  const relayChallenge = {
    ...episodes.siege,
    id: 'relaychallenge',
    title: 'Relay Under Siege · Counterpressure',
    objective: 'Hold the relay for three full rounds. Finish at 6/6 integrity to earn Relay Crest.',
    briefing: '“They’ve reached both approaches. Keep the signal alive until the crew gets through.”',
    victory: 'Challenge cleared',
    enemies: [
      { id: 'north-vanguard', name: 'North Vanguard', branch: 'Lance', hp: 22, attack: 2, speed: 5, dex: 1, x: 4, y: 1 },
      { id: 'north-support', name: 'North Support', branch: 'Gun', hp: 18, attack: 1, speed: 4, dex: 2, x: 7, y: 2 },
      { id: 'south-flanker', name: 'South Flanker', branch: 'Daggers', hp: 17, attack: 2, speed: 5, dex: 2, x: 4, y: 6 },
      { id: 'south-guard', name: 'South Guard', branch: 'Shield', hp: 23, attack: 1, speed: 3, dex: 1, x: 6, y: 5 }
    ]
  };
  const operationTemplates = {
    supply: {
      title: 'Supply Run', location: 'Freight depot',
      map: ['###########', '#X........#', '#...C..D..#', '#.........#',
        '###.###...#', '#.........#', '#....C....#', '###########'],
      stationLog: { x: 7, y: 2 }, cargoName: 'supply crate',
      objective: 'Recover the supply crate and end its carrier’s turn on extraction.',
      enemies: [
        { id: 'depot-guard', name: 'Depot Guard', branch: 'Sword', hp: 14, attack: 0, speed: 3, dex: 1, x: 6, y: 2 },
        { id: 'depot-lookout', name: 'Depot Lookout', branch: 'Gun', hp: 13, attack: 0, speed: 3, dex: 1, x: 8, y: 4 },
        { id: 'depot-reserve', name: 'Depot Reserve', branch: 'Lance', hp: 15, attack: 1, speed: 3, dex: 1, x: 8, y: 1 }
      ],
      rewards: { credits: 12, supplies: ['Medkit', 'Dressing', 'Smoke Canister'] },
      victory: 'Supply crate extracted'
    },
    relay: {
      title: 'Relay Watch', location: 'Evacuation relay',
      map: episodes.siege.map, deploy: episodes.siege.deploy,
      defense: { ...episodes.siege.defense, rounds: 2 },
      objective: 'Keep the relay intact for two full rounds.',
      enemies: episodes.siege.enemies.slice(0, 3).map(enemy => ({ ...enemy, hp: 14, attack: 0 })),
      rewards: { credits: 28, supplies: ['Relay Patch'] },
      victory: 'Relay secured'
    },
    sweep: {
      title: 'Maintenance Sweep', location: 'Service bays',
      map: ['###########', '#....Q....#', '#..C.##...#', '#.........#',
        '#....##...#', '#...C....Q#', '#.........#', '###########'],
      sweep: true,
      objective: 'Defeat the patrol and use Interact to search both maintenance bays.',
      enemies: [
        { id: 'bay-guard', name: 'Bay Guard', branch: 'Lance', hp: 14, attack: 0, speed: 3, dex: 1, x: 6, y: 3 },
        { id: 'bay-patrol', name: 'Bay Patrol', branch: 'Daggers', hp: 13, attack: 0, speed: 4, dex: 1, x: 7, y: 5 },
        { id: 'bay-reserve', name: 'Bay Reserve', branch: 'Gun', hp: 15, attack: 1, speed: 3, dex: 1, x: 9, y: 6 }
      ],
      rewards: { credits: 18, supplies: ['Dressing', 'Trauma Kit'] },
      victory: 'Maintenance bays secured'
    },
    crossing: {
      title: 'Crossing Watch', location: 'Transit crossing', requires: 'siege',
      map: ['###########', '#....#....#', '#..C...C..#', '#..R......#',
        '#..#..#...#', '#...C...C.#', '#....#....#', '###########'],
      deploy: { rook: { x: 3, y: 2 }, iven: { x: 4, y: 3 }, nera: { x: 2, y: 3 }, tarn: { x: 4, y: 4 } },
      defense: { x: 3, y: 3, integrity: 7, rounds: 2 },
      objective: 'Protect the crossing relay.', advice: 'Hold the central approaches; bring a Relay Patch or a technician.',
      enemies: [
        { id: 'crossing-guard', name: 'Crossing Guard', branch: 'Lance', hp: 17, attack: 1, speed: 4, dex: 1, x: 8, y: 2 },
        { id: 'crossing-shot', name: 'Crossing Lookout', branch: 'Gun', hp: 15, attack: 0, speed: 4, dex: 2, x: 8, y: 5 },
        { id: 'crossing-flank', name: 'Crossing Scout', branch: 'Daggers', hp: 16, attack: 1, speed: 5, dex: 2, x: 9, y: 3 }
      ],
      rewards: { credits: 24, supplies: ['Relay Patch', 'Smoke Canister'] },
      victory: 'Crossing relay secured'
    },
    cache: {
      title: 'Signal Cache', location: 'Signal depot', requires: 'blackout',
      map: ['###########', '#X..#.....#', '#...#..D..#', '#..C...C..#',
        '#.###.##..#', '#.....C...#', '#.........#', '###########'],
      stationLog: { x: 7, y: 2 }, cargoName: 'signal cache',
      objective: 'Recover the signal cache and end its carrier’s turn on extraction.',
      advice: 'Use the central breach or south passage. Protect the returning carrier.',
      enemies: [
        { id: 'cache-guard', name: 'Cache Guard', branch: 'Shield', hp: 18, attack: 1, speed: 3, dex: 1, x: 6, y: 3 },
        { id: 'cache-watch', name: 'Cache Lookout', branch: 'Gun', hp: 15, attack: 1, speed: 4, dex: 2, x: 8, y: 2 },
        { id: 'cache-reserve', name: 'Cache Reserve', branch: 'Sword', hp: 18, attack: 2, speed: 4, dex: 1, x: 8, y: 5 }
      ],
      rewards: { credits: 24, supplies: ['Dressing', 'Trauma Kit'] },
      victory: 'Signal cache extracted'
    },
    recon: {
      title: 'Conduit Survey', location: 'Lower Section · inspection conduits', requires: 'service', fieldPack:'recon',
      map:['###########','#..Q.#...Q#','#....#..C.#','#..C......#','#..###.##.#','#.....C...#','#..Q......#','###########'],
      deploy:{rook:{x:2,y:3},iven:{x:1,y:3},nera:{x:2,y:4},tarn:{x:1,y:4}},
      sweep:true,sweepCount:3,surveySites:['3,1','9,1','3,6'],
      objective:'Survey all three inspection bays and clear the patrol.',
      advice:'Divide the team across the upper and lower conduits. Interact with all three survey bays; defeating the patrol alone is not sufficient.',
      enemies:[
        {id:'conduit-scout',name:'Conduit Scout',branch:'Daggers',hp:15,attack:0,speed:4,dex:2,x:7,y:3},
        {id:'conduit-watch',name:'Conduit Lookout',branch:'Gun',hp:15,attack:1,speed:3,dex:1,x:8,y:2},
        {id:'conduit-reserve',name:'Conduit Reserve',branch:'Lance',hp:18,attack:1,speed:3,dex:1,x:8,y:5}
      ],
      rewards:{credits:20,supplies:['Dressing','Smoke Canister']},victory:'Conduit survey completed'
    },
    recovery: {
      title:'Lockbox Recovery', location:'Lower Section · sealed service store',requires:'blackout',fieldPack:'recovery',
      map:['###########','#X...#..Q.#','#..C.#....#','#.......#D#','#.#..##...#','#..Q..C...#','#.........#','###########'],
      deploy:{rook:{x:2,y:3},iven:{x:1,y:3},nera:{x:1,y:4},tarn:{x:2,y:5}},
      stationLog:{x:9,y:3},cargoName:'service lockbox',cargoKeys:['8,1','3,5'],
      pickupDeadline:{recruit:9,agent:8,veteran:7,commander:6},
      objective:'Recover both terminal keys, collect the service lockbox, then extract before lockdown.',
      advice:'Open both terminals before taking the lockbox. Plan the westward return through the north or south corridor; the countdown starts on collection.',
      enemies:[
        {id:'lockbox-guard',name:'Store Guard',branch:'Shield',hp:19,attack:1,speed:3,dex:1,x:9,y:4},
        {id:'lockbox-watch',name:'Store Lookout',branch:'Gun',hp:15,attack:1,speed:4,dex:2,x:7,y:2},
        {id:'lockbox-reserve',name:'Store Reserve',branch:'Sword',hp:18,attack:2,speed:4,dex:1,x:7,y:5}
      ],
      rewards:{credits:26,supplies:['Dressing','Trauma Kit']},victory:'Service lockbox extracted'
    },
    extraction: {
      title:'Breakwater Extraction',location:'Lower Section · transit breakwater',requires:'siege',fieldPack:'extraction',minSquad:2,
      map:['###########','#X..#.....#','#...#..C..#','#..C......#','#....##...#','#..#....C.#','#X........#','###########'],
      deploy:{rook:{x:2,y:3},iven:{x:1,y:3},nera:{x:2,y:4},tarn:{x:1,y:4}},
      evacuation:{target:'breakwater-warden',windows:{recruit:7,agent:6,veteran:5,commander:4}},exitGuard:'Breakwater Warden',
      objective:'Defeat the Breakwater Warden, then evacuate every deployed recruit alive.',
      advice:'Eliminate the Warden to open both west exits. Stage the squad before the first departure starts the timed withdrawal; other patrols need not be cleared.',
      enemies:[
        {id:'breakwater-warden',name:'Breakwater Warden',branch:'Shield',hp:22,attack:1,speed:3,dex:1,x:7,y:3},
        {id:'breakwater-watch',name:'Breakwater Lookout',branch:'Gun',hp:15,attack:1,speed:4,dex:2,x:8,y:1},
        {id:'breakwater-reserve',name:'Breakwater Runner',branch:'Daggers',hp:17,attack:2,speed:5,dex:2,x:8,y:6}
      ],
      rewards:{credits:28,supplies:['Medkit','Smoke Canister']},victory:'Breakwater squad evacuated'
    },
    convoy: {
      title:'Freight Crew Escort',location:'Lower Section · freight service lanes',requires:'service',logisticsPack:'escort',minSquad:2,
      map:['###########','#X...#....#','#....#..C.#','#..C......#','#.###..#..#','#....C..S.#','#X........#','###########'],
      deploy:{rook:{x:2,y:3},iven:{x:1,y:3},nera:{x:2,y:2},tarn:{x:1,y:2}},
      escort:{site:{x:8,y:5},count:2,requireAll:true,screenRange:2},
      objective:'Find both freight workers. Evacuate each at a west exit with a living recruit within two tiles.',
      advice:'Clear the shelter approach first. Once found, direct the unarmed workers on their own activations. Stage a living recruit within two tiles of either exit to confirm each departure.',
      enemies:[
        {id:'convoy-watch',name:'Freight Lookout',branch:'Gun',hp:14,attack:0,speed:3,dex:1,x:7,y:2},
        {id:'convoy-runner',name:'Freight Runner',branch:'Daggers',hp:15,attack:1,speed:4,dex:1,x:9,y:4},
        {id:'convoy-guard',name:'Freight Guard',branch:'Shield',hp:17,attack:0,speed:3,dex:1,x:7,y:6}
      ],
      rewards:{credits:24,supplies:['Trauma Kit','Smoke Canister']},victory:'Both freight workers escorted'
    },
    stores: {
      title:'Emergency Stores',location:'Lower Section · emergency stockroom',requires:'blackout',logisticsPack:'cargo',minSquad:2,
      map:['###########','#X...#..Q.#','#...C#....#','#..#......#','#..#..##.D#','#..Q...C..#','#.........#','###########'],
      deploy:{rook:{x:2,y:2},iven:{x:1,y:2},nera:{x:1,y:3},tarn:{x:2,y:3}},
      stationLog:{x:9,y:4},cargoName:'emergency supplies',cargoKeys:['8,1','3,5'],
      pickupDeadline:{recruit:10,agent:9,veteran:8,commander:7},
      objective:'Recover both access keys, collect the emergency supplies and extract the carrier before the stockroom seals.',
      advice:'Secure the north and south terminals in either order. The timer starts only on collection. A fallen carrier drops the supplies; recover them without resetting the timer.',
      enemies:[
        {id:'stores-guard',name:'Stockroom Guard',branch:'Sword',hp:17,attack:1,speed:3,dex:1,x:8,y:3},
        {id:'stores-lookout',name:'Stockroom Lookout',branch:'Gun',hp:14,attack:0,speed:3,dex:1,x:7,y:1},
        {id:'stores-reserve',name:'Stockroom Reserve',branch:'Lance',hp:17,attack:1,speed:4,dex:1,x:8,y:6}
      ],
      rewards:{credits:26,supplies:['Medkit','Trauma Kit','Dressing']},victory:'Emergency supplies secured'
    },
    conduit: {
      title:'Pump Control Defense',location:'Lower Section · municipal pump conduit',requires:'siege',logisticsPack:'defense',minSquad:2,
      map:['###########','#..#...C..#','#..C...#..#','#...R.....#','#..#..C...#','#....#....#','#..C......#','###########'],
      deploy:{rook:{x:3,y:3},iven:{x:4,y:2},nera:{x:2,y:3},tarn:{x:4,y:4}},
      defense:{x:4,y:3,integrity:8,rounds:2},
      objective:'Keep the pump control relay intact until the infrastructure defense window ends.',
      advice:'Block the central and southern approaches. Enemies can damage the relay from adjacent tiles; protect it with positioning, guard, Relay Patches or technician repairs.',
      enemies:[
        {id:'pump-lancer',name:'Conduit Lancer',branch:'Lance',hp:16,attack:1,speed:3,dex:1,x:8,y:2},
        {id:'pump-watch',name:'Conduit Watch',branch:'Gun',hp:14,attack:0,speed:3,dex:1,x:8,y:5},
        {id:'pump-runner',name:'Conduit Runner',branch:'Daggers',hp:15,attack:1,speed:4,dex:1,x:7,y:6}
      ],
      rewards:{credits:27,supplies:['Relay Patch','Smoke Canister']},victory:'Pump control relay protected'
    },
    bulwark: {
      title:'Shelter Relay Defense',location:'Lower Section · shelter transfer concourse',requires:'siege',fieldPack:'containment',containment:true,escalation:true,minSquad:2,
      map:['###########','#....#....#','#..C......#','#..R..C...#','#....#....#','#......C..#','#.........#','###########'],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:2},nera:{x:3,y:4},tarn:{x:1,y:4}},
      defense:{x:3,y:3,integrity:12,rounds:2},controlZones:[{x:4,y:3,name:'Shelter station'}],
      controlRounds:{recruit:1,agent:2,veteran:2,commander:3},waveRounds:[2,4],entries:[[9,1],[9,6]],
      containmentDeadline:{recruit:13,agent:13,veteran:14,commander:15},
      objective:'Protect the shelter relay. After both waves arrive, hold the shelter station.',
      advice:'Protect the relay throughout the battle. Leave arrival points clear, then occupy the shelter station at the required consecutive round ends.',
      enemies:[{id:'shelter-lookout',name:'Shelter Lookout',branch:'Gun',hp:14,attack:0,speed:3,dex:1,x:7,y:2},
        {id:'shelter-guard',name:'Shelter Guard',branch:'Sword',hp:16,attack:1,speed:3,dex:1,x:8,y:5},
        {id:'shelter-runner',name:'Shelter Runner',branch:'Daggers',hp:15,attack:0,speed:4,dex:1,x:7,y:5}],
      rewards:{credits:29,supplies:['Relay Patch','Dressing']},victory:'Shelter relay and station secured'
    },
    junctionhold: {
      title:'Twin Junction Hold',location:'Lower Section · divided interchange',requires:'service',fieldPack:'containment',containment:true,escalation:true,minSquad:2,
      map:['###########','#....#....#','#..C...C..#','#....#....#','#....#....#','#..C...C..#','#.........#','###########'],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:4},nera:{x:1,y:2},tarn:{x:1,y:5}},
      controlZones:[{x:4,y:2,name:'North junction'},{x:6,y:5,name:'South junction'}],
      controlRounds:{recruit:1,agent:2,veteran:2,commander:3},waveRounds:[2,4],entries:[[9,1],[9,6]],
      containmentDeadline:{recruit:13,agent:13,veteran:14,commander:15},
      objective:'Survive both reinforcement waves, then occupy both contested junctions.',
      advice:'A living recruit must occupy each station when the round finishes. Any lost coverage resets the streak; clearing the patrol is not an objective.',
      enemies:[{id:'junction-scout',name:'Junction Scout',branch:'Daggers',hp:14,attack:0,speed:4,dex:1,x:8,y:2},
        {id:'junction-watch',name:'Junction Lookout',branch:'Gun',hp:15,attack:0,speed:3,dex:1,x:8,y:5},
        {id:'junction-reserve',name:'Junction Reserve',branch:'Lance',hp:16,attack:1,speed:3,dex:1,x:7,y:3}],
      rewards:{credits:28,supplies:['Smoke Canister','Trauma Kit']},victory:'Both junctions secured'
    },
    lockstation: {
      title:'Pressure Lock Containment',location:'Lower Section · pressure regulation lock',requires:'blackout',fieldPack:'containment',containment:true,escalation:true,minSquad:2,
      map:['###########','#..C...#..#','#....#....#','#..R...C..#','#....#....#','#...C.....#','#.........#','###########'],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:4},nera:{x:1,y:2},tarn:{x:1,y:4}},
      defense:{x:3,y:3,integrity:14,rounds:2},controlZones:[{x:4,y:2,name:'Pressure station'},{x:6,y:5,name:'Lock station'}],
      controlRounds:{recruit:1,agent:2,veteran:3,commander:3},waveRounds:[2,4,6],entries:[[9,1],[9,6]],
      containmentDeadline:{recruit:15,agent:15,veteran:16,commander:17},
      objective:'Keep the pressure relay intact through three waves, then hold both lock stations.',
      advice:'Protect the relay while maintaining station coverage. Hold rounds count only after the last reinforcement arrives.',
      enemies:[{id:'lock-watch',name:'Pressure Lookout',branch:'Gun',hp:15,attack:0,speed:3,dex:1,x:8,y:2},
        {id:'lock-guard',name:'Pressure Guard',branch:'Shield',hp:16,attack:1,speed:3,dex:1,x:8,y:5},
        {id:'lock-reserve',name:'Pressure Runner',branch:'Daggers',hp:15,attack:1,speed:4,dex:1,x:7,y:3}],
      rewards:{credits:33,supplies:['Relay Patch','Medkit']},victory:'Pressure lock and relay contained'
    },
    restartgrid: {
      title:'Lumen Grid Restart',location:'Lower Section · abandoned lampworks',requires:'service',fieldPack:'routing',minSquad:2,
      map:['###########','#.........#','#.CP.P.C..#','#....#....#','#..C....P.#','#....P.C..#','#.........#','###########'],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:4},nera:{x:1,y:2},tarn:{x:1,y:5}},
      routing:{stages:[[{key:'3,2',name:'Intake node'}],[{key:'5,2',name:'Upper route'},{key:'5,5',name:'Lower route'}],[{key:'8,4',name:'Lampworks terminal'}]],
        initial:['4,2','4,5'],branches:[['6,5','7,5'],['6,2','7,2']],deadline:{recruit:18,agent:17,veteran:17,commander:16}},
      objective:'Restore the intake, choose one of two routes, then restart the lampworks terminal.',
      advice:'Use Interact adjacent to the next node. Choosing a route transfers the exposed tiles to the opposite lane. The final terminal ends the operation.',
      enemies:[{id:'lumen-watch',name:'Lumen Watch',branch:'Gun',hp:14,attack:0,speed:3,dex:1,x:8,y:2},
        {id:'lumen-guard',name:'Lumen Guard',branch:'Sword',hp:15,attack:0,speed:3,dex:1,x:8,y:5},
        {id:'lumen-runner',name:'Lumen Runner',branch:'Daggers',hp:15,attack:1,speed:4,dex:1,x:7,y:3}],
      rewards:{credits:28,supplies:['Dressing','Relay Patch']},victory:'Lampworks grid restored'
    },
    flowworks: {
      title:'Flowworks Service Restart',location:'Lower Section · suspended circulation chamber',requires:'blackout',fieldPack:'routing',minSquad:2,
      map:['###########','#...C.....#','#..P...P..#','#..~.#....#','#..C....P.#','#....P.C..#','#.......P.#','###########'],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:4},nera:{x:1,y:2},tarn:{x:1,y:5}},
      routing:{stages:[[{key:'3,2',name:'Service intake'}],[{key:'7,2',name:'Upper distributor'},{key:'5,5',name:'Lower distributor'}],[{key:'8,4',name:'Flow regulator'}],[{key:'8,6',name:'Service terminal'}]],
        initial:['4,2','4,5'],branches:[['6,5','7,5'],['6,2','7,3']],deadline:{recruit:20,agent:19,veteran:19,commander:18}},
      objective:'Restore the service intake, select a distributor, balance flow and activate the service terminal.',
      advice:'Read the next-node indicators. The selected distributor changes the exposed lane; avoid the burning grate as you cross.',
      enemies:[{id:'flow-watch',name:'Flowworks Watch',branch:'Gun',hp:14,attack:0,speed:3,dex:1,x:8,y:2},
        {id:'flow-guard',name:'Flowworks Guard',branch:'Lance',hp:16,attack:0,speed:3,dex:1,x:8,y:5},
        {id:'flow-skirmish',name:'Flowworks Runner',branch:'Daggers',hp:15,attack:1,speed:4,dex:1,x:7,y:3}],
      rewards:{credits:31,supplies:['Smoke Canister','Relay Patch']},victory:'Flowworks service restored'
    },
    beaconline: {
      title:'Beaconline Reroute',location:'Lower Section · isolated beacon gallery',requires:'siege',fieldPack:'routing',minSquad:2,
      map:['###########','#..C...P..#','#..P......#','#....#....#','#..C..P...#','#......P..#','#.......P.#','###########'],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:4},nera:{x:1,y:2},tarn:{x:1,y:5}},
      routing:{stages:[[{key:'3,2',name:'Beacon intake'}],[{key:'7,1',name:'High path'},{key:'7,5',name:'Low path'}],[{key:'6,4',name:'Phase regulator'}],[{key:'8,6',name:'Beacon console'}]],
        initial:['4,2','4,5'],branches:[['6,5','8,5'],['6,2','8,2']],deadline:{recruit:20,agent:19,veteran:19,commander:18}},
      objective:'Select a beacon path after energizing the intake, align the phase regulator, then activate the console.',
      advice:'The unselected lane is exposed after your choice. Regulate the beacon before attempting the final console.',
      enemies:[{id:'beacon-watch',name:'Beacon Watch',branch:'Gun',hp:15,attack:0,speed:3,dex:1,x:8,y:3},
        {id:'beacon-guard',name:'Beacon Guard',branch:'Sword',hp:16,attack:1,speed:3,dex:1,x:9,y:5},
        {id:'beacon-reserve',name:'Beacon Reserve',branch:'Shield',hp:16,attack:0,speed:3,dex:1,x:7,y:3}],
      rewards:{credits:33,supplies:['Medkit','Relay Patch']},victory:'Beaconline connection restored'
    },
    triageline: {
      title:"Concourse Triage",location:"Lower Section \u00b7 abandoned concourse",requires:'service',fieldPack:'medical',minSquad:2,
      map:["###########", "#X........#", "#..P.C..P.#", "#....#....#", "#..C..P...#", "#......C..#", "#X........#", "###########"],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:4},nera:{x:1,y:2},tarn:{x:1,y:5}},
      medical:{"patients": [{"key": "8,2", "name": "Concourse worker"}, {"key": "6,4", "name": "Signal technician"}], "cache": {"key": "3,2", "kits": 1}, "initial": 1, "exits": ["1,1", "1,6"], "deadline": {"recruit": 20, "agent": 19, "veteran": 18, "commander": 17}},
      objective:'Stabilize and carry every casualty to either extraction point before the evacuation window closes.',
      advice:'Collect the one-time mission kit cache. Interact to stabilize, then carry; stand on an exit and Interact to evacuate. A lost carrier ends the operation.',
      enemies:[{"id": "triageline-watch", "name": "Concourse Watch", "branch": "Gun", "hp": 14, "attack": 0, "speed": 3, "dex": 1, "x": 8, "y": 3}, {"id": "triageline-guard", "name": "Concourse Guard", "branch": "Shield", "hp": 15, "attack": 0, "speed": 3, "dex": 1, "x": 8, "y": 5}, {"id": "triageline-runner", "name": "Concourse Runner", "branch": "Daggers", "hp": 15, "attack": 1, "speed": 4, "dex": 1, "x": 7, "y": 3}],
      rewards:{credits:28,supplies:['Dressing','Medkit']},victory:"Concourse Triage complete"
    },
    tramrescue: {
      title:"Tramway Casualty Recovery",location:"Lower Section \u00b7 suspended tramway",requires:'blackout',fieldPack:'medical',minSquad:2,
      map:["###########", "#X..C.....#", "#..P......#", "#..~.#..P.#", "#...C.....#", "#.....P.C.#", "#X........#", "###########"],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:4},nera:{x:1,y:2},tarn:{x:1,y:5}},
      medical:{"patients": [{"key": "8,3", "name": "Tram operator"}, {"key": "6,5", "name": "Maintenance worker"}], "cache": {"key": "3,2", "kits": 1}, "initial": 1, "exits": ["1,1", "1,6"], "deadline": {"recruit": 20, "agent": 19, "veteran": 18, "commander": 17}},
      objective:'Stabilize and carry every casualty to either extraction point before the evacuation window closes.',
      advice:'Collect the one-time mission kit cache. Interact to stabilize, then carry; stand on an exit and Interact to evacuate. A lost carrier ends the operation.',
      enemies:[{"id": "tramrescue-watch", "name": "Tramway Watch", "branch": "Gun", "hp": 14, "attack": 0, "speed": 3, "dex": 1, "x": 8, "y": 2}, {"id": "tramrescue-guard", "name": "Tramway Guard", "branch": "Shield", "hp": 15, "attack": 0, "speed": 3, "dex": 1, "x": 8, "y": 4}, {"id": "tramrescue-runner", "name": "Tramway Runner", "branch": "Daggers", "hp": 15, "attack": 1, "speed": 4, "dex": 1, "x": 7, "y": 3}],
      rewards:{credits:31,supplies:['Dressing','Medkit']},victory:"Tramway Casualty Recovery complete"
    },
    sheltermed: {
      title:"Shelter Evacuation",location:"Lower Section \u00b7 isolated refuge",requires:'siege',fieldPack:'medical',minSquad:2,
      map:["###########", "#X........#", "#..P...P..#", "#....#....#", "#..C....P.#", "#.....P...#", "#X........#", "###########"],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:4},nera:{x:1,y:2},tarn:{x:1,y:5}},
      medical:{"patients": [{"key": "7,2", "name": "Shelter attendant"}, {"key": "8,4", "name": "Courier"}, {"key": "6,5", "name": "Refuge worker"}], "cache": {"key": "3,2", "kits": 2}, "initial": 1, "exits": ["1,1", "1,6"], "deadline": {"recruit": 23, "agent": 22, "veteran": 21, "commander": 20}},
      objective:'Stabilize and carry every casualty to either extraction point before the evacuation window closes.',
      advice:'Collect the one-time mission kit cache. Interact to stabilize, then carry; stand on an exit and Interact to evacuate. A lost carrier ends the operation.',
      enemies:[{"id": "sheltermed-watch", "name": "Shelter Watch", "branch": "Gun", "hp": 14, "attack": 0, "speed": 3, "dex": 1, "x": 8, "y": 2}, {"id": "sheltermed-guard", "name": "Shelter Guard", "branch": "Shield", "hp": 15, "attack": 0, "speed": 3, "dex": 1, "x": 9, "y": 5}, {"id": "sheltermed-runner", "name": "Shelter Runner", "branch": "Daggers", "hp": 15, "attack": 1, "speed": 4, "dex": 1, "x": 7, "y": 3}],
      rewards:{credits:34,supplies:['Dressing','Medkit']},victory:"Shelter Evacuation complete"
    },
    signalvault: {
      title:"Signal Vault Intercept",location:"Lower Section \u00b7 signal vault",requires:'service',fieldPack:'signal',minSquad:2,
      map:["###########", "#X.C......#", "#..P.C..P.#", "#....#....#", "#..C....P.#", "#......C..#", "#X........#", "###########"],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:4},nera:{x:1,y:2},tarn:{x:1,y:5}},
      signal:{"nodes": [{"key": "3,2", "name": "Vault index"}, {"key": "8,2", "name": "Signal console"}], "archive": {"key": "8,4", "name": "Vault evidence"}, "exits": ["1,1", "1,6"], "deadline": {"recruit": 20, "agent": 19, "veteran": 18, "commander": 17}, "limit": {"recruit": 10, "agent": 9, "veteran": 8, "commander": 8}},
      objective:'Decode every node, recover the evidence, then carry it to an exit and Interact before the alert limit or deadline.',
      advice:'Interact on or adjacent to each node, then the archive. At each completed round, any hostile within two grid tiles of a living recruit adds one alert. Stand on an exit and Interact with the carrier. Losing the carrier ends the mission.',
      enemies:[{"id": "signalvault-watch", "name": "Signal Watch", "branch": "Gun", "hp": 14, "attack": 0, "speed": 3, "dex": 1, "x": 8, "y": 3}, {"id": "signalvault-guard", "name": "Signal Guard", "branch": "Shield", "hp": 15, "attack": 0, "speed": 3, "dex": 1, "x": 8, "y": 5}, {"id": "signalvault-runner", "name": "Signal Runner", "branch": "Daggers", "hp": 15, "attack": 1, "speed": 4, "dex": 1, "x": 7, "y": 3}],
      rewards:{credits:30,supplies:['Dressing','Medkit']},victory:"Signal Vault Intercept complete"
    },
    echowatch: {
      title:"Echo Relay Watch",location:"Lower Section \u00b7 echo relay",requires:'blackout',fieldPack:'signal',minSquad:2,
      map:["###########", "#X..C.....#", "#...P.....#", "#..~.#..P.#", "#...C.....#", "#.....P.C.#", "#X........#", "###########"],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:4},nera:{x:1,y:2},tarn:{x:1,y:5}},
      signal:{"nodes": [{"key": "4,2", "name": "Echo index"}, {"key": "8,3", "name": "Relay console"}], "archive": {"key": "6,5", "name": "Echo archive"}, "exits": ["1,1", "1,6"], "deadline": {"recruit": 20, "agent": 19, "veteran": 18, "commander": 17}, "limit": {"recruit": 10, "agent": 9, "veteran": 8, "commander": 8}},
      objective:'Decode every node, recover the evidence, then carry it to an exit and Interact before the alert limit or deadline.',
      advice:'Interact on or adjacent to each node, then the archive. At each completed round, any hostile within two grid tiles of a living recruit adds one alert. Stand on an exit and Interact with the carrier. Losing the carrier ends the mission.',
      enemies:[{"id": "echowatch-watch", "name": "Echo Watch", "branch": "Gun", "hp": 14, "attack": 0, "speed": 3, "dex": 1, "x": 8, "y": 2}, {"id": "echowatch-guard", "name": "Echo Guard", "branch": "Shield", "hp": 15, "attack": 0, "speed": 3, "dex": 1, "x": 8, "y": 4}, {"id": "echowatch-runner", "name": "Echo Runner", "branch": "Daggers", "hp": 15, "attack": 1, "speed": 4, "dex": 1, "x": 7, "y": 3}],
      rewards:{credits:33,supplies:['Dressing','Medkit']},victory:"Echo Relay Watch complete"
    },
    ghostarchive: {
      title:"Ghost Archive Recovery",location:"Lower Section \u00b7 ghost archive",requires:'siege',fieldPack:'signal',minSquad:2,
      map:["###########", "#X.C......#", "#..P...P..#", "#....#..C.#", "#..C....P.#", "#.....P...#", "#X........#", "###########"],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:4},nera:{x:1,y:2},tarn:{x:1,y:5}},
      signal:{"nodes": [{"key": "3,2", "name": "Archive index"}, {"key": "7,2", "name": "Memory relay"}, {"key": "8,4", "name": "Ghost console"}], "archive": {"key": "6,5", "name": "Ghost evidence"}, "exits": ["1,1", "1,6"], "deadline": {"recruit": 23, "agent": 22, "veteran": 21, "commander": 20}, "limit": {"recruit": 10, "agent": 9, "veteran": 8, "commander": 8}},
      objective:'Decode every node, recover the evidence, then carry it to an exit and Interact before the alert limit or deadline.',
      advice:'Interact on or adjacent to each node, then the archive. At each completed round, any hostile within two grid tiles of a living recruit adds one alert. Stand on an exit and Interact with the carrier. Losing the carrier ends the mission.',
      enemies:[{"id": "ghostarchive-watch", "name": "Ghost Watch", "branch": "Gun", "hp": 14, "attack": 0, "speed": 3, "dex": 1, "x": 8, "y": 2}, {"id": "ghostarchive-guard", "name": "Ghost Guard", "branch": "Shield", "hp": 15, "attack": 0, "speed": 3, "dex": 1, "x": 9, "y": 5}, {"id": "ghostarchive-runner", "name": "Ghost Runner", "branch": "Daggers", "hp": 15, "attack": 1, "speed": 4, "dex": 1, "x": 7, "y": 3}],
      rewards:{credits:36,supplies:['Dressing','Medkit']},victory:"Ghost Archive Recovery complete"
    },
    braceway: {
      title:"Concourse Brace Installation",location:"Lower Section \u00b7 concourse braceway",requires:'service',fieldPack:'engineering',minSquad:2,
      map:["###########", "#..C......#", "#..P.C..P.#", "#....#....#", "#..C......#", "#..P...C..#", "#P........#", "###########"],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:4},nera:{x:1,y:2},tarn:{x:1,y:5}},
      engineering:{"sites": [{"key": "3,2", "name": "West brace", "initial": 1}, {"key": "8,2", "name": "East brace", "initial": 0}], "cache": "3,5", "console": "1,6", "initial": 2, "stock": 8, "deadline": {"recruit": 23, "agent": 22, "veteran": 21, "commander": 20}},
      objective:'Collect mission materials, restore every installation to full integrity and commission the field control.',
      advice:'Interact adjacent to a cache, installation or control. Build from zero for two materials, repair one integrity for one material. Living hostiles within two grid tiles cause one integrity loss per installation per completed round. Commission all full installations before the deadline.',
      enemies:[{"id": "braceway-watch", "name": "Concourse Watch", "branch": "Gun", "hp": 14, "attack": 0, "speed": 3, "dex": 1, "x": 8, "y": 3}, {"id": "braceway-guard", "name": "Concourse Guard", "branch": "Shield", "hp": 15, "attack": 0, "speed": 3, "dex": 1, "x": 8, "y": 5}, {"id": "braceway-runner", "name": "Concourse Runner", "branch": "Daggers", "hp": 15, "attack": 1, "speed": 4, "dex": 1, "x": 7, "y": 3}],
      rewards:{credits:32,supplies:['Dressing','Medkit']},victory:"Concourse Brace Installation complete"
    },
    pumpworks: {
      title:"Pumpworks Shield Repair",location:"Lower Section \u00b7 pumpworks gallery",requires:'blackout',fieldPack:'engineering',minSquad:2,
      map:["###########", "#P..C.....#", "#...P.....#", "#..~.#....#", "#...C...P.#", "#..P....C.#", "#.........#", "###########"],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:4},nera:{x:1,y:2},tarn:{x:1,y:5}},
      engineering:{"sites": [{"key": "4,2", "name": "Intake shield", "initial": 1}, {"key": "8,4", "name": "Pump shield", "initial": 0}], "cache": "3,5", "console": "1,1", "initial": 2, "stock": 8, "deadline": {"recruit": 23, "agent": 22, "veteran": 21, "commander": 20}},
      objective:'Collect mission materials, restore every installation to full integrity and commission the field control.',
      advice:'Interact adjacent to a cache, installation or control. Build from zero for two materials, repair one integrity for one material. Living hostiles within two grid tiles cause one integrity loss per installation per completed round. Commission all full installations before the deadline.',
      enemies:[{"id": "pumpworks-watch", "name": "Pumpworks Watch", "branch": "Gun", "hp": 14, "attack": 0, "speed": 3, "dex": 1, "x": 8, "y": 2}, {"id": "pumpworks-guard", "name": "Pumpworks Guard", "branch": "Shield", "hp": 15, "attack": 0, "speed": 3, "dex": 1, "x": 8, "y": 5}, {"id": "pumpworks-runner", "name": "Pumpworks Runner", "branch": "Daggers", "hp": 15, "attack": 1, "speed": 4, "dex": 1, "x": 7, "y": 3}],
      rewards:{credits:35,supplies:['Dressing','Medkit']},victory:"Pumpworks Shield Repair complete"
    },
    refugeworks: {
      title:"Refuge Barrier Commissioning",location:"Lower Section \u00b7 refuge works",requires:'siege',fieldPack:'engineering',minSquad:2,
      map:["###########", "#..C......#", "#..P...P..#", "#....#..C.#", "#..C....P.#", "#.....P...#", "#P........#", "###########"],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:4},nera:{x:1,y:2},tarn:{x:1,y:5}},
      engineering:{"sites": [{"key": "3,2", "name": "Refuge frame", "initial": 1}, {"key": "7,2", "name": "North barrier", "initial": 0}, {"key": "8,4", "name": "East barrier", "initial": 0}], "cache": "6,5", "console": "1,6", "initial": 2, "stock": 10, "deadline": {"recruit": 26, "agent": 25, "veteran": 24, "commander": 23}},
      objective:'Collect mission materials, restore every installation to full integrity and commission the field control.',
      advice:'Interact adjacent to a cache, installation or control. Build from zero for two materials, repair one integrity for one material. Living hostiles within two grid tiles cause one integrity loss per installation per completed round. Commission all full installations before the deadline.',
      enemies:[{"id": "refugeworks-watch", "name": "Refuge Watch", "branch": "Gun", "hp": 14, "attack": 0, "speed": 3, "dex": 1, "x": 8, "y": 2}, {"id": "refugeworks-guard", "name": "Refuge Guard", "branch": "Shield", "hp": 15, "attack": 0, "speed": 3, "dex": 1, "x": 9, "y": 5}, {"id": "refugeworks-runner", "name": "Refuge Runner", "branch": "Daggers", "hp": 15, "attack": 1, "speed": 4, "dex": 1, "x": 7, "y": 3}],
      rewards:{credits:38,supplies:['Dressing','Medkit']},victory:"Refuge Barrier Commissioning complete"
    },
    fumegate: {
      title:'Fume Gate Purge',location:'Lower Section · exhaust hall',requires:'service',fieldPack:'stabilization',minSquad:2,
      map:["###########","#...C.....#","#..P......#","#....#....#","#....C..C.#","#......P..#","#P........#","###########"],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:4},nera:{x:1,y:2},tarn:{x:1,y:5}},
      stabilization:{"sites":[{"key":"3,2","name":"Intake vent","track":["3,3","4,3","4,2"],"requires":[]},{"key":"7,5","name":"Outlet vent","track":["7,4","6,4","6,5"],"requires":[]}],"console":"1,6","deadline":{"recruit":22,"agent":21,"veteran":20,"commander":19}},
      objective:'Seal the two vents in either order, then purge the exhaust hall at the console.',
      advice:'Interact twice on or beside a source to isolate and seal it. Moving plumes damage either side at activation end. Guard halves damage.',
      enemies:[{"id":"fumegate-watch","name":"Fume Watch","branch":"Gun","hp":14,"attack":0,"speed":3,"dex":1,"x":8,"y":3},{"id":"fumegate-guard","name":"Fume Guard","branch":"Shield","hp":15,"attack":0,"speed":3,"dex":1,"x":8,"y":5},{"id":"fumegate-runner","name":"Fume Runner","branch":"Daggers","hp":16,"attack":1,"speed":4,"dex":1,"x":7,"y":3}],
      rewards:{credits:34,supplies:['Smoke Canister','Medkit']},victory:'Fume Gate Purge complete'
    },
    coolantloop: {
      title:'Coolant Loop Balance',location:'Lower Section · coolant manifold',requires:'blackout',fieldPack:'stabilization',minSquad:2,
      map:["###########","#P..C.....#","#.......P.#","#..#..C...#","#.........#","#...P#.C..#","#.........#","###########"],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:4},nera:{x:1,y:2},tarn:{x:1,y:5}},
      stabilization:{"sites":[{"key":"4,5","name":"Intake valve","track":["3,5","3,4","4,4","5,4"],"requires":[]},{"key":"8,2","name":"Return valve","track":["7,2","6,2","6,1","7,1"],"requires":["4,5"]}],"console":"1,1","deadline":{"recruit":23,"agent":22,"veteran":21,"commander":20}},
      objective:'Seal the intake before the return valve, then purge the coolant loop at the console.',
      advice:'Interact twice on or beside a source to isolate and seal it. Moving plumes damage either side at activation end. Guard halves damage.',
      enemies:[{"id":"coolantloop-watch","name":"Coolant Watch","branch":"Gun","hp":14,"attack":0,"speed":3,"dex":1,"x":8,"y":3},{"id":"coolantloop-guard","name":"Coolant Guard","branch":"Shield","hp":15,"attack":0,"speed":3,"dex":1,"x":8,"y":5},{"id":"coolantloop-runner","name":"Coolant Runner","branch":"Daggers","hp":16,"attack":1,"speed":4,"dex":1,"x":7,"y":3}],
      rewards:{credits:37,supplies:['Smoke Canister','Medkit']},victory:'Coolant Loop Balance complete'
    },
    vaporsump: {
      title:'Vapor Sump Seal',location:'Lower Section · vapor cistern',requires:'siege',fieldPack:'stabilization',minSquad:2,
      map:["###########","#....C....#","#..P...C..#","#....#....#","#.....P...#","#....#....#","#P..C...P.#","###########"],
      deploy:{rook:{x:2,y:3},iven:{x:2,y:4},nera:{x:1,y:2},tarn:{x:1,y:5}},
      stabilization:{"sites":[{"key":"3,2","name":"West sump","track":["3,3","4,3","4,2"],"requires":[]},{"key":"8,6","name":"East sump","track":["7,5","6,5","6,6"],"requires":[]},{"key":"6,4","name":"Central sump","track":["7,4","8,4","6,3","5,4"],"requires":["3,2","8,6"]}],"console":"1,6","deadline":{"recruit":25,"agent":24,"veteran":23,"commander":22}},
      objective:'Seal both outer sumps to unlock the central sump. Seal it and purge the cistern at the console.',
      advice:'Interact twice on or beside a source to isolate and seal it. Moving plumes damage either side at activation end. Guard halves damage.',
      enemies:[{"id":"vaporsump-watch","name":"Vapor Watch","branch":"Gun","hp":14,"attack":0,"speed":3,"dex":1,"x":8,"y":3},{"id":"vaporsump-guard","name":"Vapor Guard","branch":"Shield","hp":15,"attack":0,"speed":3,"dex":1,"x":8,"y":5},{"id":"vaporsump-runner","name":"Vapor Runner","branch":"Daggers","hp":16,"attack":1,"speed":4,"dex":1,"x":7,"y":3}],
      rewards:{credits:40,supplies:['Smoke Canister','Medkit']},victory:'Vapor Sump Seal complete'
    }
  };
  const difficulties = {
    recruit: { label: 'Recruit', hp: 0.75, attack: -2, speed: -1, rounds: -1, crewHP: 4 },
    agent: { label: 'Agent', hp: 1, attack: 0, speed: 0, rounds: 0, crewHP: 0 },
    veteran: { label: 'Veteran', hp: 1.25, attack: 2, speed: 1, rounds: 1, crewHP: 0 },
    commander: { label: 'Commander', hp: 1.5, attack: 4, speed: 2, rounds: 2, crewHP: -2 }
  };

  function scaledEnemy(enemy, rules) {
    return { ...enemy, hp: Math.max(1, Math.round(enemy.hp * rules.hp)),
      attack: enemy.attack + rules.attack, speed: Math.max(0, enemy.speed + rules.speed) };
  }

  function escalationPlan(id,difficulty='agent') {
    const m=episodes[id]??operations[id];
    if(!m?.escalation||!Object.hasOwn(difficulties,difficulty)||m.containment&&m.difficulty!==difficulty)return null;
    const count=difficulty==='recruit'?1:2;
    const branches=['Sword','Gun','Lance','Daggers','Shield','Gun'];
    const waves=m.waveRounds.map((round,w)=>({round,units:Array.from({length:count},(_,i)=>{
      const n=w*2+i,branch=branches[n];
      return scaledEnemy(escalationEnemy(id+'-wave-'+(w+1)+'-'+(i+1),'Reserve '+(w+1)+'.'+(i+1)+' · '+branch,branch,13+w*3+i,Number(w>0),3+Number(w>0),0,0),difficulties[difficulty]);
    })}));
    return {waves,entries:m.entries.map(([x,y])=>({x,y})),deadline:(m.containmentDeadline??{recruit:18,agent:16,veteran:15,commander:14})[difficulty]};
  }
  function escalationStatus(state) {
    const plan=escalationPlan(state.episode,battleDifficulty(state));
    if(!plan)return null;
    const events=state.escalationEvents??[],seen=new Set(events.map(e=>e.id));
    const wave=plan.waves.find(w=>w.units.some(u=>!seen.has(u.id)));
    const wavesArrived=plan.waves.filter(w=>w.units.every(u=>seen.has(u.id))).length;
    return {wavesArrived,totalWaves:plan.waves.length,arrivals:events.length,total:plan.waves.reduce((n,w)=>n+w.units.length,0),
      nextRound:wave?.round??null,waiting:Boolean(wave&&wave.round<=state.round),
      remaining:live(state).filter(u=>u.side==='enemy').length,secured:state.searched?.length??0,
      deadline:plan.deadline,complete:!wave};
  }
  function escalationDeployWave(state) {
    const plan=escalationPlan(state.episode,battleDifficulty(state));
    if(!plan)return;
    for(const wave of plan.waves) {
      if(wave.round>state.round)break;
      for(const spec of wave.units){
        if(state.escalationEvents.some(e=>e.id===spec.id))continue;
        const pos=plan.entries.find(({x,y})=>!unitAt(state,x,y));
        if(!pos){addLog(state,'Reinforcement entry occupied · remaining reserves will retry next round.');return;}
        const e={...spec,...pos};
        state.units.push({...combatant(e,{branch:e.branch},'enemy',0),episode:state.episode});
        state.escalationEvents.push({id:e.id,round:state.round,x:pos.x,y:pos.y});
        addLog(state,e.name+' enters the field · Round '+state.round+'.');
      }
    }
    if(state.escalationEvents.at(-1)?.round===state.round&&escalationStatus(state).complete)
      addLog(state,'Final wave deployed · '+(missionFor(state.episode).containment?'Station hold now counts at round end.':episodes[state.episode].escalationBays?'Terminal records are now accessible.':'Eliminate the remaining hostiles.'));
  }
  function validEscalationEvents(events,plan,round){
    if(!Array.isArray(events)||events.length>plan.waves.flatMap(w=>w.units).length)return false;
    const expected=plan.waves.flatMap(w=>w.units.map(u=>({id:u.id,round:w.round})));
    return events.every((e,i)=>layoutObject(e)&&Object.keys(e).length===4&&e.id===expected[i].id&&
      Number.isSafeInteger(e.round)&&e.round>=expected[i].round&&e.round<=round&&
      (!i||e.round>=events[i-1].round)&&plan.entries.some(p=>p.x===e.x&&p.y===e.y)&&
      !events.slice(0,i).some(p=>p.round===e.round&&p.x===e.x&&p.y===e.y));
  }
  function validEscalationState(state){
    if(state.stabilizationEvents!==undefined&&!operations[state.episode]?.stabilization)return false;
    if((state.engineeringEvents!==undefined||state.engineeringChecks!==undefined)&&!operations[state.episode]?.engineering)return false;
    if((state.signalEvents!==undefined||state.signalChecks!==undefined)&&!operations[state.episode]?.signal)return false;
    if(state.medicalEvents!==undefined&&!operations[state.episode]?.medical)return false;
    if(state.routingEvents!==undefined&&!operations[state.episode]?.routing)return false;
    if(operations[state.episode]?.containment)return validFieldPackState(state,operations[state.episode]);
    if(state.containmentChecks!==undefined)return false;
    const m=episodes[state.episode];
    if(!m?.escalation)return state.escalationEvents===undefined;
    const plan=escalationPlan(state.episode,state.difficulty);
    if(!plan||!state.snapshot||!episodeUnlocked(state.snapshot,state.episode)||state.practice||state.directive||state.patrol||state.gauntlet||
      !state.tactical||!Array.isArray(state.units)||!Array.isArray(state.searched)||!Number.isSafeInteger(state.round)||state.round<1||state.round>plan.deadline||
      !validEscalationEvents(state.escalationEvents,plan,state.round))return false;
    const squad=state.units.filter(u=>u.side==='ally');
    if(!state.snapshot.units||squad.length<m.minSquad||squad.length>deploymentLimit||
      !squad.every(u=>state.snapshot.units[u.id]?.deployed===true&&u.branch===state.snapshot.units[u.id].branch)||
      new Set(state.units.map(u=>u.id)).size!==state.units.length||
      state.units.some(u=>!['ally','enemy'].includes(u.side)||u.civilian||u.extracted||!Number.isFinite(u.hp)||u.hp<0||u.hp>u.maxHP||
        !Number.isInteger(u.x)||!Number.isInteger(u.y)||['#','W'].includes(tile(u.x,u.y,state.episode)))||
      new Set(live(state).map(u=>point(u.x,u.y))).size!==live(state).length||
      !Array.isArray(state.order)||new Set(state.order).size!==state.order.length||
      !state.order.every(id=>state.units.some(u=>u.id===id))||!live(state).every(u=>state.order.includes(u.id)))return false;
    const expected=[...difficultyMission(state.episode,state.difficulty).enemies,...plan.waves.flatMap(w=>w.units).filter(u=>state.escalationEvents.some(e=>e.id===u.id))];
    const actual=state.units.filter(u=>u.side==='enemy');
    if(actual.length!==expected.length||new Set(actual.map(u=>u.id)).size!==actual.length||
      !expected.every(e=>actual.some(u=>u.id===e.id&&u.branch===e.branch&&u.maxHP===combatant(e,{branch:e.branch},'enemy',0).maxHP&&u.attack===e.attack&&u.speed===e.speed&&Number.isFinite(u.hp)&&u.hp>=0&&u.hp<=u.maxHP)))return false;
    const status=escalationStatus(state),keys=m.escalationBays??[];
    if(new Set(state.searched).size!==state.searched.length||!state.searched.every(k=>keys.includes(k))||
      (state.searched.length&&!status.complete))return false;
    if(m.defense&&(!Number.isInteger(state.relayIntegrity)||state.relayIntegrity<0||state.relayIntegrity>m.defense.integrity))return false;
    const alive=live(state).some(u=>u.side==='ally'&&!u.civilian);
    const won=alive&&status.complete&&status.remaining===0&&keys.length===state.searched.length&&(!m.defense||state.relayIntegrity>0);
    if(state.phase==='victory')return won;
    if(state.phase==='battle')return alive&&!won&&(!m.defense||state.relayIntegrity>0);
    return state.phase==='failure'&&!won&&(!alive||state.round===plan.deadline||m.defense&&state.relayIntegrity===0);
  }
  function validEscalationArchive(run,id){
    const m=episodes[id]??operations[id];
    if(!layoutObject(run)||!layoutObject(run.summary))return false;
    const s=run.summary;
    const keys=['wavesArrived','reinforcementsArrived','terminalsSecured'];
    if(!m?.escalation)return run.escalationEvents===undefined&&run.containmentChecks===undefined&&keys.every(k=>!Object.hasOwn(s,k));
    if(!m.containment&&run.containmentChecks!==undefined)return false;
    const plan=escalationPlan(id,run.difficulty);
    if(!plan||typeof run.won!=='boolean'||!Number.isSafeInteger(s.rounds)||s.rounds<1||s.rounds>plan.deadline||
      !Number.isSafeInteger(s.deployed)||s.deployed<m.minSquad||s.deployed>deploymentLimit||!Number.isSafeInteger(s.standing)||s.standing<0||s.standing>s.deployed||
      !validEscalationEvents(run.escalationEvents,plan,s.rounds))return false;
    const events=run.escalationEvents;
    const waves=plan.waves.filter(w=>w.units.every(u=>events.some(e=>e.id===u.id))).length;
    if(s.wavesArrived!==waves||s.reinforcementsArrived!==events.length||!Number.isInteger(s.terminalsSecured)||
      s.terminalsSecured<0||s.terminalsSecured>(m.escalationBays?.length??0)||s.terminalsSecured&&waves!==plan.waves.length)return false;
    if(m.defense&&(!Number.isInteger(s.relayIntegrity)||s.relayIntegrity<0||s.relayIntegrity>m.defense.integrity))return false;
    if(m.containment){
      if(!validFieldPackSummary(s,m,run.won)||!Array.isArray(run.squad)||run.squad.length!==s.deployed||!run.squad.every(layoutObject)||new Set(run.squad.map(u=>u.id)).size!==s.deployed||!validContainmentChecks(run.containmentChecks,m,s.rounds,events,s.controlHeld,run.squad)||
        (run.won||s.rounds===plan.deadline&&s.controlHeld!==m.controlRounds[m.difficulty]&&s.standing>=m.controlZones.length&&(!m.defense||s.relayIntegrity>0)
          ?run.containmentChecks.length!==s.rounds:run.containmentChecks.length!==s.rounds-1))return false;
    }else if(run.won&&(waves!==plan.waves.length||s.terminalsSecured!==(m.escalationBays?.length??0)||s.standing<1||m.defense&&s.relayIntegrity===0))return false;
    if(!m.containment&&!run.won&&s.standing>0&&s.rounds!==plan.deadline&&(!m.defense||s.relayIntegrity!==0))return false;
    if([run.links,run.reserves].some(list=>list!==undefined&&(!Array.isArray(list)||!list.every(layoutObject))))return false;
    return [...(run.links??[]).map(e=>({round:e.round,id:e.target})),...(run.reserves??[]).map(e=>({round:e.round,id:e.after}))].every(e=>
      !plan.waves.some(w=>w.units.some(u=>u.id===e.id))||events.some(a=>a.id===e.id&&a.round<=e.round));
  }
  function validEscalationProgression(profile){
    return escalationEpisodes.every(id=>{
      const n=episodeClears(profile,id),records=profile.runHistory?.[id]??[],best=profile.records?.[id],mission=episodes[id];
      if(best!==undefined&&(!n||!layoutObject(best)||best.wavesArrived!==mission.waveRounds.length||
        ![mission.waveRounds.length,mission.waveRounds.length*2].includes(best.reinforcementsArrived)||
        best.terminalsSecured!==(mission.escalationBays?.length??0)||!Number.isSafeInteger(best.rounds)||
        best.rounds<mission.waveRounds.at(-1)||best.rounds>18||!Number.isSafeInteger(best.standing)||best.standing<1||
        !Number.isSafeInteger(best.deployed)||best.deployed<mission.minSquad||best.deployed>deploymentLimit||best.standing>best.deployed||
        mission.defense&&(!Number.isInteger(best.relayIntegrity)||best.relayIntegrity<1||best.relayIntegrity>mission.defense.integrity)))return false;
      return (!n||Number.isSafeInteger(n)&&n>0&&episodeUnlocked(profile,id))&&
        (!records.length||episodeUnlocked(profile,id)&&Array.isArray(records)&&records.every(r=>validEscalationArchive(r,id)));
    });
  }

  const operationRewards = {
    recruit: { levels: 1, credits: -6, extra: [] },
    agent: { levels: 1, credits: 0, extra: [] },
    veteran: { levels: 2, credits: 18, extra: ['Medkit'] },
    commander: { levels: 3, credits: 32, extra: ['Medkit', 'Trauma Kit'] }
  };
  const operations = Object.fromEntries(Object.entries(operationTemplates).flatMap(([key, template]) =>
    Object.keys(difficulties).map(difficulty => {
      const advanced = ['veteran', 'commander'].includes(difficulty);
      // Preserve the Standard identifier used by older saves.
      const id = 'field-' + key + '-' + (difficulty === 'agent' ? 'standard' : difficulty);
      const label = difficulties[difficulty].label;
      const reward = operationRewards[difficulty];
      const baseEnemies = advanced ? template.enemies.map(enemy =>
        ({ ...enemy, hp: enemy.hp + 7, attack: enemy.attack + 2, speed: enemy.speed + 2 })) : template.enemies.slice(0, 2);
      const enemies = ['recruit', 'commander'].includes(difficulty) ?
        baseEnemies.map(enemy => scaledEnemy(enemy, difficulty === 'commander' ?
          { hp: 1.2, attack: 2, speed: 1 } : difficulties.recruit)) : baseEnemies;
      const rounds = { recruit: 2, agent: 2, veteran: 3, commander: 4 }[difficulty];
      return [id, {
        ...template, id, group: key, difficulty, name: template.title, title: template.title + ' · ' + label, enemies,
        rewards: { levels: reward.levels, credits: template.rewards.credits + reward.credits,
          supplies: [...template.rewards.supplies, ...reward.extra] },
        objective: template.stabilization ? template.objective+' Complete by round '+template.stabilization.deadline[difficulty]+'.' : template.engineering ? template.objective+' Complete by round '+template.engineering.deadline[difficulty]+'.' : template.signal ? template.objective+' Complete by round '+template.signal.deadline[difficulty]+'; alert limit '+template.signal.limit[difficulty]+'.' : template.medical ? template.objective+' Complete by round '+template.medical.deadline[difficulty]+'.' : template.routing ? template.objective+' Complete by round '+template.routing.deadline[difficulty]+'.' : template.containment ? template.objective+' Hold for '+template.controlRounds[difficulty]+' consecutive round end(s), by round '+template.containmentDeadline[difficulty]+'.' : template.defense ? 'Keep the relay intact for ' + rounds + ' full rounds.' :
          (template.fieldPack==='recovery'||template.logisticsPack==='cargo') ? template.objective+' Withdrawal window: '+template.pickupDeadline[difficulty]+' rounds.' :
          template.fieldPack==='extraction' ? template.objective+' Withdrawal window: '+template.evacuation.windows[difficulty]+' rounds.' : template.objective,
        defense: template.defense && { ...template.defense, rounds },
        debrief: '“Operation complete. Recovered supplies are in the shared stockpile.”'
      }];
    })));
  // Optional, independent replay conditions; no change to ordinary operation maps.
  const fieldDirectives = {
    reinforced: {title:'Reinforced Patrol',detail:'An extra sentry begins on the far side of the field. Defeat it or complete the normal operation objective.'},
    sealed: {title:'Sealed Supply Kits',detail:'Carried consumables and Relay Patches cannot be used. Spirit aid, Guard, handoffs, technician repair and Tactical Orders remain available.'},
    surge: {title:'Unstable Grid',detail:'Three amber floor tiles alternate each round. Ending any activation on a marked tile deals 4 HP damage (2 with Guard) to either side.'},
    gridcontrol: {title:'Grid Control',detail:'Four marked tiles alternate each round, dealing 4 HP at activation end (2 with Guard) to either side. Two single-use controls can ground or redirect the field.'}
  };
  const directiveReward = 20;
  // Explicit original placements are on clear floor, never on objective or deployment tiles.
  const directiveSpawns = {supply:[9,5],relay:[9,5],sweep:[9,2],crossing:[9,5],cache:[9,5],recon:[9,6],recovery:[9,6],extraction:[9,5],convoy:[9,3],stores:[9,6],conduit:[9,4],bulwark:[9,4],junctionhold:[9,4],lockstation:[9,4],restartgrid:[9,4],flowworks:[9,4],beaconline:[9,4],triageline:[9,4],tramrescue:[9,4],sheltermed:[9,4],signalvault:[9,4],echowatch:[9,4],ghostarchive:[9,4],braceway:[9,4],pumpworks:[9,4],refugeworks:[9,4],fumegate:[9,4],coolantloop:[9,4],vaporsump:[9,4]};
  const surgePatterns = {
    supply:[['3,2','5,3','7,3'],['3,3','7,4','6,5']],
    relay:[['5,2','5,3','9,3'],['5,4','2,4','8,5']],
    sweep:[['3,3','5,3','8,4'],['4,2','4,3','7,5']],
    crossing:[['5,3','7,3','5,4'],['4,3','7,4','6,5']],
    cache:[['4,3','5,2','8,3'],['5,3','5,4','7,5']],
    recon:[['4,3','6,3','9,5'],['4,2','7,3','5,6']],
    recovery:[['4,3','7,3','8,4'],['4,2','5,5','8,6']],
    extraction:[['4,3','8,3','9,4'],['5,3','7,5','4,6']],
    convoy:[['4,3','7,3','6,6'],['5,3','8,3','7,5']],
    stores:[['4,3','6,3','8,5'],['5,3','6,5','6,6']],
    conduit:[['5,3','7,3','8,4'],['5,2','7,4','6,6']],
    bulwark:[['5,3','7,3','8,4'],['5,2','7,4','6,6']],
    junctionhold:[['4,3','6,3','8,4'],['4,4','7,4','6,6']],
    lockstation:[['5,3','6,3','8,4'],['4,4','7,4','6,6']],
    restartgrid:[['4,3','6,3','7,4'],['4,4','6,5','7,6']],
    flowworks:[['4,3','6,3','7,4'],['4,4','6,5','7,6']],
    beaconline:[['4,3','6,3','7,4'],['4,4','6,5','7,6']],
    triageline:[['4,3','6,3','7,4'],['4,5','5,5','7,6']],
    tramrescue:[['4,3','6,3','7,4'],['4,5','5,5','7,6']],
    sheltermed:[['4,3','6,3','7,4'],['4,5','5,5','7,6']],
    signalvault:[['4,3','6,3','7,4'],['4,5','5,5','7,6']],
    echowatch:[['4,3','6,3','7,4'],['4,5','5,5','7,6']],
    ghostarchive:[['4,3','6,3','7,4'],['4,5','5,5','7,6']],
    braceway:[['4,3','6,3','7,4'],['4,5','5,5','7,6']],
    pumpworks:[['4,3','6,3','7,4'],['4,5','5,5','7,6']],
    refugeworks:[['4,3','6,3','7,4'],['4,5','5,5','7,6']],
    fumegate:[["5,2","4,4","9,3"],["5,6","3,6","9,2"]],
    coolantloop:[["4,3","5,3","7,4"],["4,2","5,2","6,4"]],
    vaporsump:[["4,4","6,2","9,3"],["4,5","5,2","9,2"]]
  };
  // Separate optional environment overlay: walkable floor, no new map/objective symbols.
  const gridControlLayouts = {
    supply:{ground:[3,1],phase:[9,5],extra:['4,3','8,5']},
    relay:{ground:[3,1],phase:[6,6],extra:['6,2','6,5']},
    sweep:{ground:[3,1],phase:[8,6],extra:['7,3','8,5']},
    crossing:{ground:[4,1],phase:[7,5],extra:['6,3','8,4']},
    cache:{ground:[3,2],phase:[9,4],extra:['6,2','6,6']},
    recon:{ground:[2,1],phase:[9,4],extra:['6,2','7,6']},
    recovery:{ground:[3,1],phase:[9,5],extra:['6,2','4,6']},
    extraction:{ground:[2,1],phase:[9,6],extra:['6,2','6,6']},
    convoy:{ground:[3,1],phase:[9,5],extra:['6,2','4,6']},
    stores:{ground:[3,1],phase:[9,2],extra:['6,2','4,6']},
    conduit:{ground:[2,1],phase:[9,6],extra:['6,2','8,6']},
    bulwark:{ground:[2,1],phase:[8,6],extra:['6,2','4,5']},
    junctionhold:{ground:[2,1],phase:[8,6],extra:['6,2','5,5']},
    lockstation:{ground:[2,1],phase:[8,6],extra:['6,2','7,5']},
    restartgrid:{ground:[2,1],phase:[9,6],extra:['6,2','6,6']},
    flowworks:{ground:[2,1],phase:[9,6],extra:['6,2','6,6']},
    beaconline:{ground:[2,1],phase:[9,6],extra:['6,2','6,6']},
    triageline:{ground:[2,1],phase:[9,6],extra:['6,2','6,6']},
    tramrescue:{ground:[2,1],phase:[9,6],extra:['6,2','6,6']},
    sheltermed:{ground:[2,1],phase:[9,6],extra:['6,2','6,6']},
    signalvault:{ground:[2,1],phase:[9,6],extra:['6,2','6,6']},
    echowatch:{ground:[2,1],phase:[9,6],extra:['6,2','6,6']},
    ghostarchive:{ground:[2,1],phase:[9,6],extra:['6,2','6,6']},
    braceway:{ground:[2,1],phase:[9,6],extra:['6,2','6,6']},
    pumpworks:{ground:[2,1],phase:[9,6],extra:['6,2','6,6']},
    refugeworks:{ground:[2,1],phase:[9,6],extra:['6,2','6,6']},
    fumegate:{ground:[2,1],phase:[9,6],extra:["7,1","6,1"]},
    coolantloop:{ground:[2,1],phase:[9,6],extra:["6,6","5,6"]},
    vaporsump:{ground:[2,1],phase:[9,6],extra:["3,6","7,1"]}
  };
  const gridControlKinds = {
    ground:{title:'Grounding Station',detail:'Suppress all grid surges for the rest of this round and the entire next round.'},
    phase:{title:'Phase Switch',detail:'Shift the grid to the opposite tile pattern for the rest of this round.'}
  };
  const gridControlLayout = id => Object.hasOwn(operations,id) ? gridControlLayouts[operations[id].group] : null;
  function gridControls(state) {
    const layout=state.directive==='gridcontrol'&&gridControlLayout(state.episode);
    if(!layout)return [];
    return Object.entries(gridControlKinds).map(([id,info])=>{
      const [x,y]=layout[id];
      return {id,x,y,...info,used:Boolean(state.gridControlsUsed?.some(e=>e.id===id))};
    });
  }
  function gridControlPattern(id,round,flipped=false) {
    const layout=gridControlLayout(id);
    if(!layout||!Number.isSafeInteger(round)||round<1)return [];
    const pattern=((round-1)%2+Number(flipped))%2;
    return [...surgePatterns[operations[id].group][pattern],layout.extra[pattern]];
  }
  function gridGroundedThrough(state) {
    const entry=state.gridControlsUsed?.find(e=>e.id==='ground');
    return entry ? entry.round+1 : 0;
  }
  function gridControlStatus(state) {
    if(state.directive!=='gridcontrol')return null;
    const grounded=gridGroundedThrough(state),last=state.gridControlsUsed?.at(-1);
    const flipped=last?.id==='phase'&&last.round===state.round;
    return {grounded:grounded>=state.round,groundedThrough:grounded,
      flipped,active:gridHazards(state),
      next:grounded>=state.round+1?[]:gridControlPattern(state.episode,state.round+1),
      controls:gridControls(state)};
  }
  function validGridEvents(events,round,actors) {
    if(!Array.isArray(events)||events.length>2||!Number.isSafeInteger(round)||round<1)return false;
    let previous=0,grounded=0;const used=new Set();
    for(const e of events){
      if(!layoutObject(e)||Object.keys(e).sort().join(',')!=='actor,id,round'||
        !Object.hasOwn(gridControlKinds,e.id)||used.has(e.id)||!actors.includes(e.actor)||
        !Number.isSafeInteger(e.round)||e.round<=previous||e.round>round||e.round<=grounded)return false;
      previous=e.round;used.add(e.id);if(e.id==='ground')grounded=e.round+1;
    }
    return true;
  }
  function validGridState(state) {
    if(state.directive!=='gridcontrol')return state.gridControlsUsed===undefined;
    if(!gridControlLayout(state.episode)||state.gauntlet!==undefined||!Array.isArray(state.units)||
      !Array.isArray(state.order)||!Array.isArray(state.formation)||!validGridEvents(state.gridControlsUsed,state.round,
        state.units.filter(u=>u.side==='ally'&&!u.civilian&&state.formation.includes(u.id)&&
          state.snapshot?.units?.[u.id]?.deployed===true).map(u=>u.id)))return false;
    if(state.phase==='battle'){
      const last=state.gridControlsUsed.at(-1);
      if(last?.round===state.round){
        const index=state.order.indexOf(last.actor);
        if(index<0||index>state.index||(index===state.index&&state.turn?.acted!==true))return false;
      }
    }
    return true;
  }
  function validGridArchive(run,id) {
    if(run.directive!=='gridcontrol')return run.gridControlsUsed===undefined&&run.summary?.gridControlsUsed===undefined;
    return Boolean(gridControlLayout(id))&&run.gauntlet===undefined&&run.firstClear===false&&Array.isArray(run.squad)&&
      run.summary?.deployed===run.squad.length&&new Set(run.squad.map(u=>u.id)).size===run.squad.length&&
      Array.isArray(run.gridControlsUsed)&&run.summary?.gridControlsUsed===run.gridControlsUsed.length&&
      validGridEvents(run.gridControlsUsed,run.summary.rounds,run.squad.map(u=>u.id));
  }
  function directiveUnlocked(profile,id,directive) {
    return typeof directive==='string'&&Object.hasOwn(fieldDirectives,directive)&&operationUnlocked(profile,id)&&Boolean(profile.records?.[id]);
  }
  function directivesFor(profile,id) { return profile.directiveClears?.[id]??[]; }
  function directiveCount(profile) { return Object.values(profile.directiveClears??{}).reduce((total,values)=>total+values.length,0); }
  function validDirectives(profile) {
    const data=profile.directiveClears;
    return data===undefined || (Boolean(layoutObject(data))&&Object.entries(data).every(([id,values])=>
      Object.hasOwn(operations,id)&&Array.isArray(values)&&values.length>0&&values.length<=Object.keys(fieldDirectives).length&&
      new Set(values).size===values.length&&values.every(directive=>directiveUnlocked(profile,id,directive))));
  }
  function directiveMission(id,directive) {
    const mission=operations[id];
    if (!mission||directive!=='reinforced') return mission;
    const [x,y]=directiveSpawns[mission.group];
    const enemy=scaledEnemy({id:'directive-sentry',name:'Directive Sentry',branch:'Shield',hp:18,attack:1,speed:3,dex:1,x,y},difficulties[mission.difficulty]);
    return {...mission,enemies:[...mission.enemies,enemy]};
  }
  // Optional replay formations use the same opponent identities, statistics,
  // mission map and rewards. No hidden roll or new progression gate.
  const patrolFormations = {
    crossed:{title:'Crossed Patrol',detail:'The patrol rotates its original starting positions. Check which enemy now occupies each position.'},
    staggered:{title:'Staggered Watch',detail:'The same patrol begins on alternate marked start tiles. Review its new spacing before deploying.'},
    specialists:{title:'Specialist Patrol',detail:'Agent and above. Original starting positions; every hostile receives a role-specific combat ability.'},
    support:{title:'Support Detail',detail:'Agent and above. Staggered positions; one hostile uses Field Stabilizer while the others use specialist combat abilities.'}
  };
  const staggeredSpawns = {
    supply:[[8,3],[9,5],[6,1]],
    relay:[[8,1],[8,5],[7,6]],
    sweep:[[7,2],[8,6],[6,5]],
    crossing:[[7,2],[8,6],[9,4]],
    cache:[[7,3],[9,1],[8,6]],
    recon:[[7,2],[9,3],[8,6]],
    recovery:[[7,1],[8,5],[7,6]],
    extraction:[[6,3],[9,2],[7,6]],
    convoy:[[7,1],[9,2],[8,6]],
    stores:[[8,2],[9,3],[7,6]],
    conduit:[[8,1],[9,5],[8,6]],
    bulwark:[[8,1],[9,5],[8,6]],
    junctionhold:[[8,1],[9,5],[8,6]],
    lockstation:[[8,1],[9,5],[8,6]],
    restartgrid:[[8,1],[9,5],[7,6]],
    flowworks:[[8,1],[9,5],[7,6]],
    beaconline:[[8,1],[8,5],[7,6]],
    triageline:[[8,1],[9,5],[7,6]],
    tramrescue:[[8,1],[9,5],[7,6]],
    sheltermed:[[8,1],[9,5],[7,6]],
    signalvault:[[8,1],[9,5],[7,6]],
    echowatch:[[8,1],[9,5],[7,6]],
    ghostarchive:[[8,1],[9,5],[7,6]],
    braceway:[[8,1],[9,5],[7,6]],
    pumpworks:[[8,1],[9,5],[7,6]],
    refugeworks:[[8,1],[9,5],[7,6]],
    fumegate:[[8,1],[9,5],[7,6]],
    coolantloop:[[8,1],[9,5],[7,6]],
    vaporsump:[[8,1],[9,5],[7,6]]
  };
  function patrolUnlocked(profile,id,patrol) {
    return typeof patrol==='string'&&Object.hasOwn(patrolFormations,patrol)&&
      operationUnlocked(profile,id)&&Boolean(profile.records?.[id])&&
      (!specialistEncounter(patrol)||adaptiveEligible(id,operations[id].difficulty));
  }
  function patrolMission(id,patrol) {
    const mission=operations[id];
    if(!mission||!Object.hasOwn(patrolFormations,patrol))return mission;
    if(specialistEncounter(patrol)&&!adaptiveEligible(id,mission.difficulty))return mission;
    const positions=patrol==='crossed'?mission.enemies.map((_,i)=> {
      const {x,y}=mission.enemies[(i+1)%mission.enemies.length];return [x,y];
    }):patrol==='specialists'?mission.enemies.map(({x,y})=>[x,y]):staggeredSpawns[mission.group];
    return {...mission,enemies:mission.enemies.map((enemy,i)=> {
      const positioned={...enemy,x:positions[i][0],y:positions[i][1]};
      if(!specialistEncounter(patrol))return positioned;
      const role=patrol==='support'&&i===mission.enemies.length-1?'medic':enemyRole(enemy);
      return {...positioned,aiSkill:specialistAbilities[role]};
    })};
  }
  function adaptiveEligible(id,difficulty) {
    return id!=='rescue'&&['agent','veteran','commander'].includes(difficulty)&&honorEligible(id);
  }
  const adaptiveAI = state => state.enemyAI===1 || state.enemyAI===2;
  function validEncounterState(state) {
    if(state.enemyAI!==undefined&&(!adaptiveAI(state)||state.practice||state.gauntlet!==undefined||!state.tactical||
        !adaptiveEligible(state.episode,battleDifficulty(state))))return false;
    const specialist=specialistEncounter(state.patrol);
    if(Array.isArray(state.units)&&state.units.some(u=> {
      const equipped=Boolean(skills[u.aiSkill]?.enemyOnly);
      const cooldowns=Object.keys(u.cooldowns??{}).filter(name=>skills[name]?.enemyOnly);
      return (equipped&&(!specialist||u.side!=='enemy'))||cooldowns.some(name=>
        !equipped||u.aiSkill!==name||!Number.isSafeInteger(u.cooldowns[name])||u.cooldowns[name]<0||
        !Number.isSafeInteger(u.activations??0)||u.cooldowns[name]>(u.activations??0)+skills[name].cd+1)||
        (Array.isArray(u.skills)&&u.skills.some(name=>skills[name]?.enemyOnly));
    }))return false;
    if(state.patrol===undefined)return true;
    if(state.practice||state.directive!==undefined||state.gauntlet!==undefined||
        !state.snapshot||!state.tactical||!Array.isArray(state.units)||
        !patrolUnlocked(state.snapshot,state.episode,state.patrol))return false;
    const expected=[...patrolMission(state.episode,state.patrol).enemies,...(operations[state.episode]?.containment?arrivedContainmentEnemies(state):[])];
    const actual=state.units.filter(u=>u.side==='enemy');
    return actual.length===expected.length&&new Set(actual.map(u=>u.id)).size===actual.length&&
      expected.every(e=>actual.some(u=>u.id===e.id&&u.branch===e.branch&&
        u.maxHP===combatant(e,{branch:e.branch},'enemy',0).maxHP&&(!specialist||(!e.aiSkill?u.aiSkill===undefined:(u.aiSkill===e.aiSkill&&layoutObject(u.cooldowns)&&
          Number.isSafeInteger(u.activations??0)&&(u.activations??0)>=0&&Array.isArray(u.skills)&&u.skills.length===0&&
          Object.keys(u.cooldowns).every(name=>name===e.aiSkill))))))&&
      (adaptiveEligible(state.episode,battleDifficulty(state))?adaptiveAI(state):state.enemyAI===undefined);
  }
  function validEncounterArchive(profile,run,id) {
    const difficulty=operations[id]?.difficulty??run.difficulty??'agent';
    if(run.enemyAI!==undefined&&(!adaptiveAI(run)||run.gauntlet!==undefined||!adaptiveEligible(id,difficulty)))return false;
    return run.patrol===undefined||(patrolUnlocked(profile,id,run.patrol)&&!run.firstClear&&
      run.directive===undefined&&run.gauntlet===undefined&&
      (adaptiveEligible(id,difficulty)?adaptiveAI(run):run.enemyAI===undefined));
  }
  function gridHazards(state) {
    if(state.directive==='gridcontrol'){
      if(gridGroundedThrough(state)>=state.round)return [];
      const flipped=state.gridControlsUsed?.some(e=>e.id==='phase'&&e.round===state.round);
      return gridControlPattern(state.episode,state.round,Boolean(flipped));
    }
    if(state.directive!=='surge'||!Object.hasOwn(operations,state.episode)||state.round<1)return [];
    return surgePatterns[operations[state.episode].group][(state.round-1)%2].slice();
  }
  function routingBranch(m,events){
    const choice=events?.[1]?.node;
    return choice===m.routing.stages[1][0].key?1:choice===m.routing.stages[1][1].key?2:0;
  }
  function routingHazards(state){
    const m=operations[state.episode];if(!m?.routing||!Array.isArray(state.routingEvents)||state.routingEvents.length===m.routing.stages.length)return [];
    const branch=routingBranch(m,state.routingEvents);
    return (branch?m.routing.branches[branch-1]:m.routing.initial).slice();
  }
  function routingStatus(state){
    const m=operations[state.episode];if(!m?.routing||!Array.isArray(state.routingEvents))return null;
    const stage=state.routingEvents.length;
    const nodes=m.routing.stages.flatMap((options,i)=>options.map(n=>{
      const [x,y]=n.key.split(',').map(Number);
      return {...n,x,y,stage:i+1,status:state.routingEvents.some(e=>e.node===n.key)?'online':i<stage?'bypassed':i===stage?'ready':'locked'};
    }));
    return {stage,total:m.routing.stages.length,branch:routingBranch(m,state.routingEvents),
      deadline:m.routing.deadline[m.difficulty],nodes,hazards:routingHazards(state)};
  }
  const supplySealed = state => state.directive==='sealed';
  function gridDamage(state,unit) {
    const key=point(unit.x,unit.y);
    if(gridHazards(state).includes(key)||routingHazards(state).includes(key))return unit.guard?2:4;
    // Operation tracks are disjoint from optional surge tiles. Grid switches only affect the latter.
    const plume=stabilizationStatus(state)?.sites.find(z=>z.current===key);
    return plume?plume.damage/(unit.guard?2:1):0;
  }
  function hazardName(state,unit){
    return stabilizationStatus(state)?.hazards.includes(point(unit.x,unit.y))?'Moving plume':'Grid surge';
  }
  function validDirectiveState(state) {
    if(!validGridState(state))return false;
    const sentries=Array.isArray(state.units)?state.units.filter(u=>u.id==='directive-sentry'):[];
    if(state.directive===undefined)return sentries.length===0;
    if(!state.snapshot||!state.tactical||state.practice||!validDirectives(state.snapshot)||
       !directiveUnlocked(state.snapshot,state.episode,state.directive))return false;
    if(supplySealed(state)&&(state.suppliesUsed!==0||!Array.isArray(state.fieldKitUses)||state.fieldKitUses.length))return false;
    if(state.directive!=='reinforced')return sentries.length===0;
    const enemy=directiveMission(state.episode,state.directive).enemies.at(-1);
    const expected=combatant(enemy,{branch:enemy.branch},'enemy',0);
    return sentries.length===1&&sentries[0].side==='enemy'&&sentries[0].branch===expected.branch&&
      sentries[0].maxHP===expected.maxHP;
  }

  const training = {
    title: 'Training Grounds', location: 'Practice floor',
    map: ['###########', '#.........#', '#.........#', '#.........#',
      '#.........#', '#...C.....#', '#.........#', '###########']
  };
  const drills = {
    counter: { title: 'Counterattack', objective: 'Attack the sparring partner and check the forecast for a possible counter. Counters refresh at the start of each round. For ranged branches, move into weapon range first.' },
    cover: { title: 'Cover', objective: 'Compare the forecasts for the two identical targets. The south target gains Avoid from cover. Back up or reposition if your branch has a minimum range.' },
    supplies: { title: 'Field Supplies', objective: 'Choose Use item and select your recruit. Try Medkit to restore HP or Dressing to clear Burn. Reset the drill to try the other item.' },
    status: { title: 'Burn and Poison', objective: 'Inspect both targets, then end activations to watch Burn and Poison tick in the field log. Both start with two turns of their condition.' }
  };
  // A simulation-only arena: no story, unlock, reward, campaign or suspended-battle route.
  const workshopArena = {
    title:'Tactical Challenge Workshop', location:'Field Command simulation',
    map:['###########','#.........#','#...C.....#','#....#....#',
      '#....#....#','#.....C...#','#.........#','###########'],
    minSquad:1, victory:'Practice objective complete'
  };
  const workshopFormations = {
    balanced:{label:'Balanced patrol',branches:['Sword','Gun','Lance','Daggers'],positions:[[8,2],[9,4],[8,5],[7,3]]},
    pressure:{label:'Close pressure',branches:['Sword','Daggers','Axe','Shield'],positions:[[6,2],[6,5],[7,1],[7,6]]},
    ranged:{label:'Ranged screen',branches:['Gun','Crossbow','Carbine','Lance'],positions:[[9,1],[9,6],[8,3],[8,4]]}
  };
  const workshopChoices = {
    formation:Object.fromEntries(Object.entries(workshopFormations).map(([id,row])=>[id,row.label])),
    count:{2:'2 opponents',3:'3 opponents',4:'4 opponents'},
    deployment:{compact:'Compact start',spread:'Spread start'},
    objective:{clear:'Clear the arena',survive:'Survive the exercise'},
    rounds:{4:'4 rounds',6:'6 rounds',8:'8 rounds'},
    supplies:{equipped:'Copy equipped supplies',kit:'Practice medical kit',none:'No supplies'},
    condition:{ready:'Full starting HP',wounded:'Start at 60% HP'},
    difficulty:Object.fromEntries(Object.entries(difficulties).map(([id,row])=>[id,row.label]))
  };
  const workshopDefault = {formation:'balanced',count:3,deployment:'compact',objective:'clear',rounds:6,supplies:'equipped',condition:'ready',difficulty:'agent'};
  const workshopSlots=['A','B','C'];
  const workshopLimit=12;
  const workshopMaxAttempts=1000000;
  function validWorkshopConfig(config) {
    return Boolean(layoutObject(config))&&Object.keys(config).length===Object.keys(workshopChoices).length&&
      Object.keys(workshopChoices).every(k=>Object.hasOwn(config,k)&&
        (['count','rounds'].includes(k)?Number.isInteger(config[k]):typeof config[k]==='string')&&
        Object.hasOwn(workshopChoices[k],config[k]));
  }
  function workshopMission(config) {
    if(!validWorkshopConfig(config))return null;
    const formation=workshopFormations[config.formation];
    const spaces=config.deployment==='spread'?[[1,1],[1,4],[2,2],[2,6]]:[[1,2],[1,3],[2,2],[2,3]];
    const deploy=Object.fromEntries(recruits.map((r,i)=>[r.id,{x:spaces[i][0],y:spaces[i][1]}]));
    const enemies=formation.branches.slice(0,config.count).map((branch,i)=>scaledEnemy({
      id:'simulation-'+(i+1),name:'Sim '+branch+' '+(i+1),branch,hp:branch==='Shield'?21:18,
      attack:2,speed:branch==='Daggers'?6:4,dex:1,x:formation.positions[i][0],y:formation.positions[i][1]
    },difficulties[config.difficulty]));
    const objective=config.objective==='clear'?'Defeat every simulated opponent within '+config.rounds+' full rounds.':
      'Keep at least one recruit standing for '+config.rounds+' full rounds, or clear the arena early.';
    return {...workshopArena,deploy,enemies,objective};
  }
  function workshopData(profile) {
    return profile.workshop??{version:1,presets:{},total:0,wins:0,recent:[]};
  }
  function validWorkshop(profile) {
    if(profile.workshop===undefined)return true;
    const w=profile.workshop;
    const bounded=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
    if(!layoutObject(w)||Object.keys(w).length!==5||w.version!==1||!layoutObject(w.presets)||
      !Object.entries(w.presets).every(([slot,c])=>workshopSlots.includes(slot)&&validWorkshopConfig(c))||
      !bounded(w.total,0,workshopMaxAttempts)||!bounded(w.wins,0,w.total)||
      !Array.isArray(w.recent)||w.recent.length!==Math.min(w.total,workshopLimit))return false;
    const wins=w.recent.filter(r=>r?.won===true).length;
    if(w.wins<wins||w.total-w.wins<w.recent.length-wins)return false;
    return w.recent.every((r,i)=>{
      if(!layoutObject(r)||Object.keys(r).length!==10||r.n!==w.total-i||typeof r.won!=='boolean'||!validWorkshopConfig(r.config)||
        !bounded(r.rounds,1,r.config.rounds)||!bounded(r.deployed,1,deploymentLimit)||!bounded(r.standing,0,r.deployed)||
        !bounded(r.enemiesDown,0,r.config.count)||!bounded(r.suppliesUsed,0,deploymentLimit*6)||
        (r.config.supplies==='none'&&r.suppliesUsed!==0)||
        !layoutObject(r.metrics)||Object.keys(r.metrics).length!==combatFields.length||
        !combatFields.every(k=>Object.hasOwn(r.metrics,k)&&bounded(r.metrics[k],0,1000000000))||
        r.metrics.hits>r.metrics.strikes||r.metrics.criticalHits>r.metrics.hits||
        r.metrics.counterStrikes>r.metrics.strikes||r.metrics.finishes>r.metrics.hits||
        r.metrics.finishes>r.enemiesDown||r.metrics.supplies!==r.suppliesUsed||
        !['cleared','survived','squad-lost','time-limit'].includes(r.outcome))return false;
      if(r.outcome==='cleared')return r.won&&r.standing>0&&r.enemiesDown===r.config.count;
      if(r.outcome==='survived')return r.won&&r.standing>0&&r.config.objective==='survive'&&r.rounds===r.config.rounds&&r.enemiesDown<r.config.count;
      if(r.outcome==='squad-lost')return !r.won&&r.standing===0;
      return !r.won&&r.standing>0&&r.config.objective==='clear'&&r.rounds===r.config.rounds&&r.enemiesDown<r.config.count;
    });
  }
  function saveWorkshopPreset(profile,slot,config) {
    if(!validWorkshop(profile)||!workshopSlots.includes(slot)||!validWorkshopConfig(config))return null;
    const next=copy(profile);next.workshop=copy(workshopData(profile));next.workshop.presets[slot]=copy(config);return next;
  }
  function deleteWorkshopPreset(profile,slot) {
    if(!validWorkshop(profile)||!workshopSlots.includes(slot)||!Object.hasOwn(workshopData(profile).presets,slot))return null;
    const next=copy(profile);delete next.workshop.presets[slot];return next;
  }
  function startWorkshop(profile,config=workshopDefault) {
    if(!validWorkshop(profile)||!validWorkshopConfig(config)||workshopData(profile).total>=workshopMaxAttempts)return null;
    const ready=roster(profile).filter(r=>profile.units[r.id].deployed);
    if(!ready.length||ready.length>deploymentLimit||ready.some(r=>expeditionAway(profile,r.id)))return null;
    return createBattle(profile,'workshop',undefined,undefined,config.difficulty,undefined,undefined,copy(config));
  }
  function workshopEnd(state,roundComplete=false) {
    if(state.academy)return academyEnd(state,roundComplete);
    if(!state.workshop||state.episode!=='workshop'||state.phase!=='battle')return false;
    const alive=live(state),allies=alive.some(u=>u.side==='ally'),enemies=alive.some(u=>u.side==='enemy');
    let outcome;
    if(!allies)outcome='squad-lost';
    else if(!enemies)outcome='cleared';
    else if(roundComplete&&state.round>=state.workshop.rounds)outcome=state.workshop.objective==='survive'?'survived':'time-limit';
    if(!outcome)return false;
    state.workshopOutcome=outcome;
    state.phase=['cleared','survived'].includes(outcome)?'victory':'failure';
    addLog(state,state.phase==='victory'?'Practice objective complete.':'Practice objective not met.');
    return true;
  }
  function settleWorkshop(profile,state) {
    if(!state||state.academy||state.episode!=='workshop'||!validWorkshopConfig(state.workshop)||state.settled||
      !['victory','failure'].includes(state.phase)||!validWorkshop(profile)||!validCombatState(state)||
      !state.combatTelemetry||workshopData(profile).total>=workshopMaxAttempts||
      JSON.stringify(workshopData(profile))!==JSON.stringify(workshopData(state.snapshot)))return null;
    const next=copy(profile);const w=next.workshop=copy(workshopData(profile));
    const summary=missionSummary(state);
    const won=state.phase==='victory';
    const run={n:w.total+1,config:copy(state.workshop),won,rounds:summary.rounds,deployed:summary.deployed,
      standing:summary.standing,enemiesDown:state.units.filter(u=>u.side==='enemy'&&u.hp<=0).length,
      suppliesUsed:summary.suppliesUsed,metrics:sumCombat(state.combatTelemetry),outcome:state.workshopOutcome};
    w.total++;w.wins+=Number(won);w.recent.unshift(run);w.recent=w.recent.slice(0,workshopLimit);
    if(!validWorkshop(next))return null;
    state.settled=true;return next;
  }
  // Fixed, progressive exercises in the Workshop arena. No campaign loadout or economy is used.
  const academyLessons=Object.freeze({
    cover:{title:'Cover & Guard',objective:'Move onto a cover tile and Guard during the same activation.',hint:'Select Move, choose a reachable ▧ cover tile, then choose Guard. Inspect the tile and attack forecast for its Avoid bonus.',checks:['Moved to cover and guarded'],config:{formation:'pressure',count:2,rounds:4}},
    actions:{title:'Move & Act',objective:'Move and make a legal offensive attack during the same activation.',hint:'Check the forecast and weapon range. Move into range, then select Attack or an offensive skill. A miss still demonstrates the action sequence.',checks:['Move followed by an offensive attack'],config:{formation:'pressure',count:2,rounds:4}},
    supplies:{title:'Field Recovery',objective:'Restore actual HP using a practice medical item.',hint:'The simulation squad starts wounded. Choose Use item, select Medkit, and target the active recruit or an adjacent wounded ally.',checks:['Positive HP restored by an item'],config:{formation:'pressure',count:2,rounds:4,supplies:'kit',condition:'wounded'}},
    counters:{title:'Reactive Defense',objective:'Resolve at least one allied counterattack.',hint:'Use a close-range recruit and inspect counter eligibility in the forecast. Let an opponent attack within the recruit’s return range. A counter attempt counts, even if it misses.',checks:['Allied counterattack resolved'],config:{formation:'pressure',count:2,rounds:6}},
    teamwork:{title:'Squad Coordination',objective:'Deal actual HP damage with two different recruits while keeping at least two standing.',hint:'Use different weapon ranges, avoid blocking allies with your movement, and coordinate each recruit’s activation. Counter damage also counts.',checks:['Two recruits dealt damage','At least two recruits standing'],config:{formation:'pressure',count:3,rounds:6}},
    capstone:{title:'Academy Field Exercise',objective:'Clear three simulated opponents within eight rounds with at least two recruits standing.',hint:'Combine cover, forecasts, coordinated attacks and simulated medical supplies. There is no campaign reward; protect the squad and complete the objective.',checks:['All opponents defeated','At least two recruits standing'],config:{formation:'balanced',count:3,rounds:8,supplies:'kit'}},
    advance:{title:'Command · Coordinated Advance',objective:'Complete a normal move, issue Coordinated Advance, then take the additional legal movement.',hint:'Move normally, open Tactical orders, select Coordinated Advance, then confirm a second route up to two tiles. Issuing the order alone is not enough.',checks:['Completed additional order movement'],config:{formation:'pressure',count:2,rounds:4}},
    support:{title:'Command · Squad Support',objective:'Issue Brace Order and Emergency Aid in separate rounds.',hint:'Two temporary orders are available. Brace a recruit with no Guard, then use Emergency Aid on a wounded ally in a later round (or reverse the order).',checks:['Brace Order issued','Emergency Aid issued'],config:{formation:'pressure',count:2,rounds:6,condition:'wounded'}},
    reserve:{title:'Initiative · Reserve Activation',objective:'Defer an activation, then act and end the deferred recruit’s turn in the same round.',hint:'Before moving or acting, choose a later combatant under Reserve Activation. When the reserved recruit returns, perform an action and select End activation.',checks:['Reserve Activation issued','Deferred recruit completed an action and activation'],config:{formation:'pressure',count:2,rounds:4}},
    exchange:{title:'Squad Links · Cover Exchange',objective:'Complete a legal Cover Exchange with an adjacent bonded recruit.',hint:'The simulation grants temporary squad bonds. Before moving, select Cover Exchange and an adjacent eligible partner. Confirm the swap.',checks:['Cover Exchange resolved'],config:{formation:'pressure',count:2,rounds:4}},
    assault:{title:'Squad Links · Linked Assault',objective:'Resolve a legal Linked Assault against a shared hostile target.',hint:'Choose a target within both recruits’ basic attack range and a bonded partner within three tiles. The opening exchange and follow-up outcome count even if a strike misses.',checks:['Linked Assault resolved'],config:{formation:'pressure',count:3,rounds:6}},
    commander:{title:'Advanced Command Qualification',objective:'Complete the command, initiative and coordination stages in sequence, then clear four opponents with at least two recruits standing.',hint:'Stage 1: issue Brace or Emergency Aid. Stage 2: reserve a recruit and complete the deferred activation. Stage 3: resolve either Squad Link. Stage 4: clear the arena. Each stage unlocks the next; do not clear the arena early.',checks:['Command order issued','Deferred activation completed','Squad Link resolved','All opponents defeated','At least two recruits standing'],config:{formation:'balanced',count:4,rounds:8,supplies:'kit'}}
  });
  for(const lesson of Object.values(academyLessons)){Object.freeze(lesson.config);Object.freeze(lesson.checks);Object.freeze(lesson);}
  const academyOrder=Object.freeze(Object.keys(academyLessons));
  const academyBasicOrder=Object.freeze(academyOrder.slice(0,6));
  const academyAdvancedOrder=Object.freeze(academyOrder.slice(6));
  const academyPermissions=Object.freeze({
    advance:{orders:1,reserves:0,links:0,orderIds:['advance'],linkIds:[]},
    support:{orders:2,reserves:0,links:0,orderIds:['brace','aid'],linkIds:[]},
    reserve:{orders:0,reserves:1,links:0,orderIds:[],linkIds:[]},
    exchange:{orders:0,reserves:0,links:1,orderIds:[],linkIds:['exchange']},
    assault:{orders:0,reserves:0,links:1,orderIds:[],linkIds:['assault']},
    commander:{orders:1,reserves:1,links:1,orderIds:['brace','aid'],linkIds:['exchange','assault']}
  });
  for(const permission of Object.values(academyPermissions)){Object.freeze(permission.orderIds);Object.freeze(permission.linkIds);Object.freeze(permission);}
  function academyPermission(id){return Object.hasOwn(academyPermissions,id)?academyPermissions[id]:null;}
  function academyStage(state){
    if(state.academy?.lesson!=='commander')return 0;
    if(!state.tactical?.used.length)return 1;
    if(!state.academy.reserveCompleted)return 2;
    if(!state.links?.used.length)return 3;
    return 4;
  }
  function academyAllows(state,kind,id){
    const p=academyPermission(state.academy?.lesson);
    if(state.episode!=='workshop'||!state.workshop||!p)return false;
    if(state.academy.lesson==='commander'&&academyStage(state)!==({orders:1,reserves:2,links:3}[kind]))return false;
    if(kind==='orders')return p.orders>0&&p.orderIds.includes(id)&&
      (state.academy.lesson!=='support'||!state.tactical?.used.some(e=>e.id===id));
    if(kind==='links')return p.links>0&&p.linkIds.includes(id);
    return kind==='reserves'&&p.reserves>0;
  }
  const academyMaxAttempts=1000000;
  function academyConfig(id){
    if(!Object.hasOwn(academyLessons,id))return null;
    return {...workshopDefault,difficulty:'recruit',objective:'clear',supplies:'none',...academyLessons[id].config};
  }
  function academyMission(id){
    const config=academyConfig(id);if(!config)return null;
    const mission=workshopMission(config);
    // Start the counter lesson within reach of the live sparring patrol; keep the arena geometry unchanged.
    const enemies=id==='counters'?mission.enemies.map((e,i)=>i===0?{...e,x:4,y:3}:e):mission.enemies;
    return {...mission,title:academyLessons[id].title,location:'Tactical Academy simulation',objective:academyLessons[id].objective,enemies};
  }
  function academyData(profile){return profile.academy??{version:1,lessons:{}};}
  function validAcademy(profile){
    if(profile.academy===undefined)return true;
    const a=profile.academy;
    const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
    if(!layoutObject(a)||Object.keys(a).length!==2||a.version!==1||!layoutObject(a.lessons))return false;
    return Object.entries(a.lessons).every(([id,r])=>{
      if(!Object.hasOwn(academyLessons,id)||!layoutObject(r)||Object.keys(r).length!==4||
        !integer(r.attempts,1,academyMaxAttempts)||!integer(r.passes,0,r.attempts)||
        (r.passes===0?r.bestRounds!==null:!integer(r.bestRounds,1,academyConfig(id).rounds)))return false;
      if(!academyOrder.slice(0,academyOrder.indexOf(id)).every(key=>a.lessons[key]?.passes>0))return false;
      const last=r.last;
      return layoutObject(last)&&Object.keys(last).length===3&&integer(last.rounds,1,academyConfig(id).rounds)&&
        ['complete','time-limit','squad-lost','objective-missed'].includes(last.outcome)&&
        Array.isArray(last.met)&&last.met.length===academyLessons[id].checks.length&&last.met.every(v=>typeof v==='boolean')&&
        (last.outcome==='complete'?last.met.every(Boolean)&&r.passes>0&&r.bestRounds<=last.rounds:r.attempts>r.passes)&&
        (last.outcome!=='time-limit'||last.rounds===academyConfig(id).rounds)&&
        (last.outcome!=='objective-missed'||!last.met.every(Boolean))&&
        (last.outcome!=='time-limit'||!last.met.every(Boolean));
    });
  }
  function academyUnlocked(profile,id){
    return validAcademy(profile)&&Object.hasOwn(academyLessons,id)&&
      academyOrder.slice(0,academyOrder.indexOf(id)).every(key=>academyData(profile).lessons[key]?.passes>0);
  }
  function academyCompleted(profile){return academyOrder.filter(id=>academyData(profile).lessons[id]?.passes>0).length;}
  function startAcademy(profile,id){
    if(!academyUnlocked(profile,id)||(academyData(profile).lessons[id]?.attempts??0)>=academyMaxAttempts)return null;
    const standard=newProfile();
    // Only previous academy records travel into the standardized simulation, not campaign records.
    standard.academy=copy(academyData(profile));
    // Temporary bonds only: no fake campaign clears, command facilities or permanent recruits.
    if(academyPermission(id)?.links)for(let i=0;i<recruits.length;i++)for(let j=i+1;j<recruits.length;j++)
      standard.bonds[bondKey(recruits[i].id,recruits[j].id)]=bondClearTarget;
    return createBattle(standard,'workshop',undefined,undefined,'recruit',undefined,undefined,academyConfig(id),id);
  }
  function academyStatus(state){
    if(!state?.academy||!Object.hasOwn(academyLessons,state.academy.lesson))return null;
    const id=state.academy.lesson, flags=state.academy;
    const rows=Object.values(state.combatTelemetry?.recruits??{});
    const standing=live(state).filter(u=>u.side==='ally').length;
    const enemies=live(state).filter(u=>u.side==='enemy').length;
    const met={cover:[flags.coverGuard],actions:[flags.moveAttack],supplies:[flags.medical],
      counters:[rows.some(r=>r.counterStrikes>0)],teamwork:[rows.filter(r=>r.damageDealt>0).length>=2,standing>=2],
      capstone:[enemies===0,standing>=2],
      advance:[Boolean(flags.advanceCompleted)],
      support:[Boolean(state.tactical?.used.some(e=>e.id==='brace')),Boolean(state.tactical?.used.some(e=>e.id==='aid'))],
      reserve:[Boolean(state.reserve?.used.length),Boolean(flags.reserveCompleted)],
      exchange:[Boolean(state.links?.used.some(e=>e.id==='exchange'&&e.outcome==='exchanged'))],
      assault:[Boolean(state.links?.used.some(e=>e.id==='assault'&&Object.hasOwn(linkOutcomes,e.outcome)&&e.outcome!=='exchanged'))],
      commander:[Boolean(state.tactical?.used.length),Boolean(flags.reserveCompleted),Boolean(state.links?.used.length),enemies===0,standing>=2]}[id];
    return {lesson:id,standing,enemies,met,complete:met.every(Boolean),checks:academyLessons[id].checks,...(id==='commander'?{stage:academyStage(state)}:{})};
  }
  function academyOutcome(state,roundComplete=false){
    const s=academyStatus(state);
    if(!s)return null;
    if(!s.standing)return 'squad-lost';
    if(s.complete)return 'complete';
    if(!s.enemies)return 'objective-missed';
    if(roundComplete&&state.round>=state.workshop.rounds)return 'time-limit';
    return null;
  }
  function academyEnd(state,roundComplete=false){
    if(state.phase!=='battle')return false;
    const outcome=academyOutcome(state,roundComplete);
    if(!outcome)return false;
    state.academyOutcome=outcome;state.phase=outcome==='complete'?'victory':'failure';
    addLog(state,outcome==='complete'?'Academy objective complete.':'Academy objective not met.');
    return true;
  }
  function validAcademyState(state){
    const a=state?.academy,id=a?.lesson;
    if(!layoutObject(a)||Object.keys(a).length!==(academyPermission(id)?6:4)||!Object.hasOwn(academyLessons,id)||
      !['coverGuard','moveAttack','medical'].every(k=>typeof a[k]==='boolean')||
      state.episode!=='workshop'||state.practice||state.workshopOutcome!==undefined||
      !validWorkshopConfig(state.workshop)||Object.keys(workshopDefault).some(k=>state.workshop[k]!==academyConfig(id)[k])||
      !state.snapshot||!academyUnlocked(state.snapshot,id)||!state.combatTelemetry||!validCombatState(state)||
      !Number.isInteger(state.round)||state.round<1||state.round>state.workshop.rounds||
      !Array.isArray(state.units)||state.units.filter(u=>u.side==='ally').length!==recruits.length||
      !recruits.every(r=>state.units.filter(u=>u.side==='ally'&&u.id===r.id).length===1)||
      state.units.filter(u=>u.side==='enemy').length!==state.workshop.count||
      !academyMission(id).enemies.every(e=>state.units.filter(u=>u.side==='enemy'&&u.id===e.id).length===1))return false;
    const rows=Object.values(state.combatTelemetry.recruits);
    if(!validAcademyCommand(state))return false;
    if(a.coverGuard&&!rows.some(r=>r.guards>0&&r.tilesMoved>0)||
      a.moveAttack&&!rows.some(r=>r.strikes>0&&r.tilesMoved>0)||
      a.medical&&!rows.some(r=>r.healing>0&&r.supplies>0))return false;
    if(state.phase==='battle')return state.academyOutcome===undefined&&academyOutcome(state)===null;
    const outcome=academyOutcome(state,state.academyOutcome==='time-limit');
    return outcome===state.academyOutcome&&outcome!==null&&state.phase===(outcome==='complete'?'victory':'failure');
  }
  function validAcademyCommand(state){
    const p=academyPermission(state.academy.lesson),a=state.academy;
    if(!p)return state.tactical===undefined&&state.reserve===undefined&&state.links===undefined&&state.turn?.advanceLimit===undefined;
    if(typeof a.advanceCompleted!=='boolean'||typeof a.reserveCompleted!=='boolean')return false;
    const ids=recruits.map(r=>r.id),targets=state.units.filter(u=>u.side==='enemy').map(u=>u.id),round=state.round;
    const exact=(data,cap)=>cap?layoutObject(data)&&Object.keys(data).length===2&&data.capacity===cap&&Array.isArray(data.used)&&data.used.length<=cap:data===undefined;
    if(!exact(state.tactical,p.orders)||!exact(state.reserve,p.reserves)||!exact(state.links,p.links))return false;
    const orders=state.tactical?.used??[],reserves=state.reserve?.used??[],links=state.links?.used??[];
    if(!orders.every(e=>layoutObject(e)&&Object.keys(e).length===4&&p.orderIds.includes(e.id)&&
      Number.isSafeInteger(e.round)&&e.round>=1&&e.round<=round&&ids.includes(e.actor)&&ids.includes(e.target)&&
      (e.id!=='advance'||e.target===e.actor))||new Set(orders.map(e=>e.round)).size!==orders.length||
      new Set(orders.map(e=>e.id)).size!==orders.length)return false;
    if(!validReserveEvents(reserves,p.reserves,round,ids,[...ids,...targets])||
      (reserves.length&&!validReserveQueue(state,reserves)))return false;
    if(!validLinkEvents(state.snapshot,ids,round,links,p.links,targets)||!links.every(e=>p.linkIds.includes(e.id)))return false;
    // Require the same temporary bonds, and action-level telemetry corroboration.
    const expected={};if(p.links)for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)expected[bondKey(ids[i],ids[j])]=bondClearTarget;
    if(JSON.stringify(state.snapshot.bonds)!==JSON.stringify(expected))return false;
    for(const id of ids){const row=state.combatTelemetry.recruits[id];
      if(row.orders!==orders.filter(e=>e.actor===id).length||row.reserves!==reserves.filter(e=>e.actor===id).length||
        row.links!==links.filter(e=>e.actor===id).length)return false;}
    if(a.advanceCompleted&&(!orders.some(e=>e.id==='advance'&&state.combatTelemetry.recruits[e.actor].tilesMoved>=2)))return false;
    if(a.reserveCompleted&&(!reserves.length||!state.units.some(u=>u.id===reserves[0].actor&&(u.activations??0)>0)))return false;
    if(state.turn?.advanceLimit!==undefined){const last=orders.at(-1);
      if(state.turn.advanceLimit!==2||state.turn.acted!==true||state.turn.reposition!==true||last?.id!=='advance'||last.round!==round||last.actor!==active(state)?.id)return false;}
    if(a.lesson==='commander'&&(reserves.length&&(!orders.length||reserves[0].round<orders[0].round)||
        links.length&&(!a.reserveCompleted||links[0].round<reserves[0].round)))return false;
    return true;
  }
  function settleAcademy(profile,state){
    if(!state||state.settled||!['victory','failure'].includes(state.phase)||!validAcademyState(state)||
      !academyUnlocked(profile,state.academy.lesson)||JSON.stringify(academyData(profile))!==JSON.stringify(academyData(state.snapshot)))return null;
    const next=copy(profile),data=next.academy=copy(academyData(profile)),id=state.academy.lesson;
    const r=data.lessons[id]??{attempts:0,passes:0,bestRounds:null,last:null};
    if(r.attempts>=academyMaxAttempts)return null;
    r.attempts++;if(state.phase==='victory'){r.passes++;r.bestRounds=Math.min(r.bestRounds??state.round,state.round);}
    r.last={rounds:state.round,outcome:state.academyOutcome,met:academyStatus(state).met};data.lessons[id]=r;
    if(!validAcademy(next))return null;
    state.settled=true;return next;
  }

  const missionFor = id => id === 'training' ? training : id === 'workshop' ? workshopArena : id === relayChallenge.id ? relayChallenge : operations[id] ?? episodes[id];

  function difficultyMission(id, difficulty = 'agent') {
    const mission = missionFor(id);
    if (operations[id] || id === 'training' || id === 'workshop' || !Object.hasOwn(difficulties, difficulty) || difficulty === 'agent') return mission;
    const rules = difficulties[difficulty];
    const defense = mission.defense && { ...mission.defense, rounds: Math.max(2, mission.defense.rounds + rules.rounds) };
    const departure = mission.departure && { ...mission.departure, rounds: Math.max(1, mission.departure.rounds + rules.rounds) };
    const objective = mission.escalation ? mission.objective : mission.tracePanels ? (mission.traceRequired === 2 ? 'Activate both access panels, then protect the relay for ' : 'Power the trace from either access panel, then protect the relay for ') +
      defense.rounds + ' full rounds.' : defense ? 'Hold the relay for ' + defense.rounds + ' full rounds.' +
      (id === relayChallenge.id ? ' Finish at 6/6 integrity to earn Relay Crest.' : '') : mission.objective;
    return { ...mission, defense, departure, objective, enemies: mission.enemies.map(enemy => scaledEnemy(enemy, rules)) };
  }

  const battleDifficulty = state => operations[state.episode]?.difficulty ??
    (Object.hasOwn(difficulties, state.difficulty) ? state.difficulty : 'agent');

  const battleMission = state => state.episode==='workshop' ? (state.academy?academyMission(state.academy.lesson):workshopMission(state.workshop)) : state.patrol ? patrolMission(state.episode,state.patrol) :
    state.directive ? directiveMission(state.episode,state.directive) : difficultyMission(state.episode, battleDifficulty(state));

  const episodeClears = (profile, id) => profile.clears?.[id] ?? (id === 'rescue' ? profile.wins ?? 0 : 0);
  const aftermathRoutes = {
    broadcast: { episode: 'civilevac', label: 'Broadcast the log', detail: 'Warn the Lower Section and escort two evacuees through the overflow lane.' },
    command: { episode: 'ordertrace', label: 'Send to Field Command', detail: 'Give Field Command the log and search two dispatch bays for outstanding orders.' }
  };

  function chooseAftermath(profile, route) {
    if (!episodeClears(profile, 'annexcommander') || profile.annexAftermath || !Object.hasOwn(aftermathRoutes, route)) return null;
    return { ...profile, annexAftermath: route };
  }

  const recoveryEpisodes = ['recoveryroute', 'recoveryflood', 'recoverybastion'];
  function recoveryUnlocked(profile) {
    const route = aftermathRoutes[profile.annexAftermath];
    return Boolean(route && episodeClears(profile, 'annexcommander') && episodeClears(profile, route.episode));
  }
  const deepworksEpisodes = ['deepworkssurvey','deepworksfoundry','deepworkssentinel'];
  function deepworksUnlocked(profile) {
    return recoveryUnlocked(profile) && recoveryEpisodes.every(id => episodeClears(profile,id) > 0);
  }
  const glasslineEpisodes=['glasslinecache','glasslinewatch','glasslineexit'];
  function glasslineUnlocked(profile) { return deepworksUnlocked(profile)&&deepworksEpisodes.every(id=>episodeClears(profile,id)>0); }
  function episodeUnlocked(profile, id) {
    if (!Object.hasOwn(episodes, id)) return false;
    const mission = episodes[id];
    if (mission.aftermath && profile.annexAftermath !== mission.aftermath) return false;
    if (mission.recovery && !recoveryUnlocked(profile)) return false;
    if (mission.deepworks && !deepworksUnlocked(profile)) return false;
    if (mission.glassline && !glasslineUnlocked(profile)) return false;
    return mission.expedition ? expeditionUnlocked(profile) && profile.expeditionClears?.[mission.expedition] > 0 :
      !mission.requires || episodeClears(profile, mission.requires) > 0;
  }
  const supports = {
    vale: { name: 'Vale', role: 'Quartermaster' },
    mira: { name: 'Mira', role: 'Medic' }
  };
  const point = (x, y) => x + ',' + y;
  const adjacent = (a, b) => distance(a, b) === 1;
  const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const tile = (x, y, episode = 'rescue') => missionFor(episode).map[y]?.[x] ?? '#';
  function blocked(x, y, episode, state, sight = false) {
    const symbol = tile(x, y, episode);
    return symbol === '#' || (!sight && symbol === 'W') || Boolean(missionFor(episode)?.gates?.[symbol] && state?.gates?.[symbol] !== 'open');
  }

  const clamp = value => Math.max(0, Math.min(100, value));
  const active = state => state.units.find(unit => unit.id === state.order[state.index]);
  const live = state => state.units.filter(unit => unit.hp > 0 && !unit.extracted);
  const unitAt = (state, x, y) => live(state).find(unit => unit.x === x && unit.y === y);
  function addLog(state, line) {
    state.log.unshift(line);
    const capture=replayCapture.get(state);
    if(capture){if(capture.logs.length<replayLogLimit)capture.logs.push(line);else capture.lost++;}
    if (state.log.length > 120) state.log.length = 120;
  }
  const capacity = (profile, id) => 5 + Number(profile.support === 'vale' && profile.extra === id);
  const supportText = (profile, id) => id === 'vale'
    ? 'Assign +1 carried item slot to one field unit.'
    : '+' + (3 + profile.supports.mira.level) + ' max HP for all field units' +
      (profile.supports.mira.level >= 3 ? '. Restore 2 HP after Guard.' : '. At level 3, Guard also restores 2 HP.');

  function newProfile() {
    return updateRoster({
      stock: ['Medkit', 'Medkit', 'Medkit', 'Dressing', 'Dressing', 'Antidote'],
      support: 'vale', extra: 'rook', wins: 0, supports: { vale: { level: 1 }, mira: { level: 1 } },
      units: Object.fromEntries(recruits.map(unit => [unit.id, recruitLoadout(unit, true)]))
    });
  }

  function recruitLoadout(unit, deployed) {
    return {
      deployed, branch: unit.branches[0], tier: 1, level: 1, promotion: 0, progress: {},
      skills: unit.learning.slice(0, 3), traits: ['Steady Hand'], unlocked: ['Steady Hand', 'Quick Step', 'Keen Eye'], items: []
    };
  }

  function updateRoster(profile) {
    profile.credits ??= 120 + 60 * Object.keys(episodes).filter(id => episodeClears(profile, id) > 0).length;
    profile.contracts ??= {};
    profile.styleTokens ??= 60 + 15 * Object.keys(episodes).filter(id => episodeClears(profile, id) > 0).length;
    profile.cosmeticsOwned ??= [];
    profile.alloy ??= 0;
    profile.bonds ??= {};
    profile.honors ??= {};
    profile.directiveClears ??= {};
    profile.gauntletRecords ??= {};
    if (!profile.fieldKitsIssued) {
      profile.stock.push('Relay Patch', 'Trauma Kit', 'Smoke Canister');
      profile.fieldKitsIssued = true;
    }
    for (const [episode, id] of Object.entries(campaignRecruits)) {
      if (episodeClears(profile, episode) > 0 && !profile.units[id]) {
        const recruit = id === technician.id ? technician : summonPool.find(unit => unit.id === id);
        profile.units[id] = recruitLoadout(recruit, false);
      }
    }
    for (const unit of Object.values(profile.units)) unit.promotion = promotionOf(unit);
    return profile;
  }

  const roster = profile => [...recruits, technician, ...summonPool].filter(unit => profile.units[unit.id]);

  const bondKey = (a,b) => [a,b].sort().join('|');
  const bondClearTarget = 3;
  function bondCount(profile,a,b) {
    return a === b ? 0 : profile.bonds?.[bondKey(a,b)] ?? 0;
  }
  function bondBonus(profile,id,partners) {
    return Math.min(2, [...new Set(partners)].filter(other => other !== id &&
      Object.hasOwn(profile.units,other) && bondCount(profile,id,other) >= bondClearTarget).length);
  }
  // Planning only: pins store identity and priority; progress is always computed
  // from the existing campaign. No objective-specific currency or reward path.
  const objectiveLimit = 12;
  const objectiveCategories = { campaign:'Campaign', operations:'Field Operations', recruits:'Recruit development', equipment:'Equipment', readiness:'Supply readiness' };
  function objectiveMissionVisible(profile,id) {
    const m=episodes[id];
    if(m.aftermath || m.expedition) return episodeUnlocked(profile,id);
    if(m.glassline) return glasslineUnlocked(profile);
    if(m.deepworks) return deepworksUnlocked(profile);
    if(m.recovery) return recoveryUnlocked(profile);
    return true;
  }
  function objectiveKeys(profile,category,recruitId) {
    const keys=[];
    if(!category || category==='campaign'){
      keys.push('aftermath');
      for(const id of Object.keys(episodes)) if(objectiveMissionVisible(profile,id)) keys.push('clear:'+id,'master:'+id);
    }
    if(!category || category==='operations') for(const o of Object.values(operations)) if(o.difficulty==='agent') keys.push('operation:'+o.id);
    for(const r of roster(profile).filter(r=>!recruitId||r.id===recruitId)){
      if(!category||category==='recruits'){
        keys.push('level:'+r.id+':3','level:'+r.id+':5','level:'+r.id+':7','specialize:'+r.id);
        for(const branch of r.branches) keys.push('mastery:'+r.id+':'+branch);
      }
      if(!category||category==='equipment') for(const gear of Object.keys(gearCatalog)) keys.push('gear:'+r.id+':'+gear,'refine:'+r.id+':'+gear);
    }
    if(!category||category==='readiness')keys.push('supplies');
    return keys;
  }
  function validCommandObjectives(profile) {
    const data=profile.commandObjectives;
    if(data===undefined)return true;
    if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).length!==2||
      data.version!==1||!Array.isArray(data.pins)||data.pins.length>objectiveLimit)return false;
    const allowed=new Set(objectiveKeys(profile)),seen=new Set();
    return data.pins.every(pin=>{
      if(!pin||typeof pin!=='object'||Array.isArray(pin)||Object.keys(pin).length!==2||
        !allowed.has(pin.key)||!['short','long'].includes(pin.priority)||seen.has(pin.key))return false;
      seen.add(pin.key);return true;
    });
  }
  function editCommandObjective(profile,key,priority) {
    if(!validCommandObjectives(profile)||!objectiveKeys(profile).includes(key)||!['short','long',null].includes(priority))return null;
    const pins=profile.commandObjectives?.pins??[],index=pins.findIndex(p=>p.key===key);
    if(priority===null && index<0 || priority!==null && index>=0 && pins[index].priority===priority)return profile;
    if(priority!==null && index<0 && pins.length>=objectiveLimit)return null;
    const next=pins.map(p=>({...p}));
    if(priority===null)next.splice(index,1);
    else if(index<0)next.push({key,priority});
    else next[index].priority=priority;
    return {...profile,commandObjectives:{version:1,pins:next}};
  }
  function objectiveMissionTarget(profile,id) {
    const m=episodes[id];
    if(episodeUnlocked(profile,id))return {menu:'campaign',id};
    if(m.glassline&&!glasslineUnlocked(profile)){
      const next=deepworksEpisodes.find(x=>!episodeClears(profile,x));if(next)return objectiveMissionTarget(profile,next);
    }
    if(m.deepworks&&!deepworksUnlocked(profile)){
      const next=recoveryEpisodes.find(x=>!episodeClears(profile,x));if(next)return objectiveMissionTarget(profile,next);
    }
    if(m.recovery&&!recoveryUnlocked(profile)){
      if(!episodeClears(profile,'annexcommander'))return objectiveMissionTarget(profile,'annexcommander');
      const route=aftermathRoutes[profile.annexAftermath];
      return route?objectiveMissionTarget(profile,route.episode):{menu:'yard'};
    }
    if(m.expedition)return {menu:'expeditions'};
    if(m.requires)return objectiveMissionTarget(profile,m.requires);
    return {menu:'campaign'};
  }
  function commandObjective(profile,key,known=false) {
    if(!known&&!objectiveKeys(profile).includes(key))return null;
    const [kind,id,arg]=key.split(':');
    let title,category,complete=false,ready=false,checks=[],target={menu:'campaign'},detail='';
    const check=(label,current,required)=>({label,current,required,met:current>=required});
    const req=(label,met)=>({label,current:Number(Boolean(met)),required:1,met:Boolean(met)});
    if(kind==='clear'||kind==='master'){
      const m=episodes[id],clears=clearedDifficulties(profile,id);
      category='campaign';title=(kind==='clear'?'Clear ':'Master ')+m.title;
      checks=[kind==='clear'?check('Mission clears',Number(episodeClears(profile,id)>0),1):check('Distinct difficulties cleared',clears.length,Object.keys(difficulties).length)];
      complete=checks[0].met;ready=episodeUnlocked(profile,id);
      if(!ready){
        if(m.requires&&!episodeClears(profile,m.requires))checks.push(req('Clear '+episodes[m.requires].title,false));
        else checks.push(req('Unlock campaign or expedition route',false));
      }
      target=objectiveMissionTarget(profile,id);
      if(target.id&&kind==='master'&&target.id===id)target.difficulty=Object.keys(difficulties).find(d=>!clears.includes(d))??'agent';
      detail=kind==='master'?'Clear each difficulty at least once.':'Settle a successful campaign deployment.';
    }else if(kind==='aftermath'){
      category='campaign';title='Resolve the Annex aftermath';const route=aftermathRoutes[profile.annexAftermath];
      checks=[req('Clear Annex Commander',episodeClears(profile,'annexcommander')),req('Choose a route',route),req('Clear the chosen route',route&&episodeClears(profile,route.episode))];
      complete=checks.every(c=>c.met);ready=checks[0].met;
      target=!ready?objectiveMissionTarget(profile,'annexcommander'):route?objectiveMissionTarget(profile,route.episode):{menu:'yard'};
      detail='Follow the freight yard decision and complete the resulting mission.';
    }else if(kind==='operation'){
      const o=operations[id],p=operationProgress(profile,id);category='operations';title='Master '+o.name;
      checks=[check('Operation difficulties cleared',p.cleared,p.total)];complete=p.mastered;ready=operationUnlocked(profile,id);
      if(!operationsUnlocked(profile))checks.push(req('Clear Lower Section Rescue',false));
      if(o.requires&&!episodeClears(profile,o.requires))checks.push(req('Clear '+episodes[o.requires].title,false));
      target=ready?{menu:'operations',id}:objectiveMissionTarget(profile,!operationsUnlocked(profile)?'rescue':o.requires);
      detail='Clear every difficulty of this Field Operation.';
    }else if(kind==='supplies'){
      category='readiness';title='Meet deployed squad supply targets';target={menu:'squad'};
      const deployed=roster(profile).filter(u=>profile.units[u.id].deployed);
      const planned=deployed.filter(u=>Array.isArray(profile.supplyPlan?.[u.id]));
      const total=planned.reduce((n,u)=>n+profile.supplyPlan[u.id].length,0);
      const rows=restockSquad(copy(profile)),restockable=rows.reduce((n,r)=>n+r.added.length,0),missing=rows.reduce((n,r)=>n+r.missing.length,0);
      const validPacks=deployed.filter(u=>profile.units[u.id].items.length<=capacity(profile,u.id)).length;
      checks=[req('At least one saved item target',total>0),check('Deployed recruits with saved targets',planned.length,deployed.length||1),
        check('Target items packed',total-restockable-missing,total||1),check('Packs within carry capacity',validPacks,deployed.length||1)];
      complete=checks.every(c=>c.met);ready=total>0&&planned.length===deployed.length&&validPacks===deployed.length&&missing===0;
      const shortages=rows.flatMap(r=>r.missing.map(m=>r.name+': '+m.item+' ('+m.reason+')'));
      detail=total?restockable+' target item(s) available in stock; '+missing+' cannot be restocked.'+(shortages.length?' '+shortages.join('; ')+'.':''):
        'Pack supplies and save squad targets first; an empty plan is not completion.';
    }else{
      const r=roster(profile).find(u=>u.id===id),u=profile.units[id],away=expeditionAway(profile,id);
      category=['gear','refine'].includes(kind)?'equipment':'recruits';target={menu:'squad',id};
      if(kind==='level'){
        title=r.name+' · Reach level '+arg;checks=[check('Recruit level',u.level,Number(arg))];complete=checks[0].met;ready=!away;
        detail='Deploy this recruit in eligible real field missions.';
      }else if(kind==='mastery'){
        title=r.name+' · '+arg+' tier 3 unlock';checks=[check('Recruit level',u.level,5),check(arg+' mastery clears',u.progress?.[arg]??0,4)];
        complete=tierUnlocked(u,arg,3);ready=!away;detail='Tier 3 unlock does not change the equipped weapon.';
      }else if(kind==='specialize'){
        title=r.name+' · Select a specialization';checks=[check('Recruit level',u.level,5),check('Weapon mastery clears',Object.keys(weapons).reduce((sum,b)=>sum+(u.progress?.[b]??0),0),4),req('Specialization selected',u.specialization)];
        complete=Boolean(u.specialization);ready=!away&&specializationUnlocked(u);detail='Select a specialization in the recruit loadout.';
      }else{
        const gear=gearCatalog[arg],owned=u.gearOwned?.includes(arg),refined=u.gearRefined?.includes(arg);
        title=r.name+' · '+(kind==='gear'?'Acquire ':'Refine ')+gear.name;
        if(kind==='gear'){
          complete=Boolean(owned);checks=[req('Gear owned',owned),check('Recruit level',u.level,gear.level)];
          if(!complete)checks.push(check('Available Credits',profile.credits,gear.price));
          ready=!away&&u.level>=gear.level&&profile.credits>=gear.price;
        }else{
          complete=Boolean(refined);checks=[req('Gear refined',refined),req('Gear owned',owned),check('Recruit level',u.level,5),check('Workshop level',campLevel(profile,'workshop'),2)];
          if(!complete){
            checks.push(check('Available Credits',profile.credits,refinementCost.credits+(owned?0:gear.price)),check('Available Field Alloy',profile.alloy,refinementCost.alloy));
          }
          ready=canRefineGear(profile,id,arg);
        }
        detail=complete?'Ownership or refinement is already recorded.':'Resource checks cover the gear costs, not facility construction or upgrades. Balances are not reserved or automatically spent.';
      }
      if(away&&!complete){checks.push(req('Recruit returned from expedition',false));target={menu:'expeditions'};}
    }
    return {key,category,title,checks,complete,status:complete?'complete':ready?'ready':'blocked',target,detail};
  }

  function validCampaignProgression(profile) {
    const alloy = profile.alloy;
    const bonds = profile.bonds;
    return validFieldTour(profile) && validCommandObjectives(profile) && validCareer(profile) && validLab(profile) && validAcademy(profile) && validWorkshop(profile) && validJournal(profile) && validGauntlets(profile) && validGlasslineProgression(profile) && validFieldPackProgression(profile) && validRoutingProgression(profile) && validMedicalProgression(profile) && validSignalProgression(profile) && validStabilizationProgression(profile) && validEngineeringProgression(profile) && validEscalationProgression(profile) && validHonors(profile) && validDirectives(profile) && (alloy === undefined || (Number.isSafeInteger(alloy) && alloy >= 0 && alloy <= 999)) &&
      (bonds === undefined || (Boolean(bonds) && typeof bonds === 'object' && !Array.isArray(bonds) &&
        Object.entries(bonds).every(([key,value]) => {
          const [a,b,...rest] = key.split('|');
          return !rest.length && a && b && a !== b && key === bondKey(a,b) &&
            Object.hasOwn(profile.units,a) && Object.hasOwn(profile.units,b) &&
            Number.isInteger(value) && value > 0 && value <= bondClearTarget;
        })));
  }
  function grantBonds(profile,state) {
    const standing = state.units.filter(unit => unit.side === 'ally' && !unit.civilian && unit.hp > 0);
    profile.bonds ??= {};
    state.newBonds = [];
    for (let i=0;i<standing.length;i++) for (let j=i+1;j<standing.length;j++) {
      const first=standing[i], second=standing[j], key=bondKey(first.id,second.id);
      const before=bondCount(profile,first.id,second.id);
      if (before >= bondClearTarget) continue;
      profile.bonds[key] = before+1;
      if (before+1===bondClearTarget) state.newBonds.push([first.name,second.name]);
    }
  }
  function summon(profile, rng = Math.random) {
    if (profile.credits < summonPrice) return null;
    let roll = rng() * 100;
    const stars = bannerOdds.findIndex(chance => (roll -= chance) < 0) + 1 || 5;
    const candidates = bannerRoster(profile).filter(unit => starsOf(unit) === stars);
    const unit = candidates[Math.min(candidates.length - 1, Math.floor(rng() * candidates.length))];
    const loadout = profile.units[unit.id];
    profile.credits -= summonPrice;
    if (!loadout) {
      profile.units[unit.id] = recruitLoadout(unit, false);
      return { unit, duplicate: false, promotion: 0 };
    }
    const previous = promotionOf(loadout);
    loadout.promotion = Math.min(promotionMax, previous + 1);
    const capped = previous === promotionMax;
    if (capped) profile.credits += duplicateCredits;
    return { unit, duplicate: true, promotion: loadout.promotion, capped };
  }

  function buySupply(profile, name) {
    if (!Object.hasOwn(supplyShop, name) || profile.credits < supplyShop[name]) return false;
    profile.credits -= supplyShop[name];
    profile.stock.push(name);
    return true;
  }

  const expeditions = {
    freight: {
      title: 'Freight Depot Salvage', clears: 2, items: ['Medkit', 'Dressing'], bonus: 'Smoke Canister', credits: 0,
      report: 'A grease-stained shift chart shows a spur that never made it onto the city maps.',
      discovery: 'spur', styleTokens: 15
    },
    tunnels: {
      title: 'Maintenance Tunnels', clears: 2, items: ['Relay Patch', 'Medkit'], bonus: 'Dressing', credits: 0,
      report: 'Behind a sealed hatch, old paint marks point down to a second pump gallery.',
      discovery: 'gallery', styleTokens: 15
    },
    outpost: {
      title: 'Abandoned Outpost', clears: 3, items: [], bonus: 'Trauma Kit', credits: 45,
      report: 'The night watch left a hand-drawn map to a freight spur under the old checkpoint.',
      discovery: 'spur', styleTokens: 20
    },
    spur: {
      title: 'Hidden Freight Spur', clears: 3, items: ['Smoke Canister', 'Medkit'], bonus: 'Trauma Kit', credits: 25,
      report: 'The crew found a dead freight winch and a crate tucked behind its counterweight.',
      cosmetic: 'salvagespark'
    },
    gallery: {
      title: 'Lower Pump Gallery', clears: 3, items: ['Relay Patch', 'Trauma Kit'], bonus: 'Medkit', credits: 20,
      report: 'A distress call repeats from the maintenance shelter. Two workers are stranded beyond the pumps.',
      styleTokens: 25
    }
  };

  const expeditionUnlocked = profile => episodeClears(profile, 'rescue') > 0;
  const expeditionLeads = id => Object.keys(expeditions).filter(route => expeditions[route].discovery === id);
  const expeditionRouteUnlocked = (profile, id) => {
    if (typeof id !== 'string' || !Object.hasOwn(expeditions, id) || !expeditionUnlocked(profile)) return false;
    const leads = expeditionLeads(id);
    return leads.length === 0 || leads.some(route => profile.expeditionClears?.[route] > 0);
  };

  const expeditionAway = (profile, id) => profile.expedition?.remaining > 0 &&
    profile.expedition.team.includes(id);

  function validExpedition(profile, expedition) {
    if (!expedition || !expeditionRouteUnlocked(profile, expedition.route)) return false;
    const route = expeditions[expedition.route];
    const { team, remaining, bonus } = expedition;
    const rosterIds = new Set(roster(profile).map(unit => unit.id));
    return Array.isArray(team) && team.length >= 1 && team.length <= 2 &&
      new Set(team).size === team.length && Number.isInteger(remaining) && remaining >= 0 &&
      remaining <= route.clears && typeof bonus === 'boolean' &&
      team.every(id => rosterIds.has(id) && (remaining === 0 || !profile.units[id].deployed));
  }

  function sendExpedition(profile, route, team, rng = Math.random) {
    if (profile.expedition || !expeditionRouteUnlocked(profile, route)) return false;
    const job = { route, team, remaining: expeditions[route].clears, bonus: false };
    if (!validExpedition(profile, job)) return false;
    profile.expedition = { ...job, team: [...team], bonus: rng() < team.length * 0.25 };
    return true;
  }

  function expeditionReport(profile, job) {
    const route = expeditions[job.route];
    const firstClear = !profile.expeditionClears?.[job.route];
    return {
      route: job.route,
      team: [...job.team],
      items: [...route.items, ...(job.bonus ? [route.bonus] : [])],
      credits: route.credits,
      discovery: route.discovery && !expeditionRouteUnlocked(profile, route.discovery) ? route.discovery : '',
      styleTokens: firstClear ? route.styleTokens ?? 0 : 0,
      cosmetic: firstClear ? route.cosmetic ?? '' : ''
    };
  }

  function claimExpedition(profile) {
    const job = profile.expedition;
    if (!job || job.remaining !== 0) return null;
    const report = expeditionReport(profile, job);
    profile.stock.push(...report.items);
    profile.credits += report.credits;
    profile.styleTokens += report.styleTokens;
    if (report.cosmetic && !profile.cosmeticsOwned.includes(report.cosmetic)) {
      profile.cosmeticsOwned.push(report.cosmetic);
    }
    profile.expeditionClears ??= {};
    profile.expeditionClears[job.route] = (profile.expeditionClears[job.route] ?? 0) + 1;
    profile.lastExpeditionReport = report;
    delete profile.expedition;
    return report;
  }

  function canRedeployExpedition(profile) {
    const report = profile.lastExpeditionReport;
    return !profile.expedition && Boolean(report && validExpedition(profile, {
      route: report.route, team: report.team, remaining: expeditions[report.route].clears, bonus: false
    }));
  }

  function redeployExpedition(profile, rng = Math.random) {
    if (!canRedeployExpedition(profile)) return false;
    const { route, team } = profile.lastExpeditionReport;
    return sendExpedition(profile, route, team, rng);
  }

  function setDeployment(profile, id, deployed) {
    const loadout = profile.units[id];
    if (!loadout || (deployed && expeditionAway(profile, id))) return false;
    if (deployed && !loadout.deployed &&
        roster(profile).filter(unit => profile.units[unit.id].deployed).length >= deploymentLimit) return false;
    loadout.deployed = deployed;
    return true;
  }

  function transfer(profile, id, item, takeBack = false) {
    const carried = profile.units[id].items;
    const source = takeBack ? carried : profile.stock;
    const destination = takeBack ? profile.stock : carried;
    const index = source.indexOf(item);
    if (index < 0 || (!takeBack && carried.length >= capacity(profile, id))) return false;
    destination.push(source.splice(index, 1)[0]);
    return true;
  }

  function captureSupplyPlan(profile) {
    return Object.fromEntries(roster(profile).filter(unit => profile.units[unit.id].deployed)
      .map(unit => [unit.id, [...profile.units[unit.id].items]]));
  }

  function restockSquad(profile) {
    const report = [];
    for (const { id, name } of roster(profile)) {
      const loadout = profile.units[id];
      const desired = profile.supplyPlan?.[id];
      if (!loadout.deployed || !Array.isArray(desired)) continue;
      const existing = [...loadout.items];
      const added = [];
      const missing = [];
      for (const item of desired) {
        const packed = existing.indexOf(item);
        if (packed !== -1) {
          existing.splice(packed, 1);
        } else if (transfer(profile, id, item)) {
          added.push(item);
        } else {
          const reason = loadout.items.length >= capacity(profile, id) ? 'no free slots' : 'out of stock';
          missing.push({ item, reason });
        }
      }
      report.push({ name, added, missing });
    }
    return report;
  }

  // Hub-only preparation: reuse existing stock, shop prices and saved supply targets.
  const logisticsItems=Object.keys(supplyShop),logisticsReserveMax=12;
  const logisticsTeam=profile=>roster(profile).filter(u=>profile.units[u.id].deployed);
  const logisticsCount=(list,item)=>list.filter(x=>x===item).length;
  function logisticsDraft(profile,template='current'){
    const targets=Object.fromEntries(logisticsTeam(profile).map(({id})=>{
      const source=template==='saved'&&Array.isArray(profile.supplyPlan?.[id])?profile.supplyPlan[id]:profile.units[id].items;
      return [id,template==='empty'?[]:[...source]];
    }));
    return {targets,reserve:Object.fromEntries(logisticsItems.map(i=>[i,0])),budget:profile.credits,procure:false,saveTargets:false};
  }
  function logisticsPreview(profile,plan){
    const team=logisticsTeam(profile),blockers=[];
    const validList=v=>Array.isArray(v)&&Array.from(v).every(x=>typeof x==='string'&&Object.hasOwn(supplyShop,x));
    const count=v=>Number.isSafeInteger(v)&&v>=0;
    if(!exactKeys(plan,['targets','reserve','budget','procure','saveTargets'])||
       !layoutObject(plan.targets)||!exactKeys(plan.targets,team.map(u=>u.id))||
       !exactKeys(plan.reserve,logisticsItems)||!logisticsItems.every(i=>count(plan.reserve[i])&&plan.reserve[i]<=logisticsReserveMax)||
       !count(plan.budget)||typeof plan.procure!=='boolean'||typeof plan.saveTargets!=='boolean'||
       !validList(profile.stock)||!count(profile.credits)||!team.every(({id})=>validList(profile.units[id].items)&&
         Array.isArray(plan.targets[id])&&plan.targets[id].length<=6&&validList(plan.targets[id])))return null;
    if(!team.length||team.length>deploymentLimit)blockers.push('Deploy one to '+deploymentLimit+' recruits before planning.');
    const rows=team.map(({id,name})=>{
      const current=profile.units[id].items,target=plan.targets[id],cap=capacity(profile,id);
      if(expeditionAway(profile,id))blockers.push(name+' is away on an expedition.');
      if(target.length>cap)blockers.push(name+' target exceeds '+cap+' carry slots.');
      const extra=[...current],pack=[];
      for(const item of target){const i=extra.indexOf(item);if(i<0)pack.push(item);else extra.splice(i,1);}
      return {id,name,capacity:cap,current:[...current],target:[...target],returns:extra,pack};
    });
    const ledger=logisticsItems.map(item=>{
      const stock=logisticsCount(profile.stock,item),returns=rows.reduce((n,r)=>n+logisticsCount(r.returns,item),0),
        pack=rows.reduce((n,r)=>n+logisticsCount(r.pack,item),0),reserve=plan.reserve[item];
      const deficit=Math.max(0,pack+reserve-stock-returns),cost=deficit*supplyShop[item];
      return {item,price:supplyShop[item],stock,returns,pack,reserve,deficit,cost,after:stock+returns+deficit-pack};
    });
    const cost=ledger.reduce((n,r)=>n+r.cost,0),purchases=ledger.reduce((n,r)=>n+r.deficit,0);
    if(purchases&&!plan.procure)blockers.push('Enable procurement or reduce the supply targets. Owned stock is insufficient.');
    if(cost>plan.budget)blockers.push('Procurement exceeds the selected credit budget by '+(cost-plan.budget)+' Credits.');
    if(cost>profile.credits)blockers.push('Insufficient Credits: '+(cost-profile.credits)+' additional required.');
    // The review binds only logistics inputs. Unrelated progression may be preserved.
    const signature=JSON.stringify([profile.credits,profile.stock,rows.map(r=>[r.id,r.current,r.capacity,expeditionAway(profile,r.id)===true]),
      team.map(({id})=>[id,profile.supplyPlan?.[id]??null]),plan]);
    return {rows,ledger,credits:profile.credits,cost,purchases,remaining:profile.credits-cost,
      budget:plan.budget,blockers,ready:!blockers.length,signature};
  }
  function applyLogisticsPlan(profile,plan,reviewedSignature){
    const review=logisticsPreview(profile,plan);
    if(!review?.ready||typeof reviewedSignature!=='string'||review.signature!==reviewedSignature)return null;
    const next=copy(profile);
    // Return extras before allocation so every owned supply is counted exactly once.
    for(const row of review.rows)for(const item of row.returns)if(!transfer(next,row.id,item,true))return null;
    for(const row of review.ledger)for(let i=0;i<row.deficit;i++)if(!buySupply(next,row.item))return null;
    for(const row of review.rows)for(const item of row.pack)if(!transfer(next,row.id,item))return null;
    if(next.credits!==review.remaining||review.ledger.some(r=>logisticsCount(next.stock,r.item)!==r.after)||
      review.rows.some(r=>logisticsItems.some(i=>logisticsCount(next.units[r.id].items,i)!==logisticsCount(r.target,i))))return null;
    if(plan.saveTargets)next.supplyPlan={...next.supplyPlan,...Object.fromEntries(review.rows.map(r=>[r.id,[...next.units[r.id].items]]))};
    return next;
  }

  // Roster-wide equipment procurement is a transient, reviewed hub transaction.
  // It uses the same ownership, pricing and refinement rules as individual controls.
  function equipmentDraft(profile) {
    return {creditsBudget:profile.credits,alloyBudget:profile.alloy,targets:Object.fromEntries(roster(profile).map(({id})=>
      [id,Object.fromEntries(gearSlots.map(slot=>[slot,{gear:profile.units[id].gear?.[slot]??'',refine:false}]))]))};
  }
  function equipmentStats(recruit,unit) {
    const s=stats({...recruit,...unit,x:-1,y:-1,episode:'rescue',guard:false,status:{}});
    return {hp:maxRecruitHP(recruit,unit),attack:s.attack,defense:s.defense,speed:s.speed,move:s.move,hit:s.hit,avo:s.avo};
  }
  function equipmentPreview(profile,plan) {
    if(!layoutObject(profile?.units))return null;
    const team=roster(profile),whole=n=>Number.isSafeInteger(n)&&n>=0,workshop=campLevel(profile,'workshop');
    if(!exactKeys(plan,['creditsBudget','alloyBudget','targets'])||!whole(plan.creditsBudget)||!whole(plan.alloyBudget)||
      !whole(profile.credits)||!whole(profile.alloy)||profile.alloy>999||!whole(workshop)||workshop>2||
      !exactKeys(plan.targets,team.map(u=>u.id))||!team.every(({id,branches})=>{
        const u=profile.units[id],t=plan.targets[id];
        return validGear(u)&&whole(u.level)&&u.level>=1&&branches.includes(u.branch)&&Array.isArray(u.traits)&&
          u.traits.every(t=>Object.hasOwn(traits,t))&&exactKeys(t,gearSlots)&&gearSlots.every(slot=>{
          const e=t[slot];
          return exactKeys(e,['gear','refine'])&&typeof e.gear==='string'&&typeof e.refine==='boolean'&&
            (e.gear===''?!e.refine:Object.hasOwn(gearCatalog,e.gear)&&gearCatalog[e.gear].slot===slot);
        });
      }))return null;
    const blockers=[],rows=[],operations=[];
    let credits=0,alloy=0,purchases=0,refinements=0,swaps=0;
    if(profile.gauntletRun)blockers.push('Finish or abandon the registered Gauntlet before applying an equipment plan.');
    if(profile.suspended)blockers.push('Resume or abandon the suspended battle before changing equipment.');
    for(const recruit of team){
      const {id,name}=recruit,u=profile.units[id],projected=copy(u),away=Boolean(expeditionAway(profile,id)),slots=[];
      let valid=true;
      for(const slot of gearSlots){
        const {gear,refine}=plan.targets[id][slot],current=u.gear?.[slot]??'',g=gearCatalog[gear],
          owned=Boolean(gear&&u.gearOwned?.includes(gear)),refined=Boolean(gear&&u.gearRefined?.includes(gear)),
          buy=Boolean(gear&&!owned),swap=current!==gear,issues=[];
        if(buy){credits+=g.price;purchases++;}
        if(refine&&!refined){credits+=refinementCost.credits;alloy+=refinementCost.alloy;refinements++;}
        if(swap)swaps++;
        if((swap||refine||buy)&&away)issues.push('Recruit is away on an expedition.');
        if(gear&&u.level<g.level)issues.push('Requires recruit level '+g.level+'.');
        if(refine&&refined)issues.push('This gear is already refined.');
        if(refine&&u.level<5)issues.push('Refinement requires recruit level 5.');
        if(refine&&workshop<2)issues.push('Refinement requires Workshop level 2.');
        if(issues.length){valid=false;blockers.push(...issues.map(s=>name+' · '+slot+': '+s));}
        if(swap||refine||buy)operations.push({id,slot,gear,buy,swap,refine});
        // Hypothetical gear state is used only for neutral stat comparison, never as a commit.
        projected.gear={...projected.gear};
        if(gear){projected.gear[slot]=gear;if(buy)projected.gearOwned=[...(projected.gearOwned??[]),gear];
          if(refine&&!refined)projected.gearRefined=[...(projected.gearRefined??[]),gear];}
        else delete projected.gear[slot];
        slots.push({slot,current,gear,owned,refined,buy,swap,refine,creditCost:(buy?g.price:0)+(refine&&!refined?refinementCost.credits:0),
          alloyCost:refine&&!refined?refinementCost.alloy:0,issues});
      }
      const before=equipmentStats(recruit,u),after=valid&&validGear(projected)?equipmentStats(recruit,projected):null;
      rows.push({id,name,level:u.level,deployed:u.deployed,away,slots,before,after});
    }
    if(!operations.length)blockers.push('Choose at least one equipment change or refinement.');
    if(credits>plan.creditsBudget)blockers.push('Credit budget exceeded by '+(credits-plan.creditsBudget)+'.');
    if(alloy>plan.alloyBudget)blockers.push('Field Alloy budget exceeded by '+(alloy-plan.alloyBudget)+'.');
    if(credits>profile.credits)blockers.push('Insufficient Credits: '+(credits-profile.credits)+' more needed.');
    if(alloy>profile.alloy)blockers.push('Insufficient Field Alloy: '+(alloy-profile.alloy)+' more needed.');
    const signature=JSON.stringify({plan,credits:profile.credits,alloy:profile.alloy,workshop,units:profile.units,
      expedition:profile.expedition??null,gauntlet:profile.gauntletRun??null,suspended:Boolean(profile.suspended)});
    return {rows,operations,blockers,purchases,refinements,swaps,credits,alloy,creditBalance:profile.credits,alloyBalance:profile.alloy,
      remainingCredits:profile.credits-credits,remainingAlloy:profile.alloy-alloy,workshop,signature,ready:!blockers.length};
  }
  function applyEquipmentPlan(profile,plan,reviewedSignature){
    const report=equipmentPreview(profile,plan);
    if(!report?.ready||typeof reviewedSignature!=='string'||report.signature!==reviewedSignature)return null;
    const next=copy(profile);
    for(const op of report.operations){
      if(op.buy){if(!purchaseGear(next,op.id,op.gear))return null;}
      else if(op.swap&&!equipGear(next,op.id,op.slot,op.gear))return null;
      if(op.refine&&!refineGear(next,op.id,op.gear))return null;
    }
    if(next.credits!==report.remainingCredits||next.alloy!==report.remainingAlloy||
      report.rows.some(r=>!validGear(next.units[r.id])||r.slots.some(s=>(next.units[r.id].gear?.[s.slot]??'')!==s.gear||
        (s.refine&&!next.units[r.id].gearRefined?.includes(s.gear)))))return null;
    return next;
  }

  function tierUnlocked(unit, branch, tier = 2) {
    if (!Object.hasOwn(weapons, branch)) return false;
    if (tier === 1) return true;
    if (tier === 2) return unit.level >= 2 && (unit.progress?.[branch] ?? 0) >= 1;
    return tier === 3 && unit.level >= 5 && (unit.progress?.[branch] ?? 0) >= 4;
  }

  const presetSlots = ['1', '2', '3'];

  function captureSquad(profile) {
    const units = Object.fromEntries(roster(profile).filter(unit => profile.units[unit.id].deployed)
      .map(({ id }) => {
        const { branch, tier, skills, gear, specialization } = profile.units[id];
        return [id, { branch, tier, skills: [...skills], gear: { ...gear }, specialization: specialization ?? '' }];
      }));
    return { units, support: profile.support, extra: profile.extra };
  }

  function validSquadPreset(profile, preset) {
    if (!preset || typeof preset.support !== 'string' || !Object.hasOwn(supports, preset.support) ||
        typeof preset.extra !== 'string' || !Object.hasOwn(profile.units, preset.extra) ||
        !preset.units || typeof preset.units !== 'object' || Array.isArray(preset.units)) return false;
    const ids = Object.keys(preset.units);
    if (!ids.length || ids.length > deploymentLimit) return false;
    const available = new Map(roster(profile).map(unit => [unit.id, unit]));
    return ids.every(id => {
      const recruit = available.get(id);
      const loadout = preset.units[id];
      return recruit && loadout && recruit.branches.includes(loadout.branch) &&
        tierUnlocked(profile.units[id], loadout.branch, loadout.tier) &&
        Number.isInteger(loadout.tier) &&
        (loadout.gear === undefined || validGear({ ...profile.units[id], gear: loadout.gear })) &&
        (loadout.specialization === undefined || validSpecialization({...profile.units[id],specialization:loadout.specialization})) &&
        Array.isArray(loadout.skills) && loadout.skills.length <= 3 &&
        new Set(loadout.skills).size === loadout.skills.length &&
        loadout.skills.every(name => recruit.learning.includes(name));
    });
  }

  function applySquadPreset(profile, preset) {
    if (!validSquadPreset(profile, preset) ||
        Object.keys(preset.units).some(id => expeditionAway(profile, id))) return null;
    const candidate = copy(profile);
    candidate.support = preset.support;
    candidate.extra = preset.extra;
    for (const { id } of roster(candidate)) {
      const unit = candidate.units[id];
      const loadout = Object.hasOwn(preset.units, id) ? preset.units[id] : null;
      unit.deployed = Boolean(loadout);
      if (loadout) {
        Object.assign(unit, { branch: loadout.branch, tier: loadout.tier, skills: [...loadout.skills] });
        if (loadout.gear !== undefined) unit.gear = { ...loadout.gear };
        if (loadout.specialization !== undefined) unit.specialization = loadout.specialization;
      }
    }
    return candidate;
  }

  // Loadout Lab is an independent planning desk. No equipment, supplies or campaign
  // progress are granted; plans contain references to current owned/learned choices.
  const labSlots = ['1','2','3'];
  const exactKeys = (value,keys) => layoutObject(value) && Object.keys(value).length===keys.length && keys.every(k=>Object.hasOwn(value,k));
  function labEntry(unit) {
    return {branch:unit.branch,tier:unit.tier,skills:[...unit.skills],traits:[...unit.traits],
      gear:{...unit.gear},specialization:unit.specialization??''};
  }
  function captureLab(profile,episode='rescue',difficulty='agent') {
    return {version:1,episode:episodeUnlocked(profile,episode)?episode:'rescue',
      difficulty:Object.hasOwn(difficulties,difficulty)?difficulty:'agent',support:profile.support,extra:profile.extra,
      units:Object.fromEntries(roster(profile).filter(u=>profile.units[u.id].deployed).map(u=>[u.id,labEntry(profile.units[u.id])]))};
  }
  function validLabPlan(profile,plan,allowEmpty=false) {
    if(!exactKeys(plan,['version','episode','difficulty','support','extra','units'])||plan.version!==1||
      typeof plan.episode!=='string'||!Object.hasOwn(episodes,plan.episode)||
      typeof plan.difficulty!=='string'||!Object.hasOwn(difficulties,plan.difficulty)||
      typeof plan.support!=='string'||!Object.hasOwn(supports,plan.support)||
      typeof plan.extra!=='string'||!Object.hasOwn(profile.units,plan.extra)||!layoutObject(plan.units))return false;
    const ids=Object.keys(plan.units);
    if(ids.length>deploymentLimit||(!allowEmpty&&!ids.length))return false;
    const available=new Map(roster(profile).map(u=>[u.id,u]));
    return ids.every(id=>{
      const recruit=available.get(id),entry=plan.units[id],current=profile.units[id];
      return Boolean(recruit&&exactKeys(entry,['branch','tier','skills','traits','gear','specialization'])&&
        recruit.branches.includes(entry.branch)&&[1,2,3].includes(entry.tier)&&tierUnlocked(current,entry.branch,entry.tier)&&
        Array.isArray(entry.skills)&&entry.skills.length<=3&&new Set(entry.skills).size===entry.skills.length&&entry.skills.every(s=>recruit.learning.includes(s))&&
        Array.isArray(entry.traits)&&entry.traits.length<=2&&new Set(entry.traits).size===entry.traits.length&&
        entry.traits.every(t=>typeof t==='string'&&Object.hasOwn(traits,t)&&current.unlocked.includes(t))&&
        layoutObject(entry.gear)&&validGear({...current,gear:entry.gear})&&
        typeof entry.specialization==='string'&&validSpecialization({...current,specialization:entry.specialization}));
    });
  }
  function validLab(profile) {
    const lab=profile.loadoutLab;
    return lab===undefined||(exactKeys(lab,['version','plans'])&&lab.version===1&&layoutObject(lab.plans)&&
      Object.entries(lab.plans).every(([slot,plan])=>labSlots.includes(slot)&&validLabPlan(profile,plan)));
  }
  function labCandidate(profile,plan) {
    if(!validLabPlan(profile,plan,true))return null;
    const next=copy(profile);
    next.support=plan.support;next.extra=plan.extra;
    for(const {id} of roster(next)){
      const u=next.units[id];u.deployed=Object.hasOwn(plan.units,id);
      if(u.deployed)Object.assign(u,copy(plan.units[id]));
    }
    return next;
  }
  function labStats(profile,episode,difficulty) {
    const ids=roster(profile).filter(u=>profile.units[u.id].deployed).map(u=>u.id);
    const mission=difficultyMission(episode,difficulty);
    const supportHP=profile.support==='mira'?3+profile.supports.mira.level:0;
    const clinicHP=2*campLevel(profile,'clinic');
    const blockers=[],advisories=[];
    if(!episodeUnlocked(profile,episode))blockers.push('Selected mission is locked.');
    if(ids.length<(mission.minSquad??1))blockers.push('Selected mission requires at least '+(mission.minSquad??1)+' recruits.');
    if(ids.length>deploymentLimit)blockers.push('Squad exceeds the deployment limit.');
    const rows=roster(profile).filter(u=>ids.includes(u.id)).map(u=>{
      const loadout=profile.units[u.id],bondHP=bondBonus(profile,u.id,ids);
      if(expeditionAway(profile,u.id))blockers.push(u.name+' is away on an expedition.');
      const cap=capacity(profile,u.id),carried=loadout.items;
      if(carried.length>cap)blockers.push(u.name+' exceeds carried supply capacity.');
      // Neutral tile, no cover, status, guard or encounter-dependent effects.
      const s=stats({...u,...loadout,episode,x:-1,y:-1,status:{},guard:false});
      return {id:u.id,name:u.name,branch:loadout.branch,tier:loadout.tier,hp:maxRecruitHP(u,loadout)+supportHP+clinicHP+bondHP,
        supportHP,clinicHP,bondHP,...s,skills:[...loadout.skills],traits:[...loadout.traits],
        technique:techniqueUnlocked(loadout)?branchTechniques[loadout.branch]:'',
        specialization:loadout.specialization??'',gear:{...loadout.gear},carried:[...carried],capacity:cap};
    });
    const totals={hp:0,attack:0,defense:0,move:0,ranged:0,aid:0,medical:0,cleanse:0,relay:0,carried:0,capacity:0};
    for(const row of rows){
      for(const key of ['hp','attack','defense','move','capacity'])totals[key]+=row[key];
      totals.carried+=row.carried.length;totals.ranged+=Number(row.range[1]>1);
      totals.aid+=Number(row.skills.some(s=>isAid(skills[s]))||Boolean(row.technique&&isAid(skills[row.technique])));
      totals.medical+=row.carried.filter(i=>items[i]?.heal).length;
      totals.cleanse+=row.carried.filter(i=>items[i]?.clear).length;
      totals.relay+=row.carried.filter(i=>items[i]?.relay).length;
    }
    if(rows.length){
      if(!totals.ranged)advisories.push('No recruit has a ranged basic attack.');
      if(!totals.medical&&!rows.some(row=>[...row.skills,row.technique].some(s=>skills[s]?.heal)))advisories.push('No carried medical items or equipped healing skills.');
      if((mission.defense||mission.traceRequired||mission.departure)&&!totals.relay&&!ids.includes('vey'))advisories.push('No carried Relay Patch or technician; relay repair options may be limited.');
    }
    const overReserve=roster(profile).filter(u=>!ids.includes(u.id)&&profile.units[u.id].items.length>capacity(profile,u.id));
    if(overReserve.length)advisories.push('Reserve over carry limit: '+overReserve.map(u=>u.name).join(', ')+'. Return excess supplies before deploying them.');
    return {rows,totals,blockers,advisories,objective:mission.objective,enemyCount:mission.enemies.length,enemyHP:mission.enemies.reduce((n,e)=>n+e.hp,0),minSquad:mission.minSquad??1,orders:orderCapacity(profile,episode),
      reserves:reserveCapacity(profile,episode),links:linkCapacity(profile,episode,ids)};
  }
  function labAssessment(profile,plan) {
    const next=labCandidate(profile,plan);
    if(!next)return null;
    const before=labStats(profile,plan.episode,plan.difficulty),proposed=labStats(next,plan.episode,plan.difficulty);
    if(profile.gauntletRun)proposed.blockers.push('Finish or abandon the registered Gauntlet before applying a plan.');
    return {before,proposed,ready:proposed.blockers.length===0};
  }
  function applyLabPlan(profile,plan) {
    const result=labAssessment(profile,plan);
    return result?.ready?labCandidate(profile,plan):null;
  }
  function saveLabPlan(profile,slot,plan) {
    if(!labSlots.includes(slot)||!validLabPlan(profile,plan)||!validLab(profile))return null;
    const next=copy(profile);
    next.loadoutLab??={version:1,plans:{}};
    next.loadoutLab.plans[slot]=copy(plan);
    return next;
  }
  function deleteLabPlan(profile,slot) {
    if(!labSlots.includes(slot)||!validLab(profile)||!Object.hasOwn(profile.loadoutLab?.plans??{},slot))return null;
    const next=copy(profile);delete next.loadoutLab.plans[slot];return next;
  }

  const levelGrowth = level => Math.min(6, Math.max(0, (level ?? 1) - 1));

  const maxRecruitHP = (unit, loadout) =>
    unit.hp + starGrowth(unit) * 2 + levelGrowth(loadout.level) + promotionOf(loadout) + (loadoutBonuses(loadout).hp ?? 0);

  function stats(unit) {
    if (unit.civilian) return { attack: 0, defense: 1, speed: 4 - (unit.status.slow ? 4 : 0),
      dex: 0, move: 3, hit: 0, avo: 8 + (unit.status.smoke ? 25 : 0), crit: 0, range: [0, 0] };
    const weapon = weapons[unit.branch];
    const bonus = name => unit.traits.reduce((sum, trait) => sum + (traits[trait][name] ?? 0), 0);
    const growth = starGrowth(unit);
    const gear = loadoutBonuses(unit);
    const promotion = promotionOf(unit);
    return {
      attack: unit.attack + growth + Math.floor(promotion / 3) + weapon.attack + (unit.tier === 3 ? 2 : unit.tier === 2 ? 1 : 0) + Math.floor(levelGrowth(unit.level) / 3) + (gear.attack ?? 0),
      defense: Math.max(0, weapon.defense + Math.floor(promotion / 5) + bonus('defense') + (unit.guard ? guardBonus(unit) : 0) + (gear.defense ?? 0)),
      speed: unit.speed + weapon.speed - (unit.status.slow ? 4 : 0) + (gear.speed ?? 0),
      dex: unit.dex + weapon.dex,
      move: weapon.move + (gear.move ?? 0), hit: weapon.hit + Math.max(0, growth) * 2 + 2 * (unit.dex + weapon.dex) + bonus('hit') + (gear.hit ?? 0),
      avo: weapon.avo + (gear.avo ?? 0) + bonus('avo') + (unit.status.smoke ? 25 : 0) + (!missionFor(unit.episode ?? 'rescue')?.coverFacings && tile(unit.x, unit.y, unit.episode) === 'C' ? 12 : 0),
      crit: weapon.crit + bonus('crit'), range: weapon.range
    };
  }

  function combatant(data, loadout, side, cap, hpBonus = 0) {
    const maxHP = maxRecruitHP(data, loadout) + hpBonus;
    const technique = side === 'ally' && !data.civilian && techniqueUnlocked(loadout) ? branchTechniques[loadout.branch] : '';
    const equippedSkills = (loadout.skills ?? []).filter(name => !isTechnique(name));
    if (technique) equippedSkills.push(technique);
    return {
      ...data, ...copy(loadout), side, cap, maxHP, hp: maxHP,
      skills: equippedSkills, traits: [...(loadout.traits ?? [])], items: [...(loadout.items ?? [])], status: {},
      cooldowns: {}, counter: true, resistant: false, guard: false
    };
  }

  function start(profile, episode = 'rescue', formation, difficulty = 'agent') {
    if (!episodeUnlocked(profile, episode)) return null;
    return createBattle(profile, episode, undefined, formation, difficulty);
  }

  const operationsUnlocked = profile => episodeClears(profile, 'rescue') > 0;

  function operationUnlocked(profile, id) {
    if (!operationsUnlocked(profile) || !Object.hasOwn(operations, id)) return false;
    const prerequisite = operations[id].requires;
    return !prerequisite || episodeClears(profile, prerequisite) > 0;
  }

  function operationProgress(profile, id) {
    if (!Object.hasOwn(operations, id)) return { cleared: 0, total: 0, mastered: false };
    const variants = Object.values(operations).filter(operation => operation.group === operations[id].group);
    const cleared = variants.filter(operation => !!profile.records?.[operation.id]).length;
    return { cleared, total: variants.length, mastered: cleared === variants.length };
  }

  // Advisory, read-only ledger. Use exactly the settlement's recorded
  // Standard/Agent identity, family progress, bonuses and current Command Post.
  // No forecast mutates a profile or serves as a reward admission path.
  function operationRewardForecast(profile,id,directive='') {
    if(!profile||typeof id!=='string'||!Object.hasOwn(operations,id)||
       typeof directive!=='string'||directive&&!Object.hasOwn(fieldDirectives,directive))return null;
    const op=operations[id],unlocked=operationUnlocked(profile,id),cleared=Boolean(profile.records?.[id]);
    const progress=operationProgress(profile,id),firstClear=!cleared;
    const prerequisites=[...new Set(['rescue',op.requires].filter(Boolean))].filter(key=>!episodeClears(profile,key));
    // Each prerequisite for this catalog follows the main campaign chain.
    const target=prerequisites[0];
    let nextCampaign=target;
    while(nextCampaign&&!episodeUnlocked(profile,nextCampaign)){
      const prior=episodes[nextCampaign]?.requires;
      if(!prior||prior===nextCampaign){nextCampaign=null;break;}
      nextCampaign=prior;
    }
    const directiveReady=!directive||directiveUnlocked(profile,id,directive);
    const completedDirectives=Object.keys(fieldDirectives).filter(d=>directivesFor(profile,id).includes(d));
    const directiveFirst=Boolean(directive&&directiveReady&&!completedDirectives.includes(directive));
    const masteryNext=unlocked&&firstClear&&progress.cleared===progress.total-1;
    const campCredits=8*campLevel(profile,'command'),base=op.rewards;
    const repeat=unlocked?{credits:base.credits+campCredits,styleTokens:0,levels:base.levels,supplies:[...base.supplies]}:null;
    const next=unlocked&&directiveReady?{
      credits:base.credits+campCredits+(firstClear?operationFirstClear.credits:0)+(masteryNext?operationMastery.credits:0),
      styleTokens:(masteryNext?operationMastery.styleTokens:0)+(directiveFirst?directiveReward:0),
      levels:base.levels,supplies:[...base.supplies,...(firstClear?operationFirstClear.supplies:[])]
    }:null;
    const assigned=roster(profile).filter(u=>profile.units[u.id].deployed);
    const blockers=[];
    if(!unlocked)blockers.push('Campaign prerequisite outstanding');
    if(!directiveReady)blockers.push('Clear this exact ordinary difficulty to unlock the directive');
    if(assigned.length<(op.minSquad??1))blockers.push('Assign at least '+(op.minSquad??1)+' recruits');
    if(assigned.length>deploymentLimit)blockers.push('Squad exceeds deployment limit');
    if(assigned.some(u=>profile.units[u.id].items.length>capacity(profile,u.id)))blockers.push('Carried supply capacity exceeded');
    if(assigned.some(u=>expeditionAway(profile,u.id)))blockers.push('Assigned recruit away on expedition');
    return {id,group:op.group,name:op.name,difficulty:op.difficulty,unlocked,cleared,progress,firstClear,masteryNext,
      prerequisites,nextCampaign,directive,directiveReady,directiveFirst,completedDirectives,
      campCredits,baseCredits:base.credits,firstCredits:firstClear&&unlocked?operationFirstClear.credits:0,
      masteryCredits:masteryNext?operationMastery.credits:0,repeat,next,assigned:assigned.length,minSquad:op.minSquad??1,
      blockers,ready:blockers.length===0};
  }

  const operationPlanningFocus=['mastery','credits','supplies','levels','directives'];
  function operationMasteryBoard(profile,focus='mastery',directive='') {
    if(!profile||!operationPlanningFocus.includes(focus)||typeof directive!=='string'||
       directive&&!Object.hasOwn(fieldDirectives,directive))return null;
    const rows=Object.keys(operations).map(id=>operationRewardForecast(profile,id,directive));
    const families=rows.filter(r=>r.difficulty==='agent').map(r=>{
      const members=rows.filter(v=>v.group===r.group),remaining=members.filter(v=>!v.cleared);
      // A route of ordinary remaining first clears gets the family bonus
      // exactly once. No aggregation of independent "next" mastery bonuses.
      const remainingCredits=r.unlocked&&!r.progress.mastered?
        remaining.reduce((sum,v)=>sum+v.baseCredits+v.campCredits+operationFirstClear.credits,operationMastery.credits):null;
      return {group:r.group,name:r.name,unlocked:r.unlocked,progress:r.progress,remaining:remaining.map(v=>v.id),
        remainingCredits,remainingStyleTokens:remainingCredits!==null?operationMastery.styleTokens:null};
    });
    const order=Object.keys(difficulties);
    const ready=rows.filter(r=>r.ready&&r.next);
    const priority=r=>r.masteryNext?0:!r.cleared?1:r.directiveFirst?2:3;
    const value=r=>focus==='credits'?r.next.credits:focus==='supplies'?r.next.supplies.length:
      focus==='levels'?r.next.levels:focus==='directives'?Number(r.directiveFirst):0;
    ready.sort((a,b)=>value(b)-value(a)||priority(a)-priority(b)||
      (focus==='mastery'?b.progress.cleared-a.progress.cleared:0)||
      order.indexOf(a.difficulty)-order.indexOf(b.difficulty)||a.id.localeCompare(b.id));
    return {rows,families,recommendations:ready.slice(0,3).map(r=>r.id),focus,directive,
      counts:{total:rows.length,available:rows.filter(r=>r.unlocked).length,cleared:rows.filter(r=>r.cleared).length,
        mastered:families.filter(r=>r.progress.mastered).length,ready:ready.length}};
  }

  function startOperation(profile, id, formation, directive='', patrol='') {
    if(!operationUnlocked(profile,id)||directive&&!directiveUnlocked(profile,id,directive)||
       patrol&&(directive||!patrolUnlocked(profile,id,patrol)))return null;
    return createBattle(profile,id,undefined,formation,'agent',directive||undefined,patrol||undefined);
  }

  // Custom Field Tours are itineraries through ordinary unlocked base variants.
  // No extra settlement/reward path, injury rule, or campaign unlock is added.
  const fieldTourMin=2,fieldTourMax=4,fieldTourAttemptLimit=1000000;
  function validFieldTourRoute(profile,route) {
    return Array.isArray(route)&&route.length>=fieldTourMin&&route.length<=fieldTourMax&&
      new Set(route).size===route.length&&route.every(id=>typeof id==='string'&&operationUnlocked(profile,id));
  }
  const fieldTourNext=tour=>tour.results.findIndex(r=>!r.last?.won);
  function tourOutcome(run) {
    const {rounds,standing,deployed,suppliesUsed}=run.summary;
    return {sequence:run.journalSequence,won:run.won,rounds,standing,deployed,suppliesUsed,credits:run.credits};
  }
  function validFieldTourArchive(profile,run,id) {
    const t=run.fieldTour;
    if(t===undefined)return true;
    return exactKeys(t,['route','leg'])&&validFieldTourRoute(profile,t.route)&&
      Number.isInteger(t.leg)&&t.route[t.leg]===id&&
      run.difficulty===operations[id].difficulty&&run.gauntlet===undefined&&run.directive===undefined&&run.patrol===undefined;
  }
  function validFieldTour(profile) {
    const t=profile.fieldTour;
    if(t===undefined)return true;
    if(!exactKeys(t,['version','route','results'])||t.version!==1||!validFieldTourRoute(profile,t.route)||
       !Array.isArray(t.results)||t.results.length!==t.route.length)return false;
    let prior=0,open=false;
    return t.results.every((r,i)=>{
      if(!exactKeys(r,['attempts','last'])||!nonnegative(r.attempts)||r.attempts>fieldTourAttemptLimit)return false;
      if(open)return r.attempts===0&&r.last===null;
      if(r.last===null){open=true;return r.attempts===0;}
      const l=r.last,id=t.route[i];
      if(!r.attempts||!exactKeys(l,['sequence','won','rounds','standing','deployed','suppliesUsed','credits'])||
         !positive(l.sequence)||l.sequence<=prior||!positive(l.rounds)||!nonnegative(l.standing)||
         !positive(l.deployed)||l.deployed>deploymentLimit||l.standing>l.deployed||
         !nonnegative(l.suppliesUsed)||!nonnegative(l.credits)||typeof l.won!=='boolean'||
         !positive(profile.journal?.total)||l.sequence>profile.journal.total||
         (l.won?!profile.records?.[id]:l.credits!==0))return false;
      const entries=profile.journal.entries;
      if(!Array.isArray(entries))return false;
      const e=entries.find(e=>e?.n===l.sequence);
      if(e&&(e.mission!==id||e.won!==l.won||e.rounds!==l.rounds||e.standing!==l.standing||
         e.deployed!==l.deployed||e.suppliesUsed!==l.suppliesUsed||e.directive||e.patrol||e.gauntlet))return false;
      if(!e&&l.sequence>profile.journal.total-entries.length)return false;
      const runs=profile.runHistory?.[id]??[];
      if(!Array.isArray(runs))return false;
      const run=runs.find(r=>r?.journalSequence===l.sequence);
      if(run){
        if(!validFieldTourArchive(profile,run,id)||!run.fieldTour||run.fieldTour.leg!==i||
           JSON.stringify(run.fieldTour.route)!==JSON.stringify(t.route)||
           !layoutObject(run.summary)||Object.entries(tourOutcome(run)).some(([k,v])=>l[k]!==v))return false;
      }else if(runs.length<archiveLimit||runs.some(run=>positive(run.journalSequence)&&run.journalSequence<l.sequence))return false;
      prior=l.sequence;if(!l.won)open=true;
      return true;
    });
  }
  function registerFieldTour(profile,route) {
    if(!validFieldTour(profile)||profile.fieldTour||!validFieldTourRoute(profile,route))return null;
    const candidate=copy(profile);
    candidate.fieldTour={version:1,route:[...route],results:route.map(()=>({attempts:0,last:null}))};
    return candidate;
  }
  // Explicit removal is also a recovery path for invalid optional local metadata.
  function removeFieldTour(profile) {
    if(profile.fieldTour===undefined)return null;
    const candidate=copy(profile);delete candidate.fieldTour;return candidate;
  }
  function fieldTourReadiness(profile,id) {
    if(typeof id!=='string'||!Object.hasOwn(operations,id))return null;
    const op=operations[id],team=gauntletTeam(profile),blockers=[],advisories=[];
    if(!operationUnlocked(profile,id))blockers.push('Operation is locked.');
    if(profile.gauntletRun)blockers.push('Finish or abandon the registered Gauntlet before deploying a custom tour leg.');
    if(!validJournal(profile)||(profile.journal?.total??0)===Number.MAX_SAFE_INTEGER)blockers.push('Campaign journal cannot record another attempt.');
    if(team.length<(op.minSquad??1))blockers.push('Deploy at least '+(op.minSquad??1)+' recruits.');
    if(team.length>deploymentLimit)blockers.push('Squad exceeds the deployment limit.');
    let carried=0,medical=0,slots=0;
    for(const id of team){
      const u=profile.units[id],name=roster(profile).find(unit=>unit.id===id).name;
      if(expeditionAway(profile,id))blockers.push(name+' is away on a Base Camp expedition.');
      const cap=capacity(profile,id);slots+=cap;carried+=u.items.length;
      medical+=u.items.filter(item=>items[item]?.heal).length;
      if(u.items.length>cap)blockers.push(name+' exceeds carried supply capacity.');
    }
    if(!medical)advisories.push('No carried healing items; review medical skills and stock before deployment.');
    return {team,carried,medical,slots,stock:profile.stock.length,minSquad:op.minSquad??1,blockers,advisories,ready:blockers.length===0};
  }
  function startFieldTourLeg(profile) {
    if(!validFieldTour(profile)||!profile.fieldTour)return null;
    const tour=profile.fieldTour,leg=fieldTourNext(tour);
    if(leg<0||tour.results[leg].attempts>=fieldTourAttemptLimit||!fieldTourReadiness(profile,tour.route[leg])?.ready)return null;
    const state=startOperation(profile,tour.route[leg]);
    if(!state)return null;
    state.fieldTour={route:[...tour.route],leg};
    return state;
  }
  function validFieldTourState(state) {
    if(state.fieldTour===undefined)return true;
    const t=state.snapshot?.fieldTour,m=state.fieldTour;
    if(!t||!validFieldTour(state.snapshot)||!exactKeys(m,['route','leg'])||!state.tactical||
       state.practice||state.workshop!==undefined||state.academy!==undefined||state.gauntlet!==undefined||
       state.directive!==undefined||state.patrol!==undefined||!Number.isInteger(m.leg)||m.leg!==fieldTourNext(t)||
       JSON.stringify(m.route)!==JSON.stringify(t.route)||t.route[m.leg]!==state.episode||
       t.results[m.leg].attempts>=fieldTourAttemptLimit||!fieldTourReadiness(state.snapshot,state.episode)?.ready||
       !Array.isArray(state.units))return false;
    return sameTeam(state.units.filter(u=>u.side==='ally'&&!u.civilian).map(u=>u.id),gauntletTeam(state.snapshot));
  }
  function recordFieldTour(profile,state,run) {
    if(!state.fieldTour)return;
    const t=profile.fieldTour,leg=state.fieldTour.leg;
    // A normal settlement remains valid if optional journal recording failed.
    if(!positive(run.journalSequence)){state.fieldTourResult='unrecorded';return;}
    t.results[leg]={attempts:t.results[leg].attempts+1,last:tourOutcome(run)};
    state.fieldTourResult=run.won?(fieldTourNext(t)<0?'completed':'advanced'):'retry';
  }

  // Optional linked Field Command exercises. A leg is still a normal Field Operation
  // but only a marked gauntlet deployment can advance the registered route.
  const gauntlets = {
    supplyline: {title:'Supplyline Traverse', budget:6, recovery:5, credits:70, style:25,
      legs:[{operation:'field-supply-standard',directive:''},{operation:'field-sweep-standard',directive:'reinforced'},{operation:'field-relay-standard',directive:''}]},
    crossline: {title:'Relay Crossing', requires:'supplyline', budget:5, recovery:4, credits:110, style:40,
      legs:[{operation:'field-relay-veteran',directive:'surge'},{operation:'field-crossing-veteran',directive:'reinforced'},{operation:'field-cache-veteran',directive:''}]},
    glassline: {title:'Glassline Vanguard', requires:'crossline', campaign:'glasslineexit', budget:4, recovery:3, credits:160, style:60,
      legs:[{operation:'field-sweep-commander',directive:'reinforced'},{operation:'field-cache-commander',directive:'surge'},{operation:'field-crossing-commander',directive:'sealed'}]}
  };
  const gauntletRecord = (profile,id) => profile.gauntletRecords?.[id];
  function gauntletUnlocked(profile,id) {
    if(!Object.hasOwn(gauntlets,id))return false;
    const route=gauntlets[id];
    return (!route.requires||gauntletRecord(profile,route.requires)?.clears>0) &&
      (!route.campaign||episodeClears(profile,route.campaign)>0) &&
      route.legs.every(leg=>operationUnlocked(profile,leg.operation)&&Boolean(profile.records?.[leg.operation]));
  }
  const gauntletTeam = profile => roster(profile).filter(unit=>profile.units[unit.id].deployed).map(unit=>unit.id);
  const sameTeam = (a,b) => Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&new Set(a).size===a.length&&new Set(b).size===b.length&&a.every(id=>b.includes(id));
  const nonnegative = value=>Number.isSafeInteger(value)&&value>=0;
  const positive = value=>Number.isSafeInteger(value)&&value>0;
  function validGauntletRun(profile,run) {
    if(!layoutObject(run)||!gauntletUnlocked(profile,run.id)||!Array.isArray(run.team)||
      run.team.length!==deploymentLimit||new Set(run.team).size!==run.team.length||
      !run.team.every(id=>typeof id==='string'&&roster(profile).some(unit=>unit.id===id))||
      !Array.isArray(run.legs)||run.legs.length>=gauntlets[run.id].legs.length)return false;
    const route=gauntlets[run.id];
    return run.legs.every((leg,i)=>layoutObject(leg)&&leg.operation===route.legs[i].operation&&
      positive(leg.rounds)&&nonnegative(leg.supplies)&&(!route.legs[i].directive||route.legs[i].directive!=='sealed'||leg.supplies===0)&&
      layoutObject(leg.injuries)&&sameTeam(Object.keys(leg.injuries),run.team)&&Object.values(leg.injuries).every(h=>layoutObject(h)&&positive(h.hp)&&positive(h.maxHP)&&h.hp<=h.maxHP)) &&
      run.legs.reduce((sum,leg)=>sum+leg.supplies,0)<=route.budget;
  }
  function validGauntlets(profile) {
    const records=profile.gauntletRecords;
    if(records!==undefined&&(!layoutObject(records)||!Object.entries(records).every(([id,record])=>
      Object.hasOwn(gauntlets,id)&&layoutObject(record)&&gauntletUnlocked(profile,id)&&positive(record.clears)&&
      positive(record.rounds)&&record.rounds>=gauntlets[id].legs.length&&nonnegative(record.supplies)&&record.supplies<=gauntlets[id].budget)))return false;
    const owned=profile.cosmeticsOwned??[];
    if(!Array.isArray(owned)||owned.filter(id=>id==='gauntletcoat').length>1||
       owned.includes('gauntletcoat')!==Object.keys(gauntlets).every(id=>gauntletRecord(profile,id)?.clears>0))return false;
    if(!owned.includes('gauntletcoat')&&!Object.values(profile.units??{}).every(unit=>!Object.values(unit.cosmetics??{}).includes('gauntletcoat')&&Object.values(unit.looks??{}).every(look=>!Object.values(look??{}).includes('gauntletcoat'))))return false;
    return profile.gauntletRun===undefined||validGauntletRun(profile,profile.gauntletRun);
  }
  function gauntletReady(profile) {
    const team=gauntletTeam(profile);
    return team.length===deploymentLimit&&team.every(id=>!expeditionAway(profile,id)&&profile.units[id].items.length<=capacity(profile,id));
  }
  function beginGauntlet(profile,id) {
    if(profile.gauntletRun||!validGauntlets(profile)||!gauntletUnlocked(profile,id)||!gauntletReady(profile))return false;
    profile.gauntletRun={id,team:gauntletTeam(profile),legs:[]};
    return true;
  }
  function abandonGauntlet(profile) {
    if(!profile.gauntletRun)return false;
    delete profile.gauntletRun;return true;
  }
  function gauntletRemaining(profile) {
    const run=profile.gauntletRun;
    return run?gauntlets[run.id].budget-run.legs.reduce((n,leg)=>n+leg.supplies,0):0;
  }
  function gauntletBudget(state) {
    return state.gauntlet?gauntletRemaining(state.snapshot)-state.suppliesUsed:undefined;
  }
  function gauntletSupplyBlocked(state) {return state.gauntlet!==undefined&&gauntletBudget(state)<=0;}
  function startGauntletLeg(profile) {
    const run=profile.gauntletRun;
    if(!run||!validGauntlets(profile)||!gauntletReady(profile)||!sameTeam(run.team,gauntletTeam(profile)))return null;
    const route=gauntlets[run.id],index=run.legs.length,leg=route.legs[index];
    const state=startOperation(profile,leg.operation,undefined,leg.directive);
    if(!state)return null;
    // Existing fixed tours have a shared injury/supply budget tuned to classic AI.
    delete state.enemyAI;
    state.gauntlet={id:run.id,leg:index};
    const injuries=run.legs.at(-1)?.injuries;
    if(injuries)for(const unit of state.units.filter(u=>u.side==='ally'&&!u.civilian)){
      const previous=injuries[unit.id],deficit=Math.max(0,previous.maxHP-previous.hp-route.recovery);
      unit.hp=Math.max(1,unit.maxHP-deficit);
    }
    addLog(state,route.title+' · Leg '+(index+1)+'/3 · '+gauntletBudget(state)+' shared consumable uses left.');
    return state;
  }
  function validGauntletState(state) {
    if(state.gauntlet===undefined)return true;
    const run=state.snapshot?.gauntletRun,marker=state.gauntlet;
    if(!layoutObject(marker)||!run||!validGauntlets(state.snapshot)||state.practice||!state.tactical||
      !gauntletReady(state.snapshot)||!sameTeam(run.team,gauntletTeam(state.snapshot))||
      marker.id!==run.id||marker.leg!==run.legs.length||!Array.isArray(state.units))return false;
    const leg=gauntlets[run.id].legs[marker.leg];
    const team=state.units.filter(u=>u.side==='ally'&&!u.civilian);
    return leg.operation===state.episode&&(state.directive??'')===leg.directive&&
      sameTeam(team.map(u=>u.id),run.team)&&team.every(u=>!u.extracted&&positive(u.maxHP)&&nonnegative(u.hp)&&u.hp<=u.maxHP)&&
      nonnegative(state.suppliesUsed)&&gauntletBudget(state)>=0;
  }
  function resolveGauntlet(profile,state) {
    if(!state.gauntlet)return;
    const run=profile.gauntletRun,route=gauntlets[run.id],leg=state.gauntlet.leg;
    const team=state.units.filter(u=>u.side==='ally'&&!u.civilian);
    const result={id:run.id,leg,status:'failed',credits:0,style:0};
    if(state.phase==='victory'&&team.every(u=>u.hp>0)){
      run.legs.push({operation:state.episode,rounds:state.round,supplies:state.suppliesUsed,
        injuries:Object.fromEntries(team.map(u=>[u.id,{hp:u.hp,maxHP:u.maxHP}]))});
      if(run.legs.length===route.legs.length){
        result.status='completed';
        const rounds=run.legs.reduce((n,l)=>n+l.rounds,0),supplies=run.legs.reduce((n,l)=>n+l.supplies,0),prior=gauntletRecord(profile,run.id);
        profile.gauntletRecords??={};
        const best=!prior||supplies<prior.supplies||supplies===prior.supplies&&rounds<prior.rounds;
        profile.gauntletRecords[run.id]={clears:(prior?.clears??0)+1,rounds:best?rounds:prior.rounds,supplies:best?supplies:prior.supplies};
        if(!prior){result.credits=route.credits;result.style=route.style;
          profile.credits+=result.credits;profile.styleTokens+=result.style;
          state.creditReward+=result.credits;state.styleReward+=result.style;
        }
        if(Object.keys(gauntlets).every(id=>gauntletRecord(profile,id)?.clears>0)&&!profile.cosmeticsOwned.includes('gauntletcoat')){
          profile.cosmeticsOwned.push('gauntletcoat');result.cosmetic='gauntletcoat';
        }
        delete profile.gauntletRun;
      }else result.status='advanced';
    }else delete profile.gauntletRun;
    state.gauntletResult=result;
  }
  function validGauntletArchive(profile,run,id) {
    const result=run.gauntlet;
    if(result===undefined)return true;
    if(!layoutObject(result)||!Object.hasOwn(gauntlets,result.id)||!gauntletUnlocked(profile,result.id))return false;
    const route=gauntlets[result.id],leg=route.legs[result.leg];
    if(!Number.isInteger(result.leg)||!leg||leg.operation!==id||leg.directive!==(run.directive??'')||
      !['advanced','completed','failed'].includes(result.status)||run.summary.deployed!==deploymentLimit||
      !sameTeam(run.squad.map(u=>u.id),[...new Set(run.squad.map(u=>u.id))])||run.squad.length!==deploymentLimit||
      run.summary.suppliesUsed>route.budget)return false;
    const survived=run.won&&run.summary.standing===deploymentLimit;
    if(result.status==='advanced'&&(!survived||result.leg===route.legs.length-1)||result.status==='completed'&&(!survived||result.leg!==route.legs.length-1||!gauntletRecord(profile,result.id))||result.status==='failed'&&survived)return false;
    const reward=result.credits===route.credits&&result.style===route.style;
    if(!(result.credits===0&&result.style===0||result.status==='completed'&&reward&&run.credits>=result.credits&&run.styleTokens>=result.style))return false;
    return result.cosmetic===undefined||result.status==='completed'&&result.cosmetic==='gauntletcoat'&&profile.cosmeticsOwned?.includes('gauntletcoat');
  }

  const challengeUnlocked = profile => episodeClears(profile, 'siege') > 0;

  function startChallenge(profile, formation, difficulty = 'agent') {
    return challengeUnlocked(profile) ? createBattle(profile, relayChallenge.id, undefined, formation, difficulty) : null;
  }

  function startTraining(profile, drill, recruitId, branch) {
    const recruit = roster(profile).find(unit => unit.id === recruitId);
    if (!Object.hasOwn(drills, drill) || !recruit || expeditionAway(profile, recruitId)) return null;
    if (branch && !recruit.branches.includes(branch)) return null;
    return createBattle(profile, 'training', { drill, recruitId, branch });
  }

  function deploymentPositions(profile, mission, formation) {
    const vacancies = recruits.filter(unit => !profile.units[unit.id].deployed);
    const defaults = roster(profile).filter(unit => profile.units[unit.id].deployed).map(unit => {
      const slot = recruits.includes(unit) ? unit : vacancies.shift();
      if (!slot) return null;
      const { x, y } = mission.deploy?.[slot.id] ?? slot;
      return { ...unit, x, y };
    }).filter(Boolean);
    if (!Array.isArray(formation) || formation.length !== defaults.length ||
        new Set(formation).size !== defaults.length || !formation.every(id => defaults.some(unit => unit.id === id))) return defaults;
    return defaults.map(({ x, y }, index) => ({
      ...defaults.find(unit => unit.id === formation[index]), x, y
    }));
  }

  function compareInitiative(a, b) {
    return stats(b).speed - stats(a).speed || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  }

  function openingInitiative(profile, mission) {
    return [
      ...deploymentPositions(profile, mission).map(unit => combatant(unit, profile.units[unit.id], 'ally', 0)),
      ...mission.enemies.map(unit => combatant(unit, { branch: unit.branch }, 'enemy', 0))
    ].sort(compareInitiative).map(unit => ({ id: unit.id, name: unit.name, speed: stats(unit).speed }));
  }

  const campFacilities = {
    clinic: { label: 'Field Clinic', icon: '✚', cost: 50, upgrade: 90, detail: 'Squad starts missions with +2 HP per level.' },
    workshop: { label: 'Workshop', icon: '⚙', cost: 45, upgrade: 80, detail: 'Fabricate supplies. Level 2 unlocks engineering kits and armor/module refinement.' },
    command: { label: 'Command Post', icon: '⌁', cost: 60, upgrade: 100, detail: 'Earn 8 extra Credits per level on each mission clear. After the opening rescue, gain one tactical order and one Reserve Activation per level per deployment.' }
  };
  const campRecipes = {
    medical: { label: 'Medical kit', level: 1, stock: ['Medkit', 'Dressing'] },
    engineering: { label: 'Engineering kit', level: 2, stock: ['Relay Patch', 'Smoke Canister'] }
  };
  const rooms = { quarters: 'Personal quarters', lounge: 'Squad lounge' };
  const roomDecor = {
    bed: { label: 'Bunk', icon: '▰', color: '#9f87b8' },
    rug: { label: 'Rug', icon: '▧', color: '#b66658' },
    table: { label: 'Table', icon: '▤', color: '#aa804f' },
    chair: { label: 'Chair', icon: '⌑', color: '#bd946c' },
    plant: { label: 'Planter', icon: '♧', color: '#85ac93' },
    lamp: { label: 'Work lamp', icon: '◉', color: '#d9af69' },
    shelf: { label: 'Bookcase', icon: '▥', color: '#aa7e62' },
    banner: { label: 'Squad banner', icon: '⚑', color: '#b189d1' }
  };
  const campPlots = 6;
  const roomPlots = 12;
  const campLevel = (profile, id) => profile.camp?.facilities?.[id]?.level ?? 0;
  const validPlot = (plot, size) => Number.isInteger(plot) && plot >= 0 && plot < size;
  const layoutObject = value => value && typeof value === 'object' && !Array.isArray(value);

  function validCamp(camp) {
    if (!layoutObject(camp) || !layoutObject(camp.facilities)) return false;
    const buildings = Object.entries(camp.facilities);
    const plots = buildings.map(([, building]) => building?.plot);
    if (new Set(plots).size !== plots.length ||
        !buildings.every(([id, building]) => Object.hasOwn(campFacilities, id) &&
          validPlot(building?.plot, campPlots) && [1, 2].includes(building.level))) return false;
    const job = camp.job;
    return job === undefined || (typeof job?.recipe === 'string' && Object.hasOwn(campRecipes, job.recipe) &&
      (camp.facilities.workshop?.level ?? 0) >= campRecipes[job.recipe].level && [0, 1].includes(job.remaining));
  }

  function validRooms(layout) {
    return layoutObject(layout) && Object.entries(layout).every(([room, plots]) => Object.hasOwn(rooms, room) &&
      layoutObject(plots) && Object.entries(plots).every(([index, item]) =>
        String(Number(index)) === index && validPlot(Number(index), roomPlots) &&
        typeof item === 'string' && Object.hasOwn(roomDecor, item)));
  }

  function placeFacility(profile, id, plot) {
    if (!Object.hasOwn(campFacilities, id) || !validPlot(plot, campPlots)) return false;
    const facilities = profile.camp?.facilities ?? {};
    if (Object.entries(facilities).some(([other, building]) => other !== id && building.plot === plot)) return false;
    const level = campLevel(profile, id);
    const cost = level ? 0 : campFacilities[id].cost;
    if (profile.credits < cost) return false;
    profile.camp ??= { facilities: {} };
    profile.camp.facilities[id] = { plot, level: level || 1 };
    profile.credits -= cost;
    return true;
  }

  function upgradeFacility(profile, id) {
    const facility = campFacilities[id];
    if (!Object.hasOwn(campFacilities, id) || campLevel(profile, id) !== 1 || profile.credits < facility.upgrade) return false;
    profile.camp.facilities[id].level++;
    profile.credits -= facility.upgrade;
    return true;
  }

  function queueCampJob(profile, recipe) {
    if (!Object.hasOwn(campRecipes, recipe) || profile.camp?.job ||
        campLevel(profile, 'workshop') < campRecipes[recipe].level) return false;
    profile.camp.job = { recipe, remaining: 1 };
    return true;
  }

  function claimCampJob(profile) {
    const job = profile.camp?.job;
    if (!job || job.remaining !== 0) return null;
    const stock = [...campRecipes[job.recipe].stock];
    profile.stock.push(...stock);
    delete profile.camp.job;
    return stock;
  }

  function decorateRoom(profile, room, plot, item) {
    if (!Object.hasOwn(rooms, room) || !validPlot(plot, roomPlots) || (item !== '' && !Object.hasOwn(roomDecor, item))) return false;
    profile.rooms ??= {};
    profile.rooms[room] ??= {};
    if (item) profile.rooms[room][plot] = item;
    else delete profile.rooms[room][plot];
    return true;
  }

  // A campaign-owned Command Post supplies a finite, non-replenishing allowance.
  // Orders spend the active recruit's normal action; no bonus attack or supply is granted.
  const tacticalOrders = {
    advance: { title:'Coordinated Advance', detail:'After moving, spend the action to move up to two additional tiles.', self:true },
    brace: { title:'Brace Order', detail:'Give a recruit Guard and restore their counter, within 0–2 tiles and line of sight.' },
    aid: { title:'Emergency Aid', detail:'Restore up to 5 HP and remove Root and Stun from an ally or civilian within 0–2 tiles and line of sight.' }
  };
  function orderCapacity(profile, episode, practice = false) {
    return !practice && (Object.hasOwn(episodes,episode) || Object.hasOwn(operations,episode)) &&
      episodeClears(profile,'rescue') > 0 ? Math.min(2,Math.max(0,campLevel(profile,'command'))) : 0;
  }
  function ordersRemaining(state) {
    return state.tactical ? Math.max(0,state.tactical.capacity-state.tactical.used.length) : 0;
  }
  function orderBlock(state, id, target) {
    if (!Object.hasOwn(tacticalOrders,id)) return 'Unknown tactical order.';
    const actor = active(state);
    if (state.phase !== 'battle' || !actor || actor.side !== 'ally' || actor.civilian || actor.hp <= 0 ||
        actor.extracted || actor.status.stun || state.turn.acted) return 'Action unavailable this activation.';
    if (state.practice || (!honorEligible(state.episode)&&!academyAllows(state,'orders',id)) || !ordersRemaining(state)) return 'No tactical orders remain.';
    if (state.tactical.used.some(order=>order.round===state.round)) return 'One tactical order per round.';
    if (id==='advance') {
      if (target !== actor || !state.turn.moved || actor.status.root) return 'Move first; Root prevents the additional movement.';
      if (!reachable({...state,turn:{...state.turn,advanceLimit:2}},actor).length) return 'No open route within two tiles.';
      return '';
    }
    if (!target || !state.units.includes(target) || target.side !== 'ally' || target.hp <= 0 || target.extracted)
      return 'Choose a living ally on the field.';
    if (!inRange(actor,target,[0,2],state)) return 'Choose an ally within two tiles and clear line of sight.';
    if (id==='brace') {
      if (target.civilian) return 'Brace Order requires a combat recruit.';
      if (target.guard && target.counter) return 'That recruit already has Guard and a ready counter.';
    } else if (target.hp >= target.maxHP && !target.status.root && !target.status.stun) {
      return 'No HP, Root or Stun to restore.';
    }
    return '';
  }
  function issueOrder(state,id,target) {
    const actor=active(state);
    if (orderBlock(state,id,target)) return false;
    state.turn.acted=true;
    state.tactical.used.push({id,round:state.round,actor:actor.id,target:target.id});
    trackCombat(state,actor,'orders');
    if (id==='advance') {
      state.turn.moved=false;
      state.turn.reposition=true;
      state.turn.advanceLimit=2;
      addLog(state,actor.name+' receives Coordinated Advance: up to two more tiles.');
    } else if (id==='brace') {
      target.guard=true;
      target.counter=true;
      addLog(state,actor.name+' orders '+target.name+' to brace: Guard and a ready counter.');
      state.onAid?.(actor,target,{name:tacticalOrders[id].title,aidLabel:'GUARD · COUNTER READY'});
    } else {
      const healing=Math.min(5,target.maxHP-target.hp);
      const cleared=[target.status.root?'ROOT':'',target.status.stun?'STUN':''].filter(Boolean);
      target.hp+=healing;
      trackCombat(state,actor,'healing',healing);
      delete target.status.root;
      delete target.status.stun;
      addLog(state,actor.name+' sends emergency aid to '+target.name+': '+healing+' HP'+(cleared.length?', clears '+cleared.join(' and '):'')+'.');
      state.onAid?.(actor,target,{name:tacticalOrders[id].title,healing,heal:true,aidLabel:cleared.length?'CLEARS '+cleared.join(' / '):'AID'});
    }
    if(state.academy&&id!=='advance')academyEnd(state);
    return true;
  }
  // Bond maneuvers are optional combat actions, independent of Command Post orders and consumables.
  const linkManeuvers = {
    assault:{title:'Linked Assault',detail:'Basic attack followed by a bonded partner’s half-damage strike if both units survive the opening exchange.'},
    exchange:{title:'Cover Exchange',detail:'Swap tiles with an adjacent bonded recruit. Spends your movement and action.'}
  };
  const linkOutcomes={ 'primary-miss':'Opening attack missed', 'target-down':'Target defeated by opening attack',
    'initiator-down':'Initiator fell to retaliation', 'followup-miss':'Follow-up missed', 'followup-hit':'Follow-up hit', exchanged:'Positions exchanged' };
  function linkCapacity(profile,episode,ids,practice=false) {
    if(practice||!honorEligible(episode)||episodeClears(profile,'rescue')<1)return 0;
    const team=[...new Set(ids)].filter(id=>Object.hasOwn(profile.units,id));
    let pairs=0;
    for(let i=0;i<team.length;i++)for(let j=i+1;j<team.length;j++)
      if(bondCount(profile,team[i],team[j])===bondClearTarget)pairs++;
    return Math.min(2,pairs);
  }
  function linksRemaining(state) {
    return state.links?Math.max(0,state.links.capacity-state.links.used.length):0;
  }
  function linkBlock(state,id,partner,target) {
    const actor=active(state);
    if(!Object.hasOwn(linkManeuvers,id))return 'Unknown maneuver.';
    if(state.phase!=='battle'||!actor||actor.side!=='ally'||actor.civilian||actor.hp<=0||actor.extracted||
        actor.status.stun||state.turn.acted)return 'Action unavailable this activation.';
    if(state.academy&&!academyAllows(state,'links',id))return 'Complete the preceding training stage first.';
    if(!linksRemaining(state))return 'No squad links remain.';
    if(state.links.used.some(use=>use.round===state.round))return 'A squad link was used this round.';
    if(!partner||!state.units.includes(partner)||partner===actor||partner.side!=='ally'||partner.civilian||
        partner.hp<=0||partner.extracted||partner.status.stun)return 'Choose a living, unstunned combat partner.';
    if(bondCount(state.snapshot,actor.id,partner.id)!==bondClearTarget)return 'This pair has not unlocked its bond.';
    if(state.links.used.some(use=>bondKey(use.actor,use.partner)===bondKey(actor.id,partner.id)))return 'This pair has used its link this deployment.';
    if(!partner.counter)return 'Partner counter already spent.';
    if(id==='exchange'){
      if(state.turn.moved||actor.status.root||partner.status.root)return 'Both recruits must be unrooted; your movement must be ready.';
      if(!adjacent(actor,partner)||[actor,partner].some(u=>blocked(u.x,u.y,state.episode,state)||tile(u.x,u.y,state.episode)==='~'))
        return 'Choose an adjacent partner on safe, walkable ground.';
    }else{
      if(!target||!state.units.includes(target)||target.side!=='enemy')return 'Choose a hostile on the field.';
      const reason=attackBlock(state,target);
      if(reason)return reason;
      if(!inRange(actor,partner,[1,3],state))return 'Partner must be within three tiles and clear line of sight.';
      if(!inRange(partner,target,stats(partner).range,state))return 'Target is outside partner’s basic attack range or line of sight.';
    }
    return '';
  }
  function linkPartners(state,id,target) {
    return live(state).filter(partner=>!linkBlock(state,id,partner,target));
  }
  function spendLink(state,id,actor,partner,target) {
    const entry={id,round:state.round,actor:actor.id,partner:partner.id,...(target?{target:target.id}:{})};
    state.links.used.push(entry);
    trackCombat(state,actor,'links');
    partner.counter=false;
    return entry;
  }
  function linkForecast(state,partner,target) {
    const shot=forecast(partner,target,null,state);
    return {hit:shot.hit,damage:Math.ceil(shot.damage/2)};
  }
  function linkAssault(state,target,partner,rng=Math.random) {
    if(linkBlock(state,'assault',partner,target))return false;
    return attack(state,target,'',rng,partner);
  }
  function linkExchange(state,partner) {
    if(linkBlock(state,'exchange',partner))return false;
    const actor=active(state),first={x:actor.x,y:actor.y},second={x:partner.x,y:partner.y};
    const entry=spendLink(state,'exchange',actor,partner);
    entry.outcome='exchanged';
    state.turn.acted=true;state.turn.moved=true;state.turn.reposition=false;
    dispatchEntry(state,actor,[first,second]);dispatchEntry(state,partner,[second,first]);
    state.onMove?.(actor,[first,second]);state.onMove?.(partner,[second,first]);
    Object.assign(actor,second);Object.assign(partner,first);
    addLog(state,actor.name+' and '+partner.name+' exchange cover positions.');
    if(state.academy)academyEnd(state);
    return true;
  }
  function validLinkEvents(profile,ids,round,events,capacity,targets) {
    return Array.isArray(events)&&events.length<=capacity&&
      events.every(e=>layoutObject(e)&&typeof e.id==='string'&&Object.hasOwn(linkManeuvers,e.id)&&
        Number.isSafeInteger(e.round)&&e.round>=1&&e.round<=round&&
        typeof e.actor==='string'&&typeof e.partner==='string'&&e.actor!==e.partner&&ids.includes(e.actor)&&ids.includes(e.partner)&&
        bondCount(profile,e.actor,e.partner)===bondClearTarget&&
        (e.id==='exchange'?e.outcome==='exchanged'&&Object.keys(e).length===5:
          typeof e.target==='string'&&targets.includes(e.target)&&typeof e.outcome==='string'&&Object.hasOwn(linkOutcomes,e.outcome)&&
          e.outcome!=='exchanged'&&Object.keys(e).length===6))&&
      new Set(events.map(e=>e.round)).size===events.length&&
      new Set(events.map(e=>bondKey(e.actor,e.partner))).size===events.length;
  }
  function validLinkState(state) {
    if(state.links===undefined)return true; // Earlier checkpoints retain their original rules.
    if(!layoutObject(state.links)||!state.snapshot?.units||!Array.isArray(state.units)||state.practice||!honorEligible(state.episode)||
      !Number.isSafeInteger(state.round)||state.round<1)return false;
    const ids=state.units.filter(u=>u.side==='ally'&&!u.civilian).map(u=>u.id);
    if(ids.length!==new Set(ids).size||!ids.every(id=>state.snapshot.units[id]?.deployed)||
        Object.keys(state.links).length!==2)return false;
    const capacity=linkCapacity(state.snapshot,state.episode,ids);
    return state.links.capacity===capacity&&validLinkEvents(state.snapshot,ids,state.round,state.links.used,capacity,
      state.units.filter(u=>u.side==='enemy').map(u=>u.id));
  }
  function validLinkArchive(profile,run,id) {
    if(!layoutObject(run)||!layoutObject(run.summary)||!Array.isArray(run.squad))return false;
    if(run.links===undefined)return run.summary.linksUsed===undefined;
    if(!honorEligible(id)||!Array.isArray(run.links)||run.summary.linksUsed!==run.links.length||
        run.summary.deployed!==run.squad.length||!Number.isSafeInteger(run.summary.rounds)||run.summary.rounds<1)return false;
    const ids=run.squad.map(u=>u.id),mission=run.directive?directiveMission(id,run.directive):difficultyMission(id,run.difficulty??'agent');
    if(!mission||new Set(ids).size!==ids.length)return false;
    const targets=mission.enemies.map(u=>u.id);
    if(mission.escalation)targets.push(...escalationPlan(id,run.difficulty).waves.flatMap(w=>w.units.map(u=>u.id)));
    for(let i=0;i<(mission.reinforcements?.[run.difficulty]?.count??0);i++)targets.push('yard-reinforcement-'+i);
    return validLinkEvents(profile,ids,run.summary.rounds,run.links,linkCapacity(profile,id,ids),targets);
  }

  // Reserve Activation changes timing, never the number of activations in a round.
  // A recruit must commit before moving or acting; the current activation has
  // already opened, so its counter/guard/overwatch are not restored by reserving.
  const reserveCapacity = (profile, episode, practice=false) => orderCapacity(profile,episode,practice);
  const reservesRemaining = state => state.reserve ? Math.max(0,state.reserve.capacity-state.reserve.used.length) : 0;
  function reserveBlock(state, after) {
    const actor=active(state);
    if(state.phase!=='battle'||!actor||actor.side!=='ally'||actor.civilian||actor.hp<=0||actor.extracted||actor.status.stun||
        !Number.isSafeInteger(actor.activations)||actor.activations<1||
        state.turn?.moved!==false||state.turn?.acted!==false||state.turn?.reposition!==false)
      return 'Reserve before moving or acting, with a living, unstunned combat recruit.';
    if(state.practice||(!honorEligible(state.episode)&&!academyAllows(state,'reserves'))||!reservesRemaining(state))return 'No Reserve Activations remain.';
    if(state.reserve.used.some(entry=>entry.round===state.round))return 'A Reserve Activation was used this round.';
    if(!after||!state.units.includes(after)||after===actor||after.civilian||after.hp<=0||after.extracted||after.status.stun||
        state.order.indexOf(after.id)<=state.index)
      return 'Choose a living, unstunned combatant later in this round.';
    return '';
  }
  function reserveTargets(state) {
    return state.order.slice(state.index+1).map(id=>state.units.find(u=>u.id===id)).filter(target=>!reserveBlock(state,target));
  }
  function reserveActivation(state, after) {
    if(reserveBlock(state,after))return false;
    const actor=active(state);
    state.reserve.used.push({round:state.round,actor:actor.id,after:after.id});
    trackCombat(state,actor,'reserves');
    state.order.splice(state.index,1);
    state.order.splice(state.order.indexOf(after.id)+1,0,actor.id);
    // Undo only the increment from beginTurn: the deferred recruit has not
    // activated yet. No finishTurn call, counter refresh, hazard or status tick.
    actor.activations--;
    addLog(state,actor.name+' reserves their activation until after '+after.name+'.');
    beginTurn(state);
    return true;
  }
  function validReserveEvents(entries,capacity,round,actors,targets) {
    return Array.isArray(entries)&&entries.length<=capacity&&entries.every((e,i)=>
      layoutObject(e)&&Object.keys(e).length===3&&Number.isSafeInteger(e.round)&&e.round>=1&&e.round<=round&&
      (!i||entries[i-1].round<e.round)&&typeof e.actor==='string'&&actors.includes(e.actor)&&
      typeof e.after==='string'&&targets.includes(e.after)&&e.actor!==e.after);
  }
  function validReserveState(state) {
    if(state.reserve===undefined)return true; // Existing checkpoints retain their original rules.
    const r=state.reserve;
    if(!layoutObject(r)||Object.keys(r).length!==2||!state.snapshot?.units||!Array.isArray(state.units)||
        !Array.isArray(state.order)||!Number.isSafeInteger(state.round)||state.round<1||state.practice||!honorEligible(state.episode))
      return false;
    const actors=state.units.filter(u=>u.side==='ally'&&!u.civilian).map(u=>u.id);
    const targets=state.units.filter(u=>!u.civilian).map(u=>u.id);
    if(new Set(actors).size!==actors.length||!actors.every(id=>state.snapshot.units[id]?.deployed)||
        r.capacity!==reserveCapacity(state.snapshot,state.episode)||
        !validReserveEvents(r.used,r.capacity,state.round,actors,targets))return false;
    return validReserveQueue(state,r.used);
  }
  function validReserveQueue(state,events){
    const current=events.find(e=>e.round===state.round);
    if(!current)return true;
    // Reconstruct initiative from the saved round-start speeds. Only the
    // selected recruit may be shifted; dead/extracted units remain in the queue.
    const speeds=state.initiative;
    if(!layoutObject(speeds)||!Object.values(speeds).every(Number.isFinite))return false;
    const original=Object.keys(speeds).map(id=>state.units.find(u=>u.id===id));
    if(original.some(u=>!u)||original.length!==state.order.length)return false;
    const expected=original.sort((a,b)=>speeds[b.id]-speeds[a.id]||a.name.localeCompare(b.name)||a.id.localeCompare(b.id)).map(u=>u.id);
    const initial=expected.indexOf(current.actor),after=expected.indexOf(current.after);
    if(initial<0||after<=initial)return false;
    expected.splice(initial,1);expected.splice(expected.indexOf(current.after)+1,0,current.actor);
    return expected.every((id,i)=>id===state.order[i])&&Number.isSafeInteger(state.index)&&
      state.index>=initial&&(state.phase==='battle'?state.index<state.order.length:state.index<=state.order.length);
  }
  function reserveArchiveTargets(id,difficulty,directive) {
    const mission=directive?directiveMission(id,directive):difficultyMission(id,difficulty);
    if(!mission)return {};
    const names=Object.fromEntries(mission.enemies.map(u=>[u.id,u.name]));
    if(mission.escalation)for(const u of escalationPlan(id,difficulty).waves.flatMap(w=>w.units))names[u.id]=u.name;
    for(let i=0;i<(mission.reinforcements?.[difficulty]?.count??0);i++)
      names['yard-reinforcement-'+i]=i===0?'Yard Runner':'Backup Gunner';
    return names;
  }
  function validReserveArchive(profile,run,id) {
    if(!layoutObject(run)||!layoutObject(run.summary)||!Array.isArray(run.squad))return false;
    if(run.reserves===undefined)return run.summary.reservesUsed===undefined;
    if(!honorEligible(id)||!Array.isArray(run.reserves)||run.summary.reservesUsed!==run.reserves.length||
        run.summary.deployed!==run.squad.length||!Number.isSafeInteger(run.summary.rounds)||run.summary.rounds<1)return false;
    const actors=run.squad.map(u=>u.id);
    return new Set(actors).size===actors.length&&validReserveEvents(run.reserves,reserveCapacity(profile,id),
      run.summary.rounds,actors,[...actors,...Object.keys(reserveArchiveTargets(id,run.difficulty??'agent',run.directive))]);
  }

  function validTacticalState(state) {
    if(state.episode==='workshop'||state.workshop!==undefined||state.academy!==undefined)return false;
    if(!validEscalationState(state)||!validEncounterState(state)||!validDirectiveState(state)||!validGlasslineState(state)||!validGauntletState(state)||!validFieldTourState(state)||!validLinkState(state)||!validReserveState(state)||!validCombatState(state))return false;
    const data=state.tactical;
    if (data===undefined) return state.turn?.advanceLimit===undefined; // Pre-0.40 checkpoint.
    if (!layoutObject(data) || !state.snapshot || !state.turn || !Array.isArray(state.units) ||
        !Array.isArray(state.order) || !Number.isSafeInteger(state.round) || state.round<1 ||
        state.practice || state.episode===relayChallenge.id ||
        !(Object.hasOwn(episodes,state.episode)||Object.hasOwn(operations,state.episode)) ||
        data.capacity!==orderCapacity(state.snapshot,state.episode) || !Array.isArray(data.used) ||
        data.used.length>data.capacity || new Set(data.used.map(entry=>entry?.round)).size!==data.used.length ||
        !data.used.every(entry=>layoutObject(entry) && Object.hasOwn(tacticalOrders,entry.id) &&
          Number.isSafeInteger(entry.round) && entry.round>=1 && entry.round<=state.round &&
          state.units.some(u=>u.id===entry.actor&&u.side==='ally'&&!u.civilian) &&
          state.units.some(u=>u.id===entry.target&&u.side==='ally'&&(entry.id==='aid'||!u.civilian)) &&
          (entry.id!=='advance'||entry.actor===entry.target))) return false;
    if (state.turn.advanceLimit===undefined) return true;
    const last=data.used.at(-1);
    return state.turn.advanceLimit===2 && state.turn.acted===true && state.turn.reposition===true &&
      last?.id==='advance' && last.round===state.round && last.actor===active(state)?.id;
  }

  // Independent commendations record new victories, not past archive entries.
  const missionHonors = {
    squad: { title:'Everyone Home', detail:'Deploy four recruits; all survive and, for crew rescue or boarding, extract everyone.' },
    discipline: { title:'Field Discipline', detail:'Win without consuming field supplies or issuing tactical orders.' },
    elite: { title:'Elite Service', detail:'Win on Veteran or Commander difficulty.' }
  };
  function honorEligible(id) { return Object.hasOwn(episodes,id)||Object.hasOwn(operations,id); }
  function honorsFor(profile,id) { return profile.honors?.[id] ?? []; }
  function honorCount(profile) { return Object.values(profile.honors??{}).reduce((n,list)=>n+list.length,0); }
  function validHonors(profile) {
    const honors=profile.honors;
    if (honors!==undefined && (!layoutObject(honors) || !Object.entries(honors).every(([id,list])=>
        honorEligible(id) && (Object.hasOwn(operations,id)?Boolean(profile.records?.[id]):episodeClears(profile,id)>0) &&
        Array.isArray(list) && list.length>0 && list.length<=Object.keys(missionHonors).length &&
        new Set(list).size===list.length && list.every(key=>Object.hasOwn(missionHonors,key)) &&
        (!list.includes('elite')||(Array.isArray(clearedDifficulties(profile,id))&&clearedDifficulties(profile,id).some(d=>['veteran','commander'].includes(d))))))) return false;
    const total=honorCount(profile),owned=profile.cosmeticsOwned??[];
    if (!Array.isArray(owned)) return false;
    return Object.entries(cosmetics).filter(([,c])=>c.honors).every(([id,c])=>{
      const awarded=owned.includes(id);
      if (awarded && total<c.honors) return false;
      return awarded || Object.values(profile.units??{}).every(unit=>
        !Object.values(unit.cosmetics??{}).includes(id) &&
        Object.values(unit.looks??{}).every(look=>!Object.values(look??{}).includes(id)));
    });
  }
  function achievedHonors(state) {
    if (!state.tactical || state.phase!=='victory'||!honorEligible(state.episode)) return [];
    const mission=missionFor(state.episode),summary=missionSummary(state);
    const allCrew=(!mission.escort||summary.crewExtracted===mission.escort.count) &&
      (!mission.departure||(summary.crewExtracted===mission.departure.crew.length&&summary.squadBoarded===summary.deployed));
    return [
      ...(summary.deployed===deploymentLimit&&summary.standing===summary.deployed&&allCrew?['squad']:[]),
      ...(summary.suppliesUsed===0&&state.tactical.used.length===0?['discipline']:[]),
      ...(['veteran','commander'].includes(battleDifficulty(state))?['elite']:[])
    ];
  }
  function grantHonors(profile,state) {
    state.earnedHonors=achievedHonors(state);
    profile.honors??={};
    const previous=honorsFor(profile,state.episode);
    state.newHonors=state.earnedHonors.filter(id=>!previous.includes(id));
    if (state.newHonors.length) profile.honors[state.episode]=[...previous,...state.newHonors];
    state.honorCosmetics=[];
    const total=honorCount(profile);
    for (const [id,cosmetic] of Object.entries(cosmetics)) if (cosmetic.honors&&total>=cosmetic.honors&&!profile.cosmeticsOwned.includes(id)) {
      profile.cosmeticsOwned.push(id);
      state.honorCosmetics.push(id);
    }
  }

  // Descriptive, bounded counters only; never feed back into combat or reward rules.
  const combatFields = ['strikes','hits','criticalHits','counterStrikes','damageDealt','damageTaken','finishes',
    'healing','tilesMoved','supplies','handoffs','interactions','assists','guards','overwatch','orders','links','reserves'];
  const combatCount = value => Number.isSafeInteger(value) && value>=0 && value<=1000000000;
  function newCombatTelemetry(squad) {
    return {version:1,recruits:Object.fromEntries(squad.map(u=>[u.id,Object.fromEntries(combatFields.map(k=>[k,0]))]))};
  }
  function trackCombat(state,unit,field,amount=1) {
    const roster=state.combatTelemetry?.recruits;
    if(!unit||unit.side!=='ally'||unit.civilian||!roster||!Object.hasOwn(roster,unit.id))return;
    roster[unit.id][field]+=amount;
  }
  function trackDamage(state,attacker,target,before) {
    const actual=Math.max(0,before-target.hp);
    trackCombat(state,target,'damageTaken',actual);
    if(attacker?.side==='ally'&&target.side==='enemy'){
      trackCombat(state,attacker,'damageDealt',actual);
      if(before>0&&target.hp<=0)trackCombat(state,attacker,'finishes');
    }
  }
  function trackStrike(state,actor,target,before,hit,critical=false,counter=false) {
    if(target.side==='enemy'){
      trackCombat(state,actor,'strikes');
      if(hit)trackCombat(state,actor,'hits');
      if(critical)trackCombat(state,actor,'criticalHits');
      if(counter)trackCombat(state,actor,'counterStrikes');
    }
    trackDamage(state,actor,target,before);
  }
  function validCombatRows(data,ids,final=false) {
    if(!layoutObject(data)||Object.keys(data).length!==2||data.version!==1||!layoutObject(data.recruits)||
      !ids.length||new Set(ids).size!==ids.length||Object.keys(data.recruits).length!==ids.length)return false;
    return ids.every(id=>{
      const row=Object.hasOwn(data.recruits,id)&&data.recruits[id];
      return layoutObject(row)&&Object.keys(row).length===combatFields.length+(final?1:0)&&
        combatFields.every(k=>Object.hasOwn(row,k)&&combatCount(row[k]))&&
        row.hits<=row.strikes&&row.criticalHits<=row.hits&&row.counterStrikes<=row.strikes&&row.finishes<=row.hits&&
        row.damageDealt>=row.finishes&&(!row.hits?row.damageDealt===0:true)&&
        (!final||typeof row.survived==='boolean');
    });
  }
  function validCombatState(state) {
    if(state.combatTelemetry===undefined)return true;
    if(state.practice||!Array.isArray(state.units)||!state.snapshot?.units||!combatCount(state.suppliesUsed))return false;
    const ids=state.units.filter(u=>u.side==='ally'&&!u.civilian).map(u=>u.id);
    return ids.every(id=>Object.hasOwn(state.snapshot.units,id))&&validCombatRows(state.combatTelemetry,ids)&&
      sumCombat(state.combatTelemetry).supplies<=state.suppliesUsed;
  }
  function combatReport(state) {
    if(!state.combatTelemetry||!validCombatState(state))return undefined;
    const data=copy(state.combatTelemetry);
    for(const u of state.units.filter(u=>u.side==='ally'&&!u.civilian))data.recruits[u.id].survived=u.hp>0;
    return data;
  }
  function validCombatArchive(run) {
    if(run.combat===undefined)return true;
    if(!Array.isArray(run.squad)||!run.summary||!validCombatRows(run.combat,run.squad.map(u=>u.id),true))return false;
    const totals=sumCombat(run.combat);
    return totals.supplies<=run.summary.suppliesUsed&&run.summary.deployed===run.squad.length&&
      Object.values(run.combat.recruits).filter(u=>u.survived).length===run.summary.standing;
  }
  function sumCombat(data) {
    const result=Object.fromEntries(combatFields.map(k=>[k,0]));
    for(const row of Object.values(data?.recruits??{}))for(const key of combatFields)result[key]+=row[key];
    return result;
  }
  // Compare only like-for-like retained attempts; a tour leg is not a normal deployment.
  function combatContext(run,missionId) {
    const difficulty=run.difficulty??missionFor(missionId)?.difficulty??'agent';
    return JSON.stringify([difficulty,run.directive??'',run.patrol??'',run.gauntlet?.id??'',run.gauntlet?.leg??-1,run.enemyAI??0]);
  }
  function combatAnalysis(runs,missionId,context) {
    const matched=runs.filter(run=>combatContext(run,missionId)===context);
    const measured=matched.filter(run=>run.combat!==undefined&&validCombatArchive(run));
    const totals=sumCombat();const recruits={};const wins=matched.filter(r=>r.won);
    for(const run of measured){
      for(const [id,row] of Object.entries(run.combat.recruits)){
        const r=recruits[id]??={attempts:0,survived:0,...sumCombat()};
        r.attempts++;r.survived+=Number(row.survived);
        for(const key of combatFields){r[key]+=row[key];totals[key]+=row[key];}
      }
    }
    return {attempts:matched.length,measured:measured.length,wins:wins.length,totals,recruits,
      bestRounds:wins.length?Math.min(...wins.map(r=>r.summary.rounds)):null,
      bestSupplies:wins.length?Math.min(...wins.map(r=>r.summary.suppliesUsed)):null,
      averageWinRounds:wins.length?wins.reduce((sum,r)=>sum+r.summary.rounds,0)/wins.length:null,
      survivalNumerator:matched.reduce((sum,r)=>sum+r.summary.standing,0),
      survivalDenominator:matched.reduce((sum,r)=>sum+r.summary.deployed,0)};
  }

  function createBattle(profile, episode, practice, formation, difficulty = 'agent', directive, patrol, workshop, academy) {
    difficulty = battleDifficulty({ episode, difficulty });
    const mission = academy ? academyMission(academy) : workshop ? workshopMission(workshop) : patrol ? patrolMission(episode,patrol) : directive ? directiveMission(episode,directive) : difficultyMission(episode, difficulty);
    profile = updateRoster(copy(profile));
    if (practice) {
      for (const unit of Object.values(profile.units)) unit.deployed = false;
      const recruit = profile.units[practice.recruitId];
      recruit.deployed = true;
      if (practice.branch && recruit.branch !== practice.branch) {
        recruit.branch = practice.branch;
        recruit.tier = 1;
      }
      recruit.items = practice.drill === 'supplies' ? ['Medkit', 'Dressing', 'Antidote'] :
        recruit.items.slice(0, capacity(profile, practice.recruitId));
    }
    if(workshop)for(const unit of Object.values(profile.units))if(unit.deployed){
      if(workshop.supplies==='none')unit.items=[];
      if(workshop.supplies==='kit')unit.items=['Medkit','Dressing','Antidote'];
    }
    const ready = roster(profile).filter(unit => profile.units[unit.id].deployed);
    if (ready.length < (mission.minSquad??1) || ready.length > deploymentLimit || ready.some(unit => profile.units[unit.id].items.length > capacity(profile, unit.id))) return null;
    const snapshot = profile;
    const fieldBonus = !practice && episode !== relayChallenge.id ? 2 * campLevel(profile, 'clinic') : 0;
    const hpBonus = (profile.support === 'mira' ? 3 + profile.supports.mira.level : 0) + fieldBonus;
    const state = {
      practice, snapshot, round: 0, index: 0, order: [], phase: 'battle', episode, difficulty, powered: false, pickup: mission.pickup?.item,
      log: [practice ? drills[practice.drill].objective : mission.objective],
      gates: mission.gates ? Object.fromEntries(Object.keys(mission.gates).map(id => [id, mission.shutters?.[id] ? 'open' : 'offline'])) : null,
      suppliesUsed: 0, fieldKitUses: [], searched: [], relayIntegrity: (mission.defense ?? mission.departure)?.integrity,
      departureStage: mission.departure ? 'controls' : null
    };
    if(workshop)state.workshop=copy(workshop);
    if(academy){
      const p=academyPermission(academy);
      state.academy={lesson:academy,coverGuard:false,moveAttack:false,medical:false,...(p?{advanceCompleted:false,reserveCompleted:false}:{})};
      if(p?.orders)state.tactical={capacity:p.orders,used:[]};
      if(p?.reserves)state.reserve={capacity:p.reserves,used:[]};
      if(p?.links)state.links={capacity:p.links,used:[]};
    }
    if(mission.escalation)state.escalationEvents=[];
    if(mission.containment)state.containmentChecks=[];
    if(mission.routing)state.routingEvents=[];
    if(mission.medical)state.medicalEvents=[];
    if(mission.signal){state.signalEvents=[];state.signalChecks=[];}
    if(mission.stabilization)state.stabilizationEvents=[];
    if(mission.engineering){state.engineeringEvents=[];state.engineeringChecks=[];}
    if (directive) { state.directive=directive;addLog(state,fieldDirectives[directive].title+' · '+fieldDirectives[directive].detail); }
    if(directive==='gridcontrol')state.gridControlsUsed=[];
    if (patrol) {state.patrol=patrol;addLog(state,'Patrol formation · '+patrolFormations[patrol].title+'.');}
    if (!practice&&adaptiveEligible(episode,difficulty)) state.enemyAI=2;
    if (!practice && honorEligible(episode)) {
      state.tactical={capacity:orderCapacity(profile,episode),used:[]};
      state.reserve={capacity:reserveCapacity(profile,episode),used:[]};
    }
    if (mission.controlZones) state.controlHeld=0;
    if (mission.traceRequired) state.traceActivated = [];
    if (mission.commander) state.commander = { relays: Object.keys(mission.commander.relays), marked: [], recovering: false };
    if(mission.escort?.screenRange)state.escortDepartures=[];
    if (mission.stationLog) state.stationLog = { ...mission.stationLog, carrier: null };
    const trainingTargets = [
      { id: 'practice-north', name: 'North target', branch: 'Sword', hp: 32, attack: 0, speed: 0, dex: 0, x: 4, y: 3 },
      { id: 'practice-south', name: 'South target', branch: 'Sword', hp: 32, attack: 0, speed: 0, dex: 0, x: 4, y: 5 }
    ];
    const deployed = practice ? ready.map(unit => ({ ...unit, x: 4, y: 4 })) : deploymentPositions(profile, mission, formation);
    if (!practice) state.formation = deployed.map(unit => unit.id);
    if(!practice&&honorEligible(episode))state.links={capacity:linkCapacity(snapshot,episode,state.formation),used:[]};
    const opponents = !practice ? mission.enemies : practice.drill === 'counter' ? [trainingTargets[0]] : trainingTargets;
    state.units = [
      ...deployed
        .map(unit => combatant(unit, snapshot.units[unit.id], 'ally', capacity(profile, unit.id), hpBonus +
          (!practice && episode !== relayChallenge.id ? bondBonus(profile,unit.id,deployed.map(u=>u.id)) : 0))),
      ...opponents.map(unit => combatant(unit, { branch: unit.branch }, 'enemy', 0))
    ];
    for (const unit of state.units) unit.episode = episode;
    if(workshop?.condition==='wounded')for(const unit of state.units.filter(u=>u.side==='ally'))unit.hp=Math.max(1,Math.ceil(unit.maxHP*.6));
    if(!practice)state.combatTelemetry=newCombatTelemetry(state.units.filter(u=>u.side==='ally'&&!u.civilian));
    if (practice?.drill === 'supplies') {
      state.units[0].hp -= 8;
      applyStatus(state.units[0], 'burn', 2);
    }
    if (practice?.drill === 'status') {
      applyStatus(state.units[1], 'burn', 2);
      applyStatus(state.units[2], 'poison', 2);
    }
    nextRound(state);
    if(!practice&&!workshop&&!academy)beginReplay(state);
    return state;
  }

  function controlStatus(state) {
    return (missionFor(state.episode)?.controlZones??[]).map(zone=>{
      const occupant=unitAt(state,zone.x,zone.y);
      return {...zone,held:Boolean(occupant?.side==='ally'&&!occupant.civilian&&occupant.hp>0&&!occupant.extracted)};
    });
  }
  function controlRequired(state) { return missionFor(state.episode)?.controlRounds?.[battleDifficulty(state)]??0; }
  function evacuationOpen(state) {
    const target=missionFor(state.episode)?.evacuation?.target;
    return Boolean(target&&state.units.some(unit=>unit.id===target&&unit.side==='enemy'&&unit.hp<=0));
  }
  function evacuationDeadline(state) {
    return state.evacStart===undefined?undefined:state.evacStart+missionFor(state.episode).evacuation.windows[battleDifficulty(state)];
  }
  function validGlasslineProgression(profile) {
    if(!glasslineEpisodes.every(id=>!episodeClears(profile,id)||Number.isSafeInteger(episodeClears(profile,id))&&episodeClears(profile,id)>0&&episodeUnlocked(profile,id)))return false;
    const owned=profile.cosmeticsOwned??[];
    if(!Array.isArray(owned)||owned.includes('glasslinecoat')!==Boolean(episodeClears(profile,'glasslineexit'))||owned.filter(id=>id==='glasslinecoat').length>1)return false;
    return owned.includes('glasslinecoat')||Object.values(profile.units??{}).every(unit=>!Object.values(unit.cosmetics??{}).includes('glasslinecoat')&&Object.values(unit.looks??{}).every(look=>!Object.values(look??{}).includes('glasslinecoat')));
  }
  // These optional operations use existing tactical mechanics, with their own
  // objective-specific state and archive validation. Earlier missions are unchanged.
  const packKind=mission=>mission.fieldPack??({cargo:'recovery',escort:'escort',defense:'defense'}[mission.logisticsPack]);
  function arrivedContainmentEnemies(state){
    const plan=escalationPlan(state.episode,battleDifficulty(state));
    return plan.waves.flatMap(w=>w.units).filter(u=>state.escalationEvents?.some(e=>e.id===u.id));
  }
  function validContainmentChecks(checks,m,round,events,held,squad){
    const plan=escalationPlan(m.id,m.difficulty);
    if(!Array.isArray(checks)||checks.length>round||!Number.isSafeInteger(held)||held<0||held>m.controlRounds[m.difficulty])return false;
    let streak=0;
    for(const [i,c] of checks.entries()){
      if(!exactKeys(c,['round','occupants'])||c.round!==i+1||!Array.isArray(c.occupants)||c.occupants.length!==m.controlZones.length||
        !c.occupants.every(id=>id===null||typeof id==='string'&&[...recruits,technician,...summonPool].some(r=>r.id===id)&&(!squad||squad.some(u=>u.id===id)))||
        new Set(c.occupants.filter(Boolean)).size!==c.occupants.filter(Boolean).length)return false;
      const complete=plan.waves.every(w=>w.units.every(u=>events.some(e=>e.id===u.id&&e.round<=c.round)));
      streak=complete&&c.occupants.every(Boolean)?streak+1:0;
      if(streak>=m.controlRounds[m.difficulty]&&i!==checks.length-1)return false;
    }
    return streak===held;
  }
  const medicalFields=['patientsStabilized','patientsEvacuated','patientsCarried','medicalKitsUsed','medicalCache','patientsLost'];
  function medicalEventData(events,m,round,actors){
    const cfg=m.medical;
    if(!Array.isArray(events)||events.length>1+3*cfg.patients.length||!Array.isArray(actors))return null;
    const pos=key=>{const [x,y]=key.split(',').map(Number);return {x,y};};
    const patients=cfg.patients.map(p=>({...p,...pos(p.key),status:'injured',carrier:null}));
    let kits=cfg.initial,cacheCollected=false;
    for(const [i,e] of events.entries()){
      if(!exactKeys(e,['kind','target','patient','round','actor','x','y'])||!['cache','stabilize','carry','evacuate'].includes(e.kind)||
        !actors.includes(e.actor)||!Number.isSafeInteger(e.round)||e.round<1||e.round>round||i>0&&e.round<events[i-1].round||
        events.slice(0,i).some(p=>p.round===e.round&&p.actor===e.actor)||!Number.isInteger(e.x)||!Number.isInteger(e.y)||
        ['#','W'].includes(tile(e.x,e.y,m.id))||patients.every(p=>p.status==='evacuated'))return null;
      if(e.kind==='cache'){
        if(cacheCollected||e.target!==cfg.cache.key||e.patient!==null||distance(e,pos(cfg.cache.key))>1)return null;
        kits+=cfg.cache.kits;cacheCollected=true;continue;
      }
      const patient=patients.find(p=>p.key===e.patient);
      if(!patient)return null;
      if(e.kind==='evacuate'){
        if(!cfg.exits.includes(e.target)||point(e.x,e.y)!==e.target||patient.status!=='carrying'||patient.carrier!==e.actor)return null;
        patient.status='evacuated';patient.carrier=null;continue;
      }
      if(e.target!==patient.key||distance(e,patient)>1)return null;
      if(e.kind==='stabilize'){
        if(patient.status!=='injured'||kits<1)return null;
        kits--;patient.status='stable';
      }else{
        if(patient.status!=='stable'||patients.some(p=>p.carrier===e.actor))return null;
        patient.status='carrying';patient.carrier=e.actor;
      }
    }
    return {patients,kits,cacheCollected,stabilized:patients.filter(p=>p.status!=='injured').length,
      evacuated:patients.filter(p=>p.status==='evacuated').length,carrying:patients.filter(p=>p.status==='carrying').length};
  }
  function medicalStatus(state){
    const m=operations[state.episode];if(!m?.medical)return null;
    const squad=state.units.filter(u=>u.side==='ally'&&!u.civilian);
    const d=medicalEventData(state.medicalEvents,m,state.round,squad.map(u=>u.id));if(!d)return null;
    const lost=d.patients.filter(p=>p.carrier&&squad.find(u=>u.id===p.carrier)?.hp<=0).map(p=>p.key);
    return {...d,lost,cache:m.medical.cache,exits:m.medical.exits,deadline:m.medical.deadline[m.difficulty]};
  }
  function medicalMetrics(d){
    return {patientsStabilized:d.stabilized,patientsEvacuated:d.evacuated,patientsCarried:d.carrying,medicalKitsUsed:d.stabilized,
      medicalCache:Number(d.cacheCollected),patientsLost:d.lost.length};
  }
  function validMedicalMetrics(s,m){
    const cfg=m.medical,n=cfg.patients.length;
    return medicalFields.every(k=>Number.isSafeInteger(s[k])&&s[k]>=0&&s[k]<=n)&&[0,1].includes(s.medicalCache)&&
      s.medicalKitsUsed===s.patientsStabilized&&s.patientsStabilized<=cfg.initial+s.medicalCache*cfg.cache.kits&&
      s.patientsEvacuated+s.patientsCarried<=s.patientsStabilized&&s.patientsLost<=s.patientsCarried&&
      s.patientsCarried-s.patientsLost<=s.standing&&s.patientsLost<=s.deployed-s.standing&&
      s.rounds<=cfg.deadline[m.difficulty]&&s.squadBoarded===0&&s.crewExtracted===0&&s.relayIntegrity===undefined;
  }
  function validMedicalArchive(run,id){
    const m=operations[id],s=run?.summary;
    if(!m?.medical)return run?.medicalEvents===undefined&&run?.medicalLost===undefined&&medicalFields.every(k=>s?.[k]===undefined);
    if(!layoutObject(run)||!validFieldPackSummary(s,m,run.won)||!Array.isArray(run.squad)||run.squad.length!==s.deployed||
      !run.squad.every(u=>layoutObject(u)&&[...recruits,technician,...summonPool].some(r=>r.id===u.id)&&Object.hasOwn(weapons,u.branch))||
      new Set(run.squad.map(u=>u.id)).size!==s.deployed)return false;
    const d=medicalEventData(run.medicalEvents,m,s.rounds,run.squad.map(u=>u.id));
    if(!d||!Array.isArray(run.medicalLost)||new Set(run.medicalLost).size!==run.medicalLost.length||
      !run.medicalLost.every(key=>d.patients.some(p=>p.key===key&&p.status==='carrying')))return false;
    return Object.entries(medicalMetrics({...d,lost:run.medicalLost})).every(([k,v])=>s[k]===v)&&
      (!run.won||run.medicalEvents.at(-1).round===s.rounds);
  }
  function validMedicalProgression(profile){
    return Object.entries(profile.runHistory??{}).every(([id,runs])=>!Array.isArray(runs)||runs.every(run=>validMedicalArchive(run,id)))&&
      Object.entries(profile.records??{}).every(([id,s])=>operations[id]?.medical||medicalFields.every(k=>s?.[k]===undefined));
  }
  const signalFields=['signalsDecoded','evidenceRecovered','evidenceExtracted','signalAlert','evidenceLost'];
  function signalData(events,checks,m,round,actors,enemies){
    const cfg=m.signal,deadline=cfg.deadline[m.difficulty],limit=cfg.limit[m.difficulty];
    if(!Array.isArray(events)||events.length>cfg.nodes.length+2||!Array.isArray(checks)||checks.length>round||
      !Array.isArray(actors)||round>deadline)return null;
    const pos=key=>{const [x,y]=key.split(',').map(Number);return {x,y};};
    const validPos=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&!['#','W'].includes(tile(x,y,m.id));
    const decoded=[];let carrier=null,extracted=false,alert=0;
    for(const [i,c] of checks.entries()){
      if(!exactKeys(c,['round','witness'])||c.round!==i+1||alert>=limit)return null;
      const w=c.witness;
      if(w!==null){
        if(!exactKeys(w,['ally','enemy','ax','ay','ex','ey'])||!actors.includes(w.ally)||!enemies.includes(w.enemy)||
          !validPos(w.ax,w.ay)||!validPos(w.ex,w.ey)||
          distance({x:w.ax,y:w.ay},{x:w.ex,y:w.ey})<1||distance({x:w.ax,y:w.ay},{x:w.ex,y:w.ey})>2)return null;
        alert++;
      }
    }
    if(checks.length<round&&alert>=limit)return null;
    for(const [i,e] of events.entries()){
      if(!exactKeys(e,['kind','target','round','actor','x','y'])||!actors.includes(e.actor)||!Number.isSafeInteger(e.round)||
        e.round<1||e.round>round||i>0&&e.round<events[i-1].round||events.slice(0,i).some(p=>p.round===e.round&&p.actor===e.actor)||
        !validPos(e.x,e.y)||extracted||typeof e.target!=='string')return null;
      if(e.kind==='scan'){
        if(carrier||!cfg.nodes.some(n=>n.key===e.target)||decoded.includes(e.target)||distance(e,pos(e.target))>1)return null;
        decoded.push(e.target);
      }else if(e.kind==='collect'){
        if(carrier||decoded.length!==cfg.nodes.length||e.target!==cfg.archive.key||distance(e,pos(e.target))>1)return null;
        carrier=e.actor;
      }else if(e.kind==='extract'){
        if(carrier!==e.actor||!cfg.exits.includes(e.target)||point(e.x,e.y)!==e.target||e.round<=checks.length)return null;
        extracted=true;
      }else return null;
    }
    return {decoded,carrier,extracted,alert,deadline,limit,nodes:cfg.nodes,archive:cfg.archive,exits:cfg.exits};
  }
  function signalWitness(state){
    const allies=live(state).filter(u=>u.side==='ally'&&!u.civilian),enemies=live(state).filter(u=>u.side==='enemy');
    for(const a of allies)for(const e of enemies)if(distance(a,e)<=2)return {ally:a.id,enemy:e.id,ax:a.x,ay:a.y,ex:e.x,ey:e.y};
    return null;
  }
  function signalStatus(state){
    const m=operations[state.episode];if(!m?.signal)return null;
    const squad=state.units.filter(u=>u.side==='ally'&&!u.civilian);
    const d=signalData(state.signalEvents,state.signalChecks,m,state.round,squad.map(u=>u.id),battleMission(state).enemies.map(e=>e.id));
    if(!d)return null;
    return {...d,lost:Boolean(d.carrier&&!d.extracted&&squad.find(u=>u.id===d.carrier)?.hp<=0)};
  }
  function signalMetrics(d){
    return {signalsDecoded:d.decoded.length,evidenceRecovered:Number(Boolean(d.carrier)),evidenceExtracted:Number(d.extracted),signalAlert:d.alert,evidenceLost:Number(d.lost)};
  }
  function validSignalMetrics(s,m){
    const cfg=m.signal,n=cfg.nodes.length;
    return signalFields.every(k=>Number.isSafeInteger(s[k])&&s[k]>=0)&&s.signalsDecoded<=n&&s.signalAlert<=cfg.limit[m.difficulty]&&
      ['evidenceRecovered','evidenceExtracted','evidenceLost'].every(k=>s[k]<=1)&&
      (!s.evidenceRecovered||s.signalsDecoded===n)&&s.evidenceExtracted+s.evidenceLost<=s.evidenceRecovered&&
      s.evidenceLost<=s.deployed-s.standing&&s.rounds<=cfg.deadline[m.difficulty]&&s.signalAlert<=s.rounds&&
      s.squadBoarded===0&&s.crewExtracted===0&&s.relayIntegrity===undefined;
  }
  function validSignalArchive(run,id){
    const m=operations[id],s=run?.summary;
    if(!m?.signal)return run?.signalEvents===undefined&&run?.signalChecks===undefined&&run?.signalLost===undefined&&signalFields.every(k=>s?.[k]===undefined);
    if(!layoutObject(run)||!validFieldPackSummary(s,m,run.won)||!Array.isArray(run.squad)||run.squad.length!==s.deployed||
      !run.squad.every(u=>layoutObject(u)&&[...recruits,technician,...summonPool].some(r=>r.id===u.id)&&Object.hasOwn(weapons,u.branch))||
      new Set(run.squad.map(u=>u.id)).size!==s.deployed||typeof run.signalLost!=='boolean')return false;
    const variant=run.patrol?patrolMission(id,run.patrol):run.directive?directiveMission(id,run.directive):m;
    const d=signalData(run.signalEvents,run.signalChecks,m,s.rounds,run.squad.map(u=>u.id),variant.enemies.map(e=>e.id));
    if(!d||run.signalLost&&(!d.carrier||d.extracted))return false;
    const roundEnd=!run.won&&!run.signalLost&&s.standing>0;
    if(run.signalChecks.length!==s.rounds-(roundEnd?0:1))return false;
    return Object.entries(signalMetrics({...d,lost:run.signalLost})).every(([k,v])=>s[k]===v)&&
      (!run.won||run.signalEvents.at(-1)?.round===s.rounds);
  }
  function validSignalProgression(profile){
    return Object.entries(profile.runHistory??{}).every(([id,runs])=>!Array.isArray(runs)||runs.every(run=>validSignalArchive(run,id)))&&
      Object.entries(profile.records??{}).every(([id,s])=>operations[id]?.signal||signalFields.every(k=>s?.[k]===undefined));
  }
  // One bounded action log drives the live board, checkpoints, replay and history.
  // A source advances along its own track every round, even while interlocked.
  const stabilizationFields=['sourcesIsolated','sourcesSealed','remoteIsolations','technicianSeals','purgeConfirmed'];
  function stabilizationAction(m,sites,actor,position,target){
    const site=sites.find(z=>z.key===target);
    if(!site&&target!==m.stabilization.console)return '';
    const [x,y]=target.split(',').map(Number),range=distance(position,{x,y});
    if(!site)return range<=1&&sites.every(z=>z.stabilized)?'purge':'';
    if(site.stabilized||site.requires.some(key=>!sites.find(z=>z.key===key).stabilized))return '';
    if(range>1)return !site.isolated&&actor.branch==='Gun'&&inRange(position,{x,y},[2,2],{episode:m.id})?'remote':'';
    return site.isolated?'seal':actor.id===technician.id?'override':'isolate';
  }
  function stabilizationData(m,round,squad,events){
    const cfg=m.stabilization,deadline=cfg.deadline[m.difficulty];
    if(!Number.isSafeInteger(round)||round<1||round>deadline||!Array.isArray(squad)||
      !Array.isArray(events)||events.length>2*cfg.sites.length+1)return null;
    const sites=cfg.sites.map(z=>({...z,isolated:false,stabilized:false}));
    let purged=false,remote=0,overrides=0;
    for(const [i,e] of events.entries()){
      if(purged||!exactKeys(e,['kind','target','actor','round','x','y'])||
        !Number.isSafeInteger(e.round)||e.round<1||e.round>round||i&&e.round<events[i-1].round||
        events.slice(0,i).some(p=>p.actor===e.actor&&p.round===e.round)||
        !Number.isInteger(e.x)||!Number.isInteger(e.y)||blocked(e.x,e.y,m.id))return null;
      const actor=squad.find(u=>u.id===e.actor);
      if(!actor||!e.kind||e.kind!==stabilizationAction(m,sites,actor,e,e.target))return null;
      if(e.kind==='purge'){
        if(e.round!==round)return null;
        purged=true;
      }else{
        const site=sites.find(z=>z.key===e.target);
        site.isolated=true;
        site.stabilized=e.kind==='seal'||e.kind==='override';
        if(e.kind==='override')overrides++;
        if(e.kind==='remote')remote++;
      }
    }
    for(const z of sites){
      z.locked=z.requires.some(key=>!sites.find(p=>p.key===key).stabilized);
      z.damage=z.stabilized?0:z.isolated?2:4;
      z.current=z.stabilized?'':z.track[(round-1)%z.track.length];
      z.next=z.stabilized||round===deadline?'':z.track[round%z.track.length];
    }
    return {sites,console:cfg.console,deadline,purged,remote,overrides,ready:sites.every(z=>z.stabilized),
      hazards:sites.map(z=>z.current).filter(Boolean),nextHazards:sites.map(z=>z.next).filter(Boolean)};
  }
  function stabilizationStatus(state){
    const m=operations[state.episode];
    if(!m?.stabilization)return null;
    return stabilizationData(m,state.round,state.units.filter(u=>u.side==='ally'&&!u.civilian),state.stabilizationEvents);
  }
  function stabilizationMetrics(d){
    return {sourcesIsolated:d.sites.filter(z=>z.isolated).length,sourcesSealed:d.sites.filter(z=>z.stabilized).length,
      remoteIsolations:d.remote,technicianSeals:d.overrides,purgeConfirmed:Number(d.purged)};
  }
  function validStabilizationMetrics(s,m){
    const n=m.stabilization.sites.length;
    return stabilizationFields.every(k=>Number.isSafeInteger(s[k])&&s[k]>=0)&&s.sourcesIsolated<=n&&
      s.sourcesSealed<=s.sourcesIsolated&&s.technicianSeals<=s.sourcesSealed&&s.remoteIsolations+s.technicianSeals<=s.sourcesIsolated&&
      s.purgeConfirmed<=1&&(!s.purgeConfirmed||s.sourcesSealed===n)&&
      s.sourcesIsolated+s.sourcesSealed-s.technicianSeals+s.purgeConfirmed<=s.rounds*s.deployed&&
      s.rounds<=m.stabilization.deadline[m.difficulty]&&s.squadBoarded===0&&s.crewExtracted===0&&s.relayIntegrity===undefined;
  }
  function validStabilizationArchive(run,id){
    const m=operations[id],s=run?.summary;
    if(!m?.stabilization)return run?.stabilizationEvents===undefined&&stabilizationFields.every(k=>s?.[k]===undefined);
    if(!layoutObject(run)||typeof run.won!=='boolean'||!validFieldPackSummary(s,m,run.won)||!Array.isArray(run.squad)||
      run.squad.length!==s.deployed||!run.squad.every(u=>layoutObject(u)&&careerRoster.some(r=>r.id===u.id&&r.branches.includes(u.branch)))||
      new Set(run.squad.map(u=>u.id)).size!==s.deployed)return false;
    const d=stabilizationData(m,s.rounds,run.squad,run.stabilizationEvents);
    return Boolean(d&&Object.entries(stabilizationMetrics(d)).every(([k,v])=>s[k]===v));
  }
  function validStabilizationProgression(profile){
    return Object.entries(profile.runHistory??{}).every(([id,runs])=>!Array.isArray(runs)||runs.every(run=>validStabilizationArchive(run,id)))&&
      Object.entries(profile.records??{}).every(([id,s])=>operations[id]?.stabilization||stabilizationFields.every(k=>s?.[k]===undefined));
  }
  function stabilizationFrame(m,metrics,run){
    const count=metrics.sourcesIsolated+metrics.sourcesSealed-metrics.technicianSeals+metrics.purgeConfirmed;
    if(!m?.stabilization||!Array.isArray(run?.stabilizationEvents)||count>run.stabilizationEvents.length)return null;
    const d=stabilizationData(m,metrics.rounds,run.squad,run.stabilizationEvents.slice(0,count));
    return d&&Object.entries(stabilizationMetrics(d)).every(([k,v])=>metrics[k]===v)?d:null;
  }
  const engineeringFields=['installationsReady','installationIntegrity','materialsSpent','engineeringCache','installationsBuilt','installationRepairs','installationDamage','engineeringCommissioned'];
  function engineeringData(events,checks,m,round,actors,enemies){
    const cfg=m.engineering,deadline=cfg.deadline[m.difficulty];
    if(!Array.isArray(events)||events.length>cfg.initial+cfg.stock+2||!Array.isArray(checks)||checks.length>round||
      !Array.isArray(actors)||!Number.isSafeInteger(round)||round<1||round>deadline)return null;
    const pos=key=>{const [x,y]=key.split(',').map(Number);return {x,y};};
    const validPos=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&!['#','W'].includes(tile(x,y,m.id));
    const sites=cfg.sites.map(n=>({...n,integrity:n.initial}));
    let materials=cfg.initial,spent=0,cacheCollected=false,built=0,repairs=0,damage=0,commissioned=false,i=0;
    for(let n=1;n<=round;n++){
      const used=new Set();
      while(i<events.length&&events[i]?.round===n){
        const e=events[i++];
        if(!exactKeys(e,['kind','target','round','actor','x','y'])||!actors.includes(e.actor)||used.has(e.actor)||
          !validPos(e.x,e.y)||commissioned||typeof e.target!=='string'||![cfg.cache,cfg.console,...sites.map(z=>z.key)].includes(e.target)||
          distance(e,pos(e.target))>1)return null;
        used.add(e.actor);
        const z=sites.find(z=>z.key===e.target);
        if(e.kind==='cache'){
          if(e.target!==cfg.cache||cacheCollected)return null;
          cacheCollected=true;materials+=cfg.stock;
        }else if(e.kind==='build'){
          if(!z||z.integrity!==0||materials<2)return null;
          materials-=2;spent+=2;built++;z.integrity=3;
        }else if(e.kind==='repair'){
          if(!z||z.integrity<1||z.integrity>=3||materials<1)return null;
          materials--;spent++;repairs++;z.integrity++;
        }else if(e.kind==='commission'){
          if(e.target!==cfg.console||!sites.every(z=>z.integrity===3)||n<=checks.length)return null;
          commissioned=true;
        }else return null;
      }
      if(n<=checks.length){
        const c=checks[n-1];
        if(!exactKeys(c,['round','hits'])||c.round!==n||!Array.isArray(c.hits)||c.hits.length>sites.length||commissioned)return null;
        let last=-1;
        for(const h of c.hits){
          if(!exactKeys(h,['site','enemy','x','y'])||!enemies.includes(h.enemy)||!validPos(h.x,h.y))return null;
          const j=sites.findIndex(z=>z.key===h.site);
          if(j<=last||j<0||sites[j].integrity<1||distance(h,pos(h.site))>2)return null;
          last=j;sites[j].integrity--;damage++;
        }
      }
    }
    if(i!==events.length)return null;
    return {sites,materials,spent,cacheCollected,built,repairs,damage,commissioned,deadline,cache:cfg.cache,console:cfg.console,stock:cfg.stock};
  }
  function engineeringStatus(state){
    const m=operations[state.episode];if(!m?.engineering)return null;
    return engineeringData(state.engineeringEvents,state.engineeringChecks,m,state.round,state.units.filter(u=>u.side==='ally'&&!u.civilian).map(u=>u.id),battleMission(state).enemies.map(e=>e.id));
  }
  function engineeringWitness(state,d){
    const enemies=live(state).filter(u=>u.side==='enemy');
    return d.sites.filter(z=>z.integrity>0).flatMap(z=>{
      const [x,y]=z.key.split(',').map(Number),enemy=enemies.find(e=>distance(e,{x,y})<=2);
      return enemy?[{site:z.key,enemy:enemy.id,x:enemy.x,y:enemy.y}]:[];
    });
  }
  function engineeringMetrics(d){
    return {installationsReady:d.sites.filter(z=>z.integrity===3).length,installationIntegrity:d.sites.reduce((n,z)=>n+z.integrity,0),
      materialsSpent:d.spent,engineeringCache:Number(d.cacheCollected),installationsBuilt:d.built,installationRepairs:d.repairs,
      installationDamage:d.damage,engineeringCommissioned:Number(d.commissioned)};
  }
  function validEngineeringMetrics(s,m){
    const cfg=m.engineering,n=cfg.sites.length,initial=cfg.sites.reduce((a,z)=>a+z.initial,0);
    return engineeringFields.every(k=>Number.isSafeInteger(s[k])&&s[k]>=0)&&s.installationsReady<=n&&s.installationIntegrity<=3*n&&
      s.installationIntegrity>=3*s.installationsReady&&s.installationIntegrity<=3*s.installationsReady+2*(n-s.installationsReady)&&
      s.engineeringCache<=1&&s.engineeringCommissioned<=1&&s.materialsSpent===2*s.installationsBuilt+s.installationRepairs&&
      s.materialsSpent<=cfg.initial+s.engineeringCache*cfg.stock&&s.installationDamage<=n*s.rounds&&
      s.installationIntegrity===initial+3*s.installationsBuilt+s.installationRepairs-s.installationDamage&&
      (!s.engineeringCommissioned||s.installationsReady===n)&&s.rounds<=cfg.deadline[m.difficulty]&&
      s.squadBoarded===0&&s.crewExtracted===0&&s.relayIntegrity===undefined;
  }
  function validEngineeringArchive(run,id){
    const m=operations[id],s=run?.summary;
    if(!m?.engineering)return run?.engineeringEvents===undefined&&run?.engineeringChecks===undefined&&engineeringFields.every(k=>s?.[k]===undefined);
    if(!layoutObject(run)||!validFieldPackSummary(s,m,run.won)||!Array.isArray(run.squad)||run.squad.length!==s.deployed||
      !run.squad.every(u=>layoutObject(u)&&[...recruits,technician,...summonPool].some(r=>r.id===u.id)&&Object.hasOwn(weapons,u.branch))||
      new Set(run.squad.map(u=>u.id)).size!==s.deployed)return false;
    const variant=run.patrol?patrolMission(id,run.patrol):run.directive?directiveMission(id,run.directive):m;
    const d=engineeringData(run.engineeringEvents,run.engineeringChecks,m,s.rounds,run.squad.map(u=>u.id),variant.enemies.map(e=>e.id));
    if(!d||run.engineeringChecks.length!==s.rounds-(!run.won&&s.standing>0?0:1))return false;
    return Object.entries(engineeringMetrics(d)).every(([k,v])=>s[k]===v)&&(!run.won||run.engineeringEvents.at(-1)?.round===s.rounds);
  }
  function validEngineeringProgression(profile){
    return Object.entries(profile.runHistory??{}).every(([id,runs])=>!Array.isArray(runs)||runs.every(run=>validEngineeringArchive(run,id)))&&
      Object.entries(profile.records??{}).every(([id,s])=>operations[id]?.engineering||engineeringFields.every(k=>s?.[k]===undefined));
  }
  function validFieldPackSummary(summary,mission,won){
    const kind=packKind(mission);
    if(!layoutObject(summary)||!Number.isSafeInteger(summary.rounds)||summary.rounds<1||
      !Number.isSafeInteger(summary.deployed)||summary.deployed<(mission.minSquad??1)||summary.deployed>deploymentLimit||
      !Number.isSafeInteger(summary.standing)||summary.standing<0||summary.standing>summary.deployed||
      !Number.isSafeInteger(summary.squadBoarded)||summary.squadBoarded<0||summary.squadBoarded>summary.standing||
      (!Number.isSafeInteger(summary.crewExtracted)||summary.crewExtracted<0||summary.crewExtracted>(kind==='escort'?mission.escort.count:0))||won&&summary.standing<1)return false;
    if(kind!=='stabilization'&&stabilizationFields.some(k=>Object.hasOwn(summary,k)))return false;
    if(kind!=='engineering'&&engineeringFields.some(k=>Object.hasOwn(summary,k)))return false;
    if(kind!=='signal'&&signalFields.some(k=>Object.hasOwn(summary,k)))return false;
    if(kind!=='medical'&&medicalFields.some(k=>Object.hasOwn(summary,k)))return false;
    const keys=['sitesSurveyed','keysCollected','wardenDown','controlHeld','nodesRouted'];
    const key={recon:'sitesSurveyed',recovery:'keysCollected',extraction:'wardenDown',containment:'controlHeld',routing:'nodesRouted'}[kind];
    if(keys.some(k=>k!==key&&Object.hasOwn(summary,k))||kind!=='routing'&&Object.hasOwn(summary,'routeBranch'))return false;
    if(kind==='stabilization'){
      return validStabilizationMetrics(summary,mission)&&(won?summary.purgeConfirmed===1:
        summary.purgeConfirmed===0&&(summary.standing===0||summary.rounds===mission.stabilization.deadline[mission.difficulty]));
    }
    if(kind==='engineering'){
      return validEngineeringMetrics(summary,mission)&&(won?summary.engineeringCommissioned===1:
        summary.engineeringCommissioned===0&&(summary.standing===0||summary.rounds===mission.engineering.deadline[mission.difficulty]));
    }
    if(kind==='signal'){
      const cfg=mission.signal,limit=cfg.limit[mission.difficulty];
      return validSignalMetrics(summary,mission)&&(won?summary.evidenceExtracted===1&&summary.signalAlert<limit:
        summary.evidenceExtracted===0&&(summary.standing===0||summary.evidenceLost===1||summary.signalAlert===limit||summary.rounds===cfg.deadline[mission.difficulty]));
    }
    if(kind==='medical'){
      const n=mission.medical.patients.length;
      return validMedicalMetrics(summary,mission)&&(won?summary.patientsEvacuated===n&&summary.patientsLost===0:summary.patientsEvacuated<n&&(summary.standing===0||summary.patientsLost>0||summary.rounds===mission.medical.deadline[mission.difficulty]));
    }
    if(kind==='routing'){
      const total=mission.routing.stages.length,deadline=mission.routing.deadline[mission.difficulty];
      return summary.squadBoarded===0&&summary.rounds<=deadline&&summary.relayIntegrity===undefined&&
        Number.isSafeInteger(summary.nodesRouted)&&summary.nodesRouted>=0&&summary.nodesRouted<=total&&
        (summary.nodesRouted<2?summary.routeBranch===0:[1,2].includes(summary.routeBranch))&&
        (won?summary.nodesRouted===total&&summary.standing>0:summary.nodesRouted<total&&(summary.standing===0||summary.rounds===deadline));
    }
    if(kind==='containment'){
      const plan=escalationPlan(mission.id,mission.difficulty),required=mission.controlRounds[mission.difficulty],zones=mission.controlZones.length;
      const total=plan.waves.reduce((n,w)=>n+w.units.length,0);
      return summary.squadBoarded===0&&summary.rounds<=plan.deadline&&Number.isSafeInteger(summary.controlHeld)&&summary.controlHeld>=0&&summary.controlHeld<=required&&
        Number.isSafeInteger(summary.reinforcementsArrived)&&summary.reinforcementsArrived>=0&&summary.reinforcementsArrived<=total&&
        summary.wavesArrived===Math.floor(summary.reinforcementsArrived/plan.waves[0].units.length)&&summary.terminalsSecured===0&&
        (!summary.controlHeld||summary.wavesArrived===plan.waves.length&&summary.rounds>=plan.waves.at(-1).round+summary.controlHeld-1)&&
        (mission.defense?Number.isSafeInteger(summary.relayIntegrity)&&summary.relayIntegrity>=0&&summary.relayIntegrity<=mission.defense.integrity:summary.relayIntegrity===undefined)&&
        (won?summary.controlHeld===required&&summary.standing>=zones&&(!mission.defense||summary.relayIntegrity>0):
          summary.controlHeld<required&&(summary.standing<zones||mission.defense&&summary.relayIntegrity===0||summary.rounds===plan.deadline));
    }
    if(kind==='escort')return summary.squadBoarded===0&&(won?summary.crewExtracted===mission.escort.count:summary.crewExtracted<mission.escort.count);
    if(kind==='defense')return summary.squadBoarded===0&&Number.isSafeInteger(summary.relayIntegrity)&&
      summary.relayIntegrity>=0&&summary.relayIntegrity<=mission.defense.integrity&&summary.rounds<=mission.defense.rounds&&
      (won?summary.relayIntegrity>0&&summary.rounds===mission.defense.rounds:summary.relayIntegrity===0||summary.standing===0);
    if(kind==='recon')return summary.squadBoarded===0&&Number.isInteger(summary.sitesSurveyed)&&
      summary.sitesSurveyed>=0&&summary.sitesSurveyed<=mission.surveySites.length&&(!won||summary.sitesSurveyed===mission.surveySites.length);
    if(kind==='recovery')return summary.squadBoarded===0&&Number.isInteger(summary.keysCollected)&&
      summary.keysCollected>=0&&summary.keysCollected<=mission.cargoKeys.length&&(!won||summary.keysCollected===mission.cargoKeys.length);
    return [0,1].includes(summary.wardenDown)&&(!summary.squadBoarded||summary.wardenDown===1)&&
      (!won||summary.wardenDown===1&&summary.squadBoarded===summary.deployed);
  }
  function validRoutingEvents(events,m,round,actors){
    if(!Array.isArray(events)||events.length>m.routing.stages.length||!Array.isArray(actors))return false;
    return events.every((e,i)=>{
      if(!exactKeys(e,['node','round','actor','x','y'])||!m.routing.stages[i].some(n=>n.key===e.node)||
        !actors.includes(e.actor)||!Number.isSafeInteger(e.round)||e.round<1||e.round>round||
        i>0&&e.round<events[i-1].round||events.slice(0,i).some(p=>p.round===e.round&&p.actor===e.actor)||!Number.isInteger(e.x)||!Number.isInteger(e.y)||
        ['#','W'].includes(tile(e.x,e.y,m.id)))return false;
      const [x,y]=e.node.split(',').map(Number);return distance(e,{x,y})<=1;
    });
  }
  function validRoutingArchive(run,id){
    const m=operations[id],s=run?.summary;
    if(!m?.routing)return run?.routingEvents===undefined&&s?.nodesRouted===undefined&&s?.routeBranch===undefined;
    if(!layoutObject(run)||!validFieldPackSummary(s,m,run.won)||!Array.isArray(run.squad)||run.squad.length!==s.deployed||
      !run.squad.every(u=>layoutObject(u)&&[...recruits,technician,...summonPool].some(r=>r.id===u.id)&&Object.hasOwn(weapons,u.branch))||new Set(run.squad.map(u=>u.id)).size!==s.deployed||
      !validRoutingEvents(run.routingEvents,m,s.rounds,run.squad.map(u=>u.id)))return false;
    return run.routingEvents.length===s.nodesRouted&&routingBranch(m,run.routingEvents)===s.routeBranch&&
      (!run.won||run.routingEvents.at(-1).round===s.rounds);
  }
  function validRoutingProgression(profile){
    return Object.entries(profile.runHistory??{}).every(([id,runs])=>!Array.isArray(runs)||runs.every(run=>validRoutingArchive(run,id)))&&
      Object.entries(profile.records??{}).every(([id,s])=>operations[id]?.routing||s?.nodesRouted===undefined&&s?.routeBranch===undefined);
  }
  function validFieldPackProgression(profile){
    return Object.values(operations).filter(m=>packKind(m)).every(m=>{
      const best=profile.records?.[m.id],runs=profile.runHistory?.[m.id];
      if(best!==undefined&&(!operationUnlocked(profile,m.id)||!validFieldPackSummary(best,m,true)))return false;
      return runs===undefined||operationUnlocked(profile,m.id)&&Array.isArray(runs)&&runs.every(run=>
        layoutObject(run)&&typeof run.won==='boolean'&&run.difficulty===m.difficulty&&!run.cosmetic&&
        (!run.won||best!==undefined)&&validFieldPackSummary(run.summary,m,run.won)&&(!m.containment||validEscalationArchive(run,m.id)));
    });
  }
  function validFieldPackState(state,mission){
    const kind=packKind(mission),escort=kind==='escort';
    if(!state.snapshot||!operationUnlocked(state.snapshot,state.episode)||state.difficulty!==mission.difficulty||
      state.practice||state.workshop||state.academy||state.gauntlet||!state.tactical||
      !['battle','victory','failure'].includes(state.phase)||!Number.isSafeInteger(state.round)||state.round<1||
      !Array.isArray(state.units)||!Array.isArray(state.searched)||!Array.isArray(state.order)||
      !Number.isSafeInteger(state.index)||state.index<0||state.index>state.order.length||
      new Set(state.units.map(u=>u.id)).size!==state.units.length||state.units.some(u=>
        !['ally','enemy'].includes(u.side)||u.civilian&&(!escort||u.side!=='ally')||!Number.isFinite(u.hp)||!Number.isFinite(u.maxHP)||u.maxHP<=0||u.hp<0||u.hp>u.maxHP||
        !Number.isInteger(u.x)||!Number.isInteger(u.y)||['#','W'].includes(tile(u.x,u.y,state.episode)))||
      new Set(live(state).map(u=>point(u.x,u.y))).size!==live(state).length||
      new Set(state.order).size!==state.order.length||!state.order.every(id=>state.units.some(u=>u.id===id))||
      !live(state).every(u=>state.order.includes(u.id)||escort&&u.civilian&&state.escortReleaseRound===state.round)||(!mission.containment&&state.controlHeld!==undefined))return false;
    const squad=state.units.filter(u=>u.side==='ally'&&!u.civilian),actual=state.units.filter(u=>u.side==='enemy');
    const plan=mission.containment?escalationPlan(mission.id,mission.difficulty):null;
    if(mission.containment&&(!validEscalationEvents(state.escalationEvents,plan,state.round)||state.round>plan.deadline))return false;
    const expected=[...battleMission(state).enemies,...(mission.containment?arrivedContainmentEnemies(state):[])];
    if(squad.length<(mission.minSquad??1)||squad.length>deploymentLimit||
      !squad.every(u=>state.snapshot.units?.[u.id]?.deployed===true&&u.branch===state.snapshot.units[u.id].branch)||
      !Array.isArray(state.formation)||state.formation.length!==squad.length||new Set(state.formation).size!==squad.length||
      !state.formation.every(id=>squad.some(u=>u.id===id))||actual.length!==expected.length||
      !expected.every(e=>actual.some(u=>u.id===e.id&&u.branch===e.branch&&!u.extracted&&
        u.maxHP===combatant(e,{branch:e.branch},'enemy',0).maxHP&&u.attack===e.attack&&u.speed===e.speed)))return false;
    const alive=squad.some(u=>u.hp>0),boarded=squad.filter(u=>u.extracted);
    const sites=mission.surveySites??mission.cargoKeys??(escort?[point(mission.escort.site.x,mission.escort.site.y)]:[]);
    if(new Set(state.searched).size!==state.searched.length||!state.searched.every(k=>sites.includes(k))||
      kind!=='extraction'&&(boarded.length||state.evacStart!==undefined)||
      kind!=='recovery'&&(state.stationLog!==undefined||state.lockdownDeadline!==undefined)||
      !escort&&(state.escortReleaseRound!==undefined||state.escortDepartures!==undefined))return false;
    let won=false,failed=!alive;
    if(mission.stabilization){
      const d=stabilizationStatus(state),events=state.stabilizationEvents;
      if(!d||state.powered!==false||state.relayIntegrity!==undefined||
        events.some((e,i)=>e.round===state.round&&(state.order.indexOf(e.actor)<0||state.order.indexOf(e.actor)>state.index||
          state.order.indexOf(e.actor)===state.index&&state.turn?.acted!==true||
          i>0&&events[i-1].round===state.round&&state.order.indexOf(events[i-1].actor)>=state.order.indexOf(e.actor))))return false;
      if(d.purged){
        const last=events.at(-1),actor=active(state);
        return state.phase==='victory'&&actor?.id===last.actor&&actor.hp>0&&actor.x===last.x&&actor.y===last.y&&state.turn?.acted===true;
      }
      if(state.phase==='failure')return !alive||state.index===state.order.length&&state.round===d.deadline;
      return state.phase==='battle'&&alive&&state.index<state.order.length;
    }
    if(mission.engineering){
      const d=engineeringStatus(state),events=state.engineeringEvents,checks=state.engineeringChecks;
      if(!d||state.powered!==false||state.relayIntegrity!==undefined||
        events.some((e,i)=>e.round===state.round&&(state.order.indexOf(e.actor)<0||state.order.indexOf(e.actor)>state.index||
          state.order.indexOf(e.actor)===state.index&&state.turn?.acted!==true||
          i>0&&events[i-1].round===state.round&&state.order.indexOf(events[i-1].actor)>=state.order.indexOf(e.actor))))return false;
      const roundEnd=state.phase==='failure'&&alive;
      if(checks.length!==state.round-(roundEnd?0:1))return false;
      if(roundEnd){
        const pre=engineeringData(events,checks.slice(0,-1),mission,state.round,squad.map(u=>u.id),expected.map(e=>e.id));
        if(!pre)return false;
        const recorded=checks.at(-1).hits,actual=engineeringWitness(state,pre);
        if(recorded.length!==actual.length||recorded.some((h,i)=>Object.entries(h).some(([k,v])=>actual[i][k]!==v)))return false;
      }
      if(d.commissioned){
        const last=events.at(-1),actor=active(state);
        return state.phase==='victory'&&actor?.id===last.actor&&actor.hp>0&&actor.x===last.x&&actor.y===last.y&&
          last.round===state.round&&state.turn?.acted===true;
      }
      if(state.phase==='victory')return false;
      if(state.phase==='failure')return !alive||state.index===state.order.length&&state.round===d.deadline;
      return alive&&state.index<state.order.length;
    }
    if(mission.signal){
      const d=signalStatus(state),events=state.signalEvents,checks=state.signalChecks;
      if(!d||state.powered!==false||state.relayIntegrity!==undefined||
        events.some((e,i)=>e.round===state.round&&(state.order.indexOf(e.actor)<0||state.order.indexOf(e.actor)>state.index||
          state.order.indexOf(e.actor)===state.index&&state.turn?.acted!==true||
          i>0&&events[i-1].round===state.round&&state.order.indexOf(events[i-1].actor)>=state.order.indexOf(e.actor))))return false;
      const roundEnd=state.phase==='failure'&&alive&&!d.lost;
      if(checks.length!==state.round-(roundEnd?0:1))return false;
      if(roundEnd){
        const recorded=checks.at(-1).witness,actual=signalWitness(state);
        if(recorded===null?actual!==null:actual===null||Object.entries(recorded).some(([k,v])=>actual[k]!==v))return false;
      }
      if(d.extracted){
        const last=events.at(-1),actor=active(state);
        return state.phase==='victory'&&d.alert<d.limit&&actor?.id===last.actor&&actor.hp>0&&actor.x===last.x&&actor.y===last.y&&
          last.round===state.round&&state.turn?.acted===true;
      }
      if(state.phase==='victory')return false;
      if(state.phase==='failure')return !alive||d.lost||state.index===state.order.length&&(d.alert===d.limit||state.round===d.deadline);
      return alive&&!d.lost&&d.alert<d.limit&&state.index<state.order.length;
    }
    if(mission.medical){
      const d=medicalStatus(state),events=state.medicalEvents;
      if(!d||state.round>d.deadline||state.powered!==false||state.relayIntegrity!==undefined||
        events.some((e,i)=>e.round===state.round&&(state.order.indexOf(e.actor)<0||state.order.indexOf(e.actor)>state.index||
          state.order.indexOf(e.actor)===state.index&&state.turn?.acted!==true||
          i>0&&events[i-1].round===state.round&&state.order.indexOf(events[i-1].actor)>=state.order.indexOf(e.actor))))return false;
      if(d.evacuated===d.patients.length){
        const last=events.at(-1),actor=active(state);
        return state.phase==='victory'&&actor?.id===last.actor&&actor.hp>0&&actor.x===last.x&&actor.y===last.y&&
          last.round===state.round&&state.turn?.acted===true;
      }
      if(state.phase==='victory')return false;
      if(state.phase==='failure')return !alive||d.lost.length>0||state.round===d.deadline&&state.index===state.order.length;
      return alive&&!d.lost.length&&state.index<state.order.length;
    }
    if(mission.routing){
      const r=mission.routing,events=state.routingEvents,deadline=r.deadline[mission.difficulty];
      if(state.round>deadline||state.powered!==false||state.relayIntegrity!==undefined||
        !validRoutingEvents(events,mission,state.round,squad.map(u=>u.id)))return false;
      const finished=events.length===r.stages.length;
      if(events.some(e=>e.round===state.round&&(state.order.indexOf(e.actor)<0||state.order.indexOf(e.actor)>state.index||
        state.order.indexOf(e.actor)===state.index&&state.turn?.acted!==true)))return false;
      if(finished){
        const last=events.at(-1),actor=active(state);
        return state.phase==='victory'&&actor?.id===last.actor&&actor.hp>0&&actor.x===last.x&&actor.y===last.y&&
          last.round===state.round&&state.turn?.acted===true;
      }
      if(state.phase==='victory')return false;
      if(state.phase==='failure')return !alive||state.round===deadline&&state.index===state.order.length;
      return alive&&state.index<state.order.length;
    }
    if(mission.containment){
      const standing=squad.filter(u=>u.hp>0).length,required=controlRequired(state);
      if(!validContainmentChecks(state.containmentChecks,mission,state.round,state.escalationEvents,state.controlHeld,squad)||
        mission.defense&&(!Number.isSafeInteger(state.relayIntegrity)||state.relayIntegrity<0||state.relayIntegrity>mission.defense.integrity)||
        !mission.defense&&state.relayIntegrity!==undefined)return false;
      const fatal=standing<mission.controlZones.length||Boolean(mission.defense&&state.relayIntegrity===0);
      const roundEnd=state.phase==='victory'||state.phase==='failure'&&!fatal&&state.round===plan.deadline;
      if(state.containmentChecks.length!==state.round-(roundEnd?0:1))return false;
      if(roundEnd&&(state.index!==state.order.length||!state.containmentChecks.at(-1).occupants.every((id,i)=>
        id===(controlStatus(state)[i].held?unitAt(state,mission.controlZones[i].x,mission.controlZones[i].y).id:null))))return false;
      won=!fatal&&state.controlHeld===required;
      if(state.phase==='victory')return won;
      if(state.phase==='failure')return !won&&(fatal||roundEnd);
      return !fatal&&!won;
    }
    if(escort){
      const crew=state.units.filter(u=>u.civilian),released=state.searched.length===1;
      if(!Array.isArray(state.escortDepartures)||crew.length!==(released?mission.escort.count:0)||
        (released?(!Number.isSafeInteger(state.escortReleaseRound)||state.escortReleaseRound<1||state.escortReleaseRound>state.round):state.escortReleaseRound!==undefined))return false;
      const exits=state.escortDepartures;
      if(exits.length>crew.length||!exits.every(layoutObject)||new Set(exits.map(e=>e.crew)).size!==exits.length||
        !crew.every((u,i)=>u.id==='crew-'+i&&u.branch==='Unarmed'&&u.maxHP===15+difficulties[mission.difficulty].crewHP&&
          Boolean(u.extracted)===exits.some(e=>e.crew===u.id)&&(!u.extracted||u.hp>0&&tile(u.x,u.y,state.episode)==='X'))||
        !exits.every(e=>exactKeys(e,['crew','escort','round','x','y'])&&crew.some(u=>u.id===e.crew&&u.extracted&&distance(u,e)<=mission.escort.screenRange)&&
          squad.some(u=>u.id===e.escort)&&Number.isSafeInteger(e.round)&&e.round>state.escortReleaseRound&&e.round<=state.round&&
          Number.isInteger(e.x)&&Number.isInteger(e.y)&&!['#','W'].includes(tile(e.x,e.y,state.episode))))return false;
      won=alive&&released&&crew.every(u=>u.extracted);
      if(won){
        const last=exits.at(-1),protector=squad.find(u=>u.id===last.escort);
        if(last.round!==state.round||active(state)?.id!==last.crew||!protector||protector.hp<=0||
          protector.x!==last.x||protector.y!==last.y)return false;
      }
      failed=failed||crew.some(u=>u.hp<=0);
    }
    if(kind==='defense'){
      if(!Number.isSafeInteger(state.relayIntegrity)||state.relayIntegrity<0||state.relayIntegrity>mission.defense.integrity||
        state.round>mission.defense.rounds)return false;
      won=alive&&state.relayIntegrity>0&&state.round===mission.defense.rounds&&state.index>=state.order.length;
      failed=failed||state.relayIntegrity===0;
      if(state.phase==='battle')return alive&&state.relayIntegrity>0&&!won;
    }
    if(kind==='recon')won=alive&&state.searched.length===sites.length&&!actual.some(u=>u.hp>0);
    if(kind==='recovery'){
      const log=state.stationLog,deadline=state.lockdownDeadline,window=mission.pickupDeadline[mission.difficulty];
      if(!layoutObject(log)||!Number.isInteger(log.x)||!Number.isInteger(log.y)||['#','W'].includes(tile(log.x,log.y,state.episode))||
        !(log.carrier===null||typeof log.carrier==='string')||(log.dropped!==undefined&&log.dropped!==true))return false;
      const carrier=squad.find(u=>u.id===log.carrier&&u.hp>0);
      if(log.carrier&&!carrier)return false;
      if(log.carrier||log.dropped){
        if(state.searched.length!==sites.length||!Number.isSafeInteger(deadline)||deadline<window+1||
           deadline>state.round+window||state.round>deadline)return false;
      }else if(deadline!==undefined||log.x!==mission.stationLog.x||log.y!==mission.stationLog.y)return false;
      // Victory occurs only at an actual activation boundary. A carrier may stand
      // on extraction while the current activation is still in progress.
      won=Boolean(carrier&&tile(carrier.x,carrier.y,state.episode)==='X'&&(!mission.logisticsPack||active(state)?.id===carrier.id));
      failed=failed||deadline!==undefined&&state.round===deadline;
      if(state.phase==='battle')return alive;
    }
    if(kind==='extraction'){
      const open=evacuationOpen(state),started=state.evacStart!==undefined;
      if(boarded.some(u=>u.hp<=0||tile(u.x,u.y,state.episode)!=='X')||started!==Boolean(boarded.length)||
        started&&(!open||!Number.isSafeInteger(state.evacStart)||state.evacStart<1||state.evacStart>state.round||
          state.round>evacuationDeadline(state)))return false;
      won=open&&boarded.length===squad.length;
      failed=squad.some(u=>u.hp<=0)||started&&state.round===evacuationDeadline(state);
      if(state.phase==='battle')return !won&&!squad.some(u=>u.hp<=0);
    }
    if(state.phase==='victory')return won;
    if(state.phase==='failure')return failed&&!won;
    return alive&&!won&&!failed;
  }
  function validGlasslineState(state) {
    const operation=operations[state.episode];
    if(operation&&packKind(operation))return validFieldPackState(state,operation);
    if(state.escortReleaseRound!==undefined||state.escortDepartures!==undefined)return false;
    const mission=episodes[state.episode];
    if(!mission?.glassline)return state.controlHeld===undefined&&state.evacStart===undefined;
    if(!state.snapshot||!state.tactical||state.practice||!validGlasslineProgression(state.snapshot)||!episodeUnlocked(state.snapshot,state.episode)||
      !Number.isSafeInteger(state.round)||state.round<1||!Object.hasOwn(difficulties,state.difficulty)||!Array.isArray(state.units))return false;
    const squad=state.units.filter(unit=>unit.side==='ally'&&!unit.civilian);
    if(squad.length<(mission.minSquad??1)||squad.length>deploymentLimit||!mission.evacuation&&state.units.some(unit=>unit.extracted))return false;
    if(mission.cargoKeys){
      if(state.controlHeld!==undefined||state.evacStart!==undefined||!Array.isArray(state.searched)||new Set(state.searched).size!==state.searched.length||
        state.searched.some(key=>!mission.cargoKeys.includes(key))||!state.stationLog)return false;
      const opened=state.searched.length===mission.cargoKeys.length,log=state.stationLog;
      if(!Number.isInteger(log.x)||!Number.isInteger(log.y)||['#','W'].includes(tile(log.x,log.y,state.episode)))return false;
      if(!opened&&(log.carrier||log.dropped||state.lockdownDeadline!==undefined))return false;
      if(!log.carrier&&!log.dropped&&(log.x!==mission.stationLog.x||log.y!==mission.stationLog.y||state.lockdownDeadline!==undefined))return false;
      if(log.carrier&&!squad.some(unit=>unit.id===log.carrier&&unit.hp>0&&!unit.extracted))return false;
      if(opened&&(log.carrier||log.dropped)&&(state.lockdownDeadline===undefined||!Number.isSafeInteger(state.lockdownDeadline)||state.lockdownDeadline<mission.pickupDeadline[battleDifficulty(state)]+1||state.lockdownDeadline>state.round+mission.pickupDeadline[battleDifficulty(state)]))return false;
      if(state.phase==='battle'&&state.lockdownDeadline!==undefined&&state.round>state.lockdownDeadline)return false;
      if(state.phase==='victory'&&(!opened||!squad.some(unit=>unit.id===log.carrier&&unit.hp>0&&tile(unit.x,unit.y,state.episode)==='X')))return false;
    }
    if(mission.controlZones){
      if(state.evacStart!==undefined||!Number.isSafeInteger(state.controlHeld)||state.controlHeld<0||
        state.controlHeld>Math.min(state.round,controlRequired(state))||state.phase==='battle'&&(state.controlHeld>=controlRequired(state)||state.controlHeld>=state.round||squad.filter(unit=>unit.hp>0).length<mission.minSquad)||
        state.phase==='victory'&&(state.controlHeld!==controlRequired(state)||!controlStatus(state).every(z=>z.held)))return false;
    }else if(state.controlHeld!==undefined)return false;
    if(mission.evacuation){
      const boarded=squad.filter(unit=>unit.extracted);
      if(state.units.filter(unit=>unit.id===mission.evacuation.target&&unit.side==='enemy').length!==1)return false;
      if(boarded.length&&(!evacuationOpen(state)||!Number.isSafeInteger(state.evacStart)||state.evacStart<1||state.evacStart>state.round||
        boarded.some(unit=>unit.hp<=0||tile(unit.x,unit.y,state.episode)!=='X')))return false;
      if(!boarded.length&&state.evacStart!==undefined)return false;
      if(state.phase==='battle'&&(boarded.length===squad.length||squad.some(unit=>unit.hp<=0)||state.evacStart!==undefined&&state.round>evacuationDeadline(state)))return false;
      if(state.phase==='victory'&&(boarded.length!==squad.length||!evacuationOpen(state)||state.round>evacuationDeadline(state)))return false;
    }else if(state.evacStart!==undefined)return false;
    return true;
  }
  function nextRound(state) {
    if(state.workshop&&state.round>0&&workshopEnd(state,true))return;
    const exercise=missionFor(state.episode);
    if(exercise.stabilization&&state.round>0){
      if(checkFailure(state))return;
      if(state.round>=exercise.stabilization.deadline[exercise.difficulty]){
        state.phase='failure';state.failureReason='Stabilization window expired';addLog(state,state.failureReason+'.');return;
      }
    }
    if(exercise.engineering&&state.round>0){
      if(checkFailure(state))return;
      const d=engineeringStatus(state),hits=engineeringWitness(state,d);
      state.engineeringChecks.push({round:state.round,hits});
      if(hits.length)addLog(state,'Installation pressure · '+hits.length+' integrity lost.');
      if(state.round>=d.deadline){state.phase='failure';state.failureReason='Engineering window expired';addLog(state,state.failureReason+'.');return;}
    }
    if(exercise.signal&&state.round>0){
      if(checkFailure(state))return;
      const witness=signalWitness(state);
      state.signalChecks.push({round:state.round,witness});
      const d=signalStatus(state);
      if(witness)addLog(state,'Signal alert increased · '+d.alert+'/'+d.limit+'.');
      if(d.alert>=d.limit||state.round>=d.deadline){
        state.phase='failure';state.failureReason=d.alert>=d.limit?'Signal alert limit reached':'Signal window expired';
        addLog(state,state.failureReason+'.');return;
      }
    }
    if(exercise.medical&&state.round>0){
      if(checkFailure(state))return;
      if(state.round>=exercise.medical.deadline[exercise.difficulty]){
        state.phase='failure';state.failureReason='Evacuation window expired';addLog(state,'Evacuation window closed with casualties still in the field.');return;
      }
    }
    if(exercise.routing&&state.round>0){
      if(checkFailure(state))return;
      if(state.round>=exercise.routing.deadline[exercise.difficulty]){
        state.phase='failure';state.failureReason='Restoration window expired';addLog(state,'The restoration window closes before the network is restored.');return;
      }
    }
    if(exercise.containment&&state.round>0){
      if(checkFailure(state))return;
      const occupants=controlStatus(state).map(z=>z.held?unitAt(state,z.x,z.y).id:null);
      state.containmentChecks.push({round:state.round,occupants});
      const complete=escalationStatus(state).complete;
      state.controlHeld=complete&&occupants.every(Boolean)?state.controlHeld+1:0;
      addLog(state,!complete?'Hold not yet active · Reinforcements pending.':occupants.every(Boolean)?'Stations held at round end · '+state.controlHeld+'/'+controlRequired(state)+'.':'Station coverage broken · hold reset.');
      if(state.controlHeld===controlRequired(state)){state.phase='victory';addLog(state,exercise.victory+'.');return;}
      if(state.round>=escalationStatus(state).deadline){state.phase='failure';state.failureReason='Containment deadline expired';addLog(state,'Containment window closed before all stations were secured.');return;}
    }
    if(exercise.escalation&&!exercise.containment&&state.round>0){
      if(checkFailure(state))return;
      if(state.round>=escalationStatus(state).deadline){
        state.phase='failure';state.failureReason='Escalation deadline expired';addLog(state,'Exercise deadline reached before all objectives were complete.');return;
      }
    }
    if(state.round>0&&exercise.controlZones&&!exercise.containment){
      if(checkFailure(state))return;
      const held=controlStatus(state).every(z=>z.held);
      state.controlHeld=held?state.controlHeld+1:0;
      addLog(state,held?'Both stations held at round end · '+state.controlHeld+'/'+controlRequired(state)+'.':'Station coverage broken · hold count reset.');
      if(state.controlHeld>=controlRequired(state)){state.phase='victory';addLog(state,exercise.victory+'.');return;}
    }
    if(exercise.evacuation&&state.evacStart!==undefined&&state.round>=evacuationDeadline(state)){
      state.phase='failure';state.failureReason='Evacuation window expired';addLog(state,exercise.fieldPack==='extraction'?'The breakwater exits close before everyone withdraws.':'The exit gantry closes before everyone boards.');return;
    }
    if (state.departureStage === 'hold') {
      state.departureHeld = state.round - state.departureStart;
      if (checkFailure(state)) return;
    }
    const mission = battleMission(state);
    if (state.lockdownDeadline !== undefined && state.round >= state.lockdownDeadline) {
      state.phase = 'failure';
      state.failureReason = mission.logisticsPack==='cargo' ? 'Emergency stockroom sealed' : mission.fieldPack==='recovery' ? 'Service store sealed' : mission.cargoKeys ? 'Signal vault sealed' : mission.pickupDeadline ? 'Loading deck sealed' : mission.logLockdown ? 'Annex locked down' : 'Exchange locked down';
      addLog(state, mission.location + ' seals before the ' + mission.cargoName + ' reaches extraction.');
      return;
    }
    if (state.rescueDeadline !== undefined && state.round >= state.rescueDeadline) {
      state.phase = 'failure';
      state.failureReason = 'Lift shut down';
      addLog(state, 'The backup supply runs out before both workers reach the lift.');
      return;
    }
    const roundsHeld = mission.tracePanels ?
      (state.traceStart === undefined ? 0 : Math.max(0, state.round - state.traceStart)) : state.round;
    if (!mission.escalation && roundsHeld === mission.defense?.rounds) {
      state.phase = 'victory';
      addLog(state, missionFor(state.episode).victory + '.');
      return;
    }
    state.round++;
    if(state.directive==='surge')addLog(state,'Unstable Grid · marked tiles: '+gridHazards(state).join(' / ')+'.');
    if(state.directive==='gridcontrol')addLog(state,gridGroundedThrough(state)>=state.round?'Grid Control · grounded through round '+gridGroundedThrough(state)+'.':'Grid Control · marked tiles: '+gridHazards(state).join(' / ')+'.');
    closeLockdownShutters(state, mission);
    deployReinforcements(state, mission);
    if(mission.escalation)escalationDeployWave(state);
    state.index = 0;
    for (const unit of live(state)) {
      unit.counter = !unit.civilian;
      unit.status.slow = unit.status.pendingSlow;
      delete unit.status.pendingSlow;
    }
    state.order = live(state).sort(compareInitiative).map(unit => unit.id);
    state.initiative = Object.fromEntries(live(state).map(unit => [unit.id, stats(unit).speed]));
    beginTurn(state);
  }

  function closeLockdownShutters(state, mission) {
    if (!mission.shutters || state.lockdownDeadline === undefined) return;
    for (const [id, remaining] of Object.entries(mission.shutters)) {
      if (state.gates[id] !== 'open' || state.lockdownDeadline - state.round > remaining) continue;
      const { x, y, name } = mission.gates[id];
      if (unitAt(state, x, y) || (state.stationLog.dropped && !state.stationLog.carrier &&
          state.stationLog.x === x && state.stationLog.y === y)) continue;
      state.gates[id] = 'sealed';
      addLog(state, name + ' closes.');
    }
  }

  function deployReinforcements(state, mission) {
    const wave = mission.reinforcements?.[state.difficulty];
    if (!wave || state.round < wave.round || (state.reinforcementsArrived ?? 0) >= wave.count) return;
    const rules = difficulties[state.difficulty];
    for (const x of [9, 8]) {
      const index = state.reinforcementsArrived ?? 0;
      if (index >= wave.count || unitAt(state, x, 6)) continue;
      const branch = index === 0 ? 'Sword' : 'Gun';
      const enemy = scaledEnemy({
        id: 'yard-reinforcement-' + index, name: index === 0 ? 'Yard Runner' : 'Backup Gunner',
        hp: 15, attack: 1, speed: 4, dex: 1, x, y: 6, branch
      }, rules);
      state.units.push({ ...combatant(enemy, { branch }, 'enemy', 0), episode: state.episode });
      state.reinforcementsArrived = index + 1;
      addLog(state, enemy.name + ' enters at the south service road.');
    }
    if ((state.reinforcementsArrived ?? 0) < wave.count) {
      addLog(state, 'Reinforcements are waiting for an open entry tile.');
    }
  }

  function beginTurn(state) {
    while (state.phase === 'battle') {
      if (state.index >= state.order.length) {
        nextRound(state);
        return;
      }
      const unit = active(state);
      if (unit.hp <= 0 || unit.extracted) {
        state.index++;
        continue;
      }
      unit.guard = false;
      unit.overwatch = false;
      unit.activations = (unit.activations ?? 0) + 1;
      state.turn = { moved: false, acted: false, reposition: false };
      if (!unit.status.stun) return;
      addLog(state, unit.name + ' loses this activation to Stun.');
      unit.resistant = true;
      finishTurn(state, true);
    }
  }

  function escortScreen(state,crew) {
    const range=missionFor(state.episode)?.escort?.screenRange;
    if(!range||!crew?.civilian||crew.extracted)return null;
    return live(state).filter(u=>u.side==='ally'&&!u.civilian&&distance(u,crew)<=range)
      .sort((a,b)=>distance(a,crew)-distance(b,crew)||a.id.localeCompare(b.id))[0]??null;
  }
  function finishTurn(state, skipped = false) {
    if (state.phase !== 'battle') return;
    const unit = active(state);
    if (unit.hp > 0) {
      for (const [effect, damage] of [['burn', 3], ['poison', Math.ceil(unit.maxHP * 0.15)]]) {
        if (unit.status[effect]) {
          const before=unit.hp;
          unit.hp = Math.max(0, unit.hp - damage);
          trackDamage(state,null,unit,before);
          if (--unit.status[effect] === 0) delete unit.status[effect];
          addLog(state, unit.name + ' takes ' + damage + ' ' + effect + ' damage.');
        }
      }
      if(unit.hp>0){
        const damage=gridDamage(state,unit);
        if(damage){const before=unit.hp;unit.hp=Math.max(0,unit.hp-damage);trackDamage(state,null,unit,before);addLog(state,hazardName(state,unit)+' hits '+unit.name+' for '+damage+' HP.');}
      }
      if (!skipped) unit.resistant = false;
    }
    if (unit.status.smoke?.expires <= unit.activations) delete unit.status.smoke;
    if (unit.status.root > 1) unit.status.root--;
    else delete unit.status.root;
    for (const effect of ['stun', 'slow']) delete unit.status[effect];
    const mission = missionFor(state.episode);
    const ground = tile(unit.x, unit.y, state.episode);
    const serviceExit = mission.serviceExit && ground === 'H' && state.gates[mission.serviceExit] === 'open';
    if (unit.hp > 0 && state.stationLog?.carrier === unit.id && (ground === 'X' || serviceExit)) {
      state.phase = 'victory';
      addLog(state, unit.name + ' extracts with the ' + (missionFor(state.episode).cargoName ?? 'station log') + '.');
      return;
    }
    if(mission.evacuation&&unit.side==='ally'&&!unit.civilian&&unit.hp>0&&!unit.extracted&&ground==='X'&&evacuationOpen(state)){
      unit.extracted=true;
      if(state.evacStart===undefined){state.evacStart=state.round;addLog(state,'Withdrawal started. Evacuate everyone by end of round '+evacuationDeadline(state)+'.');}
      addLog(state,unit.name+(mission.fieldPack==='extraction'?' withdraws through the breakwater exit.':' withdraws through the aperture.'));
    }
    const canBoard = state.departureStage ? (unit.civilian ? state.departureStage === 'hold' :
      unit.side === 'ally' && state.departureStage === 'board') : unit.civilian;
    if (canBoard && unit.hp > 0 && tile(unit.x, unit.y, state.episode) === 'X') {
      const screen=unit.civilian&&mission.escort?.screenRange;
      const protector=screen&&escortScreen(state,unit);
      if(screen&&!protector)addLog(state,unit.name+' waits at extraction. Move a living recruit within '+screen+' tiles.');
      else {
        unit.extracted = true;
        if(protector)state.escortDepartures.push({crew:unit.id,escort:protector.id,round:state.round,x:protector.x,y:protector.y});
        addLog(state, unit.name + ' reaches extraction.'+(protector?' Escorted by '+protector.name+'.':''));
      }
    }
    if(state.academy&&academyPermission(state.academy.lesson)?.reserves&&!skipped&&unit.hp>0&&state.turn.acted&&
      state.reserve.used.some(e=>e.round===state.round&&e.actor===unit.id))state.academy.reserveCompleted=true;
    if (checkFailure(state)) return;
    state.index++;
    if (!skipped) beginTurn(state);
  }

  function checkFailure(state) {
    if(state.workshop)return workshopEnd(state);
    const mission = missionFor(state.episode);
    if(mission.engineering||mission.stabilization){
      if(!live(state).some(u=>u.side==='ally'&&!u.civilian)){state.phase='failure';state.failureReason='Squad defeated';return true;}
      return false;
    }
    if(mission.signal){
      const d=signalStatus(state);
      if(!live(state).some(u=>u.side==='ally'&&!u.civilian)||d?.lost){
        state.phase='failure';state.failureReason=d?.lost?'Evidence carrier lost':'Squad defeated';return true;
      }
      return false;
    }
    if(mission.medical){
      const d=medicalStatus(state);
      if(!live(state).some(u=>u.side==='ally'&&!u.civilian)||d?.lost.length){
        state.phase='failure';state.failureReason=d?.lost.length?'A casualty carrier was lost':'Squad defeated';return true;
      }
      return false;
    }
    if(mission.routing){
      if(!live(state).some(u=>u.side==='ally'&&!u.civilian)){state.phase='failure';state.failureReason='Squad defeated';return true;}
      return false;
    }
    if(mission.containment){
      const standing=live(state).filter(u=>u.side==='ally'&&!u.civilian).length;
      if(standing<mission.controlZones.length||mission.defense&&state.relayIntegrity<=0){
        state.phase='failure';state.failureReason=mission.defense&&state.relayIntegrity<=0?'Relay destroyed':'Too few recruits to hold the stations';return true;
      }
      return false;
    }
    if(mission.escalation){
      if(!live(state).some(u=>u.side==='ally'&&!u.civilian)||mission.defense&&state.relayIntegrity<=0){
        state.phase='failure';state.failureReason=mission.defense&&state.relayIntegrity<=0?'Relay destroyed':'Squad defeated';return true;
      }
      const status=escalationStatus(state);
      if(status.complete&&!status.remaining&&status.secured===(mission.escalationBays?.length??0)){
        state.phase='victory';addLog(state,mission.victory+'.');return true;
      }
      return false;
    }
    if(mission.controlZones&&live(state).filter(unit=>unit.side==='ally'&&!unit.civilian).length<mission.minSquad){
      state.phase='failure';state.failureReason='Too few recruits to hold both stations';return true;
    }
    if(mission.evacuation){
      const squad=state.units.filter(unit=>unit.side==='ally'&&!unit.civilian);
      if(squad.some(unit=>unit.hp<=0)){state.phase='failure';state.failureReason='A deployed recruit was lost';return true;}
      if(squad.length&&squad.every(unit=>unit.extracted)){state.phase='victory';addLog(state,mission.victory+'.');return true;}
    }
    if (state.stationLog?.carrier) {
      const carrier = state.units.find(unit => unit.id === state.stationLog.carrier);
      if (carrier.hp <= 0) {
        state.stationLog = { x: carrier.x, y: carrier.y, carrier: null, dropped: true };
        addLog(state, carrier.name + ' drops the ' + (mission.cargoName ?? 'station log') + '.');
      }
    }
    const crew = state.units.filter(unit => unit.civilian);
    if ((mission.rescueWindow || mission.escort?.requireAll) && crew.some(unit => unit.hp <= 0)) {
      state.phase = 'failure';
      state.failureReason = mission.aftermath ? 'An evacuee was lost' : 'A maintenance worker was lost';
      addLog(state, 'Both civilians must reach extraction.');
      return true;
    }
    if (state.departureStage) {
      if (state.departureStage === 'hold' && crew.every(unit => unit.extracted || unit.hp <= 0)) {
        if (!crew.some(unit => unit.extracted)) {
          state.phase = 'failure';
          state.failureReason = 'Crew lost';
          return true;
        }
        if (state.departureHeld >= battleMission(state).departure.rounds) {
          state.departureStage = 'board';
          addLog(state, 'Platform secured. Get the squad aboard.');
        }
      }
      if (state.departureStage === 'board' && !live(state).some(unit => unit.side === 'ally' && !unit.civilian) &&
          state.units.some(unit => !unit.civilian && unit.extracted)) {
        state.phase = 'victory';
        addLog(state, missionFor(state.episode).victory + '.');
        return true;
      }
    } else if (crew.length && crew.every(unit => unit.extracted || unit.hp <= 0)) {
      state.phase = crew.some(unit => unit.extracted) ? 'victory' : 'failure';
      if (state.phase === 'failure') state.failureReason = 'Crew lost';
      return true;
    }
    if (state.practice && !live(state).some(unit => unit.side === 'enemy')) {
      state.phase = 'victory';
      return true;
    }
    if (!live(state).some(unit => unit.side === 'ally' && !unit.civilian)) {
      state.phase = 'failure';
      return true;
    }
    if (mission.commander && !state.commander.relays.length &&
        !live(state).some(unit => unit.id === mission.commander.id)) {
      state.phase = 'victory';
      addLog(state, mission.victory + '.');
      return true;
    }
    if (mission.sweep && state.searched.length === (mission.sweepCount ?? 2) && !live(state).some(unit => unit.side === 'enemy')) {
      state.phase = 'victory';
      addLog(state, mission.victory + '.');
      return true;
    }
    return false;
  }

  function applyStatus(unit, effect, turns) {
    if (effect === 'stun' && unit.resistant) return false;
    const key = effect === 'slow' ? 'pendingSlow' : effect;
    unit.status[key] = effect === 'burn' || effect === 'poison'
      ? (unit.status[key] ?? 0) + turns : turns;
    return true;
  }

  function reachable(state, unit, parents) {
    const costs = new Map([[point(unit.x, unit.y), 0]]);
    const queue = [[unit.x, unit.y]];
    const destinations = [];
    if (unit.status.root || unit.status.stun) return destinations;
    const slipPast = unit.side === 'ally' && unit.branch === 'Daggers';
    const limit = state.turn?.advanceLimit===2 && unit.id===active(state)?.id ? Math.min(2,stats(unit).move) : stats(unit).move;
    for (const [x, y] of queue) {
      const cost = costs.get(point(x, y));
      if (cost >= limit) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        const key = point(nx, ny);
        const occupant = unitAt(state, nx, ny);
        if (blocked(nx, ny, state.episode, state) || costs.has(key) || (occupant && occupant.side !== unit.side && !slipPast)) continue;
        costs.set(key, cost + 1);
        parents?.set(key, { x, y });
        queue.push([nx, ny]);
        if (!occupant) destinations.push({ x: nx, y: ny });
      }
    }
    return destinations;
  }

  function dispatchEntry(state, unit, path) {
    const lockdown = missionFor(state.episode).lockdown;
    if (!lockdown || state.lockdownDeadline !== undefined || unit.side !== 'ally' || unit.civilian ||
        !path.some(({ x, y }) => ['O', 'D'].includes(tile(x, y, state.episode)))) return;
    const rounds = lockdown[battleDifficulty(state)];
    state.lockdownDeadline = state.round + rounds;
    addLog(state, 'Dispatch entry detected. Extract by the end of round ' + state.lockdownDeadline + '.');
  }

  function movementPath(state, x, y) {
    const unit = active(state);
    if (state.phase !== 'battle' || state.turn.moved || (state.turn.acted && !state.turn.reposition)) return null;
    const parents = new Map();
    if (!reachable(state, unit, parents).some(p => p.x === x && p.y === y)) return null;
    const path = [{ x, y }];
    let previous = parents.get(point(x, y));
    while (previous) {
      path.push(previous);
      previous = parents.get(point(previous.x, previous.y));
    }
    return path.reverse();
  }

  function move(state, x, y, rng = Math.random) {
    const unit = active(state);
    const path = movementPath(state, x, y);
    if (!path) return false;
    dispatchEntry(state, unit, path);
    state.onMove?.(unit, path);
    trackCombat(state,unit,'tilesMoved',path.length-1);
    Object.assign(unit, { x, y });
    state.turn.moved = true;
    if(state.academy&&state.turn.advanceLimit===2&&state.tactical?.used.some(e=>e.id==='advance'&&e.round===state.round&&e.actor===unit.id)){
      state.academy.advanceCompleted=true;academyEnd(state);
    }
    if (tile(x, y, state.episode) === '~') applyStatus(unit, 'burn', 2);
    if (unit.side === 'enemy') {
      for (const watcher of live(state)) {
        if (unit.hp <= 0) break;
        if (!watcher.overwatch || watcher.status.stun || !inRange(watcher, unit, stats(watcher).range, state)) continue;
        watcher.overwatch = false;
        addLog(state, watcher.name + ' fires from Overwatch.');
        strike(state, watcher, unit, null, rng, false);
      }
    }
    return true;
  }

  function inRange(a, b, [min, max], state) {
    const d = distance(a, b);
    if (d < min || d > max) return false;
    // Trace a center-to-center ray. Walls block line of sight.
    for (let step = 1; step < d * 2; step++) {
      const fraction = step / (d * 2);
      if (blocked(Math.round(a.x + (b.x - a.x) * fraction),
        Math.round(a.y + (b.y - a.y) * fraction), state?.episode ?? a.episode ?? b.episode, state, true)) return false;
    }
    return true;
  }

  function yardTerrain(x, y, episode) {
    const mission = missionFor(episode);
    if (!mission?.coverFacings) return null;
    const symbol = tile(x, y, episode);
    return {
      high: (mission.highGroundTiles ?? 'KAa').includes(symbol),
      stairs: symbol === 'U',
      cover: mission.coverFacings[point(x, y)]
    };
  }

  function terrainModifiers(attacker, defender, state) {
    const episode = state?.episode ?? attacker.episode ?? defender.episode;
    const from = yardTerrain(attacker.x, attacker.y, episode);
    const to = yardTerrain(defender.x, defender.y, episode);
    const dx = attacker.x - defender.x;
    const dy = attacker.y - defender.y;
    const covered = to?.cover === 'east' ? dx > 0 && dx >= Math.abs(dy) :
      to?.cover === 'west' ? dx < 0 && -dx >= Math.abs(dy) :
      to?.cover === 'north' ? dy < 0 && -dy >= Math.abs(dx) :
      to?.cover === 'south' && dy > 0 && dy >= Math.abs(dx);
    return {
      highHit: from?.high && !to?.high && distance(attacker, defender) > 1 ? 10 : 0,
      coverAvo: covered ? 12 : 0,
      flanked: Boolean(to?.cover && !covered)
    };
  }

  function commanderTarget(state, unit) {
    return state?.commander && unit.id === missionFor(state.episode).commander.id;
  }

  function forecast(a, b, skill, state) {
    const offense = stats(a), defense = stats(b);
    const isCommander = commanderTarget(state, b);
    const shielded = Boolean(isCommander && state.commander.relays.length);
    const recovering = Boolean(isCommander && state.commander.recovering);
    const damage = shielded ? 0 : Math.max(1, offense.attack + (skill?.power ?? 0) - defense.defense) + (recovering ? 4 : 0);
    const terrain = terrainModifiers(a, b, state);
    const hit = shielded ? 0 : clamp(offense.hit - defense.avo + terrain.highHit - terrain.coverAvo);
    const postHit = { ...b, status: { ...b.status } };
    if (skill?.effect) applyStatus(postHit, ...skill.effect);
    const pushed = skill?.push && pushTile(state, a, b);
    if (pushed) Object.assign(postHit, pushed);
    let counterReason = '';
    if (shielded) counterReason = 'Disable both shield relays first.';
    else if (recovering) counterReason = 'The commander is recovering.';
    else if (!hit) counterReason = 'The opening attack cannot hit.';
    else if (damage >= b.hp) counterReason = 'A hit defeats the defender.';
    else if (skill?.safe) counterReason = 'This Skill avoids counters.';
    else if (!b.counter) counterReason = 'Defender already spent their counter.';
    else if (postHit.status.stun) counterReason = 'Stun prevents retaliation.';
    else if (!inRange(postHit, a, defense.range, state)) counterReason = 'Attacker is outside the defender’s reach.';
    const counter = !counterReason;
    const counterTerrain = counter ? terrainModifiers(postHit, a, state) : null;
    return {
      shielded, recovering, damage, hit, critDamage: Math.ceil(damage * 1.5), crit: clamp(offense.crit),
      counter, counterReason, terrain, counterTerrain,
      counterHit: counter ? clamp(stats(postHit).hit - offense.avo + counterTerrain.highHit - counterTerrain.coverAvo) : 0,
      counterDamage: counter ? Math.max(1, defense.attack - offense.defense) : 0,
      counterCrit: counter ? clamp(defense.crit) : 0
    };
  }

  function pushTile(state, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const horizontal = Math.abs(dx) >= Math.abs(dy);
    const x = b.x + (horizontal ? Math.sign(dx) : 0);
    const y = b.y + (horizontal ? 0 : Math.sign(dy));
    return state && !blocked(x, y, state.episode, state) && !unitAt(state, x, y) ? { x, y } : null;
  }

  function strike(state, a, b, skill, rng, retaliation = false) {
    const { damage, hit, crit, critDamage } = forecast(a, b, skill, state);
    if (rng() * 100 >= hit) {
      trackStrike(state,a,b,b.hp,false,false,retaliation);
      state.onStrike?.(a, b, skill, 0, retaliation);
      addLog(state, a.name + (retaliation ? ' counters and misses ' : ' misses ') + b.name + '.');
      return false;
    }
    const critical = rng() * 100 < crit;
    const amount = critical ? critDamage : damage;
    const before=b.hp;
    b.hp = Math.max(0, b.hp - amount);
    trackStrike(state,a,b,before,true,critical,retaliation);
    const effect = b.hp > 0 && skill?.effect &&
      !(skill.effect[0] === 'stun' && b.resistant) ? skill.effect[0] : '';
    state.onStrike?.(a, b, skill, amount, retaliation, effect, b.guard, critical);
    addLog(state, a.name + (retaliation ? ' counters ' : ' hits ') + b.name + ' for ' +
      amount + (critical ? ' (critical).' : '.'));
    return true;
  }

  function ready(unit, name) {
    return Math.max(0, (unit.cooldowns[name] ?? 0) - (unit.activations ?? 0));
  }

  function attackBlock(state, target, name = '') {
    const a = active(state);
    const skill = skills[name];
    if (state.phase !== 'battle' || state.turn.acted || !a || a.civilian) return 'Action unavailable this activation.';
    if (!target || target.extracted || target.hp <= 0 ||
        (target.side === a.side) !== isAid(skill)) return 'Choose a valid unit.';
    if (commanderTarget(state, target) && state.commander.relays.length) {
      return 'Shield active. Disable both relays to attack the commander.';
    }
    if (name && (!skill || (!a.skills?.includes(name) && a.aiSkill !== name))) return 'Skill is not equipped.';
    if (skill?.enemyOnly&&a.side!=='enemy') return 'Hostile ability only.';
    if (skill?.enemyOnly&&skill===skills['Field Stabilizer']&&target.id===a.id) return 'Choose another living hostile.';
    if (name && ready(a, name)) return 'Skill is on cooldown.';
    const range = skill?.range ?? stats(a).range;
    const distanceToTarget = distance(a, target);
    if (distanceToTarget < range[0] || distanceToTarget > range[1]) {
      return 'Target is ' + distanceToTarget + ' tiles away. This action reaches ' + range.join('–') + ' tiles.';
    }
    return inRange(a, target, range, state) ? '' : 'A wall or closed gate blocks the line of sight to ' + target.name + '.';
  }

  function attack(state, target, name = '', rng = Math.random, linkedPartner) {
    const a = active(state);
    const skill = skills[name];
    if (attackBlock(state, target, name) || (linkedPartner && (name || linkBlock(state,'assault',linkedPartner,target)))) return false;
    state.turn.acted = true;
    const link=linkedPartner?spendLink(state,'assault',a,linkedPartner,target):null;
    if (skill) a.cooldowns[name] = a.activations + skill.cd + 1;
    if(skill?.enemyOnly)addLog(state,a.name+' uses '+name+' on '+target.name+'.');
    if (isAid(skill)) {
      let healing = 0;
      if (skill.clear) {
        delete target.status.burn;
        delete target.status.poison;
        addLog(state, a.name + ' clears Burn and Poison from ' + target.name + '.');
      }
      if (skill.heal) {
        const restored = Math.min(skill.heal, target.maxHP - target.hp);
        healing = restored;
        target.hp += restored;
        trackCombat(state,a,'healing',restored);
        addLog(state, a.name + ' restores ' + restored + ' HP to ' + target.name + '.');
      }
      if (skill.smoke) {
        target.status.smoke = { expires: (target.activations ?? 0) + 1 };
        addLog(state, a.name + ' conceals ' + target.name + '.');
      }
      state.onAid?.(a, target, { name, healing, clear: Boolean(skill.clear), smoke: Boolean(skill.smoke), heal: Boolean(skill.heal) });
      return true;
    }
    if(state.academy&&a.side==='ally'&&target.side==='enemy'&&state.turn.moved)state.academy.moveAttack=true;
    const hit=strike(state, a, target, skill, rng);
    if (hit) {
      if (target.hp > 0 && skill?.effect && applyStatus(target, ...skill.effect)) {
        addLog(state, target.name + ' gains ' + skill.effect[0] + '.');
      }
      if (target.hp > 0 && skill?.push) {
        const landing = pushTile(state, a, target);
        if (landing) {
          Object.assign(target, landing);
          dispatchEntry(state, target, [landing]);
          if (tile(landing.x, landing.y, state.episode) === '~') applyStatus(target, 'burn', 2);
        }
      }
      if (skill?.reposition) {
        state.turn.reposition = true;
        state.turn.moved = false;
      }
      if (target.hp > 0 && !(commanderTarget(state, target) && state.commander.recovering) && !skill?.safe && target.counter && !target.status.stun &&
          inRange(target, a, stats(target).range, state)) {
        target.counter = false;
        strike(state, target, a, null, rng, true);
      }
    }
    if(link){
      if(!hit)link.outcome='primary-miss';
      else if(target.hp<=0)link.outcome='target-down';
      else if(a.hp<=0)link.outcome='initiator-down';
      else{
        const shot=linkForecast(state,linkedPartner,target);
        const supportHit=rng()*100<shot.hit;
        const damage=supportHit?shot.damage:0;
        const before=target.hp;
        target.hp=Math.max(0,target.hp-damage);
        trackStrike(state,linkedPartner,target,before,supportHit);
        link.outcome=supportHit?'followup-hit':'followup-miss';
        state.onStrike?.(linkedPartner,target,null,damage,false,'',target.guard,false,'Linked Assault');
        addLog(state,linkedPartner.name+' · Linked Assault '+(supportHit?'hits '+target.name+' for '+damage+'.':'misses '+target.name+'.'));
      }
    }
    if (!checkFailure(state) && a.hp <= 0) finishTurn(state);
    return true;
  }

  function consumeSupply(state, unit, index, detail) {
    const name = unit.items.splice(index, 1)[0];
    state.suppliesUsed++;
    trackCombat(state,unit,'supplies');
    if (detail) state.fieldKitUses.push({ name, detail });
    state.turn.acted = true;
  }

  function defendedRelay(state) {
    const mission = missionFor(state.episode);
    if (mission.tracePanels && state.traceStart === undefined) return null;
    return state.departureStage === 'hold' ? mission.departure : mission.defense;
  }

  function relayPatchAvailable(state, x, y, index) {
    const unit = active(state), relay = defendedRelay(state);
    return Boolean(!supplySealed(state) && !gauntletSupplyBlocked(state) && relay && state.phase === 'battle' && !state.turn.acted && unit.side === 'ally' &&
      unit.items[index] === 'Relay Patch' && x === relay.x && y === relay.y &&
      distance(unit, relay) <= 1 && state.relayIntegrity < relay.integrity &&
      unitAt(state, x, y)?.side !== 'enemy');
  }

  function useRelayPatch(state, x, y, index) {
    if (!relayPatchAvailable(state, x, y, index)) return false;
    state.relayIntegrity++;
    consumeSupply(state, active(state), index, 'Restored 1 relay integrity');
    addLog(state, 'Relay Patch restores 1 integrity.');
    return true;
  }

  function itemTargetAvailable(state, target, index, handoff = false) {
    const unit = active(state);
    const item = items[unit.items[index]];
    if (state.phase !== 'battle' || state.turn.acted || unit.civilian || !item || !target ||
        target.extracted || target.hp <= 0 || target.side !== unit.side) return false;
    if (handoff) return !target.civilian && adjacent(unit, target) && target.items.length < target.cap;
    return !supplySealed(state) && !gauntletSupplyBlocked(state) && !item.relay && distance(unit, target) <= 1 &&
      (!item.crewOnly || (target.civilian && target.hp < target.maxHP));
  }

  function itemAction(state, target, index, handoff = false) {
    if (!itemTargetAvailable(state, target, index, handoff)) return false;
    const unit = active(state);
    const item = items[unit.items[index]];
    const name = unit.items[index];
    if (handoff) {
      target.items.push(unit.items.splice(index, 1)[0]);
      trackCombat(state,unit,'handoffs');
      state.turn.acted = true;
    } else {
      const healing = item.heal ? Math.min(target.maxHP - target.hp, item.heal) : 0;
      let detail = '';
      target.hp += healing;
      trackCombat(state,unit,'healing',healing);
      if (item.clear) delete target.status[item.clear];
      if (item.crewOnly) detail = target.name + ' recovered ' + healing + ' HP';
      if (item.smoke) {
        target.status.smoke = { expires: (target.activations ?? 0) + 1 };
        detail = target.name + ' gained +25 AVO';
      }
      consumeSupply(state, unit, index, detail);
      state.onAid?.(unit, target, { name, healing, clear: Boolean(item.clear), smoke: Boolean(item.smoke), heal: Boolean(item.heal) });
      if(state.academy&&unit.side==='ally'&&healing>0)state.academy.medical=true;
    }
    addLog(state, unit.name + (handoff ? ' hands off ' : ' uses ') + name + ' → ' + target.name + '.');
    if(state.academy)academyEnd(state);
    return true;
  }

  function interaction(state, x, y) {
    const unit = active(state);
    if (state.phase !== 'battle' || state.turn.acted || unit.side !== 'ally' || unit.civilian) return {};
    const distanceToTile = distance(unit, { x, y });
    const control=gridControls(state).find(c=>c.x===x&&c.y===y);
    if(control){
      if(unit.hp<=0||unit.extracted||unit.status.stun)return {message:'A living, unstunned squad recruit must operate the control.'};
      if(control.used)return {message:control.title+' already spent.'};
      if(distanceToTile>1)return {message:'Move adjacent to '+control.title+' (or onto its tile).'};
      if(unitAt(state,x,y)?.side==='enemy')return {message:'Clear the hostile off the control first.'};
      if(gridGroundedThrough(state)>=state.round)return {message:'The grid is already grounded.'};
      if(state.gridControlsUsed.some(e=>e.round===state.round))return {message:'Only one grid control can be used per round.'};
      const marked=control.id==='ground'?[]:gridControlPattern(state.episode,state.round,true);
      return {kind:'grid-control',control:control.id,marked,
        message:control.title+' · '+control.detail+' Costs this action. '+(operations[state.episode]?.routing?'Native routing arcs are unaffected. ':operations[state.episode]?.stabilization?'Moving plumes are unaffected. ':'')+(marked.length?'New marked tiles: '+marked.join(' / ')+'.':'No marked tiles until round '+(state.round+2)+'.')};
    }
    const symbol = tile(x, y, state.episode);
    const stabilization=stabilizationStatus(state);
    if(stabilization&&symbol==='P'){
      const target=point(x,y),site=stabilization.sites.find(z=>z.key===target);
      if(unit.hp<=0||unit.extracted||unit.status.stun)return {message:'A living, unstunned recruit must act.'};
      if(unitAt(state,x,y)?.side==='enemy')return {message:'Clear the hostile off the objective first.'};
      if(site?.locked)return {message:'First seal '+stabilization.sites.filter(z=>site.requires.includes(z.key)&&!z.stabilized).map(z=>z.name).join(' and ')+'.'};
      if(site?.stabilized)return {message:site.name+' is already sealed.'};
      if(!site&&!stabilization.ready)return {message:'Seal every source before purging the system.'};
      const kind=stabilizationAction(operations[state.episode],stabilization.sites,unit,unit,target);
      if(!kind)return {message:'Move onto or beside the target. Gun users can isolate an open source from two tiles with clear sight.'};
      const effect={purge:'Purge the system to finish the operation',isolate:'Isolate the source to halve plume damage',
        remote:'Remote isolation · halve plume damage',seal:'Seal the source to stop its plume',override:'Vey override · isolate and seal in one action'};
      return {kind:'stabilization-'+kind,message:effect[kind]+'. Costs this action.'};
    }
    const eng=engineeringStatus(state);
    if(eng&&symbol==='P'){
      const target=point(x,y),site=eng.sites.find(z=>z.key===target);
      if(unit.hp<=0||unit.extracted||unit.status.stun)return {message:'A living, unstunned recruit must act.'};
      if(distanceToTile>1)return {message:'Move adjacent to or onto the engineering tile.'};
      if(unitAt(state,x,y)?.side==='enemy')return {message:'Clear the hostile off the objective first.'};
      if(target===eng.cache)return eng.cacheCollected?{message:'Material cache already collected.'}:{kind:'engineering-cache',message:'Collect '+eng.stock+' mission materials. Costs this action.'};
      if(target===eng.console)return eng.sites.every(z=>z.integrity===3)?{kind:'engineering-commission',message:'Commission every installation. Costs this action.'}:{message:'Restore every installation to full integrity first.'};
      if(!site)return {};
      if(site.integrity===3)return {message:'Installation already at full integrity.'};
      if(site.integrity===0)return eng.materials>=2?{kind:'engineering-build',message:'Build '+site.name+' for two materials. Costs this action.'}:{message:'Two mission materials required.'};
      return eng.materials>=1?{kind:'engineering-repair',message:'Repair '+site.name+' for one material. Costs this action.'}:{message:'One mission material required.'};
    }
    const sig=signalStatus(state);
    if(sig&&['P','X'].includes(symbol)){
      const target=point(x,y);
      if(unit.hp<=0||unit.extracted||unit.status.stun)return {message:'A living, unstunned recruit must act.'};
      if(symbol==='X'){
        if(distanceToTile!==0)return {message:'Stand on an exit to extract evidence.'};
        return sig.carrier===unit.id?{kind:'signal-extract',message:'Extract evidence. Costs this action.'}:{message:'Only the evidence carrier can extract.'};
      }
      if(distanceToTile>1)return {message:'Move adjacent to or onto the objective tile.'};
      if(unitAt(state,x,y)?.side==='enemy')return {message:'Clear the hostile off the objective first.'};
      if(target===sig.archive.key)return sig.carrier?{message:'Evidence already recovered.'}:sig.decoded.length!==sig.nodes.length?{message:'Decode all signal nodes first.'}:{kind:'signal-collect',message:'Recover evidence. Costs this action.'};
      const node=sig.nodes.find(n=>n.key===target);
      return node&&!sig.decoded.includes(target)?{kind:'signal-scan',message:'Decode '+node.name+'. Costs this action.'}:{message:'Signal already decoded.'};
    }
    const med=medicalStatus(state);
    if(med&&['P','X'].includes(symbol)){
      const target=point(x,y),carried=med.patients.find(p=>p.carrier===unit.id);
      if(unit.hp<=0||unit.extracted||unit.status.stun)return {message:'A living, unstunned recruit must act.'};
      if(symbol==='X'){
        if(distanceToTile!==0)return {message:'Stand on an extraction tile to evacuate a casualty.'};
        return carried?{kind:'medical-evacuate',patient:carried.key,message:'Evacuate '+carried.name+'. Costs this action.'}:{message:'No casualty carried by this recruit.'};
      }
      if(distanceToTile>1)return {message:'Move adjacent to or onto the objective tile.'};
      if(unitAt(state,x,y)?.side==='enemy')return {message:'Clear the hostile off the objective first.'};
      if(target===med.cache.key)return med.cacheCollected?{message:'Mission cache already collected.'}:{kind:'medical-cache',patient:null,message:'Collect '+med.cache.kits+' mission kit(s). Costs this action.'};
      const p=med.patients.find(p=>p.key===target);
      if(p?.status==='injured')return med.kits?{kind:'medical-stabilize',patient:p.key,message:'Stabilize '+p.name+' using one mission kit. Costs this action.'}:{message:'No mission kits left; collect the cache.'};
      if(p?.status==='stable')return carried?{message:'This recruit already carries a casualty.'}:{kind:'medical-carry',patient:p.key,message:'Carry '+p.name+'. Costs this action.'};
      return {message:'Casualty already '+(p?.status??'removed')+'.'};
    }
    const routing=routingStatus(state);
    if(routing&&symbol==='P'){
      const node=routing.nodes.find(n=>n.x===x&&n.y===y);
      if(!node)return {message:'Unknown routing node.'};
      if(unit.hp<=0||unit.extracted||unit.status.stun)return {message:'A living, unstunned recruit must operate this node.'};
      if(distanceToTile>1)return {message:'Move adjacent to '+node.name+' (or onto its tile).'};
      if(unitAt(state,x,y)?.side==='enemy')return {message:'Clear the hostile off this node first.'};
      if(node.status!=='ready')return {message:node.name+' · '+node.status+'. Complete the current routing stage first.'};
      return {kind:'route-node',message:'Activate '+node.name+'. Costs this action.'+(node.stage===2?' This selects the route. New exposed tiles: '+operations[state.episode].routing.branches[operations[state.episode].routing.stages[1].findIndex(n=>n.key===node.key)].join(' / ')+'.':'')};
    }
    const shieldRelay = missionFor(state.episode).commander?.relays[symbol];
    if (shieldRelay) {
      if (distanceToTile > 1) return { message: 'Move adjacent to the shield relay.' };
      if (unitAt(state, x, y)?.side === 'enemy') return { message: 'Clear the relay tile first.' };
      return state.commander.relays.includes(symbol) ? { kind: 'disable-shield', message: 'Disable ' + shieldRelay + ' relay.' } :
        { message: 'This shield relay is offline.' };
    }
    if (symbol === 'R') {
      if (!defendedRelay(state)) return { message: 'The signal is inactive in this phase.' };
      if (!unit.technician) return { message: 'Protect the relay until evacuation is complete.' };
      if (distanceToTile > 1) return { message: 'Move adjacent to repair the relay.' };
      if (unitAt(state, x, y)?.side === 'enemy') return { message: 'Clear the enemy off this tile first.' };
      if (state.relayIntegrity === defendedRelay(state).integrity) return { message: 'Relay is at full integrity.' };
      return { kind: 'repair', message: 'Restore up to two relay integrity.' };
    }
    if (symbol === 'L') {
      if (!state.powered) return { message: 'The lift needs power from the south junction.' };
      return distanceToTile === 0 ? { kind: 'finish', message: 'Extract aboard the freight lift.' }
        : { message: 'Move a squad member onto the lift tile to extract.' };
    }
    if (distanceToTile > 1) return { message: 'Move adjacent to interact.' };
    const tracePanels = missionFor(state.episode).tracePanels;
    if (tracePanels?.[symbol]) {
      if (state.traceStart !== undefined) return { message: 'The trace is already running.' };
      if (state.traceActivated?.includes(symbol)) return { message: 'This panel is already online. Activate the remaining panel.' };
      if (unitAt(state, x, y)?.side === 'enemy') return { message: 'Clear the enemy off the panel first.' };
      return { kind: 'start-trace', message: 'Start the trace from the ' + tracePanels[symbol] + '.' };
    }
    const stationLog = state.stationLog;
    if (stationLog && !stationLog.carrier && stationLog.x === x && stationLog.y === y) {
      const keys=missionFor(state.episode).cargoKeys;
      if(keys&&!keys.every(key=>state.searched.includes(key)))return {message:missionFor(state.episode).logisticsPack==='cargo'?'The supplies are locked. Recover both access keys first.':missionFor(state.episode).fieldPack==='recovery'?'The service lockbox is locked. Recover both terminal keys first.':'The archive is locked. Recover both terminal keys first.'};
      return unitAt(state, x, y)?.side === 'enemy' ?
        { message: 'Clear the enemy off the objective first.' } :
        { kind: 'station-log', message: 'Take the ' + (missionFor(state.episode).cargoName ?? 'station log') + '. It uses no supply slots.' };
    }
    if (symbol === 'Q') {
      if(missionFor(state.episode).escalation&&!escalationStatus(state).complete)return {message:'Terminals unlock after the final reinforcement arrives.'};
      if (unitAt(state, x, y)?.side === 'enemy') return { message: 'Clear the enemy off the bay first.' };
      return state.searched.includes(point(x, y)) ? { message: 'This bay has been searched.' } :
        { kind: 'sweep-bay', message: missionFor(state.episode).escalation ? 'Secure this terminal record.' : missionFor(state.episode).cargoKeys ? 'Recover this terminal key.' : (missionFor(state.episode).deepworks||missionFor(state.episode).fieldPack==='recon') ? 'Search the survey bay.' : missionFor(state.episode).aftermath === 'command' ? 'Search the dispatch bay.' : 'Search the maintenance bay.' };
    }
    if (['P', 'V', 'S'].includes(symbol) && unitAt(state, x, y)?.side === 'enemy') {
      return { message: 'Clear the enemy off this tile first.' };
    }
    if (symbol === 'F') {
      if (state.departureStage !== 'controls') return { message: 'The boarding lane is open.' };
      if (unitAt(state, x, y)?.side === 'enemy') return { message: 'Clear the enemy off the controls first.' };
      const spaces = missionFor(state.episode).departure.crew;
      if (spaces.some(p => unitAt(state, p.x, p.y))) return { message: 'Clear the two crew entry tiles below the console.' };
      return { kind: 'departure', message: 'Open the platform and call in the crew.', crewSpaces: spaces };
    }
    const caller = missionFor(state.episode).escort?.caller;
    if (caller && symbol === 'a') {
      if (state.gates.A === 'open') return { message: 'The service exit is open.' };
      if (unitAt(state, x, y)?.side === 'enemy') return { message: 'Clear the enemy off the console first.' };
      if (unitAt(state, caller.x, caller.y)) return { message: 'Clear the tile east of the console for the caller.' };
      return { kind: 'caller-release', message: 'Restore exit controls and release the caller.', crewSpaces: [caller] };
    }
    if (state.gates) {
      const gate = symbol.toUpperCase();
      if (unitAt(state, x, y)?.side === 'enemy') return { message: 'Clear the enemy off this tile first.' };
      if (symbol === 'J') return Object.values(state.gates).includes('offline') ?
        { message: 'Bring both breakers online first.' } : { kind: 'finish', message: 'Restore the junction.' };
      if (missionFor(state.episode).shutters?.[gate]) {
        return { message: state.gates[gate] === 'open' ? 'The lockdown shutter is raised.' : 'A lockdown shutter has sealed this passage.' };
      }
      if (Object.hasOwn(state.gates, gate)) {
        if (symbol !== gate) return state.gates[gate] === 'offline' ?
          { kind: 'breaker', gate, message: state.episode === 'freightyard' ? 'Raise the cargo gate.' : state.episode === 'northannex' ? 'Open the southeast service exit.' :
            'Activate the ' + missionFor(state.episode).gates[gate].name.toLowerCase() + ' breaker.' } :
          { message: 'This breaker is online.' };
        if (state.gates[gate] === 'damaged') return unit.technician ?
          { kind: 'gate-repair', gate, message: 'Repair and reopen this gate.' } :
          { message: 'Vey can repair this damaged gate.' };
        return { message: state.gates[gate] === 'offline' ? 'Activate the matching breaker first.' : 'Gate is open.' };
      }
    }
    if (symbol === 'S') {
      if (state.searched.includes(point(x, y))) return { message: 'This site has already been checked.' };
      const escort = missionFor(state.episode).escort;
      if (missionFor(state.episode).rescueWindow && !state.powered) {
        return { message: 'Restore lift power before opening the shelter.' };
      }
      const found = x === escort.site.x && y === escort.site.y;
      const spaces = [[x,y], [x,y+1], [x-1,y], [x+1,y], [x,y-1]]
        .filter(([cx, cy]) => !blocked(cx, cy, state.episode, state) && !unitAt(state, cx, cy));
      if (found && spaces.length < escort.count) return { message: 'Clear more tiles around the workshop first.' };
      return { kind: 'search', message: 'Search this site.', crewSpaces: found ? spaces.slice(0, escort.count).map(([cx, cy]) => ({ x: cx, y: cy })) : [] };
    }
    if (symbol === 'V') return { kind: 'finish', message: 'Free the maintenance crew.' };
    if (symbol === 'P') return state.powered ? { message: 'The junction is already online.' }
      : { kind: 'power', message: missionFor(state.episode).rescueWindow ? 'Power the rescue lift and start the countdown.' : 'Restore power to the freight lift.' };
    const pickup = missionFor(state.episode).pickup;
    if (x === pickup?.x && y === pickup.y && state.pickup) return { kind: 'pickup' };
    return { message: 'No available interaction here.' };
  }

  function spawnCrew(state, spaces) {
    for (const [index, position] of spaces.entries()) {
      const data = { id: 'crew-' + index, name: 'Crew ' + (index + 1), ...position, hp: 15 + difficulties[battleDifficulty(state)].crewHP,
        civilian: true, episode: state.episode };
      state.units.push({ ...combatant(data, { branch: 'Unarmed' }, 'ally', 0), counter: false });
    }
  }

  function interact(state, x, y, swap) {
    const unit = active(state);
    const { kind, crewSpaces, gate, control, patient } = interaction(state, x, y);
    if (!kind) return false;
    if(kind!=='pickup')trackCombat(state,unit,'interactions');
    if(kind.startsWith('stabilization-')){
      const m=operations[state.episode],event={kind:kind.slice('stabilization-'.length),target:point(x,y),round:state.round,actor:unit.id,x:unit.x,y:unit.y};
      state.stabilizationEvents.push(event);
      state.turn.acted=true;
      const site=m.stabilization.sites.find(z=>z.key===event.target);
      const action={purge:'System purged',isolate:'Plume damage halved',remote:'Remote isolation · plume damage halved',seal:'Source sealed',override:'Technician override · source sealed'};
      addLog(state,unit.name+' · '+(site?.name??'Purge console')+' · '+action[event.kind]+'.');
      if(event.kind==='purge'){state.phase='victory';addLog(state,m.victory+'.');}
      return true;
    }
    if(kind.startsWith('engineering-')){
      const m=missionFor(state.episode),event={kind:kind.slice(12),target:point(x,y),round:state.round,actor:unit.id,x:unit.x,y:unit.y};
      state.engineeringEvents.push(event);state.turn.acted=true;
      const d=engineeringStatus(state);
      addLog(state,unit.name+' · '+event.kind+' · '+(m.engineering.sites.find(z=>z.key===event.target)?.name??(event.target===m.engineering.cache?'Material cache':'Field control'))+'.');
      if(d.commissioned){state.phase='victory';addLog(state,m.victory+'.');}
      return true;
    }
    if(kind.startsWith('signal-')){
      const m=missionFor(state.episode),event={kind:kind.slice(7),target:point(x,y),round:state.round,actor:unit.id,x:unit.x,y:unit.y};
      state.signalEvents.push(event);state.turn.acted=true;
      const d=signalStatus(state);
      addLog(state,unit.name+' · '+event.kind+' · '+(m.signal.nodes.find(n=>n.key===event.target)?.name??m.signal.archive.name)+'.');
      if(d.extracted){state.phase='victory';addLog(state,m.victory+'.');}
      return true;
    }
    if(kind.startsWith('medical-')){
      const m=missionFor(state.episode),event={kind:kind.slice(8),target:point(x,y),patient,round:state.round,actor:unit.id,x:unit.x,y:unit.y};
      state.medicalEvents.push(event);state.turn.acted=true;
      const d=medicalStatus(state);
      addLog(state,unit.name+' · '+event.kind+' · '+(m.medical.patients.find(p=>p.key===patient)?.name??'Mission kit cache')+'.');
      if(d.evacuated===d.patients.length){state.phase='victory';addLog(state,m.victory+'.');}
      return true;
    }
    if(kind==='route-node'){
      const m=missionFor(state.episode),node=point(x,y),stage=state.routingEvents.length;
      const option=m.routing.stages[stage].find(n=>n.key===node);
      state.routingEvents.push({node,round:state.round,actor:unit.id,x:unit.x,y:unit.y});state.turn.acted=true;
      addLog(state,unit.name+' activates '+option.name+'. Stage '+(stage+1)+'/'+m.routing.stages.length+'.');
      if(stage===1)addLog(state,'Route selected · Exposed tiles: '+routingHazards(state).join(' / ')+'.');
      if(state.routingEvents.length===m.routing.stages.length){state.phase='victory';addLog(state,m.victory+'.');}
      return true;
    }
    if(kind==='grid-control'){
      state.gridControlsUsed.push({id:control,round:state.round,actor:unit.id});
      state.turn.acted=true;
      addLog(state,unit.name+' uses '+gridControlKinds[control].title+'. '+(control==='ground'?
        'Grid grounded through round '+gridGroundedThrough(state)+'.':'New marked tiles: '+gridHazards(state).join(' / ')+'.'));
      return true;
    }
    if (kind === 'disable-shield') {
      const symbol = tile(x, y, state.episode);
      state.commander.relays = state.commander.relays.filter(relay => relay !== symbol);
      state.turn.acted = true;
      const name = missionFor(state.episode).commander.relays[symbol];
      addLog(state, name + ' shield relay offline.');
      if (!state.commander.relays.length) addLog(state, 'Commander shield collapsed. Watch for marked tiles.');
      return true;
    }
    if (kind === 'start-trace') {
      const mission = missionFor(state.episode);
      const symbol = tile(x,y,state.episode);
      state.turn.acted = true;
      if (mission.traceRequired) {
        state.traceActivated ??= [];
        state.traceActivated.push(symbol);
        if (state.traceActivated.length < mission.traceRequired) {
          addLog(state, unit.name + ' activates ' + mission.tracePanels[symbol] + '. The relay remains offline until both panels are online.');
          return true;
        }
      }
      state.traceStart = state.round;
      state.tracePanel = symbol;
      addLog(state, unit.name + ' starts the trace. The first full hold round begins next round.');
      return true;
    }
    if (kind === 'sweep-bay') {
      state.searched.push(point(x, y));
      state.turn.acted = true;
      addLog(state, unit.name + ' searches a ' + (missionFor(state.episode).escalation ? 'signal terminal.' : missionFor(state.episode).cargoKeys ? 'key terminal.' : (missionFor(state.episode).deepworks||missionFor(state.episode).fieldPack==='recon') ? 'survey bay.' : missionFor(state.episode).aftermath === 'command' ? 'dispatch bay.' : 'maintenance bay.'));
      checkFailure(state);
      return true;
    }
    if (kind === 'station-log') {
      state.stationLog.carrier = unit.id;
      state.turn.acted = true;
      const mission = missionFor(state.episode);
      addLog(state, unit.name + ' takes the ' + (mission.cargoName ?? 'station log') + '.');
      if ((mission.logLockdown || mission.pickupDeadline) && state.lockdownDeadline === undefined) {
        state.lockdownDeadline = state.round + (mission.logLockdown ?? mission.pickupDeadline)[battleDifficulty(state)];
        addLog(state, 'Lockdown started. Extract by the end of round ' + state.lockdownDeadline + '.');
      }
      return true;
    }
    if (kind === 'departure') {
      state.departureStage = 'hold';
      state.departureStart = state.round;
      state.departureHeld = 0;
      state.turn.acted = true;
      spawnCrew(state, crewSpaces);
      addLog(state, 'Boarding lane open. Hold the signal for ' + battleMission(state).departure.rounds + ' full rounds and escort the crew aboard.');
      return true;
    }
    if (kind === 'caller-release') {
      state.gates.A = 'open';
      state.turn.acted = true;
      spawnCrew(state, crewSpaces);
      addLog(state, 'Service exit open. Len can move starting next round.');
      return true;
    }
    if (kind === 'breaker' || kind === 'gate-repair') {
      state.gates[gate] = 'open';
      state.turn.acted = true;
      addLog(state, missionFor(state.episode).gates[gate].name + ' gate ' +
        (kind === 'breaker' ? 'opens.' : 'reopens after repairs.'));
      return true;
    }
    if (kind === 'search') {
      state.turn.acted = true;
      state.searched.push(point(x, y));
      spawnCrew(state, crewSpaces);
      if(crewSpaces.length&&missionFor(state.episode).escort?.screenRange)state.escortReleaseRound=state.round;
      addLog(state, crewSpaces.length ? 'Crew located. They can move starting next round.' : 'Search complete. This site is empty.');
      return true;
    }
    if (kind === 'finish') {
      state.turn.acted = true;
      state.phase = 'victory';
      addLog(state, missionFor(state.episode).victory + '.');
      return true;
    }
    if (kind === 'repair') {
      const restored = Math.min(2, defendedRelay(state).integrity - state.relayIntegrity);
      state.relayIntegrity += restored;
      state.turn.acted = true;
      addLog(state, unit.name + ' restores ' + restored + ' relay integrity.');
      return true;
    }
    if (kind === 'power') {
      const window = battleMission(state).rescueWindow;
      state.powered = true;
      state.turn.acted = true;
      addLog(state, unit.name + ' restores lift power.');
      if (window) {
        state.rescueDeadline = state.round + window[battleDifficulty(state)];
        addLog(state, 'Get both workers onto the lift by the end of round ' + state.rescueDeadline + '.');
      }
      return true;
    }
    if (unit.items.length >= unit.cap) {
      if (!Number.isInteger(swap) || !unit.items[swap]) return false;
      [unit.items[swap], state.pickup] = [state.pickup, unit.items[swap]];
    } else {
      unit.items.push(state.pickup);
      state.pickup = null;
    }
    state.turn.acted = true;
    trackCombat(state,unit,'interactions');
    addLog(state, unit.name + ' collects supplies.');
    return true;
  }

  function assistDestinations(state, target) {
    const unit = active(state);
    if (state.phase !== 'battle' || !unit.technician || state.turn.acted || !target ||
        target.side !== 'ally' || target.extracted || target.hp <= 0 || target.hp >= target.maxHP ||
        !adjacent(unit, target)) return [];
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: target.x + dx, y: target.y + dy }))
      .filter(({ x, y }) => !blocked(x, y, state.episode, state) && !unitAt(state, x, y));
  }

  function assist(state, target, x, y) {
    if (!assistDestinations(state, target).some(tile => tile.x === x && tile.y === y)) return false;
    state.onMove?.(target, [{ x: target.x, y: target.y }, { x, y }]);
    Object.assign(target, { x, y });
    dispatchEntry(state, target, [{ x, y }]);
    if (tile(x, y, state.episode) === '~') applyStatus(target, 'burn', 2);
    state.turn.acted = true;
    trackCombat(state,active(state),'assists');
    addLog(state, active(state).name + ' helps ' + target.name + ' reposition.');
    return true;
  }

  const guardBonus = unit => unit.side === 'ally' && unit.branch === 'Sword' ? 5 : 3;

  function overwatch(state) {
    const unit = active(state);
    if (state.phase !== 'battle' || state.turn.acted || unit.side !== 'ally' || unit.branch !== 'Gun') return false;
    unit.overwatch = true;
    trackCombat(state,unit,'overwatch');
    state.turn.acted = true;
    addLog(state, unit.name + ' sets Overwatch.');
    return true;
  }

  function guard(state) {
    if (state.phase !== 'battle' || state.turn.acted) return false;
    const unit = active(state);
    unit.guard = true;
    trackCombat(state,unit,'guards');
    if (!unit.civilian && unit.side === 'ally' && state.snapshot.support === 'mira' && state.snapshot.supports.mira.level >= 3) {
      const before=unit.hp;
      unit.hp = Math.min(unit.maxHP, unit.hp + 2);
      trackCombat(state,unit,'healing',unit.hp-before);
    }
    state.turn.acted = true;
    addLog(state, unit.name + ' guards (+' + guardBonus(unit) + ' Defense until next activation).');
    if(state.academy&&unit.side==='ally'){
      if(state.turn.moved&&tile(unit.x,unit.y,state.episode)==='C')state.academy.coverGuard=true;
      academyEnd(state);
    }
    return true;
  }

  function enemyThreats(state, destination) {
    const actor = active(state);
    const projected = destination ? {
      ...state, units: state.units.map(unit => unit === actor ? { ...unit, ...destination } : unit)
    } : state;
    const threats = new Map();
    if (state.practice) return threats;

    for (const enemy of live(projected).filter(unit => unit.side === 'enemy' && !unit.status.stun && !commanderTarget(state, unit))) {
      const turnIndex = state.order.indexOf(enemy.id);
      const upcoming = turnIndex > state.index;
      const next = enemy === actor ? enemy : { ...enemy, activations: (enemy.activations ?? 0) + 1,
        status: upcoming ? enemy.status : { ...enemy.status, slow: enemy.status.pendingSlow } };
      const positions = [next, ...reachable(projected, next)];
      const ranges = enemyAttackNames(next).filter(name=>!isAid(skills[name])).map(name => skills[name]?.range ?? stats(next).range);
      missionFor(state.episode).map.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          if (blocked(x, y, state.episode, state)) continue;
          const target = { x, y };
          if (!positions.some(position => ranges.some(range => inRange(position, target, range, projected)))) continue;
          const key = point(x, y);
          if (!threats.has(key)) threats.set(key, []);
          threats.get(key).push(enemy);
        }
      });
    }
    return threats;
  }

  function enemyAttackNames(unit) {
    return unit.aiSkill && !ready(unit, unit.aiSkill) ? [unit.aiSkill, ''] : [''];
  }

  // Read-only positional analysis. Never run move(), enemyTurn(), callbacks or RNG.
  // Forecast only currently living hostiles still due this round, on a static board.
  function positionIntel(state, destination) {
    if (!state || state.phase !== 'battle' || state.practice) return null;
    const actor = active(state);
    if (!actor || actor.side !== 'ally' || actor.hp <= 0 || actor.extracted || actor.status.stun) return null;
    const x = destination === undefined ? actor.x : destination?.x;
    const y = destination === undefined ? actor.y : destination?.y;
    if (!Number.isInteger(x) || !Number.isInteger(y)) return null;
    const moved = x !== actor.x || y !== actor.y;
    const path = moved ? movementPath(state,x,y) : [{x,y}];
    if (!path) return null;
    const unit = {...actor,x,y,status:{...actor.status}};
    const fire = moved && tile(x,y,state.episode)==='~';
    if (fire) applyStatus(unit,'burn',2);
    const projection = {...state,units:state.units.map(u=>u===actor?unit:u)};
    const armed = !unit.civilian && !state.turn.acted;
    const outgoing = [];
    if (armed) {
      for (const target of live(projection).filter(u=>u.side==='enemy')) {
        const actions = ['',...unit.skills.filter(name=>!isAid(skills[name]))]
          .filter(name=>!attackBlock(projection,target,name))
          .map(name=>({name:name||'Basic Attack', ...forecast(unit,target,skills[name],projection)}));
        if (actions.length) outgoing.push({id:target.id,name:target.name,hp:target.hp,actions});
      }
    }
    // Replicate local end-of-activation HP and smoke expiry, without evaluating
    // objectives, extraction, callbacks, round changes or other units' turns.
    const after = {...unit,status:{...unit.status}};
    const hazards = [];
    for (const [name,damage] of [['Burn',3],['Poison',Math.ceil(after.maxHP*.15)],[hazardName(projection,after),gridDamage(projection,after)]]) {
      if (name==='Grid surge'||name==='Moving plume' ? after.hp>0 && damage>0 : after.status[name.toLowerCase()]) {
        hazards.push({name,damage});
        after.hp=Math.max(0,after.hp-damage);
      }
    }
    if (after.status.smoke?.expires<=after.activations) delete after.status.smoke;
    const future = {...projection,units:projection.units.map(u=>u===unit?after:u)};
    const upcoming = state.order.slice(state.index+1).map(id=>live(future).find(u=>u.id===id&&!u.status.stun)).filter(Boolean);
    const nextAlly=upcoming.findIndex(u=>u.side==='ally');
    const incoming = [];
    const estimate = shot => shot.hit*(shot.damage+(shot.critDamage-shot.damage)*shot.crit/100);
    if (after.hp>0) for (const [index,enemy] of upcoming.entries()) {
      if (enemy.side!=='enemy'||commanderTarget(state,enemy)) continue;
      // The enemy's Guard/Overwatch expire on activation; cooldowns tick once.
      const next = {...enemy,guard:false,overwatch:false,activations:(enemy.activations??0)+1};
      const options = [next,...reachable(future,next)];
      let best=null;
      for (const position of options) for (const name of enemyAttackNames(next)) {
        const source={...next,x:position.x,y:position.y};
        const skill=skills[name];
        if (isAid(skill)||!inRange(source,after,skill?.range??stats(source).range,future)) continue;
        const shot=forecast(source,after,skill,future);
        const score=estimate(shot);
        if (!shot.hit || (best && score<=best.score)) continue;
        best={name:name||'Basic Attack',x:source.x,y:source.y,shot,score};
      }
      if (best) incoming.push({id:enemy.id,name:enemy.name,beforeNextAlly:nextAlly<0||index<nextAlly,
        action:best.name,from:{x:best.x,y:best.y},shot:best.shot});
    }
    const mission=missionFor(state.episode);
    const commander=state.commander&&live(state).find(u=>commanderTarget(state,u));
    const pulse=commander&&state.commander.marked.includes(point(x,y))?{
      name:commander.name,damage:unit.guard?Math.ceil((mission.commander.pulse[battleDifficulty(state)]+(state.commander.surge?2:0))/2):
        mission.commander.pulse[battleDifficulty(state)]+(state.commander.surge?2:0),
      thisRound:upcoming.some(u=>u.id===commander.id)
    }:null;
    const dispatchDeadline=mission.lockdown&&state.lockdownDeadline===undefined&&moved&&!unit.civilian&&
      path.some(p=>['O','D'].includes(tile(p.x,p.y,state.episode)))?state.round+mission.lockdown[battleDifficulty(state)]:null;
    return {x,y,steps:path.length-1,fire,hazards,hp:actor.hp,endHP:after.hp,armed,outgoing,incoming,pulse,dispatchDeadline};
  }

  function commanderTurn(state, unit, allies) {
    const phase = state.commander;
    const config = missionFor(state.episode).commander;
    if (!phase.relays.length) {
      if (phase.marked.length) {
        const damage = config.pulse[battleDifficulty(state)] + (phase.surge ? 2 : 0);
        for (const target of allies) {
          if (!phase.marked.includes(point(target.x, target.y))) continue;
          const amount = target.guard ? Math.ceil(damage / 2) : damage;
          const before=target.hp;
          target.hp = Math.max(0, target.hp - amount);
          trackDamage(state,unit,target,before);
          state.onStrike?.(unit, target, null, amount, false, '', target.guard);
          addLog(state, 'Command pulse hits ' + target.name + ' for ' + amount + '.');
        }
        phase.marked = [];
        phase.surge = false;
        phase.recovering = true;
        addLog(state, 'The commander is recovering. Attacks deal +4 base damage.');
      } else {
        const target = [...allies].sort((a, b) => distance(a, unit) - distance(b, unit))[0];
        const expanded = Boolean(config.surge && unit.hp <= unit.maxHP / 2);
        if (config.surge) phase.surge = expanded;
        const shape = [[0,0],[1,0],[-1,0],[0,1],[0,-1]];
        if (expanded) shape.push([2,0],[-2,0],[0,2],[0,-2]);
        phase.marked = shape
          .map(([dx, dy]) => [target.x + dx, target.y + dy])
          .filter(([x, y]) => !blocked(x, y, state.episode, state))
          .map(([x, y]) => point(x, y));
        phase.recovering = false;
        addLog(state, expanded ? 'Sentinel surge marked. Wider pulse deals +2 damage; leave the highlighted tiles.' : 'Command pulse marked. Leave the highlighted tiles before the commander next acts.');
      }
    }
    finishTurn(state);
  }

  const enemyRoles = {
    vanguard:{title:'Vanguard',detail:'Favors reliable damage and follow-up attacks against recruits whose counter is spent.'},
    skirmisher:{title:'Skirmisher',detail:'Favors unguarded targets and attacks with low retaliation risk.'},
    watch:{title:'Ranged Watch',detail:'Favors the outer part of its attack range and avoids crowding opponents.'},
    sentinel:{title:'Sentinel',detail:'Favors cover, staying near other hostiles and defensible attack positions.'},
    medic:{title:'Field Medic',detail:'May trade its regular attack for a recovery action on a wounded or afflicted hostile within reach. Cannot heal itself.'}
  };
  function enemyRole(unit) {
    if(unit.aiSkill===specialistAbilities.medic)return 'medic';
    return ['Gun','Carbine','Crossbow','Railgun','Staff'].includes(unit.branch)?'watch':
      unit.branch==='Daggers'?'skirmisher':['Shield','Lance'].includes(unit.branch)?'sentinel':'vanguard';
  }
  const expectedDamage = (hit,damage,crit,critical) => hit/100*(damage+(critical-damage)*crit/100);
  // Distances to legal approach tiles, accounting for walls, gates and hostile
  // occupancy. Friendly tiles can be traversed, never chosen as destinations.
  function approachDistances(state,unit,targets) {
    const distances=new Map(),queue=[];
    const passable=(x,y)=>!blocked(x,y,state.episode,state)&&
      (!unitAt(state,x,y)||unitAt(state,x,y).side===unit.side);
    for(const p of targets)if(passable(p.x,p.y)&&!distances.has(point(p.x,p.y))){
      distances.set(point(p.x,p.y),0);queue.push(p);
    }
    for(const p of queue)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=p.x+dx,y=p.y+dy,key=point(x,y);
      if(distances.has(key)||!passable(x,y))continue;
      distances.set(key,distances.get(point(p.x,p.y))+1);queue.push({x,y});
    }
    return distances;
  }
  // V2 coordination is static-board, bounded to the remainder of this round.
  // No reservations, hidden target locks, extra actions, or future player inputs.
  const coordinationRules = {
    agent:{label:'Coordinated · Agent',detail:'Measured follow-ups and attack-angle preference.',focus:.55,cross:.65,defense:.35,spacing:.3,guard:false},
    veteran:{label:'Coordinated · Veteran',detail:'Stronger coordination and defensive play when wounded.',focus:1.05,cross:1.15,defense:.8,spacing:.65,guard:true},
    commander:{label:'Coordinated · Commander',detail:'Aggressive follow-ups and cross-angle pressure; defensive holds when warranted.',focus:1.35,cross:1.4,defense:.4,spacing:.6,guard:true}
  };
  const coordinationRoles={
    vanguard:'Looks for follow-up pressure before the target activates.',
    skirmisher:'Seeks opposite approach angles and exposed directional cover.',
    watch:'Maintains room and firing space, avoiding exposed close positions.',
    sentinel:'Protects its position and weighs defensive Guard against poor exchanges.',
    medic:'Balances meaningful support against available coordinated attacks.'
  };
  function coordinatedContext(state,unit,allies,peers) {
    const rules=coordinationRules[battleDifficulty(state)];
    const upcoming=new Map(state.order.slice(state.index+1).map((id,i)=>[id,i]));
    const eligible=u=>upcoming.has(u.id)&&!u.status.stun;
    // Precompute legal static follow-up options per target and peer. A peer
    // must still be due before that target (or the target is done this round).
    const followups=new Map();
    for(const target of allies){
      const nextTarget=upcoming.get(target.id)??Infinity,options=[];
      if(!target.civilian)for(const peer of peers){
        if(!eligible(peer)||upcoming.get(peer.id)>=nextTarget)continue;
        const next={...peer,guard:false,overwatch:false,activations:(peer.activations??0)+1};
        const positions=[{x:next.x,y:next.y},...reachable(state,next)];
        const names=enemyAttackNames(next).filter(name=>!isAid(skills[name]));
        for(const p of positions){
          const source={...next,...p};
          let damage=0;
          for(const name of names){
            const skill=skills[name];
            if(!inRange(source,target,skill?.range??stats(source).range,state))continue;
            const shot=forecast(source,target,skill,state);
            damage=Math.max(damage,expectedDamage(shot.hit,shot.damage,shot.crit,shot.critDamage));
          }
          if(damage>0)options.push({id:peer.id,x:p.x,y:p.y,damage,
            stationary:p.x===peer.x&&p.y===peer.y});
        }
      }
      followups.set(target.id,options);
    }
    const threats=allies.filter(a=>!a.civilian&&eligible(a));
    return {rules,followups,threats};
  }
  // These opportunities are heuristics, not new combat modifiers. Opposite
  // angles are measured against the target; actual cover uses forecast. 
  function coordinationPressure(ctx,role,source,target,shot) {
    if(target.civilian)return {score:0,tactic:null};
    const damage=expectedDamage(shot.hit,shot.damage,shot.crit,shot.critDamage);
    let follow=0,cross=0;
    for(const peer of ctx.followups.get(target.id)??[]){
      if(peer.x===source.x&&peer.y===source.y)continue;
      const reliability=peer.stationary?1:.55;
      const threshold=damage<target.hp&&damage+peer.damage>=target.hp?1.1:0;
      follow=Math.max(follow,reliability*(Math.min(2,peer.damage*.3)+threshold+(target.counter?0:.5)));
      const dot=(source.x-target.x)*(peer.x-target.x)+(source.y-target.y)*(peer.y-target.y);
      if(dot<=0)cross=Math.max(cross,reliability*(dot<0?1.4:.65));
    }
    const exposed=shot.terrain.flanked?1.8:0;
    const f=follow*ctx.rules.focus*(role==='vanguard'?1.35:role==='medic'?.7:1);
    const c=(cross+exposed)*ctx.rules.cross*(role==='skirmisher'?1.5:1);
    return {score:f+c,tactic:c>=f&&c>.6?(exposed?'Cover flank':'Cross-angle pressure'):f>.65?'Coordinated follow-up':null};
  }
  function coordinationDefense(state,ctx,source,peers,role) {
    let exposure=0,guarded=0;
    const guardedSource={...source,guard:true};
    // Only current firing positions of living, unstunned, still-due recruits.
    // This deliberately does not predict player movement or skill selection.
    for(const target of ctx.threats){
      const range=stats(target).range;
      if(!inRange(target,source,range,state))continue;
      const attacker={...target,guard:false,overwatch:false};
      const shot=forecast(attacker,source,null,state),protectedShot=forecast(attacker,guardedSource,null,state);
      exposure+=expectedDamage(shot.hit,shot.damage,shot.crit,shot.critDamage);
      guarded+=expectedDamage(protectedShot.hit,protectedShot.damage,protectedShot.crit,protectedShot.critDamage);
    }
    const crowd=peers.filter(peer=>distance(source,peer)===1).length;
    const spacing=role==='sentinel'?(crowd===1?.4:0):role==='watch'||role==='medic'?-Math.min(2,crowd):-.45*Math.max(0,crowd-1);
    return {exposure,guarded,score:-(Math.min(9,exposure)*ctx.rules.defense*.35)+spacing*ctx.rules.spacing};
  }

  // Read-only, bounded and deterministic. All choices are evaluated against
  // the current board, not hidden RNG, future player inputs or extra actions.
  function adaptiveEnemyPlan(state) {
    const unit=active(state);
    if(!adaptiveAI(state)||state.phase!=='battle'||state.practice||!unit||
       unit.side!=='enemy'||unit.hp<=0||unit.status.stun||state.turn.acted||
       commanderTarget(state,unit))return null;
    const allies=live(state).filter(u=>u.side==='ally');
    if(!allies.length)return null;
    const peers=live(state).filter(u=>u.side==='enemy'&&u!==unit&&!commanderTarget(state,u));
    const advanced=['veteran','commander'].includes(battleDifficulty(state));
    const role=enemyRole(unit),names=enemyAttackNames(unit).filter(name=>!isAid(skills[name]));
    const coordinated=state.enemyAI===2?coordinatedContext(state,unit,allies,peers):null;
    const original={x:unit.x,y:unit.y};
    const positions=[original,...(state.turn.moved?[]:reachable(state,unit))];
    const moving=p=>p.x!==unit.x||p.y!==unit.y;
    const relay=defendedRelay(state);
    const candidateTiles=missionFor(state.episode).map.flatMap((row,y)=>[...row].map((_,x)=>({x,y})))
      .filter(p=>!blocked(p.x,p.y,state.episode,state)&&(!unitAt(state,p.x,p.y)||unitAt(state,p.x,p.y)===unit));
    const stance=relay?candidateTiles.filter(p=>distance(p,relay)<=1):
      candidateTiles.filter(p=>allies.some(target=>names.some(name=>inRange(p,target,skills[name]?.range??stats(unit).range,state))));
    const approach=approachDistances(state,unit,stance);
    let bestAttack=null,bestApproach=null,bestDefense=null;
    const aidName=role==='medic'&&specialistEncounter(state.patrol)&&!ready(unit,unit.aiSkill)?unit.aiSkill:null;
    const aidSkill=skills[aidName];
    for(const position of positions){
      const source={...unit,...position};
      const defense=coordinated?coordinationDefense(state,coordinated,source,peers,role):null;
      const cover=tile(source.x,source.y,state.episode)==='C';
      const nearby=peers.some(peer=>distance(source,peer)<=2);
      const proximity=Math.min(...allies.map(target=>distance(source,target)));
      const displacement=distance(source,unit);
      const fire=moving(position)&&tile(source.x,source.y,state.episode)==='~';
      const hazard=(fire?3:0)+gridDamage(state,source);
      const overwatchRisk=moving(position)?allies.filter(a=>a.overwatch&&!a.status.stun&&inRange(a,source,stats(a).range,state))
        .reduce((sum,a)=>{const s=forecast(a,source,null,state);return sum+expectedDamage(s.hit,s.damage,s.crit,s.critDamage);},0):0;
      // Small bounded preference bonuses do not override a large damage trade.
      const safety=(role==='sentinel'?(cover?2:0)+(nearby?1.25:0):(cover ? .75 : 0))-
        hazard*(advanced?1.6:1.25)-Math.min(10,overwatchRisk)*(advanced?1:.65)+(defense?.score??0);
      const steps=approach.get(point(source.x,source.y));
      const fallback=relay?distance(source,relay):Math.min(...allies.map(a=>Math.abs(distance(source,a)-stats(unit).range[0])));
      const approachScore=(steps===undefined?-100-fallback:-3*steps)+safety-displacement*.05;
      if(!bestApproach||approachScore>bestApproach.score)
        bestApproach={kind:'guard',position:{...position},score:approachScore,role};
      // Guard is elective only when wounded, immediate static risk is material,
      // and Guard meaningfully reduces that risk. Objective actions bypass this.
      if(coordinated?.rules.guard&&unit.hp<=unit.maxHP*.45&&defense.exposure>=unit.hp*.5){
        const saved=defense.exposure-defense.guarded+(gridDamage(state,source)-gridDamage(state,{...source,guard:true}));
        const score=saved*coordinated.rules.defense+safety-(steps??5)*.3-displacement*.05;
        if(saved>=1.5&&defense.guarded+hazard+overwatchRisk<unit.hp&&(!bestDefense||score>bestDefense.score))
          bestDefense={kind:'guard',position:{...position},score,role,tactic:'Defensive hold'};
      }
      if(aidSkill)for(const target of peers){
        if(!inRange(source,target,aidSkill.range,state))continue;
        const recover=Math.min(aidSkill.heal,target.maxHP-target.hp);
        const cleanse=Number(Boolean(target.status.burn))*2+Number(Boolean(target.status.poison))*3;
        if(recover<=0&&!cleanse)continue;
        const urgency=target.hp<target.maxHP/2?2:0;
        const score=recover+cleanse+urgency+1+safety-displacement*.05;
        if(!bestAttack||score>bestAttack.score)
          bestAttack={kind:'aid',position:{...position},target:target.id,name:aidName,score,role,...(coordinated?{tactic:'Field support'}:{})};
      }
      for(const target of allies)for(const name of names){
        const skill=skills[name],range=skill?.range??stats(unit).range;
        if(!inRange(source,target,range,state))continue;
        const shot=forecast(source,target,skill,state);
        if(!shot.hit)continue;
        const hit=shot.hit/100,damage=expectedDamage(shot.hit,shot.damage,shot.crit,shot.critDamage);
        const risk=shot.counter?hit*expectedDamage(shot.counterHit,shot.counterDamage,shot.counterCrit,Math.ceil(shot.counterDamage*1.5)):0;
        const finish=shot.damage>=target.hp?4*hit:0;
        const follow=target.counter===false&&!target.civilian&&(nearby||peers.some(p=>inRange(p,target,stats(p).range,state)))?1.5:0;
        const spacing=role==='watch'?.45*(distance(source,target)-range[0])+.35*Math.min(4,proximity):0;
        const roleBonus=role==='vanguard'?follow:role==='skirmisher'?(!target.guard?1:0)+(!shot.counter?1.5:0):
          role==='sentinel'?(nearby ? .8 : 0):spacing;
        const statusUseful=skill?.enemyOnly&&skill.effect&&
          !(skill.effect[0]==='root'?target.status.root:target.status.slow||target.status.pendingSlow);
        const specialBonus=(statusUseful?1.25*hit:0)+(skill?.enemyOnly&&skill.push&&pushTile(state,source,target)?1.0*hit:0);
        const pressure=coordinated?coordinationPressure(coordinated,role,source,target,shot):null;
        const score=damage+finish+(skill?1.4:0)+roleBonus+safety+specialBonus+(pressure?.score??0)-
          risk*(role==='skirmisher'?1.35:advanced?1:.65)-displacement*.05;
        if(!bestAttack||score>bestAttack.score)
          bestAttack={kind:'attack',position:{...position},target:target.id,name,score,role,...(coordinated?{tactic:pressure.tactic??'Direct engagement'}:{})};
      }
    }
    if(bestDefense&&(!bestAttack||(bestAttack.kind==='attack'&&bestAttack.score<Math.max(0,bestDefense.score-2))))return bestDefense;
    if(coordinated&&!bestAttack&&bestApproach)bestApproach.tactic='Advance and guard';
    return bestAttack??bestApproach;
  }

  function enemyTurn(state, rng = Math.random) {
    const unit = active(state);
    if (state.phase !== 'battle' || unit.side !== 'enemy') return;
    if (adaptiveAI(state)&&(state.turn.acted||unit.hp<=0||unit.status.stun))return finishTurn(state);
    const allies = live(state).filter(other => other.side === 'ally');
    if (!allies.length) return finishTurn(state);
    if (commanderTarget(state, unit)) return commanderTurn(state, unit, allies);
    const actions = enemyAttackNames(unit);
    const options = [{ x: unit.x, y: unit.y }, ...(adaptiveAI(state)&&state.turn.moved?[]:reachable(state, unit))];
    if (state.practice) return finishTurn(state);
    const relay = defendedRelay(state);
    if (relay) {
      const strikePosition = options.find(position => distance(position,relay)<=1&&!gridDamage(state,{...unit,...position})) ?? options.find(position => distance(position,relay)<=1);
      if (strikePosition) {
        move(state, strikePosition.x, strikePosition.y, rng);
        if (unit.hp <= 0) return finishTurn(state);
        state.turn.acted = true;
        state.relayIntegrity--;
        addLog(state, unit.name + ' damages the relay. Integrity: ' + state.relayIntegrity + '.');
        if (state.relayIntegrity === 0) {
          state.phase = 'failure';
          state.failureReason = 'Relay destroyed';
        } else finishTurn(state);
        return;
      }
    }
    if (unit.sabotage) {
      for (const [id, gate] of Object.entries(missionFor(state.episode).gates)) {
        if (state.gates[id] !== 'open' || unitAt(state, gate.x, gate.y)) continue;
        const position = options.find(option => adjacent(option, gate));
        if (!position) continue;
        move(state, position.x, position.y, rng);
        if (unit.hp <= 0) return finishTurn(state);
        state.gates[id] = 'damaged';
        state.turn.acted = true;
        addLog(state, unit.name + ' disables the ' + gate.name.toLowerCase() + ' gate.');
        finishTurn(state);
        return;
      }
    }
    if(adaptiveAI(state)){
      const plan=adaptiveEnemyPlan(state);
      if(!plan)return finishTurn(state);
      if(plan.position.x!==unit.x||plan.position.y!==unit.y)move(state,plan.position.x,plan.position.y,rng);
      if(unit.hp<=0)return finishTurn(state);
      if(state.enemyAI===2&&plan.tactic)addLog(state,unit.name+' · '+plan.tactic+'.');
      if(plan.kind==='attack'||plan.kind==='aid'){
        const target=live(state).find(u=>u.id===plan.target);
        if(!target||!attack(state,target,plan.name,rng))guard(state);
      }else guard(state);
      if(state.phase==='battle'&&active(state)===unit)finishTurn(state);
      return;
    }
    const tactical = ['veteran', 'commander'].includes(battleDifficulty(state));
    const choices = options.flatMap(position => allies.flatMap(target => actions.map(name => {
      const source = { ...unit, ...position };
      const skill = skills[name];
      const valid = inRange(source, target, skill?.range ?? stats(unit).range, state);
      const shot = forecast(source, target, skill, state);
      const hitChance = shot.hit / 100;
      const retaliationRisk = shot.counter ? shot.counterDamage * shot.counterHit / 100 * hitChance : 0;
      const finishingBonus = shot.damage >= target.hp ? 5 * hitChance : 0;
      const trade = tactical ? finishingBonus - retaliationRisk : shot.counter ? -4 : 0;
      const score = valid ? 40 + shot.damage * hitChance + trade + (skill ? 2 : 0) :
        relay ? -distance(source, relay) : -Math.abs(distance(source, target) - stats(unit).range[0]);
      return { position, target, name, valid, score: score - (tile(position.x, position.y, state.episode) === '~' ? 5 : 0) - (gridDamage(state,{...unit,...position})?8:0) };
    })));
    choices.sort((a, b) => b.score - a.score);
    const { position, target, name, valid } = choices[0];
    move(state, position.x, position.y, rng);
    if (unit.hp <= 0) return finishTurn(state);
    if (valid) attack(state, target, name, rng);
    else guard(state);
    if (state.phase === 'battle' && active(state) === unit) finishTurn(state);
  }

  function missionSummary(state) {
    const squad = state.units.filter(unit => unit.side === 'ally' && !unit.civilian);
    return {
      rounds: state.round, standing: squad.filter(unit => unit.hp > 0).length,
      deployed: squad.length, suppliesUsed: state.suppliesUsed,
      ...(state.tactical ? {ordersUsed:state.tactical.used.length} : {}),
      ...(state.links ? {linksUsed:state.links.used.length} : {}),
      ...(state.reserve ? {reservesUsed:state.reserve.used.length} : {}),
      ...(state.directive==='gridcontrol'?{gridControlsUsed:state.gridControlsUsed.length}:{}),
      ...(missionFor(state.episode).stabilization?stabilizationMetrics(stabilizationStatus(state)):{}),
      ...(missionFor(state.episode).engineering?engineeringMetrics(engineeringStatus(state)):{}),
      ...(missionFor(state.episode).signal?signalMetrics(signalStatus(state)):{}),
      ...(missionFor(state.episode).medical?medicalMetrics(medicalStatus(state)):{}),
      ...(missionFor(state.episode).routing?{nodesRouted:state.routingEvents.length,routeBranch:routingBranch(missionFor(state.episode),state.routingEvents)}:{}),
      ...(missionFor(state.episode).fieldPack==='recon'?{sitesSurveyed:state.searched.length}:{}),
      ...(missionFor(state.episode).cargoKeys?{keysCollected:state.searched.length}:{}),
      ...(missionFor(state.episode).controlZones?{controlHeld:state.controlHeld}:{}),
      ...(missionFor(state.episode).evacuation?{wardenDown:evacuationOpen(state)?1:0}:{}),
      ...(missionFor(state.episode).escalation?{wavesArrived:escalationStatus(state).wavesArrived,reinforcementsArrived:state.escalationEvents.length,terminalsSecured:state.searched.length}:{}),
      relayIntegrity: state.relayIntegrity,
      squadBoarded: squad.filter(unit => unit.extracted).length,
      crewExtracted: state.units.filter(unit => unit.civilian && unit.extracted).length
    };
  }

  function betterRecord(candidate, previous) {
    if (!previous) return true;
    if (candidate.crewExtracted !== (previous.crewExtracted ?? 0)) return candidate.crewExtracted > (previous.crewExtracted ?? 0);
    if (candidate.relayIntegrity !== previous.relayIntegrity) {
      return candidate.relayIntegrity > previous.relayIntegrity;
    }
    if (candidate.standing !== previous.standing) return candidate.standing > previous.standing;
    if (candidate.rounds !== previous.rounds) return candidate.rounds < previous.rounds;
    return candidate.suppliesUsed < previous.suppliesUsed;
  }

  const archiveLimit = 5;

  // Compact cross-operation chronology. Existing per-mission archive stays at five
  // detailed runs. No dates, past ordering, or performance are inferred for old saves.
  const journalLimit = 60;
  const journalMission = (profile,id) => typeof id === 'string' &&
    (Object.hasOwn(episodes,id) ? episodeUnlocked(profile,id) :
      id===relayChallenge.id ? challengeUnlocked(profile) : operationUnlocked(profile,id));
  const journalCategory = id => Object.hasOwn(episodes,id) ? 'campaign' :
    id===relayChallenge.id ? 'challenge' : 'operation';

  function journalEntry(id,run,n) {
    const {rounds,standing,deployed,suppliesUsed}=run.summary;
    return {n,mission:id,won:run.won,difficulty:run.difficulty??operations[id]?.difficulty??'agent',
      rounds,standing,deployed,suppliesUsed,firstClear:run.firstClear,
      ...(run.directive?{directive:run.directive}:{}),
      ...(run.patrol?{patrol:run.patrol}:{}),
      ...(run.enemyAI!==undefined?{enemyAI:run.enemyAI}:{}),
      ...(run.gauntlet?{gauntlet:{id:run.gauntlet.id,leg:run.gauntlet.leg,status:run.gauntlet.status}}:{})};
  }

  function validJournalEntry(profile,e) {
    if(!layoutObject(e)||!Object.keys(e).every(k=>['n','mission','won','difficulty','rounds','standing','deployed','suppliesUsed','firstClear','directive','patrol','enemyAI','gauntlet'].includes(k))||
      !Number.isSafeInteger(e.n)||e.n<1||!journalMission(profile,e.mission)||
      typeof e.difficulty!=='string'||!Object.hasOwn(difficulties,e.difficulty)||typeof e.won!=='boolean'||typeof e.firstClear!=='boolean'||
      (e.firstClear&&!e.won)||!positive(e.rounds)||!positive(e.deployed)||e.deployed>deploymentLimit||
      !nonnegative(e.standing)||e.standing>e.deployed||!nonnegative(e.suppliesUsed)||
      (e.won&&(!Array.isArray(clearedDifficulties(profile,e.mission))||!clearedDifficulties(profile,e.mission).includes(e.difficulty))))return false;
    const op=Object.hasOwn(operations,e.mission)?operations[e.mission]:null;
    if(op&&e.difficulty!==op.difficulty)return false;
    if(e.directive!==undefined&&(!op||typeof e.directive!=='string'||!directiveUnlocked(profile,e.mission,e.directive)||
      (e.directive==='sealed'&&e.suppliesUsed!==0)))return false;
    if(e.patrol!==undefined&&(!op||typeof e.patrol!=='string'||e.directive!==undefined||e.gauntlet!==undefined||!patrolUnlocked(profile,e.mission,e.patrol)||e.firstClear))return false;
    if(e.enemyAI!==undefined&&(!adaptiveAI(e)||e.gauntlet!==undefined||!adaptiveEligible(e.mission,e.difficulty)))return false;
    if(e.gauntlet!==undefined){
      const g=e.gauntlet;
      if(!layoutObject(g)||Object.keys(g).length!==3||typeof g.id!=='string'||!Object.hasOwn(gauntlets,g.id)||!gauntletUnlocked(profile,g.id)||
        !nonnegative(g.leg)||e.deployed!==deploymentLimit||e.suppliesUsed>gauntlets[g.id].budget)return false;
      const legs=gauntlets[g.id].legs,leg=legs[g.leg],survived=e.won&&e.standing===deploymentLimit;
      if(!leg||leg.operation!==e.mission||leg.directive!==(e.directive??'')||
        !['advanced','completed','failed'].includes(g.status)||
        (g.status==='advanced'&&(!survived||g.leg===legs.length-1))||
        (g.status==='completed'&&(!survived||g.leg!==legs.length-1||!gauntletRecord(profile,g.id)))||
        (g.status==='failed'&&survived))return false;
    }
    return true;
  }

  function validJournal(profile) {
    const j=profile.journal,history=profile.runHistory??{};
    if(!layoutObject(history))return false;
    if(j!==undefined&&(!layoutObject(j)||Object.keys(j).length!==3||j.version!==1||
      !nonnegative(j.total)||!Array.isArray(j.entries)||j.entries.length!==Math.min(j.total,journalLimit)||
      !j.entries.every((e,i)=>validJournalEntry(profile,e)&&e.n===j.total-i)||
      new Set(j.entries.filter(e=>e.firstClear).map(e=>e.mission)).size!==j.entries.filter(e=>e.firstClear).length))return false;
    const linked=new Set();
    const retained=new Map((j?.entries??[]).map(e=>[e.n,e]));
    for(const [id,runs] of Object.entries(history)){
      if(!Array.isArray(runs))return false;
      let previous=Infinity;
      for(const run of runs){
        if(!layoutObject(run))return false;
        const n=run.journalSequence;
        if(n===undefined)continue;
        if(!j||!positive(n)||n>j.total||n>=previous||linked.has(n)||!layoutObject(run.summary))return false;
        previous=n;linked.add(n);
        // A currently retained summary must match the detailed archive, not just
        // point at a run with a colliding number. Property order is immaterial.
        const e=retained.get(n);
        if(e){
          const expected=journalEntry(id,run,n);
          if(!validJournalEntry(profile,expected)||
             JSON.stringify(journalEntry(e.mission,{...e,summary:e},e.n))!==JSON.stringify(expected))return false;
        }
      }
    }
    return true;
  }

  function recordJournal(profile,id,run) {
    // Malformed browser-local optional data must not destroy a campaign or
    // prevent ordinary settlement. Import validates strictly; UI reports it.
    if(!validJournal(profile))return;
    const j=profile.journal??{version:1,total:0,entries:[]};
    if(j.total===Number.MAX_SAFE_INTEGER)return;
    const entry=journalEntry(id,run,j.total+1);
    if(!validJournalEntry(profile,entry))return;
    profile.journal={version:1,total:entry.n,entries:[entry,...j.entries].slice(0,journalLimit)};
    run.journalSequence=entry.n;
  }

  function journalDossiers(profile) {
    return [...Object.keys(episodes),relayChallenge.id,...Object.keys(operations)]
      .filter(id=>journalMission(profile,id)).map(id=>{
        const m=missionFor(id),clears=clearedDifficulties(profile,id);
        const completed=clears.length>0;
        return {id,category:journalCategory(id),title:m.title,briefing:m.briefing,objective:m.objective,
          route:m.route,cleared:completed,clears,...(completed?{debrief:m.debrief}:{}),
          attempts:(profile.runHistory?.[id]??[]).length};
      });
  }

  // All entries summarize already visible in-game facts. No novel excerpts,
  // new assertions of canon, undiscovered names or future mission synopses.
  function fieldCodex(profile) {
    const entries=[
      {id:'lower-section',category:'Locations',title:'Lower Section',detail:'A damaged relay sealed a crew in a vault. The rescue begins here.',revealed:true},
      {id:'relay',category:'Systems',title:'Field relays',detail:'Relay restoration and defense support crew evacuation. Protect an active relay while transmissions or evacuation are underway.',revealed:episodeClears(profile,'rescue')>0},
      {id:'field-command',category:'Organizations',title:'Field Command',detail:'Field Command provides repeatable exercises for squad readiness, resupply and tactical experience.',revealed:operationsUnlocked(profile)},
      {id:'freight-lift',category:'Locations',title:'Service line',detail:'The crew reached the freight lift after the vault rescue. Energize the junction to restore transport.',revealed:episodeClears(profile,'rescue')>0},
      {id:'dispatch',category:'Organizations',title:'Dispatch',detail:'Dispatch receives distress calls and coordinates follow-up rescue assignments.',revealed:episodeClears(profile,'lastlight')>0},
      {id:'transfer',category:'Systems',title:'Transfer station',detail:'The station retains gate-command records. A recovered copy identifies a remote hold; its originating terminal is absent from that copy.',revealed:episodeClears(profile,'transfer')>0},
      {id:'authority',category:'Organizations',title:'Lower Section Transit Authority',detail:'The recovered dispatch record identifies the North Control Annex as the authorization site. The freight exchange relayed the order.',revealed:episodeClears(profile,'exchange')>0},
      {id:'annex',category:'Locations',title:'North Control Annex',detail:'The original authorization log was recovered here.',revealed:episodeClears(profile,'northannex')>0},
      {id:'recovery',category:'Exercises',title:'Recovery Circuit',detail:'Field Command simulations test extraction, evacuation and relay defense.',revealed:recoveryUnlocked(profile)},
      {id:'deepworks',category:'Exercises',title:'Deepworks Trials',detail:'The simulation series tests salvage recovery, transfer circuits and threat readiness. Clears yield Field Alloy for equipment refinement.',revealed:deepworksUnlocked(profile)},
      {id:'escalation',category:'Exercises',title:'Escalation Operations',detail:'Field Command tests readiness under successive arrivals, terminal recovery and relay defense.',revealed:episodeClears(profile,'rescue')>0},
      {id:'glassline',category:'Exercises',title:'Glassline Circuit',detail:'Field Command exercises assess recovery, coordinated control and withdrawal readiness.',revealed:glasslineUnlocked(profile)}
    ];
    return entries.filter(e=>e.revealed).map(({revealed,...entry})=>entry);
  }

  function journalMilestones(profile) {
    const clear=id=>episodeClears(profile,id)>0;
    const series=(title,ids)=>({title,done:ids.filter(clear).length,total:ids.length});
    const result=[series('First rescue',['rescue'])];
    if(clear('rescue')){
      result.push(series('Evacuation arc',['rescue','service','siege','missing','blackout','lastlight']));
      const ops=Object.keys(operations).filter(id=>operationUnlocked(profile,id));
      result.push({title:'Available Field Operations',done:ops.filter(id=>!!profile.records?.[id]).length,total:ops.length});
    }
    if(clear('lastlight'))result.push(series('Distress signal investigation',['secondsignal','transfer','signalorigin','exchange','freightyard','northannex','annexcommander']));
    if(clear('annexcommander')){
      const route=Object.hasOwn(aftermathRoutes,profile.annexAftermath)?aftermathRoutes[profile.annexAftermath]:null;
      result.push({title:route?'Annex aftermath · '+route.label:'Annex aftermath decision',done:route&&clear(route.episode)?1:0,total:1});
    }
    if(recoveryUnlocked(profile))result.push(series('Recovery Circuit',recoveryEpisodes));
    if(deepworksUnlocked(profile))result.push(series('Deepworks Trials',deepworksEpisodes));
    if(glasslineUnlocked(profile))result.push(series('Glassline Circuit',glasslineEpisodes));
    if(clear('rescue'))result.push(series('Escalation Operations',escalationEpisodes));
    return result;
  }


  // Service dossiers are observational records, never a source of XP, rewards,
  // permissions or combat stats. Start with the first real settlement in this
  // build, even when the battle was suspended in an earlier version.
  const careerLimit=10;
  const careerBudget=150000;
  const careerCounts=['attempts','wins','survived','measured','firstClears','eliteClears'];
  const careerRoster=[...recruits,technician,...summonPool];
  const careerExact=(v,keys)=>layoutObject(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
  const careerHonorKeys=Object.keys(missionHonors);
  const careerZero=keys=>Object.fromEntries(keys.map(k=>[k,0]));
  const careerHonorList=e=>Array.isArray(e)&&new Set(e).size===e.length&&e.every(k=>Object.hasOwn(missionHonors,k));
  const careerTotals=()=>careerZero(combatFields);
  const careerRow=first=>({first,...careerZero(careerCounts),honors:careerZero(careerHonorKeys),branches:{},totals:careerTotals(),recent:[]});
  const sameList=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
  function careerAdd(row,event){
    row.attempts++;row.wins+=Number(event.won);row.survived+=Number(event.survived);
    row.measured+=Number(event.combat!==null);row.firstClears+=Number(event.firstClear);
    row.eliteClears+=Number(event.won&&['veteran','commander'].includes(event.difficulty));
    for(const h of event.honors)row.honors[h]++;
    const branch=row.branches[event.branch]??={attempts:0,wins:0};
    branch.attempts++;branch.wins+=Number(event.won);
    if(event.combat!==null)combatFields.forEach((k,i)=>row.totals[k]+=event.combat[i]);
  }
  function careerCombatValid(values){
    if(values===null)return true;
    if(!Array.isArray(values)||values.length!==combatFields.length||!values.every(combatCount))return false;
    const r=Object.fromEntries(combatFields.map((k,i)=>[k,values[i]]));
    return r.hits<=r.strikes&&r.criticalHits<=r.hits&&r.counterStrikes<=r.strikes&&r.finishes<=r.hits&&
      r.damageDealt>=r.finishes&&(r.hits>0||r.damageDealt===0);
  }
  function careerEvent(run,id,unit){
    const r=run.combat?.recruits?.[unit.id];
    return {n:run.journalSequence,mission:id,difficulty:run.difficulty,won:run.won,
      firstClear:run.firstClear,branch:unit.branch,survived:unit.hp>0,
      honors:[...(run.honors??[])],combat:r?combatFields.map(k=>r[k]):null};
  }
  function validCareer(profile){
    const c=profile.career;
    if(c===undefined)return true;
    if(!careerExact(c,['version','first','through','count','recruits'])||c.version!==1||
      !positive(c.first)||!positive(c.through)||!positive(c.count)||c.first>c.through||
      c.count>c.through-c.first+1||!layoutObject(profile.units)||!layoutObject(c.recruits)||
      !profile.journal||!validJournal(profile)||c.through>profile.journal.total)return false;
    const entries=Object.entries(c.recruits);
    if(!entries.length||entries.length>careerRoster.length)return false;
    const journal=new Map(profile.journal.entries.map(e=>[e.n,e]));
    const details=new Map(Object.entries(profile.runHistory??{}).flatMap(([id,runs])=>runs
      .filter(r=>positive(r.journalSequence)).map(r=>[r.journalSequence,{id,run:r}])));
    const events=new Map();
    let total=0,min=Infinity,max=0;
    for(const [id,row] of entries){
      const unit=careerRoster.find(u=>u.id===id);
      if(!unit||!Object.hasOwn(profile.units,id)||!careerExact(row,['first',...careerCounts,'honors','branches','totals','recent'])||
        !positive(row.first)||row.first<c.first||!careerCounts.every(k=>nonnegative(row[k]))||!row.attempts||row.attempts>c.count||
        row.wins>row.attempts||row.survived>row.attempts||row.measured>row.attempts||
        row.firstClears>row.wins||row.eliteClears>row.wins||
        !careerExact(row.honors,careerHonorKeys)||!careerHonorKeys.every(k=>nonnegative(row.honors[k])&&row.honors[k]<=row.wins)||
        !careerExact(row.totals,combatFields)||!combatFields.every(k=>nonnegative(row.totals[k])&&row.totals[k]<=row.measured*1000000000)||
        row.totals.hits>row.totals.strikes||row.totals.criticalHits>row.totals.hits||
        row.totals.counterStrikes>row.totals.strikes||row.totals.finishes>row.totals.hits||
        row.totals.finishes>row.totals.damageDealt||(!row.totals.hits&&row.totals.damageDealt!==0)||
        !layoutObject(row.branches)||!Object.keys(row.branches).length||
        !Object.entries(row.branches).every(([branch,b])=>unit.branches.includes(branch)&&careerExact(b,['attempts','wins'])&&
          positive(b.attempts)&&b.attempts<=row.attempts&&nonnegative(b.wins)&&b.wins<=b.attempts)||
        Object.values(row.branches).reduce((n,b)=>n+b.attempts,0)!==row.attempts||
        Object.values(row.branches).reduce((n,b)=>n+b.wins,0)!==row.wins||
        !Array.isArray(row.recent)||row.recent.length!==Math.min(careerLimit,row.attempts))return false;
      const recent=careerRow(row.first);
      let prev=Infinity;
      for(const e of row.recent){
        if(!careerExact(e,['n','mission','difficulty','won','firstClear','branch','survived','honors','combat'])||
          !positive(e.n)||e.n<row.first||e.n>c.through||e.n>=prev||
          !journalMission(profile,e.mission)||!Object.hasOwn(difficulties,e.difficulty)||
          (operations[e.mission]&&operations[e.mission].difficulty!==e.difficulty)||
          typeof e.won!=='boolean'||typeof e.firstClear!=='boolean'||e.firstClear&&!e.won||
          typeof e.survived!=='boolean'||!unit.branches.includes(e.branch)||
          !careerHonorList(e.honors)||e.honors.length&&!e.won||!careerCombatValid(e.combat))return false;
        if(e.won&&!clearedDifficulties(profile,e.mission).includes(e.difficulty))return false;
        const j=journal.get(e.n),d=details.get(e.n);
        if(j&&(j.mission!==e.mission||j.difficulty!==e.difficulty||j.won!==e.won||j.firstClear!==e.firstClear))return false;
        if(d){
          const r=d.run,member=Array.isArray(r.squad)?r.squad.find(u=>u?.id===id):null,telemetry=r.combat?.recruits?.[id];
          if(d.id!==e.mission||r.difficulty!==e.difficulty||r.won!==e.won||r.firstClear!==e.firstClear||
            !member||member.branch!==e.branch||!careerHonorList(r.honors??[])||!sameList(r.honors??[],e.honors)||
            (telemetry?(e.combat===null||telemetry.survived!==e.survived||!sameList(combatFields.map(k=>telemetry[k]),e.combat)):e.combat!==null))return false;
        }
        const group=events.get(e.n)??{sample:e,count:0,standing:0};
        if(group.sample.mission!==e.mission||group.sample.difficulty!==e.difficulty||group.sample.won!==e.won||
          group.sample.firstClear!==e.firstClear||!sameList(group.sample.honors,e.honors))return false;
        group.count++;group.standing+=Number(e.survived);events.set(e.n,group);
        if(group.count>deploymentLimit||j&&(group.count>j.deployed||group.standing>j.standing||
          group.count-group.standing>j.deployed-j.standing))return false;
        careerAdd(recent,e);prev=e.n;
      }
      const missing=row.attempts-recent.attempts,oldMeasured=row.measured-recent.measured;
      const oldWins=row.wins-recent.wins,oldSurvived=row.survived-recent.survived;
      if(row.recent[0].n-row.first+1<row.attempts||
        (missing===0?row.recent.at(-1).n!==row.first:row.recent.at(-1).n<=row.first)||
        careerCounts.some(k=>row[k]<recent[k]||row[k]-recent[k]>missing)||
        row.firstClears-recent.firstClears>oldWins||row.eliteClears-recent.eliteClears>oldWins||
        oldWins<0||oldSurvived<0||oldMeasured<0||
        careerHonorKeys.some(k=>row.honors[k]<recent.honors[k]||row.honors[k]-recent.honors[k]>row.wins-recent.wins)||
        combatFields.some(k=>row.totals[k]<recent.totals[k]||row.totals[k]-recent.totals[k]>oldMeasured*1000000000)||
        Object.entries(recent.branches).some(([k,b])=>!row.branches[k]||row.branches[k].attempts<b.attempts||
          row.branches[k].wins<b.wins||row.branches[k].attempts-b.attempts>missing||
          row.branches[k].wins-b.wins>oldWins||row.branches[k].wins-b.wins>row.branches[k].attempts-b.attempts))return false;
      total+=row.attempts;min=Math.min(min,row.first);max=Math.max(max,row.recent[0].n);
    }
    const last=events.get(c.through),j=journal.get(c.through);
    return total>=c.count&&total<=c.count*deploymentLimit&&min===c.first&&max===c.through&&events.size<=c.count&&
      (!j||last.count===j.deployed&&last.standing===j.standing)&&JSON.stringify(c).length<=careerBudget;
  }
  function recordCareer(profile,state,run,previousValid){
    if(!previousValid||!positive(run.journalSequence))return;
    const n=run.journalSequence;
    const current=profile.career;
    if(current&&n<=current.through)return;
    const next=current?copy(current):{version:1,first:n,through:n,count:0,recruits:{}};
    const squad=state.units.filter(u=>u.side==='ally'&&!u.civilian);
    if(!squad.length||new Set(squad.map(u=>u.id)).size!==squad.length)return;
    for(const u of squad){
      if(!careerRoster.some(r=>r.id===u.id&&r.branches.includes(u.branch))||!Object.hasOwn(profile.units,u.id))return;
      const e=careerEvent(run,state.episode,u),row=next.recruits[u.id]??=careerRow(n);
      careerAdd(row,e);row.recent=[e,...row.recent].slice(0,careerLimit);
    }
    next.through=n;next.count++;
    if(validCareer({...profile,career:next}))profile.career=next;
  }
  // Deterministic descriptive accomplishments from recorded service only.
  function careerMilestones(row){
    if(!row)return [];
    const t=row.totals;
    return [
      ['First deployment',row.attempts,1],['First clearance',row.wins,1],
      ['Field experience',row.attempts,10],['Seasoned service',row.wins,10],
      ['Elite deployments cleared',row.eliteClears,3],['Survived deployments',row.survived,10],
      ['Field medic · HP restored',t.healing,100],['Direct finishes',t.finishes,20],
      ['Objective interactions',t.interactions,10],['Squad coordination',t.assists+t.orders+t.links+t.reserves,15]
    ].map(([label,value,target])=>({label,value,target,achieved:value>=target}));
  }

  function archiveRun(profile, state, details = {}) {
    const history = profile.runHistory ??= {};
    const previous = history[state.episode] ?? [];
    const run = {
      won: state.phase === 'victory',
      difficulty: battleDifficulty(state),
      summary: missionSummary(state),
      squad: state.units.filter(unit => unit.side === 'ally' && !unit.civilian)
        .map(({ id, branch }) => ({ id, branch })),
      firstClear: false,
      bonus: false,
      cosmetic: '',
      credits: 0,
      styleTokens: 0,
      contracts: [],
      ...(state.tactical ? {orders:copy(state.tactical.used),honors:state.earnedHonors??[],newHonors:state.newHonors??[],honorCosmetics:state.honorCosmetics??[]} : {}),
      ...(state.links ? {links:copy(state.links.used)} : {}),
      ...(state.reserve ? {reserves:copy(state.reserve.used)} : {}),
      ...(state.directive ? {directive:state.directive,directiveReward:state.directiveReward??0} : {}),
      ...(state.directive==='gridcontrol'?{gridControlsUsed:copy(state.gridControlsUsed)}:{}),
      ...(adaptiveAI(state) ? {enemyAI:state.enemyAI} : {}),
      ...(state.patrol ? {patrol:state.patrol} : {}),
      ...(state.gauntletResult ? {gauntlet:copy(state.gauntletResult)} : {}),
      ...(state.fieldTour ? {fieldTour:copy(state.fieldTour)} : {}),
      ...(state.escalationEvents?{escalationEvents:copy(state.escalationEvents)}:{}),
      ...(state.containmentChecks?{containmentChecks:copy(state.containmentChecks)}:{}),
      ...(state.stabilizationEvents?{stabilizationEvents:copy(state.stabilizationEvents)}:{}),
      ...(state.engineeringEvents?{engineeringEvents:copy(state.engineeringEvents),engineeringChecks:copy(state.engineeringChecks)}:{}),
      ...(state.signalEvents?{signalEvents:copy(state.signalEvents),signalChecks:copy(state.signalChecks),signalLost:signalStatus(state).lost}:{}),
      ...(state.medicalEvents?{medicalEvents:copy(state.medicalEvents),medicalLost:medicalStatus(state).lost}:{}),
      ...(state.routingEvents?{routingEvents:copy(state.routingEvents)}:{}),
      ...(combatReport(state) ? {combat:combatReport(state)} : {}),
      ...details
    };
    const careerValid=validCareer(profile);
    recordJournal(profile,state.episode,run);
    history[state.episode] = [run, ...previous].slice(0, archiveLimit);
    recordCareer(profile,state,run,careerValid);
    archiveReplay(profile,state,run);
    recordFieldTour(profile,state,run);
    return profile;
  }

  function archiveFailure(state) {
    if (state.practice || state.workshop!==undefined || state.academy!==undefined || state.episode==='workshop' || state.phase !== 'failure' || state.settled || !validEscalationState(state) || !validEncounterState(state) || !validDirectiveState(state) || !validGlasslineState(state) || !validGauntletState(state) || !validFieldTourState(state) || !validLinkState(state) || !validReserveState(state) || !validCombatState(state)) return null;
    state.settled = true;
    const profile=copy(state.snapshot);
    resolveGauntlet(profile,state);
    return archiveRun(profile,state);
  }

  const operationFirstClear = { credits: 20, supplies: ['Medkit'] };
  const operationMastery = { credits: 80, styleTokens: 15 };

  function grantRecruitProgress(profile, state, levels) {
    for (const unit of state.units.filter(unit => unit.side === 'ally' && !unit.civilian)) {
      const recruit = profile.units[unit.id];
      recruit.items = [...unit.items];
      recruit.level += levels;
      recruit.progress[unit.branch] = (recruit.progress[unit.branch] ?? 0) + 1;
      if (state.episode === 'rescue' && unit.id === 'rook' && !recruit.unlocked.includes('Rescue Bond')) {
        recruit.unlocked.push('Rescue Bond');
      }
    }
  }

  function clearedDifficulties(profile, id) {
    if (profile.difficultyClears?.[id]) return profile.difficultyClears[id];
    if (operations[id]) return profile.records?.[id] ? [operations[id].difficulty] : [];
    return episodeClears(profile, id) || profile.records?.[id] ? ['agent'] : [];
  }

  function settle(state) {
    if (state.practice || state.workshop!==undefined || state.academy!==undefined || state.episode==='workshop' || state.phase !== 'victory' || state.settled || !validEscalationState(state) || !validEncounterState(state) || !validDirectiveState(state) || !validGlasslineState(state) || !validGauntletState(state) || !validFieldTourState(state) || !validLinkState(state) || !validReserveState(state) || !validCombatState(state)) return null;
    state.settled = true;
    const profile = copy(state.snapshot);
    profile.difficultyClears = {
      ...profile.difficultyClears,
      [state.episode]: [...new Set([...clearedDifficulties(profile, state.episode), battleDifficulty(state)])]
    };
    if (state.episode === relayChallenge.id) {
      const summary = missionSummary(state);
      const firstClear = !profile.records?.[relayChallenge.id];
      profile.records ??= {};
      if (betterRecord(summary, profile.records[relayChallenge.id])) {
        profile.records[relayChallenge.id] = summary;
        state.newRecord = true;
      }
      if (summary.relayIntegrity === relayChallenge.defense.integrity &&
          !profile.cosmeticsOwned.includes('relaycrest')) {
        profile.cosmeticsOwned.push('relaycrest');
        state.challengeReward = true;
      }
      return archiveRun(profile, state, {
        firstClear,
        bonus: summary.relayIntegrity === relayChallenge.defense.integrity,
        cosmetic: state.challengeReward ? 'relaycrest' : ''
      });
    }
    grantBonds(profile,state);
    grantHonors(profile,state);
    const campCredits = 8 * campLevel(profile, 'command');
    if (campCredits) state.campCredits = campCredits;
    if (profile.camp?.job?.remaining === 1) {
      profile.camp.job.remaining = 0;
      state.campJobReady = true;
    }
    if (profile.expedition?.remaining > 0) {
      profile.expedition.remaining--;
      state.expeditionRemaining = profile.expedition.remaining;
    }
    const operation = operations[state.episode];
    if (operation) {
      const summary = missionSummary(state);
      profile.records ??= {};
      const firstClear = !profile.records[operation.id];
      if (betterRecord(summary, profile.records[operation.id])) {
        profile.records[operation.id] = summary;
        state.newRecord = true;
      }
      const { credits, supplies, levels } = operation.rewards;
      state.masteryEarned = firstClear && operationProgress(profile, operation.id).mastered;
      state.creditReward = credits + (firstClear ? operationFirstClear.credits : 0) + campCredits +
        (state.masteryEarned ? operationMastery.credits : 0);
      state.styleReward = state.masteryEarned ? operationMastery.styleTokens : 0;
      if(state.directive){
        const completed=directivesFor(profile,operation.id);
        state.directiveReward=completed.includes(state.directive)?0:directiveReward;
        if(state.directiveReward){
          profile.directiveClears??={};
          profile.directiveClears[operation.id]=[...completed,state.directive];
          state.styleReward+=state.directiveReward;
        }
      }
      profile.styleTokens += state.styleReward;
      state.supplyRewards = [...supplies, ...(firstClear ? operationFirstClear.supplies : [])];
      profile.credits += state.creditReward;
      profile.stock.push(...state.supplyRewards);
      grantRecruitProgress(profile, state, levels);
      resolveGauntlet(profile,state);
      return updateRoster(archiveRun(profile, state, {
        firstClear, credits: state.creditReward, supplies: state.supplyRewards, levels, styleTokens: state.styleReward
      }));
    }
    profile.clears = { ...profile.clears, rescue: episodeClears(profile, 'rescue'),
      [state.episode]: episodeClears(profile, state.episode) + 1 };
    profile.wins = profile.clears.rescue;
    const summary = missionSummary(state);
    const priorClears = episodeClears(state.snapshot, state.episode);
    if (missionFor(state.episode).deepworks) {
      const alloy = (priorClears ? 1 : 3) + (['veteran','commander'].includes(battleDifficulty(state)) ? 1 : 0);
      state.alloyReward = Math.min(alloy,999-(profile.alloy ?? 0));
      profile.alloy = (profile.alloy ?? 0) + state.alloyReward;
    }
    const cosmetic = !priorClears && missionFor(state.episode).cosmetic;
    if (cosmetic && !profile.cosmeticsOwned.includes(cosmetic)) {
      profile.cosmeticsOwned.push(cosmetic);
      state.missionCosmetic = cosmetic;
    }
    state.creditReward = (priorClears ? 20 : 60) + campCredits;
    state.contractRewards = contracts.filter(contract => priorClears && contract.episode === state.episode &&
      !profile.contracts[contract.id] && contract.met(summary));
    for (const contract of state.contractRewards) {
      profile.contracts[contract.id] = true;
      state.creditReward += contract.reward;
    }
    profile.credits += state.creditReward;
    state.styleReward = (priorClears ? 5 : 15) + state.contractRewards.length * 10;
    profile.styleTokens += state.styleReward;
    profile.records ??= {};
    if (betterRecord(summary, profile.records[state.episode])) {
      profile.records[state.episode] = summary;
      state.newRecord = true;
    }
    profile.stock.push('Medkit');
    const fieldReward = { siege: 'Relay Patch', missing: 'Trauma Kit', blackout: 'Smoke Canister', signalorigin: 'Relay Patch', recoveryroute: 'Smoke Canister', recoveryflood: 'Trauma Kit', recoverybastion: 'Relay Patch', deepworkssurvey:'Smoke Canister', deepworksfoundry:'Relay Patch', deepworkssentinel:'Medkit', glasslinecache:'Smoke Canister', glasslinewatch:'Relay Patch', glasslineexit:'Trauma Kit' }[state.episode];
    if (fieldReward) profile.stock.push(fieldReward);
    profile.supports[profile.support].level++;
    grantRecruitProgress(profile, state, 1);
    return updateRoster(archiveRun(profile, state, {
      firstClear: priorClears === 0, credits: state.creditReward, styleTokens: state.styleReward,
      cosmetic: state.missionCosmetic ?? '', contracts: state.contractRewards.map(contract => contract.id),
      ...(state.alloyReward !== undefined ? {alloy:state.alloyReward} : {})
    }));
  }

  // Read-only recording at accepted public action boundaries. No replay data is
  // consulted by AI, combat, settlement, or reward calculations.
  const replayLimit=80, replayBudget=96000, replayLogLimit=10;
  const replayCapture=new WeakMap();
  const replayKinds={deployment:'Deployment',move:'Movement',attack:'Attack / skill',guard:'Guard',overwatch:'Overwatch',
    interaction:'Interaction',item:'Field item / handoff',patch:'Relay patch',assist:'Assist',order:'Tactical order',
    link:'Linked assault',exchange:'Cover exchange',reserve:'Reserve activation',end:'End activation',enemy:'Enemy activation',outcome:'Mission outcome'};
  const replayFields=['strikes','hits','damageDealt','damageTaken','healing','tilesMoved'];
  const replayMetrics=['rounds','standing','deployed','suppliesUsed','ordersUsed','linksUsed','reservesUsed','gridControlsUsed',
    'sitesSurveyed','keysCollected','controlHeld','wardenDown','nodesRouted','routeBranch',...stabilizationFields,...engineeringFields,...signalFields,...medicalFields,'wavesArrived','reinforcementsArrived','terminalsSecured','relayIntegrity','squadBoarded','crewExtracted'];
  const replayText=(v,n=160)=>String(v??'').slice(0,n);
  const replayInteger=(n,max=1000000000)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
  const replayString=(v,max=160)=>typeof v==='string'&&v.length<=max;
  function replayFrame(state,n,kind,actor='',detail='',atRound=state.round,logs=[],lost=0) {
    const summary=missionSummary(state);
    return {n,kind,actor,detail,atRound,phase:state.phase,next:state.phase==='battle'?(active(state)?.id??''):'',
      units:state.units.map(u=>[u.id,u.name,u.side,u.x,u.y,u.hp,u.maxHP,Number(Boolean(u.civilian))+2*Number(Boolean(u.extracted))+
        4*Number(Boolean(u.guard))+8*Number(Boolean(u.overwatch))]),
      metrics:Object.fromEntries(replayMetrics.filter(k=>summary[k]!==undefined).map(k=>[k,summary[k]])),
      objective:{powered:Boolean(state.powered),gates:Object.entries(state.gates??{}),searched:state.searched?.length??0,
        trace:state.traceActivated?.length??0,carrier:state.stationLog?.carrier??'',stage:state.departureStage??'',
        deadline:stabilizationStatus(state)?.deadline??state.lockdownDeadline??state.rescueDeadline??evacuationDeadlineSafe(state)},
      performance:Object.entries(state.combatTelemetry?.recruits??{}).map(([id,r])=>[id,...replayFields.map(k=>r[k])]),
      logs:logs.map(s=>replayText(s,200)),lost};
  }
  function evacuationDeadlineSafe(state){return state.evacStart===undefined?null:evacuationDeadline(state)??null;}
  function beginReplay(state) {
    state.replay={version:1,mission:state.episode,frames:[replayFrame(state,0,'deployment','','',state.round,
      state.log.slice(0,replayLogLimit).reverse(),Math.max(0,state.log.length-replayLogLimit))]};
  }
  function appendReplay(state,kind,actor,detail,round,logs,lost){
    const r=state.replay;
    if(!r||!Array.isArray(r.frames)||!r.frames.length)return;
    const frame=replayFrame(state,r.frames.at(-1).n+1,kind,actor,detail,round,logs,lost);
    r.frames.push(frame);
    // Always retain deployment and the latest consecutive tail. Bound both
    // event count and serialized size; an omitted interval is explicit.
    while(r.frames.length>2&&(r.frames.length>replayLimit||JSON.stringify(r).length>replayBudget))r.frames.splice(1,1);
    if(JSON.stringify(r).length>replayBudget)delete state.replay;
  }
  function recordReplay(kind,fn,describe=()=>'',side=''){
    return function(state,...args){
      const unit=state?.phase==='battle'&&state.order&&state.units?active(state):null;
      if(!state?.replay||!unit||(side&&unit.side!==side)||replayCapture.has(state))return fn(state,...args);
      const actor=unit.id,round=state.round,detail=replayText(describe(state,unit,...args)),capture={logs:[],lost:0};
      replayCapture.set(state,capture);
      let result;
      try{result=fn(state,...args);}finally{replayCapture.delete(state);}
      if(result===true||((kind==='end'||kind==='enemy')&&result!==false))
        appendReplay(state,kind,actor,detail,round,capture.logs,capture.lost);
      return result;
    };
  }
  function validReplay(data) {
    if(!layoutObject(data)||data.version!==1||!replayString(data.mission,64)||!(Object.hasOwn(episodes,data.mission)||Object.hasOwn(operations,data.mission)||data.mission===relayChallenge.id)||!Array.isArray(data.frames)||data.frames.length<1||data.frames.length>replayLimit||
      data.frames[0]?.n!==0||data.frames[0]?.kind!=='deployment')return false;
    const terrain=missionFor(data.mission).map??map;
    // Validate before rendering, including imported text, coordinates, counts,
    // event ordering and bounded nested collections. Unknown fields are rejected.
    const validFrame=(f,i)=>{
      if(!layoutObject(f)||Object.keys(f).length!==13||!replayInteger(f.n)||!replayInteger(f.atRound)||f.atRound<1||
        (i>0&&(f.n<=data.frames[i-1].n||(i>1&&f.n!==data.frames[i-1].n+1)||f.atRound<data.frames[i-1].atRound||f.kind==='deployment'))||
        !Object.hasOwn(replayKinds,f.kind)||!['battle','victory','failure'].includes(f.phase)||
        !replayString(f.actor,80)||!replayString(f.next,80)||!replayString(f.detail)||
        !Array.isArray(f.units)||f.units.length<1||f.units.length>48||
        !layoutObject(f.metrics)||Object.keys(f.metrics).length>replayMetrics.length||
        !Object.entries(f.metrics).every(([k,v])=>replayMetrics.includes(k)&&replayInteger(v))||
        (operations[data.mission]?.fieldPack==='recon' ? f.metrics.sitesSurveyed!==f.objective?.searched||f.metrics.sitesSurveyed>3 : Object.hasOwn(f.metrics,'sitesSurveyed'))||
        !['rounds','standing','deployed','suppliesUsed','squadBoarded','crewExtracted'].every(k=>Object.hasOwn(f.metrics,k))||
        f.metrics.rounds<f.atRound||f.metrics.standing>f.metrics.deployed||
        !Array.isArray(f.logs)||f.logs.length>replayLogLimit||!f.logs.every(s=>replayString(s,200))||
        !replayInteger(f.lost)||!layoutObject(f.objective)||Object.keys(f.objective).length!==7||
        typeof f.objective.powered!=='boolean'||!Array.isArray(f.objective.gates)||f.objective.gates.length>20||
        !f.objective.gates.every(g=>Array.isArray(g)&&g.length===2&&replayString(g[0],40)&&replayString(g[1],40))||
        !replayInteger(f.objective.searched)||!replayInteger(f.objective.trace)||!replayString(f.objective.carrier,80)||
        !replayString(f.objective.stage,40)||!(f.objective.deadline===null||replayInteger(f.objective.deadline))||
        !Array.isArray(f.performance)||f.performance.length>4)return false;
      if(!f.units.every(u=>Array.isArray(u)&&u.length===8&&replayString(u[0],80)&&u[0]&&replayString(u[1],100)&&
        ['ally','enemy'].includes(u[2])&&replayInteger(u[3],terrain[0].length-1)&&replayInteger(u[4],terrain.length-1)&&
        replayInteger(u[5])&&replayInteger(u[6])&&u[6]>0&&u[5]<=u[6]&&replayInteger(u[7],15)))return false;
      const ids=f.units.map(u=>u[0]),squad=f.units.filter(u=>u[2]==='ally'&&!(u[7]&1));
      if(new Set(ids).size!==ids.length||f.actor&&!ids.includes(f.actor)||f.next&&!ids.includes(f.next)||
        squad.length!==f.metrics.deployed||squad.filter(u=>u[5]>0).length!==f.metrics.standing)return false;
      const operation=operations[data.mission];
      if(operation?.stabilization){
        if(!validStabilizationMetrics(f.metrics,operation)||f.objective.deadline!==operation.stabilization.deadline[operation.difficulty]||
          Boolean(f.metrics.purgeConfirmed)!==(f.phase==='victory')||
          f.phase!=='battle'&&!validFieldPackSummary(f.metrics,operation,f.phase==='victory')||
          i===0&&stabilizationFields.some(k=>f.metrics[k]!==0)||
          i>0&&stabilizationFields.some(k=>f.metrics[k]<data.frames[i-1].metrics[k]))return false;
      }else if(stabilizationFields.some(k=>f.metrics[k]!==undefined))return false;
      const eng=operations[data.mission]?.engineering;
      if(eng){
        const m=operations[data.mission],initial=eng.sites.reduce((n,z)=>n+z.initial,0);
        if(!validEngineeringMetrics(f.metrics,m)||Boolean(f.metrics.engineeringCommissioned)!==(f.phase==='victory')||
          f.phase!=='battle'&&!validFieldPackSummary(f.metrics,m,f.phase==='victory')||
          i===0&&engineeringFields.some(k=>f.metrics[k]!==(k==='installationIntegrity'?initial:0))||
          i>0&&engineeringFields.filter(k=>!['installationsReady','installationIntegrity'].includes(k)).some(k=>f.metrics[k]<data.frames[i-1].metrics[k]))return false;
      }else if(engineeringFields.some(k=>f.metrics[k]!==undefined))return false;
      const sig=operations[data.mission]?.signal;
      if(sig){
        const m=operations[data.mission];
        if(!validSignalMetrics(f.metrics,m)||Boolean(f.metrics.evidenceExtracted)!==(f.phase==='victory')||
          f.phase==='battle'&&(f.metrics.evidenceLost!==0||f.metrics.signalAlert>=sig.limit[m.difficulty])||
          f.phase!=='battle'&&!validFieldPackSummary(f.metrics,m,f.phase==='victory')||
          i===0&&signalFields.some(k=>f.metrics[k]!==0)||
          i>0&&signalFields.some(k=>f.metrics[k]<data.frames[i-1].metrics[k]))return false;
      }else if(signalFields.some(k=>f.metrics[k]!==undefined))return false;
      const med=operations[data.mission]?.medical;
      if(med){
        const m=operations[data.mission],n=med.patients.length;
        if(!validMedicalMetrics(f.metrics,m)||(f.metrics.patientsEvacuated===n)!==(f.phase==='victory')||
          f.phase==='battle'&&f.metrics.patientsLost!==0||
          f.phase!=='battle'&&!validFieldPackSummary(f.metrics,m,f.phase==='victory')||
          i===0&&medicalFields.some(k=>f.metrics[k]!==0)||
          i>0&&['patientsStabilized','patientsEvacuated','medicalKitsUsed','medicalCache','patientsLost'].some(k=>f.metrics[k]<data.frames[i-1].metrics[k]))return false;
      }else if(medicalFields.some(k=>f.metrics[k]!==undefined))return false;
      const route=operations[data.mission]?.routing;
      if(route){
        if(!Number.isSafeInteger(f.metrics.nodesRouted)||f.metrics.nodesRouted<0||f.metrics.nodesRouted>route.stages.length||
          !(f.metrics.nodesRouted<2?f.metrics.routeBranch===0:[1,2].includes(f.metrics.routeBranch))||
          f.metrics.rounds>route.deadline[operations[data.mission].difficulty]||
          (f.metrics.nodesRouted===route.stages.length)!==(f.phase==='victory')||
          i>0&&(f.metrics.nodesRouted<data.frames[i-1].metrics.nodesRouted||data.frames[i-1].metrics.routeBranch>0&&f.metrics.routeBranch!==data.frames[i-1].metrics.routeBranch))return false;
      }else if(f.metrics.nodesRouted!==undefined||f.metrics.routeBranch!==undefined)return false;
      if(operations[data.mission]?.containment){
        const m=operations[data.mission],plan=escalationPlan(m.id,m.difficulty);
        const arrivals=plan.waves.flatMap(w=>w.units).filter(u=>ids.includes(u.id)).length;
        const waves=plan.waves.filter(w=>w.units.every(u=>ids.includes(u.id))).length;
        if(f.metrics.wavesArrived!==waves||f.metrics.reinforcementsArrived!==arrivals||f.metrics.terminalsSecured!==0||
          !Number.isSafeInteger(f.metrics.controlHeld)||f.metrics.controlHeld<0||f.metrics.controlHeld>m.controlRounds[m.difficulty]||
          f.metrics.controlHeld>0&&waves!==plan.waves.length||f.metrics.rounds>plan.deadline||
          f.phase==='victory'&&(!validFieldPackSummary(f.metrics,m,true)||!m.controlZones.every(z=>squad.some(u=>u[3]===z.x&&u[4]===z.y&&u[5]>0))))return false;
      }
      if(operations[data.mission]?.logisticsPack==='escort'){
        const crew=f.units.filter(u=>u[7]&1),count=operations[data.mission].escort.count;
        if(![0,1].includes(f.objective.searched)||crew.length!==f.objective.searched*count||
          !crew.every((u,j)=>u[0]==='crew-'+j&&u[2]==='ally'&&(!(u[7]&2)||u[5]>0&&tile(u[3],u[4],data.mission)==='X'))||
          crew.filter(u=>u[7]&2).length!==f.metrics.crewExtracted||
          f.phase==='victory'&&f.metrics.crewExtracted!==count)return false;
      }
      const recruits=f.performance.map(p=>p?.[0]);
      return new Set(recruits).size===recruits.length&&f.performance.every(p=>Array.isArray(p)&&p.length===7&&
        squad.some(u=>u[0]===p[0])&&p.slice(1).every(v=>replayInteger(v))&&p[2]<=p[1]);
    };
    return data.frames.every(validFrame)&&JSON.stringify(data).length<=replayBudget+512;
  }
  function validReplayState(state) {
    if(!state)return false;
    if(state.replay===undefined)return true;
    const r=state.replay;
    return !state.practice&&!state.workshop&&!state.academy&&Object.keys(r??{}).length===3&&r.mission===state.episode&&
      validReplay(r)&&r.frames.at(-1).metrics.rounds<=state.round;
  }
  function validBattleReplay(profile) {
    if(!profile)return false;
    const replay=profile.battleReplay;
    if(replay===undefined)return true;
    if(!layoutObject(replay)||Object.keys(replay).length!==7||!validReplay(replay)||!replayInteger(replay.attempt)||
      replay.attempt<1||typeof replay.won!=='boolean'||!Object.hasOwn(difficulties,replay.difficulty)||!replayString(replay.context,200))return false;
    const runs=profile.runHistory?.[replay.mission];
    if(!Array.isArray(runs))return false;
    const run=runs.find(r=>r?.journalSequence===replay.attempt);
    const last=replay.frames.at(-1);
    return Boolean(run&&layoutObject(run.summary)&&
      (!operations[replay.mission]?.stabilization||validStabilizationArchive(run,replay.mission)&&
        replay.frames.every(f=>stabilizationFrame(operations[replay.mission],f.metrics,run)))&&
      (!run.directive||Object.hasOwn(fieldDirectives,run.directive)&&Object.hasOwn(operations,replay.mission))&&
      (!run.patrol||Object.hasOwn(patrolFormations,run.patrol)&&Object.hasOwn(operations,replay.mission))&&
      (!run.gauntlet||Object.hasOwn(gauntlets,run.gauntlet.id)&&replayInteger(run.gauntlet.leg,20))&&run.won===replay.won&&run.difficulty===replay.difficulty&&combatContext(run,replay.mission)===replay.context&&
      last.kind==='outcome'&&last.phase===(run.won?'victory':'failure')&&Object.entries(last.metrics).every(([k,v])=>run.summary[k]===v));
  }
  function archiveReplay(profile,state,run){
    if(state.replay&&run.journalSequence&&validReplayState(state)){
      // Terminal snapshot also handles older callers that finish a battle
      // explicitly; no inferred intermediate actions or invented rolls.
      appendReplay(state,'outcome','','',state.round,[],0);
      if(state.replay){
        const record={...copy(state.replay),attempt:run.journalSequence,won:run.won,difficulty:run.difficulty,context:combatContext(run,state.episode)};
        if(validBattleReplay({...profile,battleReplay:record}))profile.battleReplay=record;
      }
    }
    if(!validBattleReplay(profile))delete profile.battleReplay;
  }
  function replayReview(frame,previous){
    // Deltas are only meaningful across adjacent retained frames.
    if(!previous||frame.n!==previous.n+1)return null;
    const old=new Map(previous.units.map(u=>[u[0],u]));
    const changes=frame.units.flatMap(u=>{
      const before=old.get(u[0]);
      if(!before)return [{id:u[0],name:u[1],kind:'arrived'}];
      if(u[3]===before[3]&&u[4]===before[4]&&u[5]===before[5]&&u[7]===before[7])return [];
      return [{id:u[0],name:u[1],kind:'changed',hp:u[5]-before[5],from:[before[3],before[4]],to:[u[3],u[4]],
        down:before[5]>0&&u[5]===0,extracted:!(before[7]&2)&&Boolean(u[7]&2)}];
    });
    const prior=new Map(previous.performance.map(p=>[p[0],p]));
    const performance=frame.performance.filter(p=>prior.has(p[0])).map(p=>({id:p[0],values:p.slice(1).map((v,i)=>v-prior.get(p[0])[i+1])})).filter(p=>p.values.some(Boolean));
    const metrics=Object.entries(frame.metrics).filter(([k,v])=>previous.metrics[k]!==undefined&&previous.metrics[k]!==v).map(([k,v])=>({key:k,before:previous.metrics[k],after:v}));
    const objective=Object.entries(frame.objective).filter(([k,v])=>JSON.stringify(v)!==JSON.stringify(previous.objective[k])).map(([key,after])=>({key,before:previous.objective[key],after}));
    return {changes,performance,metrics,objective};
  }

  const api = { operationRewardForecast, operationMasteryBoard, operationPlanningFocus, equipmentDraft, equipmentPreview, applyEquipmentPlan, logisticsItems, logisticsReserveMax, logisticsDraft, logisticsPreview, applyLogisticsPlan, fieldTourMin, fieldTourMax, validFieldTourRoute, validFieldTour, validFieldTourArchive, fieldTourNext, fieldTourReadiness, registerFieldTour, removeFieldTour, startFieldTourLeg, validFieldTourState, objectiveLimit, objectiveCategories, objectiveKeys, validCommandObjectives, editCommandObjective, commandObjective, careerLimit, careerBudget, careerCounts, validCareer, careerMilestones, replayLimit, replayBudget, replayKinds, replayFields, replayReview, validReplayState, validBattleReplay, map, episodes, campaignRecruits, attackBlock, campFacilities, campRecipes, rooms, roomDecor, campPlots, roomPlots, campLevel, validCamp, validRooms,
    placeFacility, upgradeFacility, queueCampJob, claimCampJob, decorateRoom, aftermathRoutes, chooseAftermath, episodeClears, episodeUnlocked, recoveryUnlocked, recoveryEpisodes, deepworksUnlocked, deepworksEpisodes, glasslineUnlocked, glasslineEpisodes, escalationEpisodes, escalationPlan, escalationStatus, validEscalationState, validEscalationArchive, validEscalationProgression, controlStatus, controlRequired, evacuationOpen, evacuationDeadline, validGlasslineState, validGlasslineProgression, validFieldPackSummary, validFieldPackProgression, validRoutingArchive, stabilizationStatus, stabilizationFrame, validStabilizationArchive, engineeringStatus, validEngineeringArchive, signalStatus, validSignalArchive, medicalStatus, validMedicalArchive, routingStatus, routingHazards, escortScreen, interaction, items, weapons, skills, traits, recruits, technician, supports, tile, stats, active, live,
    unitAt, distance, inRange, yardTerrain, newProfile, capacity, supportText, transfer, captureSupplyPlan, restockSquad, tierUnlocked, branchTechniques, isTechnique, techniqueUnlocked, gearSlots, gearCatalog, validGear, gearBonuses, purchaseGear, equipGear, refinementCost, refinementBonus, canRefineGear, refineGear, specializations, specializationUnlocked, validSpecialization, setSpecialization, bondCount, bondBonus, bondClearTarget, validCampaignProgression, tacticalOrders, orderCapacity, ordersRemaining, orderBlock, issueOrder, validTacticalState, linkManeuvers, linkOutcomes, linkCapacity, linksRemaining, linkBlock, linkPartners, linkForecast, linkAssault, linkExchange, validLinkState, validLinkArchive, reserveCapacity, reservesRemaining, reserveBlock, reserveTargets, reserveActivation, validReserveState, validReserveArchive, reserveArchiveTargets, missionHonors, honorEligible, honorsFor, honorCount, validHonors, achievedHonors, presetSlots, captureSquad, validSquadPreset, applySquadPreset, labSlots, labEntry, captureLab, validLabPlan, validLab, labAssessment, applyLabPlan, saveLabPlan, deleteLabPlan,
    start, startTraining, drills, academyLessons, academyOrder, academyBasicOrder, academyAdvancedOrder, academyStage, academyMaxAttempts, academyConfig, academyMission, academyData, validAcademy, academyUnlocked, academyCompleted, startAcademy, academyStatus, validAcademyState, settleAcademy, workshopChoices, workshopDefault, workshopSlots, workshopLimit, workshopMaxAttempts, validWorkshopConfig, validWorkshop, workshopData, workshopMission, saveWorkshopPreset, deleteWorkshopPreset, startWorkshop, settleWorkshop, missionFor, difficultyMission, battleMission, battleDifficulty, difficulties, clearedDifficulties, operations, operationsUnlocked, operationUnlocked, operationProgress, gauntlets, gauntletRecord, gauntletUnlocked, gauntletReady, gauntletTeam, sameTeam, beginGauntlet, abandonGauntlet, gauntletRemaining, gauntletBudget, gauntletSupplyBlocked, startGauntletLeg, validGauntlets, validGauntletState, validGauntletArchive, fieldDirectives, directiveReward, directiveUnlocked, directivesFor, directiveCount, validDirectives, directiveMission, gridHazards, gridDamage, gridControls, gridControlKinds, gridControlStatus, gridControlPattern, validGridArchive, supplySealed, validDirectiveState, operationMastery, operationFirstClear, startOperation, deploymentPositions, openingInitiative, relayChallenge, challengeUnlocked, startChallenge, move, movementPath, reachable, forecast, applyStatus, attack, ready, itemAction, interact, guard,
    combatFields, combatReport, validCombatState, validCombatArchive, sumCombat, combatContext, combatAnalysis, finishTurn, enemyTurn, enemyThreats, positionIntel, enemyRoles, enemyRole, coordinationRules, coordinationRoles, adaptiveEligible, adaptiveEnemyPlan, specialistAbilities, specialistEncounter, patrolFormations, patrolUnlocked, patrolMission, validEncounterState, validEncounterArchive, settle, archiveFailure, archiveLimit, journalLimit, validJournal, journalDossiers, fieldCodex, journalMilestones, journalCategory, journalMission, missionSummary, roster, updateRoster, setDeployment, deploymentLimit, expeditions, expeditionUnlocked, expeditionRouteUnlocked, expeditionLeads, expeditionReport, canRedeployExpedition, redeployExpedition, expeditionAway, validExpedition, sendExpedition, claimExpedition, assist, assistDestinations, branchPerks, overwatch, guardBonus, relayPatchAvailable, useRelayPatch, itemTargetAvailable, summonPool, summonPrice, duplicateCredits, bannerRoster, bannerOdds, starsOf, promotionMax, maxRecruitHP, isAid, supplyShop, contracts, summon, buySupply, cosmetics, unlockCosmetic, equipCosmetic, saveLook, applyLook, copy };
  Object.assign(api,{
    move:recordReplay('move',move,(_s,_u,x,y)=>'Destination '+x+','+y),
    attack:recordReplay('attack',attack,(_s,_u,target,name)=>(name||'Basic attack')+' · '+(target?.name??'')),
    guard:recordReplay('guard',guard),overwatch:recordReplay('overwatch',overwatch),
    interact:recordReplay('interaction',interact,(_s,_u,x,y)=>'Tile '+x+','+y),
    itemAction:recordReplay('item',itemAction,(_s,u,target,index,handoff)=>(handoff?'Handoff: ':'Use: ')+(u.items[index]??'')+' · '+(target?.name??'')),
    useRelayPatch:recordReplay('patch',useRelayPatch,(_s,_u,x,y)=>'Relay '+x+','+y),
    assist:recordReplay('assist',assist,(_s,_u,target,x,y)=>(target?.name??'')+' · '+x+','+y),
    issueOrder:recordReplay('order',issueOrder,(_s,_u,id,target)=>(tacticalOrders[id]?.title??'')+' · '+(target?.name??'')),
    linkAssault:recordReplay('link',linkAssault,(_s,_u,target,partner)=>(partner?.name??'')+' · '+(target?.name??'')),
    linkExchange:recordReplay('exchange',linkExchange,(_s,_u,partner)=>partner?.name??''),
    reserveActivation:recordReplay('reserve',reserveActivation,(_s,_u,after)=>'After '+(after?.name??'')),
    finishTurn:recordReplay('end',finishTurn),enemyTurn:recordReplay('enemy',enemyTurn,()=>'', 'enemy')
  });
  if (typeof module === 'object') module.exports = api;
  else root.Silver = api;
})(globalThis);
