// Structural cleared-operation fixtures for tests of unlocks/overlays.
// Actual new operation completion is tested separately with legal actions.
const E=require('./engine');
function clearedRecord(id,base){
  const m=E.operations[id];
  return {...base,...(m?.fieldPack==='recon'?{sitesSurveyed:m.surveySites.length}:m?.fieldPack==='recovery'?{keysCollected:m.cargoKeys.length}:
    m?.fieldPack==='extraction'?{standing:base.deployed,squadBoarded:base.deployed,wardenDown:1}:
    m?.logisticsPack==='cargo'?{keysCollected:m.cargoKeys.length}:m?.logisticsPack==='escort'?{crewExtracted:m.escort.count}:
    m?.logisticsPack==='defense'?{rounds:m.defense.rounds,relayIntegrity:m.defense.integrity}:m?.stabilization?
      {rounds:Math.min(base.rounds,m.stabilization.deadline[m.difficulty]),sourcesIsolated:m.stabilization.sites.length,
        sourcesSealed:m.stabilization.sites.length,remoteIsolations:0,technicianSeals:0,purgeConfirmed:1}:
    m?.engineering?{rounds:Math.min(base.rounds,m.engineering.deadline[m.difficulty]),installationsReady:m.engineering.sites.length,installationIntegrity:3*m.engineering.sites.length,materialsSpent:2*m.engineering.sites.length,engineeringCache:1,installationsBuilt:m.engineering.sites.length-1,installationRepairs:2,installationDamage:0,engineeringCommissioned:1}:m?.signal?{rounds:Math.min(base.rounds,m.signal.deadline[m.difficulty]),signalsDecoded:m.signal.nodes.length,evidenceRecovered:1,evidenceExtracted:1,signalAlert:0,evidenceLost:0}:m?.medical?{rounds:Math.min(base.rounds,m.medical.deadline[m.difficulty]),patientsStabilized:m.medical.patients.length,patientsEvacuated:m.medical.patients.length,patientsCarried:0,medicalKitsUsed:m.medical.patients.length,medicalCache:1,patientsLost:0}:m?.routing?{rounds:Math.min(base.rounds,m.routing.deadline[m.difficulty]),nodesRouted:m.routing.stages.length,routeBranch:1}:m?.containment?{rounds:m.waveRounds.at(-1)+m.controlRounds[m.difficulty]-1,controlHeld:m.controlRounds[m.difficulty],wavesArrived:m.waveRounds.length,reinforcementsArrived:m.waveRounds.length*(m.difficulty==='recruit'?1:2),terminalsSecured:0,relayIntegrity:m.defense?.integrity}:{})};
}
function controlledMedical(s){
  const m=E.operations[s.episode],allies=s.units.filter(u=>u.side==='ally');
  s.units.filter(u=>u.side==='enemy').forEach(u=>u.hp=0);
  const actor=allies[0];
  function act(key){
    let n=0;while(s.phase==='battle'&&(E.active(s)?.id!==actor.id||s.turn.acted)&&n++<100)E.finishTurn(s);
    if(s.phase!=='battle'||n>=100)throw Error('Controlled medical fixture expired');
    const [x,y]=key.split(',').map(Number);Object.assign(actor,{x,y});
    if(!E.interact(s,x,y))throw Error('Controlled medical action failed '+key);
  }
  act(m.medical.cache.key);
  for(const patient of m.medical.patients){act(patient.key);act(patient.key);act(m.medical.exits[0]);}
  return s;
}
function controlledSignal(s){
  const m=E.operations[s.episode],allies=s.units.filter(u=>u.side==='ally');
  s.units.filter(u=>u.side==='enemy').forEach(u=>u.hp=0);
  const actor=allies[0];
  function act(key){
    let n=0;while(s.phase==='battle'&&(E.active(s)?.id!==actor.id||s.turn.acted)&&n++<100)E.finishTurn(s);
    if(s.phase!=='battle'||n>=100)throw Error('Controlled signal fixture expired');
    const [x,y]=key.split(',').map(Number);Object.assign(actor,{x,y});
    if(!E.interact(s,x,y))throw Error('Controlled signal action failed '+key);
  }
  for(const n of m.signal.nodes)act(n.key);
  act(m.signal.archive.key);act(m.signal.exits[0]);return s;
}
function controlledEngineering(s){
  const m=E.operations[s.episode],allies=s.units.filter(u=>u.side==='ally');
  s.units.filter(u=>u.side==='enemy').forEach(u=>u.hp=0);
  const actor=allies[0];
  function act(key){
    let n=0;while(s.phase==='battle'&&(E.active(s)?.id!==actor.id||s.turn.acted)&&n++<100)E.finishTurn(s);
    if(s.phase!=='battle'||n>=100)throw Error('Controlled engineering fixture expired');
    const [x,y]=key.split(',').map(Number);Object.assign(actor,{x,y});
    if(!E.interact(s,x,y))throw Error('Controlled engineering action failed '+key);
  }
  act(m.engineering.cache);
  for(const n of m.engineering.sites){while(E.engineeringStatus(s).sites.find(z=>z.key===n.key).integrity<3)act(n.key);}
  act(m.engineering.console);return s;
}
function controlledStabilization(s){
  const cfg=E.operations[s.episode].stabilization,actor=s.units.find(u=>u.side==='ally');
  s.units.filter(u=>u.side==='enemy').forEach(u=>u.hp=0);
  function act(key){
    while(s.phase==='battle'&&(E.active(s)?.id!==actor.id||s.turn.acted))E.finishTurn(s);
    if(s.phase!=='battle')throw Error('Controlled stabilization fixture expired');
    const [x,y]=key.split(',').map(Number);Object.assign(actor,{x,y});
    if(!E.interact(s,x,y))throw Error('Controlled stabilization action failed '+key);
  }
  for(const z of cfg.sites){
    act(z.key);
    if(!E.stabilizationStatus(s).sites.find(n=>n.key===z.key).stabilized)act(z.key);
  }
  act(cfg.console);
  return s;
}
module.exports={clearedRecord,controlledMedical,controlledSignal,controlledEngineering,controlledStabilization};
