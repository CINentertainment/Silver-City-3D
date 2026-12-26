// Structural cleared-operation fixtures for tests of unlocks/overlays.
// Actual new operation completion is tested separately with legal actions.
const E=require('./engine');
function clearedRecord(id,base){
  const m=E.operations[id];
  return {...base,...(m?.fieldPack==='recon'?{sitesSurveyed:m.surveySites.length}:m?.fieldPack==='recovery'?{keysCollected:m.cargoKeys.length}:
    m?.fieldPack==='extraction'?{standing:base.deployed,squadBoarded:base.deployed,wardenDown:1}:{})};
}
module.exports={clearedRecord};
