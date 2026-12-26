// Structural cleared-operation fixtures for tests of unlocks/overlays.
// Actual new operation completion is tested separately with legal actions.
const E=require('./engine');
function clearedRecord(id,base){
  const m=E.operations[id];
  return {...base,...(m?.fieldPack==='recon'?{sitesSurveyed:m.surveySites.length}:m?.fieldPack==='recovery'?{keysCollected:m.cargoKeys.length}:
    m?.fieldPack==='extraction'?{standing:base.deployed,squadBoarded:base.deployed,wardenDown:1}:
    m?.logisticsPack==='cargo'?{keysCollected:m.cargoKeys.length}:m?.logisticsPack==='escort'?{crewExtracted:m.escort.count}:
    m?.logisticsPack==='defense'?{rounds:m.defense.rounds,relayIntegrity:m.defense.integrity}:m?.routing?{rounds:Math.min(base.rounds,m.routing.deadline[m.difficulty]),nodesRouted:m.routing.stages.length,routeBranch:1}:m?.containment?{rounds:m.waveRounds.at(-1)+m.controlRounds[m.difficulty]-1,controlHeld:m.controlRounds[m.difficulty],wavesArrived:m.waveRounds.length,reinforcementsArrived:m.waveRounds.length*(m.difficulty==='recruit'?1:2),terminalsSecured:0,relayIntegrity:m.defense?.integrity}:{})};
}
module.exports={clearedRecord};
