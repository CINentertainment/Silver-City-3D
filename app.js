'use strict';
const E = globalThis.Silver;
const game = document.querySelector('#game');
const buildNumber = '0.90.0';
const webEdition = document.documentElement?.dataset.edition === 'web';
const tacticalKey = 'silver-city-tactical-controls-v1';
const paceKey = 'silver-city-battle-pace';
const cameraKey = 'silver-city-battle-camera';
const saveKey = 'silver-city-rescue-v1';
const cloud = globalThis.SilverCloud;
let suspendedBattle = null;
let discardSuspend = false;
let gauntletAbandon = false;
let tourDraft=[],tourPick='',tourConfirm=false;
let logisticsPlan=null,logisticsReview=null,logisticsReturn='';
let equipmentPlan=null,equipmentReview=null,equipmentReturn='';
let campaignReturn = null;
let briefing = null;
// Guest checkpoints retain the exact observed value; never overwrite an unreadable
// or competing checkpoint on an ordinary autosave. Account sync stays separate.
const guestSave = { observed: false, raw: null, unreadable: null, status: 'new', notice: '' };
let profile = load();
let yardConversation = '';
let yardChoice = '';
let yardArrival = false;
let campSelection = '';
let roomSelection = 'quarters';
let decorSelection = 'bed';
let archiveMission = 'rescue';
let archiveContextIndex = 0;
let replayIndex = 0;
let careerRecruit = 'rook';
let objectiveCategory='campaign',objectiveRecruit='rook',objectiveFilter='unfinished',objectivePage=0,objectiveReset=false,revealObjectiveOperation='',objectiveFocus='';
let archiveReveal = '';
let journalSection = 'timeline';
let journalCategoryFilter = 'all';
let journalOutcome = 'all';
let journalDifficulty = 'all';
let journalQuery = '';
let journalPage = 0;
let journalDossier = '';
let missionDifficulty = briefing?.difficulty ?? 'agent';
let epiloguePage = null;
let trainingRecruit = 'rook';
let trainingBranch = '';
let workshopDraft = E.copy(E.workshopDefault);
let workshopPending = null;
let expeditionTeam = [];
let pendingBackup = null;
let presetPreview = '';
let labDraft = null, labPending = null;
let reconEnemy = '';
const formations = {};
let swapRecruit = '';
let squadReturn = '';
let importRequest = 0;
let menu = campaignReturn ? 'operations' : 'home';
let renderedHubMenu = null; // UI only: never persisted in a campaign or checkpoint.
let commandRecruit = '';
let commandAngle = 1;
let squadView = 'all';
let squadSpirit = '';
let squadWeapon = '';
let fieldDifficulty = 'all';
let rewardFamily='all',rewardDifficulty='all',rewardStatus='all',rewardFocus='mastery',rewardDirective='',rewardPage=0,rewardReveal='',rewardCatalogReveal=false;
let fieldDirective = '';
let fieldPatrol = '';
let bannerStar = 0;
let bannerPick = '';
let styleRecruit = 'rook';
let armoryBranch = '';
let armoryAngle = 1;
let armoryOrbit = 0;
let armoryZoom = 1.6;
let armoryDrag = null;
let armoryLook = {};
let armoryAttack = '';
let compareSilhouettes = false;
let revealSilhouettes = false;
let hubNotice = '';
const campaignEpisodes = Object.entries(E.episodes).filter(([, mission]) => !mission.expedition && !mission.aftermath && !mission.recovery && !mission.escalation);
let episode = briefing?.episode ?? nextCampaignOperation() ?? 'rescue';
let state = null;
let mode = 'move';
let endConfirmation = false;
let selected = null;
let inspected = null;
let threatOverlay = false;
let positionPlannerOpen = false;
let itemIndex = 0;
let message = '';
let enemyTimer = null;
let resultNote = '';
let revealLoadout = '';
let revealSupplies = '';
let { cameraAngle, flatView, cameraView, sceneDetail } = loadCamera();
let rescueTipsDismissed = false;
let replayRescueTips = false;
let savedBattleData = '';
let drawnTiles = [];
let lastActors = [];
let attackFrames = [];
let combatReport = [];
let reportBattle = null;
let battlePace = loadBattlePace();
let moveFrames = new Map();
let animateCargoGate = false;
let lastAnnexState = null;
let lastAnnexGates = null;
let stopAnimation;
let tacticalCursor = null, tacticalCursorVisible = false, tacticalFeedback = '';
let tacticalPreferences = loadTacticalPreferences();


function loadBattlePace() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(paceKey));
  } catch {
    // Playback can still be adjusted during this session.
  }
  return { speed: saved?.speed === 'fast' ? 'fast' : 'normal', shortEnemy: saved?.shortEnemy === true };
}

function reducedMotion() {
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function playbackScale(enemy = false) {
  return (battlePace.speed === 'fast' ? 0.62 : 1) * (enemy && battlePace.shortEnemy ? 0.58 : 1);
}

function battlePaceControls() {
  return '<div class="row playback-controls" role="group" aria-label="Battle playback">' +
    '<label>Battle speed ' + select('battle-speed',
      option('normal', 'Normal', battlePace.speed) + option('fast', 'Fast', battlePace.speed), 'Battle speed') +
    '</label><label><input type="checkbox" data-change="short-enemy"' + (battlePace.shortEnemy ? ' checked' : '') +
    '> Short enemy turns</label>' + (reducedMotion() ? '<small>Reduced motion active</small>' : '') + '</div>';
}

function loadCamera() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(cameraKey));
  } catch {
    // Keep the defaults if preferences are unavailable.
  }
  const angle = saved?.cameraAngle;
  return {
    cameraAngle: Number.isInteger(angle) && angle >= 0 && angle < Scene.angles.length ? angle : 1,
    flatView: saved?.flatView === true,
    sceneDetail: ['performance','gpu'].includes(saved?.sceneDetail) ? saved.sceneDetail : 'enhanced',
    cameraView: normalizeBattleView(saved?.cameraView)
  };
}

function normalizeBattleView(view) {
  const limit = (value, min, max, fallback) =>
    Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
  const zoom = limit(view?.zoom, 0.85, 1.8, 1);
  return {
    zoom,
    panX: limit(view?.panX, -Scene.width * 0.52 * zoom, Scene.width * 0.52 * zoom, 0),
    panY: limit(view?.panY, -Scene.height * 0.52 * zoom, Scene.height * 0.52 * zoom, 0)
  };
}

function saveCamera() {
  try {
    localStorage.setItem(cameraKey, JSON.stringify({ cameraAngle, flatView, cameraView, sceneDetail }));
  } catch {
    // The current view still works without storage.
  }
}

function sameGauntletCheckpoint(battle,campaign) {
  return JSON.stringify(battle.snapshot?.gauntletRun??null)===JSON.stringify(campaign.gauntletRun??null)&&
    JSON.stringify(battle.snapshot?.fieldTour??null)===JSON.stringify(campaign.fieldTour??null);
}

function sameJournalCheckpoint(battle,campaign) {
  return E.validJournal(campaign)&&E.validJournal(battle.snapshot)&&
    JSON.stringify(battle.snapshot.journal??null)===JSON.stringify(campaign.journal??null)&&
    JSON.stringify(battle.snapshot.career??null)===JSON.stringify(campaign.career??null);
}

function load() {
  try {
    const raw = (cloud ? cloud.read() : localStorage.getItem(saveKey)) ?? null;
    if (!cloud?.active) {
      guestSave.observed = true;
      guestSave.raw = raw;
      guestSave.status = raw === null ? 'new' : 'unreadable';
      guestSave.unreadable = raw;
    }
    const saved = JSON.parse(raw);
    const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
    // Check the minimum playable core, not every optional historical record:
    // the existing local migration and optional-record repairs remain available.
    const guestCore = () => record(saved.units) && record(saved.supports) &&
      E.recruits.every(unit => record(saved.units[unit.id])) &&
      Object.values(saved.units).every(unit => record(unit) &&
        typeof unit.branch === 'string' && Number.isSafeInteger(unit.tier) &&
        unit.tier >= 1 && unit.tier <= 3 && Number.isSafeInteger(unit.level) && unit.level > 0 &&
        record(unit.progress) && ['skills', 'traits', 'unlocked', 'items'].every(field => Array.isArray(unit[field]))) &&
      ['vale', 'mira'].every(id => record(saved.supports[id]) && Number.isSafeInteger(saved.supports[id].level)) &&
      E.roster(saved).every(unit => unit.branches.includes(saved.units[unit.id].branch)) &&
      Object.hasOwn(E.supports, saved.support) && Object.hasOwn(saved.units, saved.extra);
    if (saved?.units && saved?.supports && Array.isArray(saved.stock) && (cloud?.active || guestCore())) {
      const { suspended, readinessReturn, briefing: savedBriefing, ...campaign } = saved;
      if (savedBriefing && E.episodeUnlocked(campaign, savedBriefing.episode) &&
          Object.hasOwn(E.difficulties, savedBriefing.difficulty)) briefing = savedBriefing;
      if (readinessReturn && E.episodeUnlocked(campaign, readinessReturn.episode) &&
          Object.hasOwn(E.difficulties, readinessReturn.difficulty) && E.operationsUnlocked(campaign)) {
        campaignReturn = { episode: readinessReturn.episode, difficulty: readinessReturn.difficulty };
      }
      const battle = suspended?.battle;
      if (suspended?.version === 1 && battle?.phase === 'battle' && !battle.practice &&
          (Object.hasOwn(E.episodes, battle.episode) || battle.episode === E.relayChallenge.id || Object.hasOwn(E.operations, battle.episode)) &&
          battle.snapshot?.units && Array.isArray(battle.units) && battle.turn &&
          Array.isArray(battle.order) && battle.units.some(unit => unit.id === battle.order[battle.index]) && E.validTacticalState(battle) && sameGauntletCheckpoint(battle,campaign) && sameJournalCheckpoint(battle,campaign)) {
        if (!E.validReplayState(battle)) delete battle.replay;
        if (!E.validBattleReplay(battle.snapshot)) delete battle.snapshot.battleReplay;
        // Objective pins are hub-only metadata. The outer local campaign is
        // authoritative; preserve the active battle and synchronize only pins.
        if(campaign.commandObjectives===undefined)delete battle.snapshot.commandObjectives;
        else battle.snapshot.commandObjectives=E.copy(campaign.commandObjectives);
        suspendedBattle = suspended;
      }
      if (!E.validLab(campaign)) delete campaign.loadoutLab;
      if (!E.validBattleReplay(campaign)) delete campaign.battleReplay;
      const migrated = E.updateRoster(campaign);
      if (!cloud?.active) {
        guestSave.status = 'saved';
        guestSave.unreadable = null;
      }
      return migrated;
    }
  } catch {
    if (!cloud?.active && !guestSave.observed) guestSave.status = 'blocked';
  }
  // Do not carry partial metadata from an unreadable campaign into a new session.
  briefing = null;
  campaignReturn = null;
  suspendedBattle = null;
  return E.newProfile();
}

function serializedCheckpoint(candidate = profile, returnPoint = campaignReturn) {
  return JSON.stringify({
    ...candidate,
    ...(suspendedBattle ? { suspended: suspendedBattle } : {}),
    ...(returnPoint ? { readinessReturn: returnPoint } : {}),
    ...(candidate === profile && briefing ? { briefing } : {})
  });
}

function save(candidate = profile, returnPoint = campaignReturn, replaceUnreadable = false) {
  try {
    const data = serializedCheckpoint(candidate, returnPoint);
    if (cloud?.active) {
      cloud.save(data);
      return true;
    }
    // A read failure at startup or a changed value requires reopening the game.
    // This comparison is best-effort conflict prevention, not a cross-tab lock.
    if (!guestSave.observed || guestSave.status === 'changed') return false;
    const current = (cloud ? cloud.read() : localStorage.getItem(saveKey)) ?? null;
    if (current !== guestSave.raw) {
      guestSave.status = 'changed';
      return false;
    }
    if (guestSave.unreadable !== null && !replaceUnreadable) {
      guestSave.status = 'unreadable';
      return false;
    }
    if (cloud) cloud.save(data);
    else localStorage.setItem(saveKey, data);
    guestSave.raw = data;
    guestSave.unreadable = null;
    guestSave.status = 'saved';
    guestSave.notice = '';
    return true;
  } catch {
    if (!cloud?.active && guestSave.status !== 'changed') guestSave.status = 'write-failed';
    return false;
  }
}

const guestSaveMessages = {
  new: 'New guest campaign. Progress is saved here only when browser storage accepts a checkpoint.',
  saved: 'Last checkpoint saved in this browser. Export a backup before switching devices or clearing browser data.',
  blocked: 'Browser storage could not be read. This session is not being saved. Export a campaign backup before leaving; reopen after enabling storage.',
  'write-failed': 'The last checkpoint could not be written. Your latest progress may exist only in this tab. Export a campaign backup before leaving.',
  unreadable: 'The existing browser checkpoint could not be opened. It is preserved, and automatic saving is paused. Download the original or explicitly restore a valid backup.',
  changed: 'The browser checkpoint changed outside this session. Automatic saving is paused to protect it. Export your current campaign, then reopen the game.'
};
function guestSaveWarning() {
  if (cloud?.active || ['new', 'saved'].includes(guestSave.status)) return '';
  return '<section class="guest-save-warning" aria-label="Guest save warning">' +
    '<p role="status">' + guestSaveMessages[guestSave.status] + '</p><div class="row">' +
    button('guest-export', 'Export campaign backup') +
    (guestSave.unreadable !== null ? button('guest-raw', 'Download original checkpoint') : '') +
    '</div><p class="muted">Campaign backups do not include an in-progress battle.' +
    (guestSave.notice ? ' ' + guestSave.notice : '') + '</p></section>';
}

function readBackup(text) {
  const backup = JSON.parse(text);
  if (backup?.format !== 'silver-city-3d-save' || backup.version !== 1) throw new Error('Unsupported backup format.');
  const data = backup.profile;
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const count = value => Number.isSafeInteger(value) && value >= 0;
  const entries = (value, valid) => object(value) && Object.entries(value).every(([key, entry]) =>
    !['__proto__', 'constructor', 'prototype'].includes(key) && valid(entry, key));
  const list = (value, catalog) => Array.isArray(value) &&
    value.every(key => typeof key === 'string' && Object.hasOwn(catalog, key));
  const numbers = value => entries(value, count);
  const optional = (value, valid) => value === undefined || valid(value);
  const look = (value,recruit) => entries(value, (id, slot) => ['outfit', 'effect'].includes(slot) &&
    (id === '' || (typeof id === 'string' && Object.hasOwn(E.cosmetics, id) && E.cosmetics[id].slot === slot && (!E.cosmetics[id].recruit||E.cosmetics[id].recruit===recruit))));

  const recruits = [...E.recruits, ...E.summonPool];
  // Vey's default loadout is supplied by the same migration used for browser saves.
  const technicianProfile = E.newProfile();
  technicianProfile.clears = { missing: 1 };
  E.updateRoster(technicianProfile);
  const vey = E.roster(technicianProfile).find(recruit => recruit.id === 'vey');
  const roster = Object.fromEntries([...recruits, vey].map(recruit => [recruit.id, recruit]));
  const validUnit = (unit, id) => Object.hasOwn(roster, id) && object(unit) &&
    roster[id].branches.includes(unit.branch) && [1, 2, 3].includes(unit.tier) &&
    count(unit.level) && unit.level > 0 && numbers(unit.progress) &&
    (unit.tier !== 3 || E.tierUnlocked(unit, unit.branch, 3)) && E.validGear(unit) && E.validSpecialization(unit) &&
    list(unit.skills, E.skills) && unit.skills.every(name => !E.isTechnique(name)) && list(unit.traits, E.traits) && list(unit.unlocked, E.traits) &&
    list(unit.items, E.items) && optional(unit.deployed, value => typeof value === 'boolean') &&
    optional(unit.promotion, value => count(value) && value <= E.promotionMax) &&
    optional(unit.cosmetics, value=>look(value,id)) &&
    optional(unit.looks, value => entries(value, (entry, slot) => ['1', '2'].includes(slot) && look(entry,id)));
  const validGlasslineRun=(run,id)=>{
    const mission=E.missionFor(id),summary=run.summary;
    if(mission?.fieldPack||mission?.logisticsPack)return run.difficulty===mission.difficulty&&!run.cosmetic&&E.validFieldPackSummary(summary,mission,run.won);
    if(!mission?.glassline)return !['keysCollected','controlHeld','wardenDown','sitesSurveyed'].some(key=>Object.hasOwn(summary,key));
    if(!Object.hasOwn(E.difficulties,run.difficulty)||summary.standing>summary.deployed||summary.squadBoarded>summary.standing)return false;
    if(mission.escalation)return 'Deploy at least two recruits; protect your squad through every reinforcement wave, then finish the final objective before the deadline. '+(mission.defense?'Pack Relay Patches or deploy a technician.':mission.escalationBays?'Keep both terminals accessible for the final phase.':'');
  if(mission.cargoKeys)return count(summary.keysCollected)&&summary.keysCollected<=2&&(!run.won||summary.keysCollected===2)&&!run.cosmetic;
    if(mission.controlZones)return count(summary.controlHeld)&&summary.controlHeld<=mission.controlRounds[run.difficulty]&&
      summary.controlHeld<=summary.rounds&&summary.deployed>=2&&(!run.won||summary.controlHeld===mission.controlRounds[run.difficulty])&&!run.cosmetic;
    return [0,1].includes(summary.wardenDown)&&(!run.won||summary.wardenDown===1&&summary.deployed===summary.squadBoarded)&&
      (!run.cosmetic||run.won&&run.firstClear&&run.cosmetic==='glasslinecoat');
  };
  const validRun = (run,id) => object(run) && typeof run.won === 'boolean' &&
    numbers(run.summary) && ['rounds', 'standing', 'deployed', 'suppliesUsed', 'crewExtracted', 'squadBoarded']
      .every(key => Object.hasOwn(run.summary, key)) &&
    Array.isArray(run.squad) && run.squad.length <= E.deploymentLimit &&
    run.squad.every(unit => object(unit) && typeof unit.id === 'string' && Object.hasOwn(roster, unit.id) &&
      roster[unit.id].branches.includes(unit.branch)) &&
    optional(run.difficulty, value => Object.hasOwn(E.difficulties, value)) &&
    typeof run.firstClear === 'boolean' && typeof run.bonus === 'boolean' &&
    (run.cosmetic === '' || (typeof run.cosmetic === 'string' && Object.hasOwn(E.cosmetics, run.cosmetic))) &&
    count(run.credits) && count(run.styleTokens) && optional(run.supplies, value => list(value, E.items)) &&
    optional(run.levels, count) && optional(run.alloy, value=>count(value)&&value<=4) && Array.isArray(run.contracts) &&
    run.contracts.every(id => E.contracts.some(contract => contract.id === id)) &&
    optional(run.summary.ordersUsed,value=>count(value)&&value<=2&&Array.isArray(run.orders)&&run.orders.length===value) &&
    (run.directive===undefined ? run.directiveReward===undefined :
      Object.hasOwn(E.operations,id)&&typeof run.directive==='string'&&E.directiveUnlocked(data,id,run.directive)&&
      (run.directive!=='sealed'||run.summary.suppliesUsed===0)&&
      [0,E.directiveReward].includes(run.directiveReward)&&(!run.directiveReward||run.won&&run.styleTokens>=run.directiveReward)&&
      (!run.won||E.directivesFor(data,id).includes(run.directive))) &&
    E.validCombatArchive(run) && E.validEscalationArchive(run,id) && validGlasslineRun(run,id) && E.validGridArchive(run,id) && E.validEncounterArchive(data,run,id) && E.validGauntletArchive(data,run,id) && E.validFieldTourArchive(data,run,id) && E.validLinkArchive(data,run,id) && E.validReserveArchive(data,run,id) &&
    optional(run.honors, value=>list(value,E.missionHonors)&&new Set(value).size===value.length&&(!value.length||run.won)) &&
    optional(run.newHonors, value=>list(value,E.missionHonors)&&new Set(value).size===value.length&&value.every(id=>run.honors?.includes(id))) &&
    optional(run.honorCosmetics,value=>list(value,E.cosmetics)&&new Set(value).size===value.length&&(!value.length||run.won)&&value.every(id=>E.cosmetics[id].honors)) &&
    optional(run.orders,value=>Array.isArray(value)&&value.length<=2&&value.length===run.summary.ordersUsed&&
      new Set(value.map(order=>order?.round)).size===value.length&&value.every(order=>object(order)&&Object.hasOwn(E.tacticalOrders,order.id)&&
        count(order.round)&&order.round>0&&order.round<=run.summary.rounds&&run.squad.some(unit=>unit.id===order.actor)&&
        typeof order.target==='string'&&(run.squad.some(unit=>unit.id===order.target)||order.id==='aid'&&/^(crew-[0-9]+|len)$/.test(order.target))&&
        (order.id!=='advance'||order.actor===order.target)));
  if (!object(data) || !entries(data.units, validUnit) ||
      !E.recruits.every(unit => Object.hasOwn(data.units, unit.id)) ||
      typeof data.support !== 'string' || !Object.hasOwn(E.supports, data.support) ||
      typeof data.extra !== 'string' || !Object.hasOwn(data.units, data.extra) ||
      !entries(data.supports, support => object(support) && count(support.level)) ||
      !['vale', 'mira'].every(id => Object.hasOwn(data.supports, id)) ||
      !list(data.stock, E.items) || !optional(data.wins, count) ||
      !optional(data.credits, count) || !optional(data.styleTokens, count) ||
      !optional(data.clears, numbers) || !optional(data.contracts, value => entries(value, entry => typeof entry === 'boolean')) ||
      !E.validCampaignProgression(data) || !E.validBattleReplay(data) ||
      !optional(data.camp, E.validCamp) || !optional(data.rooms, E.validRooms) ||
      !optional(data.annexAftermath, value => typeof value === 'string' &&
        Object.hasOwn(E.aftermathRoutes, value) && E.episodeClears(data, 'annexcommander') > 0) ||
      !optional(data.records, value => entries(value, numbers)) ||
      !optional(data.difficultyClears, value => entries(value, (clear, id) =>
        (Object.hasOwn(E.episodes, id) || id === E.relayChallenge.id || Object.hasOwn(E.operations, id)) &&
        list(clear, E.difficulties) && new Set(clear).size === clear.length)) ||
      !optional(data.lastLightEpilogue, scene => object(scene) && count(scene.crew) &&
        scene.crew <= E.episodes.lastlight.departure.crew.length &&
        count(scene.deployed) && scene.deployed > 0 && scene.deployed <= E.deploymentLimit &&
        list(scene.boarded, roster) && scene.boarded.length <= scene.deployed &&
        new Set(scene.boarded).size === scene.boarded.length) ||
      !optional(data.runHistory, value => entries(value, (runs, id) =>
        (Object.hasOwn(E.episodes, id) || id === E.relayChallenge.id || Object.hasOwn(E.operations, id)) &&
        Array.isArray(runs) && runs.length <= E.archiveLimit && runs.every(run=>validRun(run,id)) &&
        new Set(runs.filter(run=>run.directiveReward).map(run=>run.directive)).size===runs.filter(run=>run.directiveReward).length)) ||
      !optional(data.expeditionClears, value => entries(value, (clears, id) =>
        count(clears) && clears > 0 && E.expeditionRouteUnlocked(data, id))) ||
      !optional(data.expedition, value => E.validExpedition(data, value)) ||
      !optional(data.lastExpeditionReport, report => object(report) &&
        typeof report.route === 'string' && Object.hasOwn(E.expeditions, report.route) &&
        data.expeditionClears?.[report.route] > 0 &&
        E.validExpedition(data, { route: report.route, team: report.team, remaining: 0, bonus: false }) &&
        list(report.items, E.items) && count(report.credits) && count(report.styleTokens) &&
        (report.discovery === '' || (report.discovery === E.expeditions[report.route].discovery &&
          E.expeditionRouteUnlocked(data, report.discovery))) &&
        (report.cosmetic === '' || report.cosmetic === E.expeditions[report.route].cosmetic)) ||
      !optional(data.supplyPlan, value => entries(value, (supplies, id) =>
        Object.hasOwn(data.units, id) && list(supplies, E.items) && supplies.length <= 6)) ||
      !optional(data.squadPresets, value => entries(value, (preset, slot) =>
        E.presetSlots.includes(slot) && E.validSquadPreset(data, preset))) ||
      !optional(data.cosmeticsOwned, value => list(value, E.cosmetics))) {
    throw new Error('Invalid save data.');
  }
  return E.updateRoster(data);
}

function exportBackup(candidate = profile) {
  downloadSave(JSON.stringify({
    format: 'silver-city-3d-save', version: 1, profile: candidate
  }, null, 2), 'silver-city-save.json');
}

function downloadSave(data, filename) {
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

async function previewBackup(file) {
  const request = ++importRequest;
  pendingBackup = null;
  hubNotice = '';
  render();
  try {
    if (file.size > 1024 * 1024) throw new Error('Save file too large.');
    const candidate = readBackup(await file.text());
    if (request !== importRequest || menu !== 'saves' || state) return;
    pendingBackup = candidate;
  } catch {
    if (request !== importRequest || menu !== 'saves' || state) return;
    hubNotice = 'Could not read this Silver City save backup.';
  }
  render();
}

const option = (value, label, current) =>
  '<option value="' + value + '"' + (value === current ? ' selected' : '') + '>' + label + '</option>';
const button = (action, label, value = '', extra = '') =>
  '<button type="button" data-action="' + action + '" data-value="' + value + '" ' + extra + '>' + label + '</button>';
const select = (action, options, label, extra = '') =>
  '<select aria-label="' + label + '" data-change="' + action + '" ' + extra + '>' + options + '</select>';
const squadRoles = {
  rook: 'X Spirit · Breach and pursuit',
  iven: 'Control · Freeze and pin',
  nera: 'Field aid · Cleanse and pressure',
  tarn: 'Heavy support · Guard and displace',
  vey: 'Technician · Repair relays and reposition wounded allies',
  cairn: 'Vanguard · Hold lanes and displace enemies',
  sable: 'Scout · Slip through enemy lines',
  lumen: 'Field aid · Cleanse and pin'
};
const listItems = inventory => inventory.length ? inventory.join(', ') : 'Empty';
const indexOfSkill = name => Object.keys(E.skills).indexOf(name);
const skillByIndex = index => Object.keys(E.skills)[index];
const coordinate = (x, y) => x + ',' + y;

function portrait(unit, outfit = profile.units[unit.id]?.cosmetics?.outfit) {
  const colors = E.cosmetics[outfit]?.colors;
  const palette = unit.appearance;
  const swatches = [
    colors && '--outfit:' + colors[1] + ';--outfit-trim:' + colors[0],
    palette && '--skin:' + palette.skin + ';--signal:' + Scene.palette[unit.spirit] +
      ';--hair:#282531' + (!colors ? ';--outfit:' + palette.uniform : '')
  ].filter(Boolean);
  const style = swatches.length ? ' style="' + swatches.join(';') + '"' : '';
  return '<div class="portrait portrait-' + unit.id + (palette ? ' hair-' + palette.hair : '') + (outfit === 'nightwatch' ? ' portrait-nightwatch' : '') + '"' + style + ' aria-hidden="true">' +
    '<span class="uniform"></span><span class="face"></span><span class="hair"></span>' +
    '<span class="portrait-mark"></span></div>';
}

function branchComparison(unit, loadout, current) {
  const columns = [['attack', 'ATK'], ['defense', 'DEF'], ['speed', 'SPD'], ['move', 'MOV'],
    ['hit', 'HIT'], ['avo', 'AVO'], ['crit', 'CRIT']];
  const rows = unit.branches.map(branch => {
    const equipped = branch === loadout.branch;
    const comparison = equipped ? current : E.stats({ ...unit, ...loadout, branch, tier: 1, status: {} });
    return '<tr' + (equipped ? ' class="equipped"' : '') + '><th scope="row">' + branch +
      '</th><td>' + comparison.range.join('–') + '</td>' +
      columns.map(([key]) => {
        const delta = comparison[key] - current[key];
        return '<td class="' + (delta > 0 ? 'gain' : delta < 0 ? 'loss' : '') + '">' +
          (equipped ? comparison[key] : delta > 0 ? '+' + delta : delta || '·') + '</td>';
      }).join('') + '</tr>';
  }).join('');
  return '<details data-key="' + unit.id + '-compare"><summary>Compare branches</summary>' +
    '<p class="muted">Equipped stats and changes if you switch to Tier 1. Range is shown in tiles.</p>' +
    '<div class="table-scroll"><table><thead><tr><th scope="col">Branch</th><th scope="col">RNG</th>' +
    columns.map(([, label]) => '<th scope="col">' + label + '</th>').join('') +
    '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
    unit.branches.filter(branch => E.branchPerks[branch]).map(branch =>
      '<p><strong>' + branch + '</strong> · ' + E.branchPerks[branch] + '</p>').join('') + '</details>';
}

const gearStatLabels = { hp:'HP', attack:'ATK', defense:'DEF', speed:'SPD', move:'MOV', hit:'HIT', avo:'AVO' };
function gearStatText(bonuses) {
  return Object.entries(bonuses).map(([key, n]) =>
    '<span class="' + (n > 0 ? 'gain' : 'loss') + '">' + (n > 0 ? '+' : '−') + Math.abs(n) + ' ' + gearStatLabels[key] + '</span>').join(' · ');
}
function weaponMastery(unit, loadout) {
  const branch = loadout.branch;
  const clears = loadout.progress[branch] ?? 0;
  const technique = E.branchTechniques[branch];
  const unlocked = E.techniqueUnlocked(loadout, branch);
  return '<div class="weapon-mastery"><div class="row spread"><strong>' + branch + ' mastery</strong><small>' +
    clears + ' clear' + (clears === 1 ? '' : 's') + '</small></div>' +
    '<progress max="4" value="' + Math.min(4, clears) + '" aria-label="' + unit.name + ' ' + branch + ' clears toward Tier 3"></progress>' +
    '<small>Tier 2: Level 2 / 1 clear · Tier 3: Level 5 / 4 clears</small>' +
    '<div class="mastery-technique"><strong>' + technique + '</strong><span class="' + (unlocked ? 'gain' : 'muted') + '">' +
    (unlocked ? 'Ready · bonus combat skill' : 'Locked · Level 3 / 2 clears') + '</span>' +
    '<small>' + E.skills[technique].description + ' · CD ' + E.skills[technique].cd + '</small></div></div>';
}

function specializationPanel(unit, loadout) {
  const mastered = E.specializationUnlocked(loadout);
  const active = E.specializations[loadout.specialization];
  const deployed = E.roster(profile).filter(u=>profile.units[u.id].deployed).map(u=>u.id);
  const partners = E.roster(profile).filter(u=>u.id!==unit.id && E.bondCount(profile,unit.id,u.id)>0)
    .sort((a,b)=>E.bondCount(profile,unit.id,b.id)-E.bondCount(profile,unit.id,a.id)||a.name.localeCompare(b.name));
  return '<details class="specialization-panel" data-key="' + unit.id + '-specialization"><summary>Specialization &amp; squad bonds · ' +
    (active?.name ?? 'Generalist') + '</summary><div class="specialization-grid">' +
    '<label>Tactical role ' + select('specialization',option('','Generalist',loadout.specialization??'') +
      Object.entries(E.specializations).map(([id,role])=>option(id,role.name,loadout.specialization??'')).join(''),
      unit.name+' tactical specialization','data-id="'+unit.id+'"'+(!mastered||E.expeditionAway(profile,unit.id)?' disabled':'')) + '</label>' +
    (mastered ? '<small class="muted">Free swaps · applies on next deployment.</small>' :
      '<small class="muted">Unlock at level 5 and 4 total weapon branch clears.</small>') +
    Object.values(E.specializations).map(role=>'<div class="specialization-option"><strong>'+role.name+'</strong><span>'+gearStatText(role.bonuses)+'</span><small>'+role.detail+'</small></div>').join('') +
    '</div><div class="bond-summary"><strong>Squad bonds</strong><p class="muted">Survive 3 campaign or Field Operations victories together to bond. Each bonded, deployed partner grants +1 starting HP (max +2). Bonded partners unlock Linked Assault and Cover Exchange after the opening rescue. No bond progression or maneuvers in practice or challenges.</p>' +
    (loadout.deployed && E.bondBonus(profile,unit.id,deployed) ? '<span class="gain">Next deployment · +'+E.bondBonus(profile,unit.id,deployed)+' bond HP</span>' : '') +
    (partners.length ? '<ul class="bond-list">'+partners.map(other=>{
      const clears=E.bondCount(profile,unit.id,other.id);
      return '<li><span>'+other.name+'</span><progress value="'+clears+'" max="'+E.bondClearTarget+'" aria-label="'+unit.name+' and '+other.name+' shared victories"></progress><span class="'+(clears===E.bondClearTarget?'gain':'muted')+'">'+(clears===E.bondClearTarget?'Bonded':clears+'/'+E.bondClearTarget)+'</span></li>';
    }).join('')+'</ul>' : '<small class="muted">No shared victories recorded yet.</small>')+'</div></details>';
}

function equipmentPanel(unit, loadout) {
  const away = E.expeditionAway(profile, unit.id);
  const current = E.gearSlots.map(slot => E.gearCatalog[loadout.gear?.[slot]]?.name ?? 'Empty').join(' / ');
  const groups = E.gearSlots.map(slot => {
    const cards = Object.entries(E.gearCatalog).filter(([, gear]) => gear.slot === slot).map(([id, gear]) => {
      const owned = (loadout.gearOwned ?? []).includes(id);
      const equipped = loadout.gear?.[slot] === id;
      const locked = loadout.level < gear.level;
      const label = equipped ? 'Equipped' : owned ? 'Equip' : locked ? 'Locked · Level ' + gear.level : 'Buy &amp; equip · ' + gear.price + ' Credits';
      const disabled = away || equipped || locked || (!owned && profile.credits < gear.price);
      const refined = loadout.gearRefined?.includes(id);
      const refinement = owned ? '<small class="' + (refined?'gain':'muted') + '">' +
        (refined ? 'Refined · '+gearStatText(E.refinementBonus(gear)) : 'Refinement · '+gearStatText(E.refinementBonus(gear))) + '</small>' +
        (!refined ? button('gear-refine','Refine · '+E.refinementCost.alloy+' Alloy / '+E.refinementCost.credits+' Credits',unit.id+'|'+id,
          (!E.canRefineGear(profile,unit.id,id)?'disabled':'')+' aria-label="Refine '+gear.name+' for '+unit.name+'"') : '') : '';
      return '<div class="gear-option' + (equipped ? ' gear-equipped' : '') + '"><strong>' + gear.name + '</strong>' +
        '<small>' + gearStatText(gear.bonuses) + '</small><small class="muted">' +
        (owned ? 'Owned' : 'Level ' + gear.level + (profile.credits < gear.price ? ' · Not enough Credits' : '')) + '</small>' +
        button(owned ? 'gear-equip' : 'gear-buy', label, unit.id + '|' + id,
          'aria-label="' + gear.name + ' for ' + unit.name + ': ' + label.replace('&amp;', '&') + '"' + (disabled ? ' disabled' : '')) + refinement + '</div>';
    }).join('');
    return '<div class="gear-group"><div class="row spread"><strong>' + (slot === 'armor' ? 'Armor' : 'Module') + '</strong>' +
      button('gear-remove', 'Unequip', unit.id + '|' + slot,
        'aria-label="Unequip ' + slot + ' from ' + unit.name + '"' + (away || !loadout.gear?.[slot] ? ' disabled' : '')) +
      '</div><div class="gear-grid">' + cards + '</div></div>';
  }).join('');
  return '<details class="gear-loadout" data-key="' + unit.id + '-gear"><summary>Equipment · ' + current + '</summary>' +
    button('equipment-open','Plan roster equipment','','class="secondary"') +
    '<p class="muted">Credits: ' + profile.credits + ' · Gear belongs to this recruit. Swap owned pieces free; DEF cannot drop below zero.' +
    (away ? ' Equipment unavailable during expedition.' : '') + '</p><p class="muted">Field Alloy: ' + profile.alloy + ' · Refine owned gear once at recruit level 5 and Workshop level 2. Alloy is earned through Deepworks Trials.</p>' + groups + '</details>';
}

function missionMetricRows(summary, mission) {
  const metrics = [
    ['Rounds', summary.rounds],
    ['Standing', summary.standing + '/' + summary.deployed],
    ['Supplies used', summary.suppliesUsed]
  ];
  if (summary.ordersUsed!==undefined) metrics.push(['Orders used',summary.ordersUsed]);
  if (summary.linksUsed!==undefined) metrics.push(['Squad links used',summary.linksUsed]);
  if (summary.reservesUsed!==undefined) metrics.push(['Reserve Activations used',summary.reservesUsed]);
  if (mission.escort) metrics.push(['Crew extracted', summary.crewExtracted + '/' + mission.escort.count]);
  if (mission.departure) {
    metrics.push(['Crew boarded', summary.crewExtracted + '/' + mission.departure.crew.length],
      ['Squad boarded', summary.squadBoarded + '/' + summary.deployed],
      ['Signal integrity', summary.relayIntegrity + '/' + mission.departure.integrity]);
  }
  if(mission.stabilization)metrics.push(['Sources isolated',summary.sourcesIsolated??0],['Sources sealed',(summary.sourcesSealed??0)+'/'+mission.stabilization.sites.length],
    ['Remote isolations',summary.remoteIsolations??0],['Technician seals',summary.technicianSeals??0],['Purge',summary.purgeConfirmed?'Complete':'Pending']);
  if(mission.engineering)metrics.push(['Installations ready',(summary.installationsReady??0)+'/'+mission.engineering.sites.length],['Integrity',summary.installationIntegrity??0],['Materials spent',summary.materialsSpent??0],['Repairs',summary.installationRepairs??0],['Commissioned',summary.engineeringCommissioned?'Yes':'No']);
  if(mission.signal)metrics.push(['Signals decoded',(summary.signalsDecoded??0)+'/'+mission.signal.nodes.length],['Evidence extracted',summary.evidenceExtracted?'Yes':'No'],['Signal alert',summary.signalAlert??0],['Evidence lost',summary.evidenceLost?'Yes':'No']);
  if(mission.medical)metrics.push(['Casualties evacuated',(summary.patientsEvacuated??0)+'/'+mission.medical.patients.length],['Stabilized',summary.patientsStabilized??0],['Mission kits used',summary.medicalKitsUsed??0],['Casualties lost',summary.patientsLost??0]);
  if(mission.routing)metrics.push(['Routing stages',(summary.nodesRouted??0)+'/'+mission.routing.stages.length],['Selected route',summary.routeBranch?mission.routing.stages[1][summary.routeBranch-1].name:'Not selected']);
  if (mission.fieldPack==='recon') metrics.push(['Survey sites checked',(summary.sitesSurveyed??0)+'/'+mission.surveySites.length]);
  if (mission.cargoKeys) metrics.push(['Keys recovered',(summary.keysCollected??0)+'/'+mission.cargoKeys.length]);
  if (mission.controlZones) metrics.push(['Consecutive hold rounds',summary.controlHeld??0]);
  if (mission.evacuation) metrics.push([mission.exitGuard?mission.exitGuard+' defeated':'Warden defeated',summary.wardenDown?'Yes':'No'],['Squad evacuated',summary.squadBoarded+'/'+summary.deployed]);
  if(mission.escalation){
    metrics.push(['Waves arrived',summary.wavesArrived===undefined?'—':summary.wavesArrived+'/'+mission.waveRounds.length],['Reinforcements arrived',summary.reinforcementsArrived??'—']);
    if(mission.escalationBays)metrics.push(['Terminals secured',summary.terminalsSecured===undefined?'—':summary.terminalsSecured+'/'+mission.escalationBays.length]);
  }
  if (mission.defense) metrics.push(['Relay integrity', summary.relayIntegrity + '/' + mission.defense.integrity]);
  return metrics;
}

function linkHistory(entries,names) {
  return entries?.length?'<section class="link-history"><h3>Squad link maneuvers</h3><ul class="order-history">'+entries.map(entry=>
    '<li>Round '+entry.round+' · '+E.linkManeuvers[entry.id].title+' · '+(names.get(entry.actor)??'Recruit')+' &amp; '+(names.get(entry.partner)??'Recruit')+
    ' · '+E.linkOutcomes[entry.outcome]+'</li>').join('')+'</ul></section>':'';
}
function reserveHistory(entries,names) {
  return entries?.length?'<section class="reserve-history"><h3>Reserve Activations</h3><ul class="order-history">'+entries.map(entry=>
    '<li>Round '+entry.round+' · '+(names.get(entry.actor)??'Recruit')+' holds until after '+(names.get(entry.after)??'Combatant')+'</li>').join('')+'</ul></section>':'';
}
function reserveArchiveNames(names,id,run) {
  return new Map([...names,...Object.entries(E.reserveArchiveTargets(id,run.difficulty??'agent',run.directive))]);
}
function missionMetrics(summary, mission) {
  return '<dl class="mission-metrics">' + missionMetricRows(summary, mission).map(([label, value]) =>
    '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>').join('') + '</dl>';
}

function honorProgressPanel() {
  const total=E.honorCount(profile);
  const rewards=Object.entries(E.cosmetics).filter(([,c])=>c.honors);
  return '<section class="panel honor-progress"><div class="row spread"><h3>Mission Honors</h3><strong class="honor-total">'+total+' earned</strong></div>'+
    '<p>Earn each commendation once per campaign mission or Field Operation variant. Earlier clears are not awarded retroactively.</p>'+
    '<div class="honor-milestones">'+rewards.map(([id,item])=>'<div><strong>'+item.name+'</strong><progress value="'+Math.min(total,item.honors)+'" max="'+item.honors+'" aria-label="'+item.name+' honor progress"></progress><small>'+
      (profile.cosmeticsOwned.includes(id)?'Unlocked in Armory':total+' / '+item.honors+' honors')+'</small></div>').join('')+'</div>'+
    '<div class="row">'+button('menu','View mission archive','archive')+button('menu','Open Armory','cosmetics')+'</div></section>';
}
function missionHonorsPanel(id,compact=false) {
  if (!E.honorEligible(id)) return '';
  const owned=E.honorsFor(profile,id);
  const difficulty=E.operations[id]?.difficulty;
  if(compact) return '<p class="honor-inline">Mission Honors · '+owned.length+' earned'+(owned.length?' · '+owned.map(key=>E.missionHonors[key].title).join(' / '):'')+'</p>';
  return '<section class="record mission-honors"><div class="row spread"><h3>Mission Honors</h3><span>'+owned.length+' / '+(difficulty&&!['veteran','commander'].includes(difficulty)?2:3)+' earned</span></div>'+
    '<div class="honor-list">'+Object.entries(E.missionHonors).filter(([key])=>key!=='elite'||!difficulty||['veteran','commander'].includes(difficulty)).map(([key,honor])=>
      '<div class="'+(owned.includes(key)?'honor-earned':'honor-pending')+'"><strong>'+honor.title+'</strong><span>'+honor.detail+'</span><small>'+(owned.includes(key)?'Earned':'Not earned')+'</small></div>').join('')+'</div></section>';
}
function campaignRecord(mission) {
  const record = profile.records?.[episode];
  if (!record) return E.episodeClears(profile, episode) ?
    '<p class="muted">Complete a replay to set a campaign record.</p>' : '';
  return '<section class="record"><h3>Best clear</h3>' + missionMetrics(record, mission) + '</section>';
}

function runRewards(run) {
  const rewards = [];
  if (run.firstClear) rewards.push('First clear');
  if (run.bonus) rewards.push('Full integrity bonus');
  if (run.cosmetic) rewards.push(E.cosmetics[run.cosmetic].name + ' unlocked');
  if (run.credits) rewards.push(run.credits + ' Credits');
  if (run.levels) rewards.push('+' + run.levels + (run.levels === 1 ? ' level' : ' levels') + ' per recruit');
  if (run.supplies?.length) rewards.push(run.supplies.join(', '));
  if (run.styleTokens) rewards.push(run.styleTokens + ' Style Tokens');
  if (run.alloy) rewards.push(run.alloy+' Field Alloy');
  for (const id of run.newHonors??[]) rewards.push(E.missionHonors[id].title+' earned');
  for (const id of run.honorCosmetics??[]) rewards.push(E.cosmetics[id].name+' unlocked');
  for (const id of run.contracts) rewards.push(E.contracts.find(contract => contract.id === id).title);
  return rewards.length ? rewards.join(' · ') : 'No rewards';
}

function savedEpilogue() {
  if (profile.lastLightEpilogue) {
    const { crew, deployed, boarded } = profile.lastLightEpilogue;
    return { crew, deployed, boarded, squad: boarded.length };
  }
  const best = profile.records?.lastlight;
  if (!best || !Number.isInteger(best.squadBoarded) || !Number.isInteger(best.crewExtracted) ||
      !Number.isInteger(best.deployed) || best.deployed < 1) return null;
  return { crew: best.crewExtracted, deployed: best.deployed, boarded: [], squad: best.squadBoarded };
}

function epilogueScene(scene, replay) {
  const expectedCrew = E.episodes.lastlight.departure.crew.length;
  const complete = scene.crew === expectedCrew && scene.squad === scene.deployed;
  const names = new Map(E.roster(profile).map(unit => [unit.id, unit.name]));
  const speaker = id => scene.boarded.includes(id) ? names.get(id) : null;
  const pages = [
    ['At the receiving platform', [
      ['Platform attendant', complete ? 'Both crew members are here. The whole squad too. Come on in.' :
        scene.crew + ' of ' + expectedCrew + ' crew members and ' + scene.squad + ' of ' + scene.deployed +
        ' recruits came in on that transport. Keep the missing roster open.'],
      [speaker('nera') ?? 'Platform attendant', complete ?
        'Back at the vault, they were counting our footsteps. Now they can hear us call their names.' :
        'Read the names again. Everyone still missing stays on the board.']
    ]],
    ['After the head count', [
      [speaker('rook') ?? 'Field Command', complete ?
        'At the vault I just wanted the door open. At the transport, I waited for the last call.' :
        'We opened one door and got people through it. We still have names to account for.'],
      [speaker('iven') ?? 'Field Command', complete ?
        'Good. Next time, we count before anyone touches the door.' :
        'Log where we last saw them. That gives the next team somewhere to start.'],
      ['Dispatch', 'New distress call. Different service channel, still in the Lower Section. Is anyone receiving?']
    ]]
  ];
  const [heading, lines] = pages[epiloguePage];
  const last = epiloguePage === pages.length - 1;
  return '<section class="panel epilogue" aria-label="Lower Section epilogue"><h2>Lower Section Epilogue</h2>' +
    '<h3>' + heading + '</h3>' + lines.map(([name, line]) =>
      '<p><strong>' + name + '</strong> · ' + line + '</p>').join('') + '<div class="row">' +
    (last ? button('epilogue-close', replay ? 'Return to archive' : 'View mission results', '', 'class="primary"') :
      button('epilogue-next', 'Continue epilogue', '', 'class="primary"') + button('epilogue-close', 'Skip epilogue')) +
    '</div></section>';
}

const percent = (number,denominator) => denominator ? Math.round(number/denominator*100)+'%' : '—';
function tacticalTable(title,headers,rows) {
  return '<div class="table-scroll tactical-table"><table><caption>'+title+'</caption><thead><tr>'+
    headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(row=>'<tr><th scope="row">'+row[0]+'</th>'+row.slice(1).map(value=>'<td>'+value+'</td>').join('')+'</tr>').join('')+
    '</tbody></table></div>';
}
function tacticalMetrics(totals) {
  return [['Direct hit rate',percent(totals.hits,totals.strikes)+' ('+totals.hits+'/'+totals.strikes+')'],
    ['Enemy HP removed',totals.damageDealt],['Squad HP lost',totals.damageTaken],['Direct finishes',totals.finishes],
    ['HP restored',totals.healing],['Consumables recorded',totals.supplies],['Movement tiles',totals.tilesMoved]];
}
function recruitPerformance(rows,names,aggregate=false) {
  const heading=aggregate?['Recruit','Attempts','Survived']:['Recruit','Outcome'];
  const base=Object.entries(rows).map(([id,r])=>{
    const identity=names.get(id)??'Recruit';
    return [...(aggregate?[identity,r.attempts,r.survived+'/'+r.attempts]:[identity,r.survived?'Survived':'Down']),
      r.hits+'/'+r.strikes,percent(r.hits,r.strikes),r.damageDealt,r.damageTaken,r.finishes,r.healing,r.supplies];
  });
  const support=Object.entries(rows).map(([id,r])=>[names.get(id)??'Recruit',r.criticalHits,r.counterStrikes,r.tilesMoved,r.interactions,
    r.guards,r.overwatch,r.handoffs,r.assists,r.orders,r.links,r.reserves]);
  return tacticalTable('Recruit combat performance',[...heading,'Hits / strikes','Hit rate','HP dealt','HP lost','Finishes','HP restored','Supplies'],base)+
    '<details class="record"><summary>Movement and support breakdown</summary>'+
    tacticalTable('Recorded tactical contributions',['Recruit','Critical hits','Counter strikes','Tiles moved','Interactions','Guards','Overwatch set','Handoffs','Assists','Orders','Links initiated','Reserves'],support)+'</details>';
}
function tacticalPerformance(report,names) {
  if(!report)return '<p class="muted">Detailed combat telemetry was not recorded for this attempt. Legacy outcome and reward records are unchanged.</p>';
  const totals=E.sumCombat(report);
  return '<section class="performance-panel" aria-label="Tactical performance"><h3>Tactical performance</h3>'+
    '<div class="performance-metrics">'+tacticalMetrics(totals).map(([label,value])=>'<div><small>'+label+'</small><strong>'+value+'</strong></div>').join('')+'</div>'+
    recruitPerformance(report.recruits,names)+
    '<p class="muted">HP is actual HP changed, not forecast damage. Strikes include counters, Overwatch and linked follow-ups. Damage-over-time and terrain count as HP lost, not direct enemy HP removed or finishes. Restored HP includes self and crew aid. Tiles count recruit-controlled Move paths; forced movement is excluded.</p></section>';
}
function contextLabel(run,id) {
  const difficulty=E.difficulties[run.difficulty??E.missionFor(id).difficulty??'agent'].label;
  const variant=run.gauntlet?E.gauntlets[run.gauntlet.id].title+' · Leg '+(run.gauntlet.leg+1):
    run.directive?E.fieldDirectives[run.directive].title:run.patrol?E.patrolFormations[run.patrol].title:'Standard deployment';
  return difficulty+' · '+variant+' · '+(run.enemyAI?enemyDoctrineLabel(run.enemyAI,run.difficulty):'Classic AI');
}
function archiveAnalytics(runs,id,names) {
  if(!runs.length)return '';
  const contexts=[...new Map(runs.map(run=>[E.combatContext(run,id),run])).keys()];
  const index=contexts[archiveContextIndex]===undefined?0:archiveContextIndex;
  const context=contexts[index],summary=E.combatAnalysis(runs,id,context);
  const match=runs.filter(r=>E.combatContext(r,id)===context);
  const fields=[['Retained attempts',summary.attempts],['Measured attempts',summary.measured+'/'+summary.attempts],
    ['Clear rate',percent(summary.wins,summary.attempts)+' ('+summary.wins+'/'+summary.attempts+')'],
    ['Recruit survival',percent(summary.survivalNumerator,summary.survivalDenominator)+' ('+summary.survivalNumerator+'/'+summary.survivalDenominator+')'],
    ['Fastest retained clear',summary.bestRounds??'—'],['Fewest supplies on a retained clear',summary.bestSupplies??'—'],
    ['Average rounds on clears',summary.averageWinRounds===null?'—':summary.averageWinRounds.toFixed(1)]];
  const compare=match.map((r,i)=>['Attempt '+(runs.indexOf(r)+1),r.won?'Cleared':'Failed',r.summary.rounds,
    r.summary.standing+'/'+r.summary.deployed,r.summary.suppliesUsed,
    r.combat&&E.validCombatArchive(r)?percent(E.sumCombat(r.combat).hits,E.sumCombat(r.combat).strikes):'Not recorded']);
  return '<section class="performance-panel"><h3>After-action analysis</h3><label>Comparable deployment '+
    select('archive-context',contexts.map((c,i)=>option(String(i),contextLabel(runs.find(r=>E.combatContext(r,id)===c),id),String(index))).join(''),'Comparable deployment')+
    '</label><p class="muted">Same mission, difficulty, directive or patrol, tour leg and AI generation. Up to '+E.archiveLimit+' retained attempts per mission; not lifetime statistics. Older attempts contribute outcomes only; no missing combat counts are assumed.</p>'+
    '<div class="performance-metrics">'+fields.map(([label,value])=>'<div><small>'+label+'</small><strong>'+value+'</strong></div>').join('')+'</div>'+
    tacticalTable('Comparable recent outcomes',['Attempt (newest first)','Result','Rounds','Standing','Supplies','Direct hit rate'],compare)+
    (summary.measured?'<h4>Measured squad totals</h4><div class="performance-metrics">'+tacticalMetrics(summary.totals).map(([label,value])=>'<div><small>'+label+'</small><strong>'+value+'</strong></div>').join('')+'</div>'+
      recruitPerformance(summary.recruits,names,true):'<p class="muted">No detailed combat measurements in this comparison group yet.</p>')+'</section>';
}

function replayMenu(){
  const r=profile.battleReplay;
  if(!r||!E.validBattleReplay(profile))return '<section class="panel"><h2>Battle Replay &amp; Tactical Review</h2><p class="muted">No recorded battle yet. Complete a campaign, field operation, challenge or Gauntlet leg in this build to record its review. Earlier attempts remain in the After-Action Archive.</p>'+button('menu','Open mission archive','archive')+'</section>';
  const index=Math.max(0,Math.min(r.frames.length-1,replayIndex)),f=r.frames[index],previous=r.frames[index-1];
  const run=profile.runHistory[r.mission].find(x=>x.journalSequence===r.attempt);
  const mission=E.battleMission({episode:r.mission,difficulty:r.difficulty,directive:run.directive,patrol:run.patrol});
  const terrain=mission.map??E.map;
  const names=new Map(f.units.map(u=>[u[0],u[1]]));
  const displayName=id=>journalEscape(names.get(id)??id);
  const omitted=r.frames.at(-1).n+1-r.frames.length;
  const review=E.replayReview(f,previous);
  const signed=n=>(n>0?'+':'')+n;
  const metricLabels={rounds:'Round',standing:'Squad standing',deployed:'Squad deployed',suppliesUsed:'Supplies used',ordersUsed:'Orders used',linksUsed:'Links used',reservesUsed:'Reserves used',gridControlsUsed:'Grid controls used',sitesSurveyed:'Survey sites checked',nodesRouted:'Routing stages',routeBranch:'Route choice (1 / 2)',sourcesIsolated:'Sources isolated',sourcesSealed:'Sources sealed',remoteIsolations:'Remote isolations',technicianSeals:'Technician seals',purgeConfirmed:'System purged',installationsReady:'Installations ready',installationIntegrity:'Installation integrity',materialsSpent:'Materials spent',engineeringCache:'Material cache collected',installationsBuilt:'Installations built',installationRepairs:'Repairs',installationDamage:'Integrity lost',engineeringCommissioned:'Commissioned',signalsDecoded:'Signals decoded',evidenceRecovered:'Evidence recovered',evidenceExtracted:'Evidence extracted',signalAlert:'Signal alert',evidenceLost:'Evidence lost',patientsStabilized:'Casualties stabilized',patientsEvacuated:'Casualties evacuated',patientsCarried:'Casualties carried',medicalKitsUsed:'Mission kits used',medicalCache:'Cache collected',patientsLost:'Casualties lost',keysCollected:'Keys collected',controlHeld:'Consecutive hold rounds',wardenDown:'Warden defeated',wavesArrived:'Waves arrived',reinforcementsArrived:'Reinforcements arrived',terminalsSecured:'Terminals secured',relayIntegrity:'Relay integrity',squadBoarded:'Squad extracted / boarded',crewExtracted:'Crew extracted'};
  const positions=new Map(f.units.filter(u=>u[5]>0&&!(u[7]&2)).map(u=>[u[3]+','+u[4],u]));
  const gates=new Map(f.objective.gates);
  const stabilization=E.stabilizationFrame(mission,f.metrics,run);
  const grid=terrain.flatMap((row,y)=>[...row].map((tile,x)=>{
    const marker=stabilizationTile(stabilization,x+','+y);
    const u=positions.get(x+','+y),gate=gates.get(tile);
    const kind=u?(u[7]&1?'crew':u[2]):tile==='#'||tile==='W'?'wall':tile==='~'||marker?.stabilizationHazard?'hazard':marker?'fixture':gate&&gate!=='open'?'closed':tile!=='.'?'fixture':'floor';
    const content=u?journalEscape(u[1].slice(0,2).toUpperCase()):marker?marker.mark:tile==='#'||tile==='.'?'':journalEscape(tile);
    const title=u?u[1]+' · '+u[5]+'/'+u[6]+' HP'+(marker?' · '+marker.label:''):marker?marker.label:gate?tile+' · '+gate:tile;
    return '<span class="replay-cell '+kind+'" title="'+journalEscape(title)+'" aria-label="'+journalEscape(x+','+y+' '+title)+'">'+content+'</span>';
  })).join('');
  const roster=f.units.map(u=>[journalEscape(u[1]),u[7]&1?'Crew':u[2]==='ally'?'Squad':'Opponent',
    u[5]+'/'+u[6],u[7]&2?'Extracted':u[5]===0?'Down':u[3]+','+u[4],
    [u[7]&4?'Guard':null,u[7]&8?'Overwatch':null].filter(Boolean).join(' / ')||'—']);
  const changes=review?.changes.map(c=>'<li><strong>'+journalEscape(c.name)+'</strong> · '+(c.kind==='arrived'?'Entered the field':
    [c.hp?'HP '+signed(c.hp):'',c.from.join()!==c.to.join()?c.from.join()+' → '+c.to.join():'',c.down?'Downed':'',c.extracted?'Extracted':''].filter(Boolean).join(' · ')||'Stance changed')+'</li>').join('')??'';
  const objectiveLabels={powered:'Power restored',gates:'Gate state',searched:'Searched locations',trace:'Trace panels',carrier:'Cargo carrier',stage:'Departure stage',deadline:'Deadline round'};
  const objectiveValue=value=>Array.isArray(value)?value.map(pair=>pair.join(': ')).join(', ')||'—':typeof value==='boolean'?(value?'Yes':'No'):value===null||value===''?'—':String(value);
  const objectives=(review?.metrics.filter(x=>x.key!=='rounds').map(x=>'<li>'+metricLabels[x.key]+': '+x.before+' → '+x.after+'</li>').join('')??'')+
    (review?.objective.map(x=>'<li>'+objectiveLabels[x.key]+': '+journalEscape(objectiveValue(x.before))+' → '+journalEscape(objectiveValue(x.after))+'</li>').join('')??'');
  const performance=review?.performance.map(p=>[displayName(p.id),...p.values.map(signed)])??[];
  const opportunities=review?.performance.flatMap(p=>{
    const [strikes,hits,dealt,taken,healed,moved]=p.values,lines=[];
    if(strikes>hits)lines.push(displayName(p.id)+': '+(strikes-hits)+' recorded missed strike(s). Review the attack selection and positioning.');
    if(taken>0)lines.push(displayName(p.id)+': '+taken+' HP lost in this event. Review exposure, counterattacks and support.');
    return lines;
  })??[];
  const otherObjectives=[f.objective.powered?'Power restored':null,f.objective.searched?'Searches: '+f.objective.searched:null,
    f.objective.trace?'Trace panels: '+f.objective.trace:null,f.objective.carrier?'Cargo carrier: '+displayName(f.objective.carrier):null,
    f.objective.stage?'Departure: '+journalEscape(f.objective.stage):null,f.objective.deadline!==null?'Deadline round '+f.objective.deadline:null,
    ...f.objective.gates.map(([key,value])=>journalEscape(key+': '+value))].filter(Boolean);
  const choices=r.frames.map((frame,i)=>option(String(i),'#'+frame.n+' · R'+frame.atRound+' · '+E.replayKinds[frame.kind]+(frame.actor?' · '+journalEscape(frame.units.find(u=>u[0]===frame.actor)?.[1]??frame.actor):''),String(index))).join('');
  const replayButton=(label,i,disabled)=>button('replay-step',label,String(i),disabled?'disabled':'');
  return '<section class="panel replay-panel"><header class="row spread"><div><h2>Battle Replay &amp; Tactical Review</h2><p>'+journalEscape(mission.title)+' · '+journalEscape(contextLabel(run,r.mission))+' · Attempt '+r.attempt+'</p></div><span class="journal-status '+(r.won?'cleared':'failed')+'">'+(r.won?'Cleared':'Failed')+'</span></header>'+
    '<p class="muted">Read-only recording of the latest captured completed attempt. Enemy turns are grouped by activation; logged reactions and objective events are included, not re-simulated. No tactical inputs, RNG, rewards or save changes are made by review.</p>'+
    (omitted?'<p class="notice">Retention limit: '+omitted+' intermediate events omitted. Deployment and recent consecutive events are retained; comparison across the gap is unavailable.</p>':'')+
    '<div class="replay-nav"><label>Recorded event '+select('replay-event',choices,'Recorded event')+'</label><div class="row">'+replayButton('First',0,index===0)+replayButton('Previous',index-1,index===0)+replayButton('Next',index+1,index===r.frames.length-1)+replayButton('Last',r.frames.length-1,index===r.frames.length-1)+'</div></div>'+
    '<p class="replay-position" role="status">Event '+(index+1)+' of '+r.frames.length+' retained · #'+f.n+' · Round '+f.atRound+(f.metrics.rounds!==f.atRound?' → '+f.metrics.rounds:'')+'</p>'+
    '<div class="replay-heading"><h3>'+E.replayKinds[f.kind]+(f.actor?' · '+displayName(f.actor):'')+'</h3>'+(f.detail?'<p>'+journalEscape(f.detail)+'</p>':'')+
    '<p>'+ (f.next?'Next active: '+displayName(f.next):'Outcome: '+journalEscape(f.phase))+'</p></div>'+
    '<div class="replay-split"><section class="record"><h3>Battlefield snapshot</h3><div class="replay-grid" role="img" aria-label="Battlefield, coordinate and HP details in roster below" style="--replay-cols:'+terrain[0].length+'">'+grid+'</div><p class="replay-legend"><span class="ally">Squad</span><span class="enemy">Opponent</span><span class="crew">Crew</span><span class="hazard">Hazard</span><span class="closed">Closed gate</span></p></section>'+
    '<section class="record"><h3>Objective progress</h3><dl class="replay-metrics">'+Object.entries(f.metrics).filter(([k])=>k!=='rounds').map(([k,v])=>'<div><dt>'+metricLabels[k]+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'+
    (otherObjectives.length?'<p>'+otherObjectives.join(' · ')+'</p>':'')+'</section></div>'+
    '<section class="record"><h3>Recorded event log</h3>'+(f.logs.length?'<ol>'+f.logs.map(line=>'<li>'+journalEscape(line)+'</li>').join('')+'</ol>':'<p class="muted">No additional engine log lines at this action boundary.</p>')+(f.lost?'<p class="muted">'+f.lost+' additional log lines omitted.</p>':'')+'</section>'+
    '<section class="record"><h3>Changes from previous event</h3>'+(review?(changes||objectives?'<ul>'+changes+objectives+'</ul>':'<p>No recorded positional, HP, stance or objective count changes.</p>'):'<p class="muted">'+(index===0?'Opening deployment; no preceding event.':'Preceding event is not retained; no change estimates shown.')+'</p>')+
    (performance.length?tacticalTable('Recruit contribution during this event',['Recruit','Strikes','Hits','HP dealt','HP lost','HP restored','Tiles moved'],performance):'')+
    (opportunities.length?'<h4>Review opportunities</h4><ul>'+opportunities.map(x=>'<li>'+x+'</li>').join('')+'</ul><p class="muted">Observed outcomes, not proof that a decision was wrong or that another action would have succeeded.</p>':'')+'</section>'+
    tacticalTable('All recorded combatants',['Combatant','Side','HP','Position / outcome','Stance'],roster)+
    tacticalPerformance(E.validCombatArchive(run)?run.combat:undefined,new Map(r.frames.at(-1).units.map(u=>[u[0],journalEscape(u[1])])))+
    '<div class="row">'+button('replay-archive','View matching mission archive')+button('menu','Return to Field Command','home')+'</div></section>';
}

function archiveMenu() {
  const ids = [...Object.keys(E.episodes).filter(id => E.episodeUnlocked(profile, id)),
    ...(E.challengeUnlocked(profile) ? [E.relayChallenge.id] : []),
    ...Object.keys(E.operations).filter(id => E.operationUnlocked(profile, id))];
  const selectedId = ids.includes(archiveMission) ? archiveMission : ids[0];
  const mission = E.missionFor(selectedId);
  const runs = profile.runHistory?.[selectedId] ?? [];
  const latest = runs[0];
  const clears = E.clearedDifficulties(profile, selectedId);
  const clearedLabels = Object.entries(E.difficulties).filter(([key]) => clears.includes(key))
    .map(([, difficulty]) => difficulty.label);
  const best = profile.records?.[selectedId];
  const bestValues = new Map(best ? missionMetricRows(best, mission) : []);
  const metrics = missionMetricRows(latest?.summary ?? best ?? {}, mission);
  const comparison = latest || best ? '<div class="table-scroll"><table><caption>Latest run vs. all-variant best clear</caption>' +
    '<thead><tr><th scope="col">Result</th><th scope="col">Latest run</th><th scope="col">Best clear</th></tr></thead><tbody>' +
    metrics.map(([label, value]) => '<tr><th scope="row">' + label + '</th><td>' + (latest ? value : '—') +
      '</td><td>' + (bestValues.get(label) ?? '—') + '</td></tr>').join('') +
    '</tbody></table></div>' : '';
  const names = new Map(E.roster(profile).map(unit => [unit.id, unit.name]));
  return '<section class="panel"><h2>After-Action Archive</h2><label>Operation ' +
    select('archive-mission', ids.map(id => option(id, E.missionFor(id).title, selectedId)).join(''), 'Operation') +
    '</label>' + (profile.battleReplay?.mission===selectedId&&E.validBattleReplay(profile)?button('menu','Review latest recorded battle','replay'):'') + (selectedId === 'lastlight' && savedEpilogue() ?
      (epiloguePage === null ? button('epilogue-replay', 'Replay epilogue') : epilogueScene(savedEpilogue(), true)) : '') +
    '<p>Cleared on: ' + (clearedLabels.join(', ') || 'No clears yet') + '</p>' +
    missionHonorsPanel(selectedId) + (Object.hasOwn(E.operations,selectedId)?directiveStatus(profile,selectedId):'') + comparison + archiveAnalytics(runs,selectedId,names) + '<h3>Recent runs</h3>' + (runs.length ? runs.map((run, index) =>
      '<details class="record" data-key="archive-' + selectedId + '-' + index + '"><summary>' +
      (index === 0 ? 'Latest run' : 'Run ' + (index + 1)) + (Number.isSafeInteger(run.journalSequence)?' · Journal attempt '+run.journalSequence:'') + ' · ' + (run.won ? 'Cleared' : 'Failed') +
      ' · ' + E.difficulties[run.difficulty ?? mission.difficulty ?? 'agent'].label + '</summary><p>' + run.squad.map(unit => (names.get(unit.id) ?? unit.id) + ' · ' + unit.branch).join(' | ') +
      '</p>' + missionMetrics(run.summary, mission) +
      (run.fieldTour&&E.validFieldTourArchive(profile,run,selectedId)?'<p class="gauntlet-history">Custom Field Tour · Leg '+(run.fieldTour.leg+1)+' / '+run.fieldTour.route.length+'</p>':'')+
      (run.gauntlet?'<p class="gauntlet-history">'+E.gauntlets[run.gauntlet.id].title+' · Leg '+(run.gauntlet.leg+1)+' · '+run.gauntlet.status+(run.gauntlet.credits?' · +'+run.gauntlet.credits+' Credits / '+run.gauntlet.style+' Style Tokens':'')+'</p>':'')+
      (run.directive?'<p class="directive-inline">Field Directive · '+E.fieldDirectives[run.directive].title+(run.directiveReward?' · First clear +'+run.directiveReward+' Style Tokens':'')+'</p>':'')+
      gridControlHistory(run.gridControlsUsed,new Map(E.roster(profile).map(u=>[u.id,u.name])))+escalationHistory(run.escalationEvents,selectedId,run.difficulty)+containmentHistory(run.containmentChecks,selectedId,run.difficulty,run.escalationEvents)+routingHistory(run.routingEvents,selectedId,names)+medicalHistory(run.medicalEvents,run.medicalLost,selectedId,names)+signalHistory(run.signalEvents,run.signalChecks,run.signalLost,selectedId,names)+stabilizationHistory(run.stabilizationEvents,selectedId,names)+engineeringHistory(run.engineeringEvents,run.engineeringChecks,selectedId,names)+
      (run.patrol?'<p class="patrol-inline">Patrol formation · '+E.patrolFormations[run.patrol].title+'</p>':'')+
      (run.enemyAI?'<p class="patrol-inline">'+enemyDoctrineLabel(run.enemyAI,run.difficulty)+'</p>':'')+
      (run.honors?.length?'<p class="honor-inline">Honors achieved · '+run.honors.map(id=>E.missionHonors[id].title).join(' · ')+'</p>':'')+
      (run.orders?.length?'<ul class="order-history">'+run.orders.map(order=>'<li>Round '+order.round+' · '+E.tacticalOrders[order.id].title+' · '+(names.get(order.actor)??'Recruit')+'</li>').join('')+'</ul>':'')+
      linkHistory(run.links,names)+reserveHistory(run.reserves,reserveArchiveNames(names,selectedId,run))+tacticalPerformance(E.validCombatArchive(run)?run.combat:undefined,names)+'<p>' + runRewards(run) + '</p></details>').join('') :
    '<p>No recent runs recorded. Finish an attempt to add it to the archive.</p>') + '</section>';
}

const journalSections={timeline:'Operation timeline',dossiers:'Mission dossiers',codex:'Field codex'};
const journalCategories={all:'All operations',campaign:'Campaign',operation:'Field Operations',challenge:'Challenges'};
const journalOutcomes={all:'All outcomes',cleared:'Cleared',failed:'Failed'};
const journalPageSize=12;
const journalEscape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const journalMatches=(...values)=>values.join(' ').toLowerCase().includes(journalQuery.trim().toLowerCase());

function journalMilestonePanel(){
  const milestones=E.journalMilestones(profile);
  return '<section class="journal-progress panel"><h3>Campaign milestones</h3><div class="journal-milestones">'+milestones.map(m=>
    '<article><div class="row spread"><strong>'+journalEscape(m.title)+'</strong><span>'+(m.done===m.total?'Complete':m.done+' / '+m.total)+'</span></div>'+
    '<progress value="'+m.done+'" max="'+m.total+'" aria-label="'+journalEscape(m.title)+' progress"></progress></article>').join('')+
    '</div><p class="muted">New milestones appear as the campaign advances. Existing clears are recognized.</p></section>';
}
function journalFilterPanel(){
  const category=journalSection!=='codex'?'<label>Operation type '+select('journal-category',Object.entries(journalCategories)
    .map(([key,label])=>option(key,label,journalCategoryFilter)).join(''),'Operation type')+'</label>':'';
  const timeline=journalSection==='timeline'?'<label>Outcome '+select('journal-outcome',Object.entries(journalOutcomes)
    .map(([key,label])=>option(key,label,journalOutcome)).join(''),'Outcome')+'</label><label>Difficulty '+select('journal-difficulty',
    option('all','All difficulties',journalDifficulty)+Object.entries(E.difficulties).map(([key,d])=>option(key,d.label,journalDifficulty)).join(''),'Difficulty')+'</label>':'';
  return '<div class="journal-filters" role="group" aria-label="Journal filters"><label>Search <input type="search" maxlength="100" data-change="journal-query" aria-label="Search journal" value="'+
    journalEscape(journalQuery)+'" placeholder="Search revealed records"></label>'+category+timeline+
    button('journal-reset','Clear filters')+'</div>';
}
function journalRecordCard(e){
  const mission=E.missionFor(e.mission);
  const runs=profile.runHistory?.[e.mission]??[];
  const detail=runs.find(r=>r.journalSequence===e.n);
  return '<article class="journal-entry"><header class="row spread"><div><p class="tag">Attempt '+e.n+' · '+journalCategories[E.journalCategory(e.mission)]+'</p><h4>'+journalEscape(mission.title)+'</h4></div>'+
    '<span class="journal-status '+(e.won?'cleared':'failed')+'">'+(e.won?'Cleared':'Failed')+'</span></header><p>'+journalEscape(contextLabel(e,e.mission))+
    (e.firstClear?' · First clear':'')+(e.gauntlet?' · '+journalEscape(e.gauntlet.status):'')+'</p>'+
    '<dl class="journal-metrics"><div><dt>Rounds</dt><dd>'+e.rounds+'</dd></div><div><dt>Standing</dt><dd>'+e.standing+' / '+e.deployed+'</dd></div><div><dt>Supplies used</dt><dd>'+e.suppliesUsed+'</dd></div></dl>'+
    '<div class="row">'+button('journal-archive',detail?'View retained after-action report':'View mission archive',e.mission+':'+e.n)+
    button('journal-dossier','Mission dossier',e.mission)+'</div><small class="muted">'+(detail?(detail.combat&&E.validCombatArchive(detail)?'Combat telemetry retained':'Outcome only; no detailed telemetry'):'This attempt’s detailed report is no longer retained.')+'</small></article>';
}
function journalTimeline(){
  if(!E.validJournal(profile))return '<p role="alert" class="notice">Journal data is invalid. The existing campaign and mission archive remain available. Restore a valid save backup to recover the timeline.</p>'+button('menu','Open mission archive','archive');
  const journal=profile.journal??{total:0,entries:[]};
  // This is chronology from the first recorded attempt, not inferred from old runs.
  const results=journal.entries.filter(e=>(journalCategoryFilter==='all'||E.journalCategory(e.mission)===journalCategoryFilter)&&
    (journalOutcome==='all'||(e.won?'cleared':'failed')===journalOutcome)&&
    (journalDifficulty==='all'||e.difficulty===journalDifficulty)&&journalMatches(E.missionFor(e.mission).title,contextLabel(e,e.mission),
      e.won?'cleared':'failed',String(e.n),e.firstClear?'first clear':''));
  const count=results.length,pages=Math.max(1,Math.ceil(count/journalPageSize));
  journalPage=Math.min(journalPage,pages-1);
  const legacy=Object.entries(profile.runHistory??{}).filter(([id])=>E.journalMission(profile,id))
    .reduce((total,[,runs])=>total+runs.filter(r=>r.journalSequence===undefined).length,0);
  const metrics='<div class="performance-metrics"><div><small>Attempts logged since journal recording began</small><strong>'+journal.total+'</strong></div>'+
    '<div><small>Retained timeline summaries</small><strong>'+journal.entries.length+' / '+E.journalLimit+'</strong></div>'+
    '<div><small>Earlier detailed records (not ordered)</small><strong>'+legacy+'</strong></div></div>';
  return journalMilestonePanel()+ '<section class="panel"><h3>Completed attempts</h3>'+metrics+
    '<p class="muted">Clears and failures are added when a field attempt settles. Training, aborted and unfinished deployments are excluded. The latest '+E.journalLimit+' summaries are kept across operations; the separate archive retains up to '+E.archiveLimit+' detailed reports per mission. Previous saves have no inferred dates or ordering.</p>'+
    journalFilterPanel()+'<p role="status">'+count+' matching '+(count===1?'attempt':'attempts')+'</p>'+
    (count?'<div class="journal-list">'+results.slice(journalPage*journalPageSize,(journalPage+1)*journalPageSize).map(journalRecordCard).join('')+'</div>'+
      '<div class="row journal-pager">'+button('journal-page','Previous','prev',journalPage>0?'':'disabled')+
      '<span>Page '+(journalPage+1)+' of '+pages+'</span>'+button('journal-page','Next','next',journalPage+1<pages?'':'disabled')+'</div>':
      '<p>'+(journal.entries.length?'No records match these filters.':'Finish a field attempt to start your journal. Older records remain in the mission archive.')+'</p>')+
    '<div class="row">'+button('menu','Open mission archive','archive')+'</div></section>';
}
function journalDossierCard(d){
  return '<article class="journal-entry"><p class="tag">'+journalCategories[d.category]+' · '+(d.cleared?'Cleared':'Unlocked')+'</p>'+
    '<h4>'+journalEscape(d.title)+'</h4><p>'+journalEscape(d.objective)+'</p>'+
    button('journal-dossier','Read dossier',d.id)+'</article>';
}
function journalDossiersPanel(){
  const entries=E.journalDossiers(profile);
  const selected=entries.find(d=>d.id===journalDossier);
  const results=entries.filter(d=>(journalCategoryFilter==='all'||journalCategoryFilter===d.category)&&
    journalMatches(d.title,d.briefing,d.objective,d.route,d.debrief,d.cleared?'cleared':'unlocked'));
  const detail=selected?'<section class="panel journal-dossier" aria-label="Selected mission dossier">'+
    '<div class="row spread"><h3>'+journalEscape(selected.title)+'</h3>'+button('journal-dossier-close','Close dossier')+'</div>'+
    '<p class="tag">'+journalCategories[selected.category]+' · '+(selected.cleared?'Cleared':'Unlocked')+'</p>'+
    '<h4>Briefing</h4><p>'+journalEscape(selected.briefing)+'</p><h4>Objective</h4><p>'+journalEscape(selected.objective)+'</p>'+
    (selected.route?'<h4>Route guidance</h4><p>'+journalEscape(selected.route)+'</p>':'')+
    (selected.cleared?'<h4>Debrief</h4><p>'+journalEscape(selected.debrief??'No narrative debrief recorded.')+'</p><p>Cleared on: '+selected.clears.map(k=>journalEscape(E.difficulties[k].label)).join(', ')+'</p>':
      '<p class="muted">Debrief becomes available on the first clear.</p>')+
    '<div class="row">'+button('journal-archive','Open mission archive',selected.id+':0')+
    (Object.hasOwn(E.episodes,selected.id)?button('journal-briefing','Open campaign briefing',selected.id):button('menu',selected.category==='operation'?'Open Field Operations':'Open Challenges',selected.category==='operation'?'operations':'challenges'))+
    '</div></section>':'';
  return detail+'<section class="panel"><h3>Revealed missions</h3><p class="muted">Only missions unlocked by this profile appear. Briefings and route guidance come from the existing game; debriefs require a clear.</p>'+
    journalFilterPanel()+'<p role="status">'+results.length+' matching '+(results.length===1?'mission':'missions')+'</p>'+
    (results.length?'<div class="journal-list">'+results.map(journalDossierCard).join('')+'</div>':'<p>No missions match these filters.</p>')+'</section>';
}
function journalCodexPanel(){
  const entries=E.fieldCodex(profile).filter(e=>journalMatches(e.title,e.category,e.detail));
  return '<section class="panel"><h3>Discovered references</h3><p class="muted">A spoiler-gated companion to the game’s existing briefings and completed missions. No future story entries are shown.</p>'+
    journalFilterPanel()+'<p role="status">'+entries.length+' matching '+(entries.length===1?'entry':'entries')+'</p>'+
    (entries.length?'<div class="journal-list">'+entries.map(e=>'<article class="journal-entry"><p class="tag">'+journalEscape(e.category)+'</p><h4>'+journalEscape(e.title)+'</h4><p>'+journalEscape(e.detail)+'</p></article>').join('')+'</div>':'<p>No entries match these filters.</p>')+'</section>';
}
function journalMenu(){
  return '<section class="panel journal-heading"><h2>Campaign Journal</h2><div class="row" role="group" aria-label="Journal sections">'+
    Object.entries(journalSections).map(([id,label])=>button('journal-section',label,id,'aria-pressed="'+(journalSection===id)+'"')).join('')+'</div></section>'+
    '<div class="journal-content">'+(journalSection==='dossiers'?journalDossiersPanel():journalSection==='codex'?journalCodexPanel():journalTimeline())+'</div>';
}
function journalSearch(value){
  journalQuery=String(value).slice(0,100);
  journalPage=0;
}
function openJournalArchive(value){
  const [id,sequence,...extra]=value.split(':');
  if(extra.length||!/^\d+$/.test(sequence??'')||!E.journalMission(profile,id))return false;
  const n=Number(sequence);
  if(!Number.isSafeInteger(n))return false;
  const runs=profile.runHistory?.[id]??[],run=n>0&&E.validJournal(profile)?runs.find(r=>r.journalSequence===n):null;
  archiveMission=id;epiloguePage=null;
  const contexts=[...new Set(runs.map(r=>E.combatContext(r,id)))];
  archiveContextIndex=run?Math.max(0,contexts.indexOf(E.combatContext(run,id))):0;
  archiveReveal=run?'archive-'+id+'-'+runs.indexOf(run):'';
  menu='archive';return true;
}

function careerResultPanel(){
  if(!state?.settled||!profile.career||!E.validCareer(profile))return '';
  const n=profile.runHistory?.[state.episode]?.[0]?.journalSequence;
  if(!n||profile.career.through!==n)return '';
  const recorded=state.units.filter(u=>u.side==='ally'&&!u.civilian&&profile.career.recruits[u.id]?.recent[0]?.n===n);
  if(!recorded.length)return '';
  const milestones=recorded.flatMap(u=>{
    const prior=new Set(E.careerMilestones(state.snapshot.career?.recruits[u.id]).filter(m=>m.achieved).map(m=>m.label));
    return E.careerMilestones(profile.career.recruits[u.id]).filter(m=>m.achieved&&!prior.has(m.label)).map(m=>[u.name,m.label]);
  });
  return '<section class="record career-result"><h3>Recruit service records updated</h3><p>'+recorded.length+' '+(recorded.length===1?'recruit':'recruits')+' added this settled deployment to their service history.</p>'+
    (milestones.length?'<h4>New recorded milestones</h4><ul>'+milestones.map(([name,m])=>'<li>'+journalEscape(name)+' · '+journalEscape(m)+'</li>').join('')+'</ul>':'')+
    '<p class="muted">Descriptive accomplishments only; ordinary campaign rewards are unchanged.</p></section>';
}
function careerMenu(){
  const roster=E.roster(profile),c=profile.career;
  if(!E.validCareer(profile))return '<section class="panel"><h2>Recruit Service Records</h2><p role="alert" class="notice">Service record data is invalid. Existing campaign progression and other mission records remain independent. Restore a valid save backup to recover these dossiers.</p>'+button('menu','Open mission archive','archive')+'</section>';
  const selected=roster.find(u=>u.id===careerRecruit)??roster[0];
  if(!selected)return '<section class="panel"><h2>Recruit Service Records</h2><p>No recruited squad members.</p></section>';
  careerRecruit=selected.id;
  const row=c?.recruits[selected.id],loadout=profile.units[selected.id];
  const facts=(entries)=>'<div class="performance-metrics">'+entries.map(([label,value])=>'<div><small>'+journalEscape(label)+'</small><strong>'+journalEscape(value)+'</strong></div>').join('')+'</div>';
  const journalTotal=Number.isSafeInteger(profile.journal?.total)&&profile.journal.total>=0?profile.journal.total:0;
  const gaps=c?Math.max(0,journalTotal-c.first+1-c.count):0;
  const header='<section class="panel career-header"><h2>Recruit Service Records &amp; Career Progression</h2>'+
    '<p>Review the actual recorded service of every recruited squad member. Campaign, Field Operations, challenge attempts and Gauntlet legs enter the record only when settled.</p>'+
    facts([['Recorded field attempts',c?.count??0],['Recruits with records',Object.keys(c?.recruits??{}).length+' / '+roster.length],
      ['Earlier journal attempts excluded',c?c.first-1:journalTotal],['Unrecorded later journal attempts',gaps]])+
    '<p class="muted">Lifetime totals begin with service recording in 0.59.0, not the beginning of an older campaign. Unfinished, abandoned, training, Academy, Workshop and expedition activity are excluded. Career milestones are descriptive; they grant no new stats, currency, ranks or unlocks.</p>'+
    '<label>Recruit dossier '+select('career-recruit',roster.map(u=>option(u.id,journalEscape(u.name)+(c?.recruits[u.id]?' · '+c.recruits[u.id].attempts+' recorded':' · no record'),selected.id)).join(''),'Recruit dossier')+'</label>'+
    '<div class="row">'+button('menu','Manage squad','squad')+button('menu','Open campaign journal','journal')+'</div></section>';
  const identity='<section class="panel career-identity"><div class="recruit-header">'+portrait(selected)+'<div><h3>'+journalEscape(selected.name)+'</h3><small class="unit-color '+selected.spirit.toLowerCase()+'">'+journalEscape(selected.spirit)+' · '+recruitStars(selected)+'</small><p class="role">'+journalEscape(selected.bio??squadRoles[selected.id]??'Field recruit')+'</p></div></div>'+
    facts([['Current level',loadout.level],['Promotion',loadout.promotion+' / '+E.promotionMax],['Current branch',loadout.branch],['Weapon tier',loadout.tier]])+
    '<p class="muted">Current loadout and levels are existing campaign progression, independent of recorded service history.</p></section>';
  if(!row)return header+identity+'<section class="panel"><h3>Service history</h3><p>No recorded deployments for this recruit yet. Deploy this recruit and settle a real field attempt to begin a dossier. Earlier records remain in the mission archive.</p></section>';
  const outcomes=facts([['Deployments',row.attempts],['Cleared',row.wins],['Failed',row.attempts-row.wins],
    ['Clear rate',percent(row.wins,row.attempts)],['Standing at outcome',row.survived+' / '+row.attempts],
    ['First clear participation',row.firstClears],['Veteran / Commander clears',row.eliteClears],
    ['Combat measured',row.measured+' / '+row.attempts]]);
  const combat=row.measured?facts(tacticalMetrics(row.totals))+
    '<details class="record"><summary>More contribution statistics</summary>'+facts([
      ['Direct critical hits',row.totals.criticalHits],['Counter strikes',row.totals.counterStrikes],
      ['Interactions',row.totals.interactions],['Guard actions',row.totals.guards],['Overwatch set',row.totals.overwatch],
      ['Handoffs',row.totals.handoffs],['Assists',row.totals.assists],['Tactical orders',row.totals.orders],
      ['Links initiated',row.totals.links],['Reserve activations',row.totals.reserves]])+'</details>':
    '<p class="muted">No combat measurements recorded. Outcome and participation counts are still valid.</p>';
  const branches=selected.branches.map(branch=>{
    const b=row.branches[branch];
    return [journalEscape(branch),b?.attempts??0,b?.wins??0,b?percent(b.wins,b.attempts):'—',journalEscape(loadout.progress?.[branch]??0)];
  });
  const honors=Object.entries(E.missionHonors).map(([id,h])=>[journalEscape(h.title),row.honors[id]]);
  const milestones=E.careerMilestones(row);
  const recent=row.recent.map(e=>{
    const mission=E.missionFor(e.mission), retained=(profile.runHistory?.[e.mission]??[]).some(r=>r.journalSequence===e.n);
    const t=e.combat?Object.fromEntries(E.combatFields.map((k,i)=>[k,e.combat[i]])):null;
    return '<article class="journal-entry career-event"><header class="row spread"><div><p class="tag">Attempt '+e.n+' · '+journalCategories[E.journalCategory(e.mission)]+'</p><h4>'+journalEscape(mission.title)+'</h4></div><span class="journal-status '+(e.won?'cleared':'failed')+'">'+(e.won?'Cleared':'Failed')+'</span></header>'+
      '<p>'+journalEscape(E.difficulties[e.difficulty].label)+' · '+journalEscape(e.branch)+' · '+(e.survived?'Standing':'Down')+(e.firstClear?' · First clear':'')+'</p>'+
      (t?'<p class="career-event-stats">Hits '+t.hits+'/'+t.strikes+' · HP dealt '+t.damageDealt+' · HP restored '+t.healing+' · Finishes '+t.finishes+'</p>':'<p class="muted">Combat not measured for this deployment.</p>')+
      (e.honors.length?'<p>Squad honors: '+e.honors.map(k=>journalEscape(E.missionHonors[k].title)).join(' · ')+'</p>':'')+
      (retained?button('career-archive','Open after-action report',e.mission+':'+e.n):'<small class="muted">Detailed mission report no longer retained.</small>')+'</article>';
  }).join('');
  return header+identity+'<section class="panel"><h3>Recorded service outcomes</h3>'+outcomes+
    '<p class="muted">First and latest recorded participation: attempts '+row.first+' and '+row.recent[0].n+'. Standing is HP above zero at settlement, including extracted allies. A squad clear need not mean this recruit survived.</p>'+
    '<h3>Combat contribution totals</h3>'+combat+'<p class="muted">Measured attempts only; direct hits, HP changed, movement and actions reflect existing combat telemetry. No missing combat is treated as measured zero.</p></section>'+
    '<section class="panel"><h3>Weapon-branch service</h3>'+tacticalTable('Recorded deployments by fielded branch',['Branch','Deployments','Clears','Clear rate','Current mastery clears'],branches)+
    '<h3>Squad honor participation</h3>'+tacticalTable('Deployments with a recorded squad honor',['Honor','Participations'],honors)+
    '<p class="muted">These are appearances in honored squad deployments, not unique personal awards. Current mastery may include service before dossier recording.</p></section>'+
    '<section class="panel"><h3>Career milestones</h3><div class="career-milestones">'+milestones.map(m=>
      '<article class="career-milestone"><div class="row spread"><strong>'+journalEscape(m.label)+'</strong><span class="journal-status '+(m.achieved?'cleared':'')+'">'+(m.achieved?'Achieved':m.value+' / '+m.target)+'</span></div>'+
      '<progress value="'+Math.min(m.value,m.target)+'" max="'+m.target+'" aria-label="'+journalEscape(m.label)+' milestone"></progress></article>').join('')+
    '</div></section><section class="panel"><h3>Recent service</h3><p class="muted">Latest '+row.recent.length+' of '+row.attempts+' recorded deployments; lifetime totals retain older contributions after these summaries roll off.</p><div class="journal-list">'+recent+'</div></section>';
}

function objectiveCard(goal,pin,full=true){
  const esc=journalEscape, labels={complete:'Completed',ready:'Ready to pursue',blocked:'Requirements outstanding'};
  const checks=goal.checks.map(c=>'<li class="'+(c.met?'objective-met':'objective-unmet')+'"><span>'+esc(c.label)+'</span><strong>'+esc(c.current)+' / '+esc(c.required)+(c.met?' · Met':' · '+esc(Math.max(0,c.required-c.current))+' needed')+'</strong></li>').join('');
  return '<article class="objective-card" tabindex="-1" data-objective-key="'+esc(goal.key)+'"><div class="row spread"><h3>'+esc(goal.title)+'</h3><span class="objective-status '+goal.status+'">'+labels[goal.status]+'</span></div>'+
    (full?'<p>'+esc(goal.detail)+'</p><ul class="objective-checks">'+checks+'</ul>'+
      (goal.status==='blocked'&&goal.target.menu==='campaign'&&goal.target.id?'<p class="muted">Next available briefing: '+esc(E.episodes[goal.target.id].title)+'</p>':''):'')+
    '<div class="row objective-actions">'+button('objective-open','Open '+({campaign:'mission briefing',operations:'Field Operations',yard:'freight yard',squad:'squad',expeditions:'expeditions'}[goal.target.menu]??'preparation'),esc(goal.key),'class="primary"')+
    (pin?button('objective-priority',pin.priority==='short'?'Move to long-term':'Move to short-term',esc(goal.key))+button('objective-remove','Remove objective',esc(goal.key)):
      button('objective-short','Track short-term',esc(goal.key),profile.commandObjectives?.pins.length>=E.objectiveLimit?'disabled':'')+
      button('objective-long','Track long-term',esc(goal.key),profile.commandObjectives?.pins.length>=E.objectiveLimit?'disabled':''))+'</div></article>';
}
function objectivesHome(){
  const valid=E.validCommandObjectives(profile),pins=valid?profile.commandObjectives?.pins??[]:[];
  const goals=pins.map(p=>E.commandObjective(profile,p.key));
  return '<section class="panel objectives-home"><div class="row spread"><h3>Command objectives</h3>'+button('menu','Open objective board','objectives','class="primary"')+'</div>'+
    (valid?(pins.length?'<p>'+goals.filter(g=>g.complete).length+' of '+pins.length+' tracked objectives complete · '+pins.filter(p=>p.priority==='short').length+' short-term</p><ul class="objective-preview">'+
      pins.map((p,i)=>({p,g:goals[i]})).filter(x=>!x.g.complete).sort((a,b)=>Number(b.p.priority==='short')-Number(a.p.priority==='short')).slice(0,3).map(({p,g})=>'<li>'+journalEscape(g.title)+' <small>'+ (p.priority==='short'?'Short-term':'Long-term')+'</small></li>').join('')+'</ul>':
      '<p>Choose campaign, recruit, equipment and squad readiness targets to track your next steps.</p>'):'<p role="alert">Objective metadata needs review; existing campaign progression is intact.</p>')+'</section>';
}
function objectivesMenu(){
  if(!E.validCommandObjectives(profile))return '<section class="panel"><h2>Campaign Command Objectives</h2><p role="alert" class="notice">Saved objective metadata is invalid. Your campaign, recruits, supplies and records remain separate. Restore a valid backup or reset only the objective board.</p>'+
    (objectiveReset?'<p>Remove the invalid objective metadata? No campaign progress will be removed.</p>'+button('objective-reset-confirm','Confirm objective reset','','class="primary"')+button('objective-reset-cancel','Cancel'):
      button('objective-reset','Reset objective board'))+'</section>';
  const pins=profile.commandObjectives?.pins??[],byKey=new Map(pins.map(p=>[p.key,p]));
  const goals=pins.map(p=>({p,g:E.commandObjective(profile,p.key)}));
  const categories=Object.entries(E.objectiveCategories);
  const roster=E.roster(profile),recruit=roster.find(r=>r.id===objectiveRecruit)??roster[0];
  const recruitFilter=['recruits','equipment'].includes(objectiveCategory);
  const keys=E.objectiveKeys(profile,objectiveCategory,recruitFilter?recruit?.id:undefined).filter(k=>!byKey.has(k));
  const catalog=keys.map(k=>E.commandObjective(profile,k)).filter(g=>objectiveFilter==='all'||(objectiveFilter==='unfinished'?!g.complete:g.status===objectiveFilter));
  const pages=Math.max(1,Math.ceil(catalog.length/8));objectivePage=Math.min(objectivePage,pages-1);
  return '<section class="panel objectives-header"><h2>Campaign Command Objectives</h2><p>Choose your own priorities. Progress and requirements update from the current campaign save. Objectives do not grant rewards, reserve currency or deploy the squad.</p>'+
    '<div class="performance-metrics"><div><small>Tracked</small><strong>'+pins.length+' / '+E.objectiveLimit+'</strong></div><div><small>Completed</small><strong>'+goals.filter(x=>x.g.complete).length+'</strong></div><div><small>Ready to pursue</small><strong>'+goals.filter(x=>x.g.status==='ready').length+'</strong></div><div><small>Requirements outstanding</small><strong>'+goals.filter(x=>x.g.status==='blocked').length+'</strong></div></div>'+
    '<p class="muted">Short- and long-term are planning priorities, not deadlines. Supply readiness and current resources can change as you play. Existing legacy difficulty credit is used as recorded by the campaign.</p></section>'+
    ['short','long'].map(priority=>'<section class="panel objective-lane"><h3>'+(priority==='short'?'Short-term':'Long-term')+' objectives</h3><div class="objective-grid">'+
      (goals.filter(x=>x.p.priority===priority).map(({p,g})=>objectiveCard(g,p)).join('')||'<p class="muted">No objectives tracked in this group.</p>')+'</div></section>').join('')+
    '<section class="panel objective-library"><h3>Find an objective</h3><div class="row objective-filters"><label>Category '+select('objective-category',categories.map(([id,label])=>option(id,label,objectiveCategory)).join(''),'Objective category')+'</label>'+
    (recruitFilter?'<label>Recruit '+select('objective-recruit',roster.map(r=>option(r.id,journalEscape(r.name),recruit?.id)).join(''),'Objective recruit')+'</label>':'')+
    '<label>Status '+select('objective-filter',[['unfinished','Unfinished'],['all','All'],['ready','Ready to pursue'],['blocked','Requirements outstanding'],['complete','Completed']].map(([id,label])=>option(id,label,objectiveFilter)).join(''),'Objective status')+'</label></div>'+
    '<p class="muted">'+catalog.length+' untracked objectives'+(pins.length===E.objectiveLimit?' · Board full. Remove an objective to add another.':'')+'</p><div class="objective-grid">'+
    (catalog.slice(objectivePage*8,objectivePage*8+8).map(g=>objectiveCard(g,null)).join('')||'<p>No matching untracked objectives.</p>')+'</div>'+
    (pages>1?'<nav class="row objective-pagination" aria-label="Objective catalog pages">'+button('objective-page','Previous','prev',objectivePage===0?'disabled':'')+
      '<span>Page '+(objectivePage+1)+' of '+pages+'</span>'+button('objective-page','Next','next',objectivePage===pages-1?'disabled':'')+'</nav>':'')+'</section>';
}
function openObjective(goal){
  const destination=goal.target;hubNotice='';objectiveReset=false;
  // Navigation never buys gear, allocates supplies, or launches a deployment.
  menu=destination.menu;labPending=null;workshopPending=null;pendingBackup=null;importRequest++;presetPreview='';squadReturn='';swapRecruit='';epiloguePage=null;
  if(menu==='campaign'&&destination.id&&E.episodeUnlocked(profile,destination.id)){
    episode=destination.id;missionDifficulty=destination.difficulty??'agent';reconEnemy='';rememberBriefing();
  }else if(menu==='operations'){
    fieldDifficulty='all';revealObjectiveOperation=destination.id??'';
  }else if(menu==='squad'){
    squadView='all';squadSpirit='';squadWeapon='';revealLoadout=destination.id??'';
  }else if(menu==='yard'){
    yardChoice='';yardConversation='';yardArrival=true;
  }
}
function objectiveAction(action,value){
  if(action==='objective-reset'&&!E.validCommandObjectives(profile)){objectiveReset=true;return;}
  if(action==='objective-reset-cancel'){objectiveReset=false;return;}
  if(action==='objective-reset-confirm'&&objectiveReset&&!E.validCommandObjectives(profile)){
    const candidate={...profile};delete candidate.commandObjectives;
    hubNotice=commitProfileCandidate(candidate)?'Objective board reset. Campaign progression unchanged.':'Could not save. Objective metadata was not changed.';
    objectiveReset=false;return;
  }
  if(!E.validCommandObjectives(profile))return;
  if(action==='objective-page'&&['prev','next'].includes(value)){objectivePage=Math.max(0,objectivePage+(value==='next'?1:-1));return;}
  const goal=E.commandObjective(profile,value);if(!goal)return;
  if(action==='objective-open'){openObjective(goal);return;}
  const pin=profile.commandObjectives?.pins.find(p=>p.key===value);
  const priority=action==='objective-short'?'short':action==='objective-long'?'long':action==='objective-remove'&&pin?null:
    action==='objective-priority'&&pin?(pin.priority==='short'?'long':'short'):undefined;
  if(priority===undefined)return;
  const candidate=E.editCommandObjective(profile,value,priority);
  if(!candidate){hubNotice='Objective board is full or this objective is unavailable.';return;}
  if(candidate===profile)return;
  objectiveFocus=value;
  hubNotice=commitProfileCandidate(candidate)?(priority===null?'Objective removed.':'Objective saved to '+(priority==='short'?'short-term':'long-term')+' priorities.'):'Could not save. Objective board was not changed.';
}

const hubMenus = { home: 'Home', objectives: 'Objectives', campaign: 'Campaign', squad: 'Squad', logistics: 'Logistics', equipment: 'Equipment', lab: 'Loadout Lab', quests: 'Side quests', operations: 'Field Operations', mastery: 'Mastery &amp; rewards', 'field-tours': 'Field Tours', gauntlets: 'Gauntlets', expeditions: 'Expeditions', camp: 'Base Camp', rooms: 'Rooms',
  summons: 'Summons', supplies: 'Supply shop', cosmetics: 'Armory', saves: 'Save backup', training: 'Training Grounds', academy: 'Tactical Academy', workshop: 'Challenge Workshop', challenges: 'Challenge Operations', journal: 'Journal', career: 'Service Records', archive: 'Archive', replay: 'Battle Replay' };

// Six everyday destinations stay visible. Existing tools remain in a single
// navigation landmark, grouped in native keyboard-operable disclosures.
const hubPrimary = ['home', 'campaign', 'squad', 'academy', 'cosmetics', 'saves'];
const hubGroups = [
  { key: 'missions', label: 'Missions &amp; objectives', ids: ['objectives','quests','operations','mastery','field-tours','gauntlets','challenges'] },
  { key: 'preparation', label: 'Equipment &amp; training', ids: ['logistics','equipment','lab','supplies','training','workshop'] },
  { key: 'base', label: 'Base &amp; recruits', ids: ['camp','rooms','expeditions','summons'] },
  { key: 'records', label: 'Records &amp; replay', ids: ['journal','career','archive','replay'] }
];
function hubGroupKey(destination) {
  const group = hubGroups.find(group => group.ids.includes(destination));
  return group ? 'hub-nav-' + group.key : null;
}
function hubNavigation(open = [], reveal = null) {
  const destination = id => button('menu', hubMenus[id], id, 'aria-pressed="' + (id === menu) + '"');
  const groups = hubGroups.map(group => {
    const key = 'hub-nav-' + group.key;
    const active = group.ids.includes(menu);
    return '<details class="hub-menu-group'+(active?' hub-menu-active':'')+'" data-key="' + key + '"' +
      (open.includes(key)||key===reveal?' open':'') + '><summary>' + group.label +
      (active ? '<span class="hub-current">Current: '+hubMenus[menu]+'</span>' : '') + '</summary>' +
      '<div class="hub-group-actions">' + group.ids.map(destination).join('') + '</div></details>';
  }).join('');
  return '<nav class="hub-navigation" aria-label="Main menu"><div class="row hub-primary">' +
    hubPrimary.map(destination).join('') + '</div><div class="hub-groups">' + groups + '</div></nav>';
}

function audioControls() {
  return '<div class="row" role="group" aria-label="Audio settings">' +
    Object.entries(FieldAudio.settings).map(([channel, level]) => {
      const label = channel === 'effects' ? 'Effects volume' : 'Ambience volume';
      const levels = [[0, 'Off'], [30, 'Low'], [60, 'Medium'], [100, 'High']];
      return '<label>' + label + ' ' + select('audio-' + channel,
        levels.map(([value, name]) => option(value, name, level)).join(''), label) + '</label>';
    }).join('') + '</div>';
}

function backupPreview(candidate) {
  const clears = campaignEpisodes.filter(([id]) => E.episodeClears(candidate, id) > 0).length;
  return clears + '/' + campaignEpisodes.length + ' episodes cleared · ' +
    E.roster(candidate).length + ' recruits · ' + candidate.credits + ' Credits · ' + candidate.styleTokens + ' Style Tokens · ' +
    (candidate.alloy??0)+' Field Alloy · '+E.deepworksEpisodes.filter(id=>E.episodeClears(candidate,id)>0).length+'/3 Deepworks · '+E.glasslineEpisodes.filter(id=>E.episodeClears(candidate,id)>0).length+'/3 Glassline · '+E.honorCount(candidate)+' Mission Honors · '+E.directiveCount(candidate)+' Field Directives'+(candidate.academy?' · '+E.academyCompleted(candidate)+'/'+E.academyOrder.length+' Academy lessons':'');
}

function saveMenu() {
  const help = webEdition ?
    'Guest checkpoints are local to this browser. To bring over a campaign from the download build, export its save there and choose the JSON file here.' :
    'Export your campaign progress before changing browsers or folders.';
  return '<section class="panel"><h2>Save backup</h2><p>' + help + '</p>' +
    '<div class="row">' + button('save-export', 'Export save') +
    '<label>Choose a save backup <input type="file" accept=".json,application/json" data-change="save-file"></label></div>' +
    (pendingBackup ? '<section class="record"><h3>Import preview</h3>' +
      '<p>Current save · ' + backupPreview(profile) + '</p><p>Selected backup · ' + backupPreview(pendingBackup) + '</p>' +
      '<p>Replacing your save overwrites your current campaign progress.' +
      (!cloud?.active && guestSave.unreadable !== null ? ' This also replaces the unreadable original; download it first if you want to retain a copy.' : '') +
      '</p><div class="row">' +
      button('save-confirm', 'Replace current save', '', 'class="primary"') +
      button('save-cancel', 'Cancel import') + '</div></section>' : '') + '</section>';
}

const academyOutcomes={complete:'Lesson complete','time-limit':'Round limit reached','squad-lost':'Squad lost','objective-missed':'Opponents cleared before the lesson objective was met'};
function academyMenu(){
  if(!E.validAcademy(profile))return '<section class="panel"><h2>Tactical Academy</h2><p>Academy records are invalid. Restore a valid backup to resume lessons. Campaign records remain unchanged.</p></section>';
  const data=E.academyData(profile),complete=E.academyCompleted(profile),next=E.academyOrder.find(id=>!data.lessons[id]?.passes);
  const lessonCards=order=>order.map(id=>{
    const lesson=E.academyLessons[id],r=data.lessons[id],unlocked=E.academyUnlocked(profile,id);
    const available=unlocked&&(r?.attempts??0)<E.academyMaxAttempts;
    return '<article class="academy-lesson'+(id===next?' academy-next':'')+'"><div class="row spread"><h3>'+lesson.title+'</h3><span class="tag">'+(r?.passes?'Complete':unlocked?'Available':'Locked')+'</span></div>'+
      '<p>'+lesson.objective+'</p><p class="muted">'+lesson.hint+'</p>'+
      (r?'<p class="academy-record">'+r.passes+'/'+r.attempts+' attempts passed · Best '+(r.bestRounds??'—')+' rounds · Last: '+academyOutcomes[r.last.outcome]+'</p>':'')+
      (!unlocked?'<p class="muted">Pass the preceding lesson to unlock.</p>':'')+
      button('academy-start',r?.passes?'Replay lesson':'Start lesson',id,available?(id===next?'class="primary"':''):'disabled')+'</article>';
  }).join('');
  return '<section class="panel academy-panel"><div class="row spread"><div><h2>Tactical Academy</h2><p>Interactive lessons use a standard four-recruit simulation squad. Complete fundamentals to unlock the Advanced Command curriculum. Training permissions never carry into the campaign.</p></div><span class="academy-progress"><strong>'+complete+' / '+E.academyOrder.length+'</strong> lessons passed</span></div>'+
    '<progress aria-label="Academy lessons completed" max="'+E.academyOrder.length+'" value="'+complete+'"></progress>'+
    '<p class="muted">No campaign rewards, injuries, items, unlocks or Workshop history are affected. Restart or exit any lesson without recording an unfinished attempt.</p>'+
    '<div class="row">'+(next?button('academy-start','Continue Academy',next,(data.lessons[next]?.attempts??0)<E.academyMaxAttempts?'class="primary"':'disabled'):button('menu','Practice in Challenge Workshop','workshop','class="primary"'))+
    button('menu','Open Challenge Workshop','workshop')+button('menu','Training Grounds','training')+'</div></section>'+
    '<section class="academy-tier"><div class="row spread"><h2>Foundations</h2><span class="tag">'+E.academyBasicOrder.filter(id=>data.lessons[id]?.passes).length+' / '+E.academyBasicOrder.length+'</span></div><div class="academy-lessons">'+lessonCards(E.academyBasicOrder)+'</div></section>'+
    '<section class="academy-tier"><div class="row spread"><h2>Advanced Command</h2><span class="tag">'+(data.lessons.commander?.passes?'Command qualified':E.academyAdvancedOrder.filter(id=>data.lessons[id]?.passes).length+' / '+E.academyAdvancedOrder.length)+'</span></div><p class="muted">Temporary Tactical Orders, Reserve Activations and Squad Links. Pass the staged qualification to earn the Academy-only command certificate.</p><div class="academy-lessons">'+lessonCards(E.academyAdvancedOrder)+'</div></section>';
}
function academyControls(){
  return '<div class="row">'+button('academy-retry','Restart lesson')+button('academy-exit','Exit to Academy')+'</div>';
}
function academyChecklist(){
  const info=E.academyStatus(state),lesson=E.academyLessons[info.lesson];
  return '<section class="academy-guide" aria-label="Live lesson objectives"><div class="row spread"><strong>'+lesson.title+'</strong><span>Round '+state.round+'/'+state.workshop.rounds+'</span></div>'+
    (info.stage?'<div class="academy-stage" role="status"><strong>Stage '+info.stage+' / 4 · '+['','Command','Initiative','Coordination','Clearance'][info.stage]+'</strong><progress aria-label="Qualification stage" max="4" value="'+info.stage+'"></progress></div>':'')+'<p>'+lesson.hint+'</p><ul>'+info.checks.map((label,i)=>'<li class="'+(info.met[i]?'academy-met':'academy-pending')+'">'+(info.met[i]?'Met · ':'Pending · ')+label+'</li>').join('')+'</ul></section>';
}
function academyResults(){
  const info=E.academyStatus(state),id=info.lesson,won=state.phase==='victory',next=E.academyOrder[E.academyOrder.indexOf(id)+1];
  return '<section class="panel academy-panel"><h2>'+academyOutcomes[state.academyOutcome]+'</h2><p>'+E.academyLessons[id].title+' · '+(won?(id==='commander'?'Command qualified · Academy certificate earned.':'Objective achieved.'): 'Review the unmet objectives and retry.')+'</p>'+
    academyChecklist()+'<div class="performance-metrics">'+[['Rounds',state.round],['Standing',info.standing+'/4'],['Opponents down',state.workshop.count-info.enemies+'/'+state.workshop.count]].map(([label,value])=>'<div><small>'+label+'</small><strong>'+value+'</strong></div>').join('')+'</div>'+
    (message?'<p class="notice" role="status">'+message+'</p>':'')+
    '<p class="muted">Academy records only. Your campaign stock, recruits and rewards remain unchanged.</p>'+combatOutcome()+
    tacticalPerformance(E.combatReport(state),new Map(state.units.map(u=>[u.id,u.name])))+
    (state.tactical?.used.length?'<section class="record"><h3>Training orders issued</h3><ul>'+state.tactical.used.map(e=>'<li>Round '+e.round+' · '+E.tacticalOrders[e.id].title+'</li>').join('')+'</ul></section>':'')+
    linkHistory(state.links?.used,new Map(state.units.map(u=>[u.id,u.name])))+reserveHistory(state.reserve?.used,new Map(state.units.map(u=>[u.id,u.name])))+
    '<div class="row">'+(won&&next&&E.academyUnlocked(profile,next)?button('academy-next','Next lesson',next,'class="primary"'):'')+
    (won&&(id==='capstone'||id==='commander')?button('academy-workshop','Practice basic capstone in Workshop','','class="primary"'):'')+'</div>'+academyControls()+'</section>';
}

function trainingMenu() {
  const roster = E.roster(profile).filter(unit => !E.expeditionAway(profile, unit.id));
  const recruit = roster.find(unit => unit.id === trainingRecruit) ?? roster[0];
  const branch = recruit.branches.includes(trainingBranch) ? trainingBranch : profile.units[recruit.id].branch;
  return '<section class="panel"><h2>Training Grounds</h2>' +
    '<p>Practice with a recruit’s equipped branch, skills, cosmetics, and carried items. Reset the drill to restore practice supplies.</p>'+button('menu','Open Tactical Academy','academy') +
    '<label>Practice recruit ' + select('training-recruit', roster.map(unit =>
      option(unit.id, unit.name, recruit.id)).join(''), 'Practice recruit') + '</label>' +
    '<label>Practice weapon ' + select('training-branch', recruit.branches.map(weapon =>
      option(weapon, weapon, branch)).join(''), 'Practice weapon') +
    '</label><p class="muted">Practice weapon changes apply only in this drill.</p></section><div class="hub-grid">' +
    Object.entries(E.drills).map(([id, drill]) => '<section class="panel"><h3>' + drill.title +
      '</h3><p>' + drill.objective + '</p>' + button('training-start', 'Start ' + drill.title, id) + '</section>').join('') +
    '</div>';
}

const workshopLabels={formation:'Enemy formation',count:'Opponent count',deployment:'Squad deployment',objective:'Objective',
  rounds:'Round limit',supplies:'Supply condition',condition:'Starting health',difficulty:'Difficulty'};
const workshopOutcomes={cleared:'Arena cleared',survived:'Survival achieved','squad-lost':'Squad lost','time-limit':'Time limit reached'};
function workshopDescription(config) {
  return Object.keys(workshopLabels).map(k=>E.workshopChoices[k][config[k]]).join(' · ');
}
function workshopMenu() {
  if(!E.validWorkshop(profile))return '<section class="panel"><h2>Tactical Challenge Workshop</h2><p>Workshop records are invalid. Restore a valid backup to use this desk. Campaign data has not been changed.</p></section>';
  const w=E.workshopData(profile),mission=E.workshopMission(workshopDraft);
  const ready=E.roster(profile).filter(r=>profile.units[r.id].deployed);
  const allowed=ready.length>0&&ready.length<=E.deploymentLimit&&ready.every(r=>!E.expeditionAway(profile,r.id))&&w.total<E.workshopMaxAttempts;
  const controls=Object.entries(workshopLabels).map(([key,label])=>'<label>'+label+' '+select('workshop-'+key,
    Object.entries(E.workshopChoices[key]).map(([value,name])=>option(value,name,String(workshopDraft[key]))).join(''),label)+'</label>').join('');
  const deployment=E.deploymentPositions(profile,mission);
  const slots=E.workshopSlots.map(slot=>{
    const saved=w.presets[slot];
    return '<article class="workshop-slot"><h3>Scenario '+slot+'</h3><p>'+ (saved?workshopDescription(saved):'Empty scenario slot')+'</p><div class="row">'+
      button('workshop-store',saved?'Replace '+slot:'Save to '+slot,slot)+
      (saved?button('workshop-load','Load '+slot,slot)+button('workshop-delete','Delete '+slot,slot):'')+'</div></article>';
  }).join('');
  const pending=workshopPending?'<div class="notice" role="status">'+(workshopPending.action==='workshop-store'?'Replace':'Delete')+
    ' Scenario '+workshopPending.slot+'? '+button('workshop-confirm','Confirm')+button('workshop-cancel','Cancel')+'</div>':'';
  return '<section class="panel workshop-panel"><h2>Tactical Challenge Workshop</h2><p>Build a combat simulation with your current deployed squad. Opponents actively fight; results and presets are separate from story missions. No campaign rewards, unlocks, injuries or supply loss.</p>'+
    '<div class="workshop-options">'+controls+'</div><p class="objective"><strong>Objective</strong> · '+mission.objective+'</p>'+
    '<div class="workshop-preview">'+tacticalTable('Squad starting positions',['Recruit','Branch','Tile'],deployment.map(r=>[r.name,profile.units[r.id].branch,coordinate(r.x,r.y)]))+
    tacticalTable('Simulated opponents',['Opponent','Branch','Base HP','Tile'],mission.enemies.map(e=>[e.name,e.branch,e.hp,coordinate(e.x,e.y)]))+'</div>'+
    '<p class="muted">Uses a fixed cover arena, current equipped branches, levels, gear and support bonuses. Tactical orders, reserve activations and squad links are unavailable. Simulated enemies use classic live AI. Aborted or refreshed simulations are not recorded.</p>'+
    (!allowed?'<p class="notice">Deploy at least one available recruit (maximum four), and remain below the practice record limit.</p>':'')+
    '<div class="row">'+button('workshop-start','Start simulation','',allowed?'class="primary"':'disabled')+button('workshop-default','Reset setup')+button('menu','Review squad','squad')+button('menu','Guided Tactical Academy','academy')+'</div></section>'+
    '<section class="panel"><h3>Scenario presets</h3>'+pending+'<div class="workshop-slots">'+slots+'</div></section>'+
    '<section class="panel"><h3>Practice progression</h3><div class="performance-metrics">'+
    [['Completed simulations',w.total],['Objectives met',w.wins],['Success rate',percent(w.wins,w.total)]].map(([label,value])=>'<div><small>'+label+'</small><strong>'+value+'</strong></div>').join('')+'</div>'+
    '<p class="muted">Latest '+E.workshopLimit+' completed exercises retained. No rewards, campaign archive entries or competitive ranking.</p>'+
    (w.recent.length?tacticalTable('Recent simulations',['Scenario conditions','Outcome','Rounds','Standing','Opponents down','Hit rate','HP dealt','HP lost','Supplies'],
      w.recent.map(r=>[workshopDescription(r.config),workshopOutcomes[r.outcome],r.rounds,r.standing+'/'+r.deployed,r.enemiesDown+'/'+r.config.count,
        percent(r.metrics.hits,r.metrics.strikes),r.metrics.damageDealt,r.metrics.damageTaken,r.suppliesUsed])):'<p>No completed simulations yet.</p>')+'</section>';
}
function workshopControls() {
  return '<div class="row">'+button('workshop-retry','Restart simulation')+button('workshop-exit','Exit simulation')+'</div>';
}
function workshopResults() {
  const config=state.workshop,summary=E.missionSummary(state),won=state.phase==='victory';
  return '<section class="panel"><h2>'+(won?'Practice objective complete':'Practice objective not met')+'</h2><p>'+workshopOutcomes[state.workshopOutcome]+' · '+workshopDescription(config)+'</p>'+
    '<div class="performance-metrics">'+[['Rounds',summary.rounds],['Standing',summary.standing+'/'+summary.deployed],
      ['Opponents down',state.units.filter(u=>u.side==='enemy'&&u.hp<=0).length+'/'+config.count],['Supplies used',summary.suppliesUsed]].map(([label,value])=>'<div><small>'+label+'</small><strong>'+value+'</strong></div>').join('')+'</div>'+
    '<p class="muted">Simulation only. Campaign progression and original supplies are unchanged.</p>'+combatOutcome()+
    tacticalPerformance(E.combatReport(state),new Map(state.units.map(u=>[u.id,u.name])))+
    (message?'<p class="notice" role="status">'+message+'</p>':'')+workshopControls()+'</section>';
}
function commitProfileCandidate(candidate) {
  if(!candidate)return false;
  const original=profile;profile=candidate;
  if(save())return true;
  profile=original;return false;
}
function trainingControls() {
  return '<div class="row">' + button('training-reset', 'Reset drill') +
    button('training-exit', 'Exit practice') + '</div>';
}

function tacticalRecon(mission, source) {
  const missionId = source === 'campaign' ? episode : E.relayChallenge.id;
  const positions = E.deploymentPositions(profile, mission, formations[missionId]);
  const order = E.openingInitiative(profile, mission);
  const enemy = mission.enemies.find(unit => unit.id === reconEnemy) ?? mission.enemies[0];
  const weapon = E.weapons[enemy.branch];
  const symbols = {
    '#': ['■', 'Wall'], C: ['▧', 'Cover'], '~': ['▲', 'Fire hazard'],
    V: ['◇', 'Vault relay'], P: ['ϟ', 'Power junction'], L: ['⇧', 'Freight lift'],
    R: ['◈', 'Evacuation relay'], S: ['?', 'Search site'], X: ['↥', 'Extraction'],
    Q: ['?', mission.cargoKeys ? 'Key terminal' : (mission.deepworks||mission.fieldPack==='recon') ? 'Survey bay' : mission.aftermath === 'command' ? 'Dispatch bay' : 'Maintenance bay'],
    D: ['◆', mission.lockdown ? 'Dispatch terminal' : mission.cargoName ? mission.cargoName + ' terminal' : 'Record terminal'], O: ['▫', 'Dispatch office'], U: ['≋', 'Service stairs'],
    N: ['Ⅰ', mission.tracePanels?.N ?? 'North access panel'], T: ['Ⅱ', mission.tracePanels?.T ?? 'South access panel'], W:['≈','Deep water · Impassable'],
    a: ['Ⅰ', 'North breaker'], b: ['Ⅱ', 'South breaker'],
    A: ['▥', 'North gate (offline)'], B: ['▥', 'South gate (offline)'],
    J: ['◆', 'Control station'], F: ['◆', 'Departure console'], Z: ['◎', 'Control station · occupy at round end']
  };
  if (mission.highGroundTiles) {
    symbols.K = ['▲', 'High ground'];
    symbols.U = ['≋', 'Service stairs'];
  }
  if (mission.commander) Object.assign(symbols, {
    N: ['Ⅰ', 'Upper shield relay'], T: ['Ⅱ', 'Floor shield relay'],
    K: ['▲', 'Observation deck'], C: ['▧', 'Directional cover']
  });
  if (mission.logLockdown) Object.assign(symbols, {
    a: ['Ⅰ', 'Service exit console'], A: ['▥', 'Service gate'], B: ['▤', 'Main floor shutter'],
    T: ['▤', 'Records shutter'], H: ['↥', 'Service extraction'], K: ['▲', 'Observation deck'],
    D: ['◆', 'Authorization log terminal'], C: ['▧', 'Directional cover']
  });
  if (mission.reinforcements) Object.assign(symbols, {
    a: ['Ⅰ', 'Cargo gate console'], A: ['▥', 'Cargo gate'], K: ['▲', 'High ground'], U: ['≋', 'Stairs to catwalk'], C: ['▧', 'Directional cover'],
    E: ['!', 'Reinforcement entry'], S: ['?', 'Crew shelter']
  });
  if (mission.rescueWindow) Object.assign(symbols, {
    W: ['≈', 'Deep water · Impassable'], K: ['▫', 'Control room'],
    P: ['ϟ', 'Lift power console'], S: ['?', 'Maintenance shelter'], X: ['↥', 'Rescue lift']
  });
  if (mission.escort?.caller) {
    symbols.a = ['◆', 'Station console'];
    symbols.A = ['▥', 'Service exit gate (offline)'];
  }
  const mapSymbols = new Set(mission.map.join(''));
  const legend = new Map([['Letters', 'Squad starts'], ['Numbers', 'Enemies']]);
  if(mission.escalation)legend.set('↳','Reserve entry');
  for (const [symbol, [glyph, label]] of Object.entries(symbols)) {
    if (!mapSymbols.has(symbol) || (mission.departure && ['R', 'X'].includes(symbol))) continue;
    legend.set(glyph, legend.has(glyph) ? 'Offline gates' : label);
  }
  const objective = mission.departure ? 'Reach the departure console and open the boarding lane.' : mission.objective;
  const cells = mission.map.flatMap((row, y) => [...row].map((tile, x) => {
    const ally = positions.find(unit => unit.x === x && unit.y === y);
    const opponent = mission.enemies.find(unit => unit.x === x && unit.y === y);
    const marker = mission.departure && ['R', 'X'].includes(tile) ? '.' : tile;
    const entry=mission.escalation&&mission.entries.some(([a,b])=>a===x&&b===y);
    const [glyph, terrain] = entry?['↳','Reserve entry']:(symbols[marker] ?? ['', 'Floor']);
    const location = tile === 'S' && !mission.rescueWindow && !mission.reinforcements ? (y < 3 ? 'North office' : 'South workshop') + ' · ' + terrain : terrain;
    const cover = E.yardTerrain(x, y, missionId)?.cover;
    const label = [ally?.name, opponent?.name, location, cover ? 'Cover faces ' + cover : '', x + ',' + y].filter(Boolean).join(' · ');
    if (opponent) return button('recon-inspect', String(mission.enemies.indexOf(opponent) + 1), opponent.id,
      'class="cell recon-enemy" aria-label="' + label + '" title="' + label +
      '" aria-pressed="' + (opponent === enemy) + '"');
    if (ally) return button('formation-swap', ally.name[0], ally.id,
      'class="cell recon-ally" aria-label="' + label + '" title="' + label +
      '" aria-pressed="' + (ally.id === swapRecruit) + '"' + (positions.length < 2 ? ' disabled' : ''));
    return '<span class="cell' + (tile === '#' ? ' wall' : tile === 'W' ? ' water' : '') + (ally ? ' recon-ally' : '') + (entry?' escalation-entry':'') +
      '" title="' + label + '">' + (ally ? ally.name[0] : glyph) + '</span>';
  })).join('');
  return '<section class="panel"><div class="row spread"><h3>Tactical recon</h3>' +
    button('recon-squad', 'Manage Squad', source) + '</div><p>' + objective + '</p>' +
    '<div class="recon-layout"><div><div class="board recon-board" role="group" aria-label="Starting positions">' + cells +
    '</div><p class="legend">' + [...legend].map(([glyph, label]) => glyph + ' · ' + label).join(' | ') + '</p></div>' +
    '<div><label>Inspect enemy ' + select('recon-enemy', mission.enemies.map((unit, index) =>
      option(unit.id, (index + 1) + ' · ' + unit.name, enemy.id)).join(''), 'Inspect enemy') + '</label>' +
    '<p><strong>' + enemy.name + '</strong> · ' + enemy.branch + '</p>' +
    (E.adaptiveEligible(missionId,missionDifficulty)&&enemy.id!==mission.commander?.id?enemyRoleNote(enemy,2,missionDifficulty):'') +
    enemyAbilityNote(enemy) + '<p>Movement ' + weapon.move +
    ' tiles · Basic attack range ' + weapon.range.join('–') + '</p>' +
    (mission.defense ? '<p class="muted">Can damage the relay from its tile or an adjacent tile.</p>' : '') +
    (enemy.sabotage ? '<p class="muted">Can disable open gates.</p>' : '') + '</div></div>' +
    '<div class="row"><p role="status">' + (positions.some(unit => unit.id === swapRecruit) ?
      'Choose another recruit to swap starting tiles.' : 'Select two squad letters to swap starting tiles.') + '</p>' +
    button('formation-reset', 'Reset formation', '', formations[missionId] || swapRecruit ? '' : 'disabled') +
    '</div><h4>Opening initiative</h4><ol class="opening-order">' +
    order.map(unit => '<li>' + unit.name + ' · ' + unit.speed + ' SPD</li>').join('') + '</ol></section>';
}

function difficultyControl() {
  return '<label>Mission difficulty ' + select('mission-difficulty',
    Object.entries(E.difficulties).map(([id, difficulty]) =>
      option(id, difficulty.label, missionDifficulty)).join(''), 'Mission difficulty') +
    '</label><p class="muted">Agent uses the original troop statistics. '+(menu==='campaign'&&episode!=='rescue'?'New Agent, Veteran and Commander deployments use adaptive enemies; Recruit retains classic AI. ':'This operation retains classic enemy behavior. ')+'Any difficulty advances the campaign.</p>';
}

function reconMission() {
  if (menu === 'campaign') return E.difficultyMission(episode, missionDifficulty);
  if (menu === 'challenges' && E.challengeUnlocked(profile)) return E.difficultyMission(E.relayChallenge.id, missionDifficulty);
  return null;
}

function challengeMenu() {
  const mission = E.difficultyMission(E.relayChallenge.id, missionDifficulty);
  const record = profile.records?.[mission.id];
  const unlocked = E.challengeUnlocked(profile);
  const assigned = E.roster(profile).filter(unit => profile.units[unit.id].deployed);
  const ready = assigned.length > 0 && assigned.length <= E.deploymentLimit &&
    assigned.every(unit => profile.units[unit.id].items.length <= E.capacity(profile, unit.id));
  return '<section class="panel briefing"><h2>Challenge Operations</h2><h3>' + mission.title + '</h3>' +
    '<p>' + mission.briefing + '</p><p>' + mission.objective + '</p>' +
    '<p>' + (profile.cosmeticsOwned.includes('relaycrest') ? 'Relay Crest unlocked in the Armory.' :
      'Bonus reward · Relay Crest weapon effect') + '</p>' +
    (record ? '<h3>Best challenge clear</h3>' + missionMetrics(record, mission) : '') +
    (!unlocked ? '<p>Clear Relay Under Siege in the campaign to unlock this operation.</p>' :
      !ready ? '<p>Assign a valid squad and check carried supplies before deploying.</p>' : '') +
    (unlocked ? difficultyControl() : '') +
    '<div class="row">' + button('challenge-deploy', 'Deploy challenge squad', '', unlocked && ready ? 'class="primary"' : 'disabled') +
    (!unlocked ? button('menu', 'Manage squad', 'squad') : '') + '</div></section>' +
    (unlocked ? tacticalRecon(mission, 'challenges') : '');
}

function commandSaveStatus() {
  if (!cloud?.active) {
    // Errors have a dedicated persistent, actionable status at the top of the game.
    return ['new', 'saved'].includes(guestSave.status) ?
      '<p class="muted" data-command-save role="status">' + guestSaveMessages[guestSave.status] + '</p>' : '';
  }
  return '<p class="muted" data-command-save role="status">' + cloud.status() + '</p>';
}

function rememberBriefing() {
  briefing = { episode, difficulty: missionDifficulty };
  if (!save()) hubNotice = 'Briefing selection is available for this session.';
}

function suspendedMenu() {
  const battle = suspendedBattle.battle;
  const mission = E.battleMission(battle);
  return '<section class="panel"><h2>Suspended battle</h2><p>' + mission.title + (mission.difficulty ? '' : ' · ' + E.difficulties[E.battleDifficulty(battle)].label) +
    ' · Round ' + battle.round + ' · ' + E.active(battle).name + ' active</p>' +
    (battle.fieldTour?'<p class="gauntlet-history">Custom Field Tour · Leg '+(battle.fieldTour.leg+1)+' / '+battle.fieldTour.route.length+'</p>':'')+
    (battle.patrol?'<p class="patrol-inline">Patrol formation · '+E.patrolFormations[battle.patrol].title+'</p>':'')+
    (battle.enemyAI?'<p class="patrol-inline">'+enemyDoctrineLabel(battle.enemyAI,E.battleDifficulty(battle))+'</p>':'')+
    commandSaveStatus() +
    (hubNotice ? '<p role="status" class="notice">' + hubNotice + '</p>' : '') +
    '<div class="row">' + button('resume-battle', 'Resume battle', '', 'class="primary"') +
    (discardSuspend ? button('confirm-discard', 'Abandon suspended battle') +
      button('cancel-discard', 'Keep suspended battle') : button('ask-discard', 'Abandon battle')) +
    '</div>' + (discardSuspend ? '<p>'+(battle.gauntlet?'Abandoning ends the registered tour and preserves earlier leg rewards.':battle.fieldTour?'Abandoning this attempt preserves your saved custom tour and earlier leg rewards.':'Abandoning returns you to your pre-mission campaign save.')+'</p>' : '') + '</section>';
}

function handleSuspendedMenu(action) {
  if (action === 'resume-battle') {
    state = E.copy(suspendedBattle.battle);
    if (Object.hasOwn(E.episodes, state.episode)) episode = state.episode;
    if (!Object.hasOwn(E.operations, state.episode)) missionDifficulty = E.battleDifficulty(state);
    else {fieldDirective=state.directive??'';fieldPatrol=state.patrol??'';}
    resetControls();
    const view = suspendedBattle.view ?? {};
    if (Number.isInteger(view.cameraAngle) && view.cameraAngle >= 0 && view.cameraAngle < Scene.angles.length) {
      cameraAngle = view.cameraAngle;
    }
    if (typeof view.flatView === 'boolean') flatView = view.flatView;
    if (view.cameraView) cameraView = normalizeBattleView(view.cameraView);
    saveCamera();
    mode = view.mode ?? 'move';
    itemIndex = view.itemIndex ?? 0;
    selected = view.selected ?? null;
    inspected = view.inspected ?? null;
    rescueTipsDismissed = view.rescueTipsDismissed === true;
    replayRescueTips = view.replayRescueTips === true;
    discardSuspend = false;
    hubNotice = '';
    wireAnimations(state);
  } else if (action === 'ask-discard') discardSuspend = true;
  else if (action === 'cancel-discard') discardSuspend = false;
  else if (action === 'confirm-discard' && discardSuspend) {
    const checkpoint = suspendedBattle;
    const priorProfile=profile;
    if(checkpoint.battle.gauntlet){profile=E.copy(profile);E.abandonGauntlet(profile);}
    suspendedBattle = null;
    if (save()) {
      discardSuspend = false;
      hubNotice = 'Suspended battle abandoned.';
      if(checkpoint.battle.fieldTour)menu='field-tours';
    } else {
      profile=priorProfile;
      suspendedBattle = checkpoint;
      hubNotice = 'Could not remove the suspended battle from browser storage.';
    }
  }
}

function battleCheckpoint() {
  return { version: 1, battle: E.copy(state),
    view: { cameraAngle, flatView, cameraView, mode, itemIndex, selected, inspected, rescueTipsDismissed, replayRescueTips } };
}

function checkpointActiveBattle() {
  if (state?.phase !== 'battle' || state.practice || state.workshop || state.episode==='workshop') return;
  const checkpoint = battleCheckpoint();
  const data = JSON.stringify(checkpoint);
  if (suspendedBattle && data === savedBattleData) return;
  const original = suspendedBattle;
  suspendedBattle = checkpoint;
  if (save()) savedBattleData = data;
  else {
    suspendedBattle = original;
    message = 'Could not save this activation. Progress is still open in this tab.';
  }
}

function suspendBattle() {
  if(!state||state.workshop||state.episode==='workshop')return;
  const original = suspendedBattle;
  suspendedBattle = battleCheckpoint();
  if (!save()) {
    suspendedBattle = original;
    message = 'Could not suspend. Browser storage is unavailable.';
    return;
  }
  clearTimeout(enemyTimer);
  enemyTimer = null;
  state = null;
  menu = 'home';
  hubNotice = '';
  resetControls();
}

function hub(open = [], reveal = null) {
  if (suspendedBattle) return suspendedMenu();
  const top = '<div class="hub-bar">' + hubNavigation(open, reveal) +
    '<div class="command-wallet row" aria-label="Currency balances"><span class="credit-balance"><strong>' +
    profile.credits + '</strong> Credits</span><span class="style-balance"><strong>' +
    profile.styleTokens + '</strong> Style Tokens</span>' + ((profile.alloy || E.deepworksUnlocked(profile)) ? '<span class="alloy-balance"><strong>'+profile.alloy+'</strong> Field Alloy</span>' : '') + '</div></div>' +
    audioControls() + (hubNotice ? '<p class="notice hub-notice" role="status">' + hubNotice + '</p>' : '');
  if (menu === 'camp') return top + baseCamp();
  if (menu === 'rooms') return top + decorateRooms();
  if (menu === 'yard') return top + aftermathYard();
  if (menu === 'campaign' || menu === 'squad') return top + prepare(menu === 'squad');
  if (menu === 'lab') return top + labMenu();
  if (menu === 'logistics') return top + logisticsMenu();
  if (menu === 'equipment') return top + equipmentMenu();
  if (menu === 'quests') return top + questMenu();
  if (menu === 'operations') return top + operationMenu();
  if (menu === 'mastery') return top + rewardPlannerMenu();
  if (menu === 'gauntlets') return top + gauntletMenu();
  if (menu === 'field-tours') return top + fieldTourMenu();
  if (menu === 'expeditions') return top + expeditionMenu();
  if (menu === 'summons') return top + summonMenu();
  if (menu === 'cosmetics') return top + (squadReturn === 'campaign' ?
    button('menu', 'Return to mission briefing', 'campaign') : '') + cosmeticMenu();
  if (menu === 'archive') return top + archiveMenu();
  if (menu === 'replay') return top + replayMenu();
  if (menu === 'journal') return top + journalMenu();
  if (menu === 'career') return top + careerMenu();
  if (menu === 'objectives') return top + objectivesMenu();
  if (menu === 'challenges') return top + challengeMenu();
  if (menu === 'training') return top + trainingMenu();
  if (menu === 'academy') return top + academyMenu();
  if (menu === 'workshop') return top + workshopMenu();
  if (menu === 'saves') return top + saveMenu();
  if (menu === 'supplies') return top + supplyMenu();
  const yardLink = E.episodeClears(profile, 'annexcommander') ?
    '<section class="panel"><h3>The Annex Aftermath</h3><p>Check in with the freight crew.</p>' +
    button('yard-open', 'Return to the freight yard') + '</section>' : '';
  return top + commandRoom() + yardLink;
}

function baseCamp() {
  const buildings = Object.entries(profile.camp?.facilities ?? {});
  const selected = E.campFacilities[campSelection];
  const plots = Array.from({ length: E.campPlots }, (_, plot) => {
    const [id, building] = buildings.find(([, entry]) => entry.plot === plot) ?? [];
    const facility = E.campFacilities[id];
    const label = facility ? facility.label + ', level ' + building.level : 'Open plot ' + (plot + 1);
    return button('camp-plot', facility ? '<span aria-hidden="true">' + facility.icon + '</span><strong>' +
      facility.label + '</strong><small>Level ' + building.level + '</small>' : '<span aria-hidden="true">＋</span><small>' + label + '</small>',
      plot, 'class="camp-plot' + (id ? ' built' : '') + (id && id === campSelection ? ' selected' : '') +
      '" aria-label="' + label + '"');
  }).join('');
  const facilities = Object.entries(E.campFacilities).map(([id, facility]) => {
    const level = E.campLevel(profile, id);
    const effect = level && {
      clinic: 'Active bonus · +' + 2 * level + ' starting HP.',
      command: 'Active bonus · +' + 8 * level + ' Credits per clear.',
      workshop: level === 2 ? 'Engineering and medical kits available.' : 'Medical kits available.'
    }[id];
    return '<section class="panel"><h3>' + facility.label + '</h3><p>' + facility.detail + '</p>' +
      (effect ? '<p class="gain">' + effect + '</p>' : '') + '<div class="row">' +
      button('camp-select', level ? 'Move facility' : 'Build · ' + facility.cost + ' Credits', id,
        'aria-pressed="' + (campSelection === id) + '"' + (!level && profile.credits < facility.cost ? ' disabled' : '')) +
      (level === 1 ? button('camp-upgrade', 'Upgrade · ' + facility.upgrade + ' Credits', id,
        profile.credits < facility.upgrade ? 'disabled' : '') : level === 2 ? '<small>Maximum level</small>' : '') +
      '</div></section>';
  }).join('');
  const job = profile.camp?.job;
  const workshopLevel = E.campLevel(profile, 'workshop');
  const work = workshopLevel ? '<section class="panel"><h3>Fabrication</h3>' + (job ?
    '<p>' + E.campRecipes[job.recipe].label + ' · ' + (job.remaining ? 'Ready after your next win' : 'Ready for pickup') + '</p>' +
    (!job.remaining ? button('camp-claim', 'Collect supplies', '', 'class="primary"') : '') :
    '<p>Queue one kit, then win a campaign mission or Field Operation to finish it.</p><div class="row">' +
    Object.entries(E.campRecipes).map(([id, recipe]) => button('camp-queue',
      recipe.label + ' · ' + (workshopLevel < recipe.level ? 'Requires Workshop level ' + recipe.level : recipe.stock.join(' + ')),
      id, workshopLevel < recipe.level ? 'disabled' : '')).join('') + '</div>') + '</section>' : '';
  return '<section class="panel camp-plan"><h2>Base Camp</h2><p>' + (selected ?
    'Choose an open plot for the ' + selected.label + '.' : 'Choose a facility to build, or select a building to move it.') +
    '</p><canvas class="estate-preview" aria-hidden="true"></canvas><div class="camp-plots" aria-label="Camp layout">' + plots + '</div><small>Facility benefits apply to campaign missions and Field Operations.</small></section>' +
    '<div class="hub-grid">' + facilities + '</div>' + work +
    '<section class="panel"><h3>Equipment refinement</h3><p>Field Alloy '+profile.alloy+' · '+profile.credits+' Credits · Workshop level '+E.campLevel(profile,'workshop')+'</p><p class="muted">Upgrade the Workshop to level 2, reach recruit level 5 and refine each owned item once for 2 Alloy and 40 Credits. Earn Alloy in Deepworks Trials.</p>'+
    button('menu','Manage equipment','squad')+button('equipment-open','Plan equipment procurement')+'</section>';
}

function decorateRooms() {
  const layout = profile.rooms?.[roomSelection] ?? {};
  const plots = Array.from({ length: E.roomPlots }, (_, plot) => {
    const item = E.roomDecor[layout[plot]];
    return button('room-place', item ? '<span aria-hidden="true">' + item.icon + '</span><small>' +
      item.label + '</small>' : '', plot, 'class="room-plot" aria-label="Tile ' + (plot + 1) + ' · ' +
      (item?.label ?? 'Empty') + '"' + (item ? ' style="--decor-color:' + item.color + '"' : ''));
  }).join('');
  const rooms = Object.entries(E.rooms).map(([id, name]) => button('room-select', name, id,
    'aria-pressed="' + (id === roomSelection) + '"' + (id === roomSelection ? ' class="chosen"' : ''))).join('');
  const palette = Object.entries(E.roomDecor).map(([id, item]) =>
    button('room-decor', item.icon + ' ' + item.label, id,
      'aria-pressed="' + (id === decorSelection) + '"' + (id === decorSelection ? ' class="chosen"' : ''))).join('');
  return '<section class="panel room-editor"><h2>Rooms</h2><div class="row">' + rooms +
    '</div><p>Choose a decoration, then select a tile to place or replace it.</p><canvas class="estate-preview" aria-hidden="true"></canvas><div class="room-plots" aria-label="' +
    E.rooms[roomSelection] + ' layout">' + plots + '</div><div class="row room-palette">' + palette +
    button('room-decor', 'Remove decoration', '', 'aria-pressed="' + (decorSelection === '' ) + '"' +
      (decorSelection === '' ? ' class="chosen"' : '')) + '</div></section>';
}

function manageBase(action, value) {
  let changed = false;
  if (action === 'camp-select' && Object.hasOwn(E.campFacilities, value)) campSelection = value;
  if (action === 'camp-plot') {
    const plot = Number(value);
    const existing = Object.entries(profile.camp?.facilities ?? {}).find(([, item]) => item.plot === plot);
    if (existing) campSelection = existing[0];
    else if (campSelection) {
      changed = E.placeFacility(profile, campSelection, plot);
      if (changed) {
        hubNotice = E.campFacilities[campSelection].label + ' placed.';
        campSelection = '';
      }
    }
  }
  if (action === 'camp-upgrade') {
    changed = E.upgradeFacility(profile, value);
    if (changed) hubNotice = E.campFacilities[value].label + ' upgraded to level 2.';
  }
  if (action === 'camp-queue') {
    changed = E.queueCampJob(profile, value);
    if (changed) hubNotice = 'Fabrication queued.';
  }
  if (action === 'camp-claim') {
    const stock = E.claimCampJob(profile);
    changed = Boolean(stock);
    if (stock) hubNotice = 'Added to shared stock: ' + listItems(stock) + '.';
  }
  if (action === 'room-select' && Object.hasOwn(E.rooms, value)) roomSelection = value;
  if (action === 'room-decor' && (value === '' || Object.hasOwn(E.roomDecor, value))) decorSelection = value;
  if (action === 'room-place') {
    changed = E.decorateRoom(profile, roomSelection, Number(value), decorSelection);
    if (changed) hubNotice = decorSelection ? E.roomDecor[decorSelection].label + ' placed.' : 'Tile cleared.';
  }
  if (changed && !save()) hubNotice += ' Browser storage is unavailable.';
}

const yardWorkers = {
  iri: { name: 'Iri', x: 4, y: 4, from: 2, line: 'Dispatch is taking crews again. The next shift needs to know which lanes might still close.' },
  bren: { name: 'Bren', x: 7, y: 4, from: 9, line: 'The cargo gate is up. Whoever signed those orders left records down here. Field Command could trace them.' }
};

function aftermathYard() {
  const projection = Scene.camera(1);
  const hotspots = Object.entries(yardWorkers).map(([id, worker]) =>
    button('yard-talk', '', id, 'class="unit-hit" style="' + Scene.hitRegion(projection, worker.x, worker.y, true).unit +
      '" aria-label="Talk to ' + worker.name + '" title="Talk to ' + worker.name + '"')).join('');
  const worker = yardWorkers[yardConversation];
  const choice = E.aftermathRoutes[profile.annexAftermath];
  const pending = E.aftermathRoutes[yardChoice];
  return '<section class="panel briefing"><h2>The Annex Aftermath</h2><p>The freight yard is open again. Check in with the crew before deciding what to do with the authorization log.</p>' +
    '<div class="scene" aria-label="Reopened freight yard"><canvas aria-hidden="true"></canvas>' + hotspots + '</div>' +
    '<div class="row yard-actions">' + Object.entries(yardWorkers).map(([id, person]) =>
      button('yard-talk', 'Talk to ' + person.name, id, 'aria-pressed="' + (yardConversation === id) + '"')).join('') +
    '</div>' + (worker ? '<p class="radio" role="status"><strong>' + worker.name + '</strong> · ' + worker.line + '</p>' : '') +
    '</section><section class="panel"><h3>Authorization log</h3>' + (choice ?
      '<p>' + choice.label + ' · ' + (E.episodeClears(profile, choice.episode) ? 'Operation cleared.' : 'Operation unlocked.') + '</p>' +
      button('yard-operation', 'Briefing · ' + E.episodes[choice.episode].title, choice.episode, 'class="primary"') :
      '<div class="hub-grid">' + Object.entries(E.aftermathRoutes).map(([id, option]) =>
        '<div><p>' + option.detail + '</p>' + button('yard-choice', option.label, id, 'aria-pressed="' +
          (yardChoice === id) + '"') + '</div>').join('') + '</div>' +
      (pending ? '<p role="status">Confirm “' + pending.label + '” to unlock ' + E.episodes[pending.episode].title +
        '. This choice is permanent for this campaign.</p>' + button('yard-confirm', 'Confirm decision', '', 'class="primary"') : '')) + '</section>';
}

function paintAftermath(canvas) {
  const workers = Object.entries(yardWorkers).map(([id, data]) => ({
    ...data, id, side: 'ally', civilian: true, branch: 'Unarmed', status: {}
  }));
  const tiles = E.episodes.freightyard.map.flatMap((row, y) => [...row].map((symbol, x) => {
    const terrain = E.yardTerrain(x, y, 'freightyard');
    return { x, y, wall: symbol === '#', stairs: terrain.stairs, elevation: terrain.high ? 0.25 : 0,
      coverFacing: terrain.cover, gate: symbol === 'A', gateState: 'open', breaker: symbol === 'a',
      actor: workers.find(person => person.x === x && person.y === y) };
  }));
  const starts = workers.map(worker => ({ ...worker, x: worker.from }));
  return Scene.paint(canvas, 1, tiles, starts, [], new Map(), yardArrival && !reducedMotion(), false, false,
    { site: 'freightyard', restored: true }, 1, { pace: 2 });
}

function nextCampaignOperation() {
  const episode = campaignEpisodes.find(([id]) => E.episodeUnlocked(profile, id) && !E.episodeClears(profile, id))?.[0];
  const aftermath = E.aftermathRoutes[profile.annexAftermath]?.episode;
  return episode ?? (aftermath && !E.episodeClears(profile, aftermath) ? aftermath : undefined);
}

function commandSquad() {
  return E.roster(profile).filter(unit => profile.units[unit.id].deployed).map(unit => ({
    ...unit, branch: profile.units[unit.id].branch, cosmetics: profile.units[unit.id].cosmetics
  }));
}

function recoveryPanel(inCampaign = false) {
  const unlocked = E.recoveryUnlocked(profile);
  const cleared = E.recoveryEpisodes.filter(id => E.episodeClears(profile, id) > 0).length;
  const next = E.recoveryEpisodes.find(id => E.episodeUnlocked(profile, id) && !E.episodeClears(profile, id));
  return '<section class="panel recovery-panel"><div class="row spread"><h3>Recovery Circuit</h3>' +
    '<span class="muted">Field Command simulations · Optional campaign</span></div>' +
    '<p>' + (unlocked ? cleared === E.recoveryEpisodes.length ?
      'Circuit complete. Replay any exercise on a higher difficulty.' :
      'Recover supplies, evacuate stranded workers, and defend the emergency uplink.' :
      'Complete either Annex Aftermath route to unlock the optional campaign.') + '</p>' +
    '<div class="operation-progress"><progress value="' + cleared + '" max="' + E.recoveryEpisodes.length +
    '" aria-label="Recovery Circuit progress"></progress><span>' + cleared + ' / ' + E.recoveryEpisodes.length + ' missions cleared</span></div>' +
    (!inCampaign && unlocked ? '<div class="row">' + button('recovery-open', next ? 'Continue Recovery Circuit' : 'Replay Recovery Circuit',
      next ?? E.recoveryEpisodes[0], 'class="primary"') + '</div>' : '') +
    (inCampaign ? '<nav class="recovery-nav" aria-label="Recovery Circuit missions">' +
      E.recoveryEpisodes.map(id => {
        const available = E.episodeUnlocked(profile, id);
        const entry = E.episodes[id];
        const detail = E.episodeClears(profile, id) ? 'Cleared · Replay available' : available ? 'Ready to deploy' :
          entry.requires ? 'Clear ' + E.episodes[entry.requires].title : 'Complete Annex Aftermath';
        return button('episode', '<strong>' + entry.title + '</strong><span>' + detail + '</span>', id,
          'aria-pressed="' + (episode === id) + '"' + (episode === id ? ' class="chosen"' : '') + (!available ? ' disabled' : ''));
      }).join('') + '</nav>' : '') + '</section>';
}

function deepworksPanel(inCampaign = false) {
  const unlocked=E.deepworksUnlocked(profile);
  const cleared=E.deepworksEpisodes.filter(id=>E.episodeClears(profile,id)>0).length;
  const next=E.deepworksEpisodes.find(id=>E.episodeUnlocked(profile,id)&&!E.episodeClears(profile,id));
  return '<section class="panel deepworks-panel"><div class="row spread"><h3>Deepworks Trials</h3><span class="tag">Optional campaign</span></div>' +
    '<p>'+(unlocked ? cleared===E.deepworksEpisodes.length ? 'Trials complete. Replay higher difficulties to recover additional Field Alloy.' :
      'Survey three bays, restore the transfer circuit from both panels, and face the Iron Sentinel.' :
      'Complete all three Recovery Circuit missions to unlock the Deepworks Trials.')+'</p>' +
    '<div class="operation-progress"><progress value="'+cleared+'" max="'+E.deepworksEpisodes.length+'" aria-label="Deepworks Trials progress"></progress><span>'+cleared+' / '+E.deepworksEpisodes.length+' missions cleared</span></div>' +
    '<p class="muted">Field Alloy '+profile.alloy+' · First clears grant 3; repeats grant 1. Veteran/Commander grants +1. Refine owned equipment at the Workshop.</p>' +
    (!inCampaign&&unlocked?button('deepworks-open',next?'Continue Deepworks Trials':'Replay Deepworks Trials',next??E.deepworksEpisodes[0],'class="primary"'):'') +
    (inCampaign?'<nav class="recovery-nav" aria-label="Deepworks Trials missions">'+E.deepworksEpisodes.map(id=>{
      const available=E.episodeUnlocked(profile,id),entry=E.episodes[id];
      const detail=E.episodeClears(profile,id)?'Cleared · Replay available':available?'Ready to deploy':!unlocked?'Finish Recovery Circuit':'Clear '+E.episodes[entry.requires].title;
      return button('episode','<strong>'+entry.title+'</strong><span>'+detail+'</span>',id,'aria-pressed="'+(episode===id)+'"'+(episode===id?' class="chosen"':'')+(!available?' disabled':''));
    }).join('')+'</nav>':'')+'</section>';
}

function glasslinePanel(inCampaign=false) {
  const unlocked=E.glasslineUnlocked(profile),cleared=E.glasslineEpisodes.filter(id=>E.episodeClears(profile,id)>0).length;
  const next=E.glasslineEpisodes.find(id=>E.episodeUnlocked(profile,id)&&!E.episodeClears(profile,id));
  return '<section class="panel glassline-panel"><div class="row spread"><h3>Glassline Circuit</h3><span class="tag">Field Command simulation</span></div>'+
    '<p>'+(unlocked?cleared===3?'Circuit complete. Replay at any difficulty.':'Recover a secured archive, hold separated stations, and withdraw the entire squad.':'Complete all three Deepworks Trials to unlock Glassline Circuit.')+'</p>'+
    '<div class="operation-progress"><progress value="'+cleared+'" max="3" aria-label="Glassline Circuit progress"></progress><span>'+cleared+' / 3 missions cleared</span></div>'+
    '<p class="muted">First clear of Last Aperture · Glassline Fieldcoat (cosmetic only).</p>'+
    (!inCampaign&&unlocked?button('glassline-open',next?'Continue Glassline Circuit':'Replay Glassline Circuit',next??E.glasslineEpisodes[0],'class="primary"'):'')+
    (inCampaign?'<nav class="recovery-nav" aria-label="Glassline Circuit missions">'+E.glasslineEpisodes.map(id=>{
      const available=E.episodeUnlocked(profile,id),entry=E.episodes[id];
      const detail=E.episodeClears(profile,id)?'Cleared · replay available':available?'Ready to deploy':!unlocked?'Complete Deepworks':'Clear '+E.episodes[entry.requires].title;
      return button('episode','<strong>'+entry.title+'</strong><span>'+detail+'</span>',id,'aria-pressed="'+(episode===id)+'"'+(episode===id?' class="chosen"':'')+(!available?' disabled':''));
    }).join('')+'</nav>':'')+'</section>';
}

function escalationPanel(inCampaign=false) {
  const ids=E.escalationEpisodes,unlocked=E.episodeUnlocked(profile,ids[0]);
  const cleared=ids.filter(id=>E.episodeClears(profile,id)>0).length;
  const mastery=ids.reduce((n,id)=>n+E.clearedDifficulties(profile,id).length,0);
  const next=ids.find(id=>E.episodeUnlocked(profile,id)&&!E.episodeClears(profile,id))??ids[0];
  return '<section class="panel escalation-panel"><div class="row spread"><h3>Reinforcement &amp; Escalation Operations</h3><span class="tag">Field Command simulation</span></div>'+
    '<p>'+(unlocked?'Three escalating missions. Clear every arrival, secure locked terminals and defend the relay.':'Finish the opening rescue to unlock the circuit.')+'</p>'+
    '<div class="operation-progress"><progress value="'+cleared+'" max="3" aria-label="Escalation mission clears"></progress><span>'+cleared+' / 3 missions cleared</span></div>'+
    '<div class="operation-progress"><progress value="'+mastery+'" max="12" aria-label="Escalation difficulty mastery"></progress><span>'+mastery+' / 12 difficulty clears</span></div>'+
    (!inCampaign&&unlocked?button('escalation-open',cleared===3?'Replay escalation operations':'Continue escalation operations',next,'class="primary"'):'')+
    (inCampaign?'<nav class="recovery-nav" aria-label="Escalation missions">'+ids.map(id=>{
      const m=E.episodes[id],available=E.episodeUnlocked(profile,id),diff=E.clearedDifficulties(profile,id);
      return button('episode','<strong>'+m.title+'</strong><span>'+(available?diff.length+' / 4 difficulties cleared':'Locked · Clear '+E.episodes[m.requires].title)+'</span>',id,
        'aria-pressed="'+(episode===id)+'"'+(episode===id?' class="chosen"':'')+(!available?' disabled':''));
    }).join('')+'</nav>':'')+'</section>';
}
function escalationBrief(mission) {
  const plan=E.escalationPlan(mission.id,mission.containment?mission.difficulty:missionDifficulty);if(!plan)return '';
  return '<section class="panel escalation-panel"><h3>Reinforcement forecast</h3><p>Complete all objectives by the end of round '+plan.deadline+'. Arrival locations must be free; blocked entries retry at the next round boundary.</p>'+
    '<div class="escalation-wave-grid">'+plan.waves.map((w,i)=>'<div class="record"><strong>Wave '+(i+1)+' · Round '+w.round+'</strong><p>'+w.units.map(u=>u.branch+' · '+u.hp+' HP').join(' / ')+'</p></div>').join('')+'</div>'+
    '<p class="muted">Entry tiles: '+plan.entries.map(p=>coordinate(p.x,p.y)).join(' · ')+'</p>'+(mission.containment?'<p>Stations: '+mission.controlZones.map(z=>z.name+' · '+coordinate(z.x,z.y)).join(' / ')+' · '+mission.controlRounds[mission.difficulty]+' consecutive round ends after final wave'+(mission.defense?' · Relay '+coordinate(mission.defense.x,mission.defense.y)+' · '+mission.defense.integrity+' integrity':'')+'</p>':'')+'</section>';
}
function escalationBattlePanel(state) {
  const status=E.escalationStatus(state),plan=E.escalationPlan(state.episode,E.battleDifficulty(state));if(!status)return '';
  return '<section class="escalation-battle"><strong>'+(status.complete?(E.missionFor(state.episode).containment?'Final phase · Hold the stations':'Final phase · Secure the field'):'Arrival phase · Prepare for reinforcements')+'</strong>'+
    '<div class="escalation-wave-grid">'+plan.waves.map((w,i)=>{
      const arrived=w.units.filter(u=>state.escalationEvents.some(e=>e.id===u.id)).length;
      return '<span class="'+(arrived===w.units.length?'zone-ready':'zone-wait')+'">Wave '+(i+1)+' · '+arrived+'/'+w.units.length+' arrived · R'+w.round+'</span>';
    }).join('')+'</div><p>'+(status.complete?'All reserves deployed.':status.waiting?'Entry blocked · Reserves retry next round.':'Next arrival round '+status.nextRound+'.')+' Deadline: round '+status.deadline+' · Hostiles active: '+status.remaining+'</p></section>';
}
function stabilizationBrief(m){
  const cfg=m.stabilization;if(!cfg)return '';
  const ordered=cfg.sites.map(z=>'<li>'+z.name+' · '+z.key+(z.requires.length?' · after '+cfg.sites.filter(n=>z.requires.includes(n.key)).map(n=>n.name).join(' and '):'')+
    ' · Plume path '+z.track.join(' → ')+' ↻</li>').join('');
  return '<section class="panel escalation-panel"><h3>Environmental stabilization</h3><p>Plumes cycle through the listed tiles each round. Ending an activation in a plume costs either side 4 HP. Guard halves the damage.</p>'+
    '<ul>'+ordered+'</ul><p>Interact on or beside a source to isolate it and cut damage to 2 HP. Interact again to seal it and stop the plume. A teammate can finish the seal.</p>'+
    '<p>Gun users can isolate from two tiles with clear sight. Vey can seal an open source in one adjacent action.</p>'+
    '<p>Once all sources are sealed, use the purge console at '+cfg.console+' by round '+cfg.deadline[m.difficulty]+'.</p></section>';
}
function stabilizationBattlePanel(state){
  const d=E.stabilizationStatus(state);if(!d)return '';
  const rows=d.sites.map(z=>'<span class="'+(z.stabilized?'zone-ready':'zone-open')+'">'+z.name+' · '+z.key+' · '+
    (z.stabilized?'Sealed':(z.locked?'Locked':z.isolated?'Isolated':'Open')+'<br>Now '+z.current+' · '+z.damage+' HP'+(z.next?' → Next '+z.next:''))+'</span>').join('');
  return '<section class="escalation-battle"><strong>Environmental stabilization · Deadline R'+d.deadline+'</strong>'+
    '<div class="escalation-wave-grid">'+rows+'<span class="'+(d.ready?'zone-ready':'zone-open')+'">Purge console · '+d.console+' · '+(d.ready?'Ready':'Locked')+'</span></div><p>'+
    (d.ready?'Interact with the purge console to finish.':'Isolate, then seal. Gun users can isolate from two tiles. Vey can seal directly. Guard halves plume damage.'+
      (state.directive==='gridcontrol'?' Grid controls leave plumes active.':''))+'</p></section>';
}
function stabilizationHistory(events,id,names){
  const cfg=E.operations[id]?.stabilization;if(!cfg||!Array.isArray(events))return '';
  const labels={isolate:'Isolated',seal:'Sealed',purge:'Purged',remote:'Remote isolation',override:'Technician override'};
  const entries=events.map(e=>'<li>Round '+e.round+' · '+journalEscape(names.get(e.actor)??'Recruit')+' · '+labels[e.kind]+' · '+
    (cfg.sites.find(z=>z.key===e.target)?.name??'Purge console')+'</li>').join('');
  return '<section class="record"><h3>Stabilization history</h3>'+(entries?'<ol>'+entries+'</ol>':'<p>No sources isolated.</p>')+'</section>';
}
// Shared symbols and accessible tile descriptions for live and replay grids.
function stabilizationTile(d,key){
  if(!d)return null;
  const site=d.sites.find(z=>z.key===key),plume=d.sites.find(z=>z.current===key);
  const next=d.sites.find(z=>z.next===key),control=d.console===key;
  if(!site&&!plume&&!next&&!control)return null;
  const mark=site?(site.stabilized?'✓':site.locked?'×':site.isolated?'½':'S'):control?(d.purged?'✓':d.ready?'◆':'◇'):plume?'≋':'·';
  const label=site?site.name+' · '+(site.stabilized?'Sealed':site.locked?'Locked':site.isolated?'Isolated':'Open'):
    control?'Purge console · '+(d.purged?'Purged':d.ready?'Ready':'Locked'):plume?
    plume.name+' · Moving plume · '+plume.damage+' HP at activation end ('+plume.damage/2+' with Guard)':
    next.name+' · Plume next round · '+next.damage+' HP';
  return {mark,label,stabilizationSite:site,stabilizationHazard:Boolean(plume),stabilizationNext:Boolean(next),
    stabilizationDamage:plume?.damage??0,stabilizationControl:control,stabilizationReady:control&&d.ready};
}
function engineeringBrief(m){
  if(!m.engineering)return '';
  const c=m.engineering;
  return '<section class="panel escalation-panel"><h3>Field engineering plan</h3><p>Collect mission materials at '+c.cache+' (+'+c.stock+'). Start with '+c.initial+'. Build at zero integrity for two materials (+3 integrity); repair at 1–2 integrity for one material (+1). Each interaction costs an action. Restore every installation to 3/3, then Interact on or adjacent to the field control '+c.console+'. Complete by round '+c.deadline[m.difficulty]+'.</p><div class="escalation-wave-grid">'+c.sites.map(n=>'<div class="record"><strong>'+n.name+'</strong><p>'+n.key+' · Initial '+n.initial+'/3</p></div>').join('')+'</div><p>At each completed round, a hostile within two grid tiles of a nonzero installation causes one integrity loss to that installation, independent of the number of contacts. This is an abstract game rule. Destroyed installations may be rebuilt. Materials are separate from carried supplies.</p></section>';
}
function engineeringBattlePanel(state){
  const d=E.engineeringStatus(state);if(!d)return '';
  return '<section class="escalation-battle"><strong>Field engineering · Materials '+d.materials+' · Deadline R'+d.deadline+'</strong><div class="escalation-wave-grid">'+d.sites.map(z=>'<span class="'+(z.integrity===3?'zone-ready':'zone-wait')+'">'+z.name+' · '+z.integrity+'/3 · '+z.key+'</span>').join('')+'</div><p>Cache '+(d.cacheCollected?'Collected':d.cache+' (+'+d.stock+')')+' · Field control '+d.console+' · '+(d.commissioned?'Commissioned':d.sites.every(z=>z.integrity===3)?'Ready to commission':'Locked until full integrity')+' · Integrity lost '+d.damage+'</p></section>';
}
function engineeringHistory(events,checks,id,names){
  const m=E.operations[id];if(!m?.engineering||!Array.isArray(events)||!Array.isArray(checks))return '';
  return '<section class="record"><h3>Field engineering history</h3>'+(events.length?'<ol>'+events.map(e=>'<li>Round '+e.round+' · '+(names.get(e.actor)??'Recruit')+' · '+e.kind+' · '+(m.engineering.sites.find(n=>n.key===e.target)?.name??(e.target===m.engineering.cache?'Material cache':'Field control'))+'</li>').join('')+'</ol>':'<p>No engineering actions completed.</p>')+'<p>Completed rounds: '+checks.length+' · Integrity lost: '+checks.reduce((n,c)=>n+c.hits.length,0)+'</p>'+(checks.some(c=>c.hits.length)?'<ul>'+checks.filter(c=>c.hits.length).map(c=>'<li>Round '+c.round+' · '+c.hits.map(h=>m.engineering.sites.find(z=>z.key===h.site)?.name).join(', ')+'</li>').join('')+'</ul>':'')+'</section>';
}
function signalBrief(m){
  if(!m.signal)return '';
  const c=m.signal;
  return '<section class="panel escalation-panel"><h3>Signal interception plan</h3><p>Decode all nodes in any order, recover the archive, then stand on either exit and Interact as the evidence carrier. Each step costs an action. A lost carrier ends the mission.</p><div class="escalation-wave-grid">'+c.nodes.map(n=>'<div class="record"><strong>'+n.name+'</strong><p>'+n.key+'</p></div>').join('')+'</div><p>Archive: '+c.archive.name+' · '+c.archive.key+' · Exits '+c.exits.join(' / ')+'. Deadline R'+c.deadline[m.difficulty]+' · Alert limit '+c.limit[m.difficulty]+'. At each completed round, a hostile within two grid tiles of any living recruit adds one alert, regardless of the number of hostiles. This is an abstract grid rule, not line of sight.</p></section>';
}
function signalBattlePanel(state){
  const d=E.signalStatus(state);if(!d)return '';
  return '<section class="escalation-battle"><strong>Signal interception · Alert '+d.alert+'/'+d.limit+'</strong><div class="escalation-wave-grid">'+d.nodes.map(n=>'<span class="'+(d.decoded.includes(n.key)?'zone-ready':'zone-wait')+'">'+n.name+' · '+(d.decoded.includes(n.key)?'Decoded':n.key)+'</span>').join('')+'</div><p>Evidence: '+(d.lost?'Lost':d.extracted?'Extracted':d.carrier?'Carried by '+state.units.find(u=>u.id===d.carrier)?.name:d.decoded.length===d.nodes.length?'Ready at '+d.archive.key:'Locked')+' · Exits '+d.exits.join(' / ')+' · Deadline R'+d.deadline+'</p></section>';
}
function signalHistory(events,checks,lost,id,names){
  const m=E.operations[id];if(!m?.signal||!Array.isArray(events)||!Array.isArray(checks))return '';
  return '<section class="record"><h3>Signal operation history</h3>'+(events.length?'<ol>'+events.map(e=>'<li>Round '+e.round+' · '+(names.get(e.actor)??'Recruit')+' · '+e.kind+' · '+(m.signal.nodes.find(n=>n.key===e.target)?.name??m.signal.archive.name)+' · '+e.target+'</li>').join('')+'</ol>':'<p>No signal actions completed.</p>')+'<p>Completed rounds: '+checks.length+' · Observed rounds: '+checks.filter(c=>c.witness).map(c=>c.round).join(', ')+' · Alerts '+checks.filter(c=>c.witness).length+(lost?' · Evidence lost':'')+'</p></section>';
}
function medicalBrief(m){
  if(!m.medical)return '';
  const c=m.medical;
  return '<section class="panel escalation-panel"><h3>Casualty evacuation plan</h3><p>Evacuate every casualty by round '+c.deadline[m.difficulty]+'. Interact to stabilize (one mission kit), then carry (one casualty per recruit). Stand on either exit and Interact to evacuate. Every step costs an action. Losing a carrier ends the mission.</p><div class="escalation-wave-grid">'+c.patients.map(p=>'<div class="record"><strong>'+p.name+'</strong><p>'+p.key+'</p></div>').join('')+'</div><p>Mission kits: '+c.initial+' initially, '+c.cache.kits+' at cache '+c.cache.key+'. Separate from carried supplies; the Sealed directive does not block these objective kits. Exits: '+c.exits.join(' · ')+'.</p></section>';
}
function medicalBattlePanel(state){
  const d=E.medicalStatus(state);if(!d)return '';
  return '<section class="escalation-battle"><strong>Casualty evacuation · '+d.evacuated+'/'+d.patients.length+' out</strong><div class="escalation-wave-grid">'+d.patients.map(p=>'<span class="'+(p.status==='evacuated'||p.status==='stable'?'zone-ready':'zone-wait')+'">'+p.name+' · '+(d.lost.includes(p.key)?'lost':p.carrier?'carried by '+state.units.find(u=>u.id===p.carrier)?.name:p.status+' ('+p.key+')')+'</span>').join('')+'</div><p>Mission kits '+d.kits+' · Cache '+(d.cacheCollected?'collected':d.cache.key+' (+'+d.cache.kits+')')+' · Exits '+d.exits.join(' / ')+' · Deadline R'+d.deadline+'</p></section>';
}
function medicalHistory(events,lost,id,names){
  const m=E.operations[id];if(!m?.medical||!Array.isArray(events))return '';
  return '<section class="record"><h3>Casualty recovery history</h3>'+(events.length?'<ol>'+events.map(e=>'<li>Round '+e.round+' · '+(names.get(e.actor)??'Recruit')+' · '+e.kind+' · '+(m.medical.patients.find(p=>p.key===e.patient)?.name??'Mission kit cache')+' · '+e.target+'</li>').join('')+'</ol>':'<p>No recovery actions completed.</p>')+(lost?.length?'<p>Lost: '+lost.map(k=>m.medical.patients.find(p=>p.key===k)?.name).join(' · ')+'</p>':'')+'</section>';
}
function routingBrief(m){
  if(!m.routing)return '';
  return '<section class="panel escalation-panel"><h3>Restoration sequence</h3><p>Complete by round '+m.routing.deadline[m.difficulty]+'. Interact adjacent to each node in sequence; choose only one route at stage 2. The selected lane shifts the native arc hazard. Overlapping arc/directive tiles deal damage once (4 HP, 2 with Guard).</p>'+
    '<div class="escalation-wave-grid">'+m.routing.stages.map((stage,i)=>'<div class="record"><strong>Stage '+(i+1)+'</strong><p>'+stage.map(n=>n.name+' · '+n.key).join(' or ')+'</p></div>').join('')+'</div>'+
    '<p>Initial exposed tiles: '+m.routing.initial.join(' · ')+'<br>'+m.routing.stages[1].map((n,i)=>n.name+' → exposed '+m.routing.branches[i].join(' · ')).join('<br>')+'</p></section>';
}
function routingBattlePanel(state){
  const r=E.routingStatus(state);if(!r)return '';
  return '<section class="escalation-battle"><strong>Restoration network · '+r.stage+'/'+r.total+' stages</strong><div class="escalation-wave-grid">'+r.nodes.map(n=>'<span class="'+(n.status==='online'||n.status==='ready'?'zone-ready':'zone-wait')+'">'+n.stage+' · '+n.name+' ('+n.key+') · '+n.status+'</span>').join('')+
    '</div><p>Native arc tiles: '+(r.hazards.join(' · ')||'None')+' · End activation: 4 HP (2 Guard). Directive controls affect only the optional directive, not native arcs. Deadline R'+r.deadline+'.</p></section>';
}
function routingHistory(events,id,names){
  const m=E.operations[id];if(!m?.routing||!Array.isArray(events))return '';
  return '<section class="record"><h3>Restoration history</h3>'+ (events.length?'<ol>'+events.map((e,i)=>'<li>Round '+e.round+' · '+m.routing.stages[i]?.find(n=>n.key===e.node)?.name+' · '+(names.get(e.actor)??'Recruit')+'</li>').join('')+'</ol>':'<p>No stages completed.</p>')+'</section>';
}
function containmentHistory(checks,id,difficulty,events){
  const m=E.operations[id];if(!m?.containment||!Array.isArray(checks))return '';
  const plan=E.escalationPlan(id,difficulty),names=new Map(E.roster(profile).map(u=>[u.id,u.name]));
  return '<section class="record"><h3>Station hold history</h3>'+(checks.length?'<ul class="order-history">'+checks.map(c=>{
    const ready=plan.waves.every(w=>w.units.every(u=>events?.some(e=>e.id===u.id&&e.round<=c.round)));
    const held=ready&&c.occupants.every(Boolean);
    return '<li>Round '+c.round+' · '+(!ready?'Waves pending':held?'Hold counted':'Hold reset')+' · '+c.occupants.map((u,i)=>m.controlZones[i].name+': '+(u?names.get(u)??u:'Open / contested')).join(' · ')+'</li>';
  }).join('')+'</ul>':'<p>No completed round-end station checks.</p>')+'</section>';
}
function escalationHistory(events,id,difficulty){
  if(!Array.isArray(events))return '';
  const plan=E.escalationPlan(id,difficulty),names=new Map(plan.waves.flatMap(w=>w.units.map(u=>[u.id,u.name])));
  return '<section class="record"><h3>Reinforcement history</h3>'+(events.length?'<ul class="order-history">'+events.map(e=>'<li>Round '+e.round+' · '+names.get(e.id)+' · '+coordinate(e.x,e.y)+'</li>').join('')+'</ul>':'<p>No reserves arrived before the attempt ended.</p>')+'</section>';
}

function commandRoom() {
  const episodes = campaignEpisodes.map(([id]) => id);
  const next = briefing?.episode ?? nextCampaignOperation();
  const mission = E.episodes[next ?? episode];
  const cleared = episodes.filter(id => E.episodeClears(profile, id)).length;
  const squad = commandSquad();
  const recruit = squad.find(unit => unit.id === commandRecruit);
  const available = E.contracts.filter(contract =>
    !profile.contracts[contract.id] && E.episodeClears(profile, contract.episode) > 0);
  const hasPlan = squad.some(unit => profile.supplyPlan?.[unit.id]);
  const shortages = hasPlan ? E.restockSquad(E.copy(profile)).filter(entry => entry.added.length || entry.missing.length).length : 0;
  const unready = squad.filter(({ id }) => !profile.units[id].items.length ||
    profile.units[id].items.length > E.capacity(profile, id)).length;
  const readiness = !squad.length ? 'No recruits deployed.' :
    shortages ? shortages + ' recruits are below their supply targets.' :
    unready ? unready + ' recruits have empty or over-capacity packs.' :
    hasPlan ? 'Deployed recruits meet their supply targets.' : 'Supplies packed. No restock targets saved.';
  const fieldGroups = Object.values(E.operations).filter(operation => operation.difficulty === 'agent');
  const openGroups = fieldGroups.filter(operation => E.operationUnlocked(profile, operation.id));
  const fieldProgress = openGroups.map(operation => E.operationProgress(profile, operation.id));
  const operations = E.operationsUnlocked(profile) ?
    '<section class="panel"><h3>Field Operations</h3><p>' +
    fieldProgress.reduce((sum, progress) => sum + progress.cleared, 0) + ' / ' +
    fieldProgress.reduce((sum, progress) => sum + progress.total, 0) + ' available difficulties cleared · ' +
    fieldProgress.filter(progress => progress.mastered).length + ' / ' + fieldGroups.length + ' operations mastered</p>' +
    '<p class="muted">' + (openGroups.length === fieldGroups.length ? 'All operation families unlocked.' :
      (fieldGroups.length - openGroups.length) + ' more operations unlock through the campaign.') + '</p>' +
    button('menu', 'Open Field Operations', 'operations') + button('menu','Mastery &amp; rewards','mastery') + '</section>' : '';
  const aftermath = E.aftermathRoutes[profile.annexAftermath];
  const decisionPending = !next && E.episodeClears(profile, 'annexcommander') && !aftermath;
  const arcComplete = aftermath && E.episodeClears(profile, aftermath.episode);
  const primary = decisionPending ? '<section class="panel command-mission"><h2>The Annex Aftermath</h2>' +
    '<p>The Annex Commander is defeated. Return to the freight yard to decide how to use the authorization log.</p>' +
    button('yard-open', 'Continue to the freight yard', '', 'class="primary"') + '</section>' :
    '<section class="panel command-mission"><h2>' + (arcComplete && !next ? 'Lower Section arc complete' : mission.title) + '</h2><p>' +
    (arcComplete && !next ? E.episodes[aftermath.episode].title + ' cleared. Replay Episodes or deploy to Field Operations.' :
      mission.location + ' · ' + E.difficulties[missionDifficulty].label) + '</p>' +
    commandSaveStatus() + (!cleared && next==='rescue' && !briefing ?
      '<p class="first-mission-hint">New to Silver City? Start with Lower Section Rescue and review your squad before deploying. Try Tactical Academy to practise without spending campaign supplies.</p>' : '') +
    '<div class="row">' + button('continue-campaign',
      next ? (!cleared && !briefing ? 'Start Campaign' : 'Continue Campaign') : 'Replay Campaign',
      '', 'class="primary"') + (webEdition ? button('menu', 'Import a save', 'saves') : '') + '</div></section>';
  return primary + objectivesHome() + fieldTourHome() + escalationPanel() + (arcComplete ? recoveryPanel() + deepworksPanel() + glasslinePanel() : '') + (cleared ? honorProgressPanel() + directiveProgressPanel() + gauntletProgressPanel() : '') + '<section class="command-home"><div class="command-stage panel">' +
    '<div class="command-title"><h2>Silver City Field Command</h2><p>' + cleared + ' / ' + episodes.length +
    ' episodes cleared</p></div><canvas class="command-canvas' + (recruit ? ' command-portrait' : '') +
    '" role="img" aria-label="' + (recruit ? '3D preview of ' + recruit.name + ' with ' + recruit.branch :
      '3D command room and active squad') + '"></canvas>' +
    '<div class="command-roster"><ul aria-label="Active squad">' + squad.map(unit =>
      '<li>' + button('command-recruit', '<strong>' + unit.name + '</strong><span>' + unit.branch + '</span>',
        unit.id, 'aria-pressed="' + (unit === recruit) + '"') + '</li>').join('') +
    '</ul>' + (!squad.length ? '<p>No recruits assigned.</p>' : '') +
    (recruit ? '<div class="command-inspection"><p><strong>' + recruit.name + '</strong> · ' +
      (E.cosmetics[recruit.cosmetics?.outfit]?.name ?? 'Standard outfit') + ' · ' +
      (E.cosmetics[recruit.cosmetics?.effect]?.name ?? 'Standard effect') + '</p><div class="row">' +
      button('command-turn', 'Rotate left', '-1') + button('command-turn', 'Rotate right', '1') +
      button('command-effect', 'Preview weapon effect') + button('command-armory', 'Customize ' + recruit.name,
        recruit.id, 'class="primary"') + button('command-recruit', 'Show full squad') + '</div></div>' :
      '<div class="row">' + button('menu', 'Manage squad', 'squad') +
      button('menu', 'Open Armory', 'cosmetics') + '</div>') + '</div></div>' +
    '<div class="command-board"><section class="panel"><h3>Squad supplies</h3><p>' + readiness + '</p>' +
    button('menu', 'Review squad supplies', 'squad') + button('logistics-open','Plan resupply') + button('equipment-open','Plan equipment procurement') + '</section>' + operations +
    (profile.expedition ? '<section class="panel"><h3>Expedition</h3><p>' +
      E.expeditions[profile.expedition.route].title + ' · ' + expeditionProgress(profile.expedition.remaining) +
      '</p>' + button('menu', profile.expedition.remaining ? 'View expedition' : 'Collect supplies', 'expeditions') + '</section>' : '') +
    '<section class="panel command-contracts"><h3>Side quests</h3>' +
    (available.length ? '<ul>' + available.map(contract => '<li>' +
      button('quest', contract.title, contract.id) + '<span>' + contract.reward + ' Credits</span></li>').join('') + '</ul>' :
      '<p class="muted">' + (cleared ? 'No unclaimed contracts available.' : 'Clear an episode to unlock its replay contract.') + '</p>') +
    button('menu', 'View all contracts', 'quests') + '</section></div></section>';
}

function returnToCampaignButton() {
  if (!campaignReturn) return '';
  return button('readiness-return', 'Return to ' + E.episodes[campaignReturn.episode].title + ' · ' +
    E.difficulties[campaignReturn.difficulty].label);
}

function expeditionProgress(remaining) {
  return remaining === 0 ? 'Returned · Rewards ready' : remaining + (remaining === 1 ? ' clear remaining' : ' clears remaining');
}

function expeditionHaul(report) {
  return [...report.items, ...(report.credits ? [report.credits + ' Credits'] : [])].join(', ');
}

function expeditionReportDetails(report) {
  const route = E.expeditions[report.route];
  const names = E.roster(profile).filter(unit => report.team.includes(unit.id)).map(unit => unit.name);
  const firstClear = [report.styleTokens ? report.styleTokens + ' Style Tokens' : '', E.cosmetics[report.cosmetic]?.name]
    .filter(Boolean).join(', ');
  return '<p>' + names.join(', ') + '</p><p>' + route.report + '</p><p><strong>Recovered</strong> ' +
    expeditionHaul(report) + '</p>' + (report.discovery ? '<p><strong>Discovered</strong> ' +
    E.expeditions[report.discovery].title + '</p>' : '') + (firstClear ? '<p><strong>First-clear reward</strong> ' +
    firstClear + '</p>' : '');
}

function expeditionMenu() {
  const title = '<section class="panel briefing"><h2>Expeditions</h2>';
  if (!E.expeditionUnlocked(profile)) return title + '<p>Clear Episode 1 to unlock expeditions.</p></section>';
  const roster = E.roster(profile);
  const job = profile.expedition;
  if (job) {
    const route = E.expeditions[job.route];
    if (job.remaining === 0) {
      return title + '<h3>' + route.title + ' · Field report</h3>' +
        '<p>' + expeditionProgress(0) + '</p>' + expeditionReportDetails(E.expeditionReport(profile, job)) +
        button('expedition-claim', 'Claim expedition rewards', '', 'class="primary"') + '</section>';
    }
    return title + '<h3>' + route.title + '</h3><p>' +
      roster.filter(unit => job.team.includes(unit.id)).map(unit => unit.name).join(', ') + '</p><p>' +
      expeditionProgress(job.remaining) +
      '</p><p>Clear campaign missions or Field Operations to advance the expedition.</p></section>';
  }
  const report = profile.lastExpeditionReport;
  const canRedeploy = E.canRedeployExpedition(profile);
  const latest = report ? '<section class="panel"><h3>Last report · ' + E.expeditions[report.route].title + '</h3>' +
    expeditionReportDetails(report) + button('expedition-redeploy', 'Send same team again', '', canRedeploy ? '' : 'disabled') +
    (canRedeploy ? '' : '<p>Move the original team back to reserve to send them again.</p>') + '</section>' : '';
  const reserves = roster.filter(unit => !profile.units[unit.id].deployed);
  const team = expeditionTeam.filter(id => reserves.some(unit => unit.id === id));
  const sideMission = E.episodeUnlocked(profile, 'echoes') ?
    '<section class="panel"><h3>Distress signal · Lower Pump Gallery</h3>' +
    button('expedition-mission', 'Briefing · Echoes Below', 'echoes') + '</section>' : '';
  return title + '<p>Send one or two reserves while you clear campaign missions or Field Operations. A second recruit raises the bonus-find chance from 25% to 50%.</p>' +
    (reserves.length ? '<div class="row" role="group" aria-label="Expedition team">' + reserves.map(unit =>
      button('expedition-select', unit.name, unit.id, 'aria-pressed="' + team.includes(unit.id) + '"' +
        (!team.includes(unit.id) && team.length >= 2 ? ' disabled' : ''))).join('') + '</div>' :
      '<p>No reserves available. Move a deployed recruit to reserve to send them out.</p>') +
    '<div class="row"><p>' + team.length + ' / 2 recruits selected</p>' +
    button('menu', 'Manage squad', 'squad') + '</div></section>' + latest + sideMission + '<div class="hub-grid">' +
    Object.entries(E.expeditions).map(([id, route]) => {
      if (!E.expeditionRouteUnlocked(profile, id)) {
        const leads = E.expeditionLeads(id).map(lead => E.expeditions[lead].title).join(' or ');
        return '<section class="panel"><h3>' + route.title + '</h3><p>Locked. Claim the report from ' +
          leads + ' to discover this route.</p></section>';
      }
      const firstClear = route.cosmetic ? E.cosmetics[route.cosmetic].name : route.styleTokens + ' Style Tokens';
      return '<section class="panel"><h3>' + route.title + '</h3><p>' + route.clears + ' mission clears</p><p>' +
        expeditionHaul(route) + '</p><p>Possible bonus · ' + route.bonus + '</p>' +
        (profile.expeditionClears?.[id] ? '' : '<p>First clear · ' + firstClear +
          (id === 'gallery' ? ' and Echoes Below side mission' : '') + '</p>') +
        button('expedition-send', 'Send expedition', id, team.length ? 'class="primary"' : 'disabled') + '</section>';
    }).join('') + '</div>';
}

function directiveProgressPanel() {
  const count=E.directiveCount(profile), total=Object.keys(E.operations).length*Object.keys(E.fieldDirectives).length;
  return '<section class="panel directive-progress"><div class="row spread"><h3>Field Directives</h3><strong class="directive-total">'+count+' / '+total+' cleared</strong></div>'+
    '<p>Replay cleared Field Operation variants under optional conditions. Each first clear earns '+E.directiveReward+' Style Tokens.</p>'+
    '<progress aria-label="Field Directive progress" value="'+count+'" max="'+total+'"></progress>'+
    '<div class="row">'+button('menu','Open Field Operations','operations','class="secondary"')+'</div></section>';
}
function directiveStatus(candidate,id) {
  const records=E.directivesFor(candidate,id);
  return '<div class="directive-status"><span class="muted">Directive clearances · '+records.length+' / '+Object.keys(E.fieldDirectives).length+'</span>'+
    '<div class="directive-badges">'+Object.entries(E.fieldDirectives).map(([key,d])=>
      '<span class="'+(records.includes(key)?'directive-complete':'directive-pending')+'">'+(records.includes(key)?'✓ ':'')+d.title+'</span>').join('')+'</div></div>';
}
function directiveSelector() {
  return '<section class="panel directive-selector"><div class="row spread"><h3>Field Directives</h3><strong class="directive-total">'+E.directiveCount(profile)+' cleared</strong></div>'+
    '<label>Deployment condition '+select('field-directive',option('','Standard operation',fieldDirective)+Object.entries(E.fieldDirectives).map(([key,d])=>option(key,d.title,fieldDirective)).join(''),'Field Directive')+'</label>'+
    '<p>'+(fieldDirective?E.fieldDirectives[fieldDirective].detail:'Select an optional condition to replay a cleared difficulty variant.')+'</p>'+
    '<p class="muted">First clear per directive and difficulty variant · +'+E.directiveReward+' Style Tokens. No extra repeat bonus; normal operation rewards still apply.</p></section>';
}
function enemyDoctrineLabel(version,difficulty) {
  return version===2?(E.coordinationRules[difficulty]?.label??'Coordinated enemies'):'Adaptive enemies';
}
function enemyRoleNote(enemy,version=1,difficulty='agent') {
  const key=E.enemyRole(enemy),role=E.enemyRoles[key];
  return '<div class="enemy-role-note"><strong>'+role.title+'</strong><p>'+role.detail+'</p>'+
    (version===2?'<p class="muted"><strong>'+enemyDoctrineLabel(version,difficulty)+'</strong> · '+(E.coordinationRules[difficulty]?.detail??'')+' '+E.coordinationRoles[key]+
      ' Behavior is a tendency, not a guaranteed action.</p>':'')+'</div>';
}
function enemyAbilityNote(enemy, liveStatus=false) {
  if(!Object.hasOwn(E.skills,enemy.aiSkill??''))return '';
  const skill=E.skills[enemy.aiSkill],aid=E.isAid(skill);
  const remaining=liveStatus?E.ready(enemy,enemy.aiSkill):0;
  const readiness=liveStatus?(enemy.hp<=0?'Down':enemy.status.stun?'Stunned · unavailable':remaining?'Ready in '+remaining+' activation'+(remaining===1?'':'s'):'Ready (if in reach)'):'Cooldown · '+skill.cd+' subsequent activation'+(skill.cd===1?'':'s');
  return '<div class="enemy-ability-note'+(aid?' support-ability':'')+'"><div class="row spread"><strong>'+enemy.aiSkill+'</strong>'+
    '<span class="ability-kind">'+(aid?'Support':'Attack')+'</span></div><p>'+skill.description+'</p>'+
    '<p class="ability-meta">Range '+skill.range.join('–')+' · '+readiness+'</p></div>';
}
function patrolSelector() {
  return '<section class="panel patrol-selector"><h3>Patrol formations</h3>'+
    '<label>Encounter formation '+select('field-patrol',option('','Original formation',fieldPatrol)+
      Object.entries(E.patrolFormations).map(([id,entry])=>option(id,entry.title,fieldPatrol)).join(''),'Patrol formation')+'</label>'+
    '<p>'+(fieldPatrol?E.patrolFormations[fieldPatrol].detail:'Choose an alternate formation after clearing a difficulty variant.')+'</p>'+
    '<p class="muted">Same enemy identities and base statistics. Specialist Patrol and Support Detail add hostile abilities on cleared Agent, Veteran and Commander variants. Standard replay rewards; no extra bonus. Formations and Field Directives cannot stack. Open Threat roster to review starts and abilities.</p></section>';
}
function gridControlRecon(id) {
  const info=E.gridControlStatus({episode:id,directive:'gridcontrol',round:1,gridControlsUsed:[]});
  return '<details class="grid-control-recon"><summary>Grid control recon · two single-use consoles</summary>'+
    '<p>Pattern A: '+info.active.join(' · ')+'<br>Pattern B: '+info.next.join(' · ')+'</p>'+
    info.controls.map(c=>'<p><strong>'+c.title+' · '+coordinate(c.x,c.y)+'</strong> — '+c.detail+'</p>').join('')+
    '<p class="muted">Stand on or adjacent to a console and use Interact. Only one control per round; no switching while grounded. No instant damage; marked tiles hurt either side at activation end.</p></details>';
}
function gridControlHUD() {
  const info=E.gridControlStatus(state);
  if(!info)return '';
  return '<div class="grid-control-hud"><p class="grid-control-state">'+
    (info.grounded?'Grounded through round '+info.groundedThrough:info.flipped?'Phase switched for this round':'Grid energized')+
    ' · '+info.controls.filter(c=>!c.used).length+'/2 controls remaining</p>'+
    '<p>Current round: '+(info.active.length?info.active.join(' · '):'No marked tiles')+
    '</p><p>Next round: '+(info.next.length?info.next.join(' · '):'No marked tiles')+'</p>'+
    '<div class="grid-control-list">'+info.controls.map(c=>{
      const actor=E.active(state),action=E.interaction(state,c.x,c.y);
      const readiness=c.used?'Spent':info.grounded?'Grounded · wait for grid to reactivate':
        state.gridControlsUsed.some(e=>e.round===state.round)?'Control already used this round':
        actor?.side!=='ally'||actor.civilian?'Awaiting squad activation':state.turn.acted?'Action spent':
        action.kind==='grid-control'?'Available to active recruit':action.message??'Select Interact near console';
      return '<div class="grid-control-readout '+(c.used?'grid-control-spent':'')+'"><strong>'+c.title+' · '+coordinate(c.x,c.y)+'</strong><small>'+
        readiness+
        '</small><small>'+c.detail+'</small></div>';
    }).join('')+'</div></div>';
}
function gridControlHistory(entries,names) {
  if(!Array.isArray(entries))return '';
  return '<section class="record grid-control-report"><h3>Grid control · '+entries.length+'/2 used</h3>'+
    (entries.length?'<ul>'+entries.map(e=>'<li>Round '+e.round+' · '+E.gridControlKinds[e.id].title+' · '+(names.get(e.actor)??'Recruit')+'</li>').join('')+'</ul>':'<p>No consoles used.</p>')+'</section>';
}
function patrolStartMap(mission) {
  const starts=E.deploymentPositions(profile,mission);
  const cells=mission.map.flatMap((row,y)=>[...row].map((tile,x)=>{
    const opponent=mission.enemies.findIndex(u=>u.x===x&&u.y===y);
    const ally=starts.find(u=>u.x===x&&u.y===y);
    const objective={X:'Extraction',D:'Cargo terminal',R:'Relay',Q:'Search bay',S:'Crew shelter',P:'Routing node'}[tile];
    const kind=opponent>=0?'hostile':ally?'friendly':tile==='#'?'wall':tile==='C'?'cover':objective?'objective':'floor';
    const symbol=opponent>=0?String(opponent+1):ally?'S':tile==='#'?'':tile==='C'?'C':objective?(tile==='S'?'H':tile):'';
    return '<span class="patrol-cell '+kind+'" aria-hidden="true">'+symbol+'</span>';
  })).join('');
  return '<div class="patrol-map" aria-hidden="true">'+cells+'</div>'+
    '<p class="muted patrol-legend">Numbered tiles: enemies in roster order · S: squad · C: cover · '+(mission.stabilization?'P: source or purge console':mission.engineering?'P: installation, material cache or field control':mission.signal?'P: signal node or evidence archive, X: extraction':mission.medical?'P: casualty or kit cache, X: extraction':mission.routing?'P: restoration node':mission.logisticsPack==='escort'?'H: crew shelter, X: extraction':mission.logisticsPack==='cargo'?'Q: access key, D: emergency supplies, X: extraction':mission.fieldPack==='recovery'?'Q: key terminal, D: lockbox, X: extraction':mission.fieldPack==='extraction'?'X: locked evacuation exit':mission.fieldPack==='recon'?'Q: survey bay':mission.defense?'R: relay':mission.stationLog?'D: cargo, X: extraction':'Q: search bay')+'</p>';
}
function fieldTourHome(){
  if(!E.operationsUnlocked(profile)&&profile.fieldTour===undefined)return '';
  const t=profile.fieldTour,valid=E.validFieldTour(profile),next=t&&valid?E.fieldTourNext(t):-1;
  return '<section class="panel field-tour"><div class="row spread"><h3>Custom Field Tours</h3><strong>'+
    (t&&valid?(next<0?'Tour completed':(next)+' / '+t.route.length+' cleared'):t?'Review saved route':'Plan your own itinerary')+
    '</strong></div><p>Choose your own sequence of Field Operations. Prepare between deployments, with ordinary mission rewards.</p>'+
    button('menu','Open Field Tours','field-tours','class="secondary"')+'</section>';
}
function fieldTourReadinessPanel(id){
  const r=E.fieldTourReadiness(profile,id);if(!r)return '';
  const m=E.operations[id];
  return '<section class="record tour-readiness"><h3>Next deployment · '+m.title+'</h3><p>'+m.objective+'</p>'+
    '<div class="tour-metrics"><div><small>Squad</small><strong>'+r.team.length+' / '+E.deploymentLimit+'</strong></div>'+
    '<div><small>Carried supplies</small><strong>'+r.carried+' / '+r.slots+'</strong></div>'+
    '<div><small>Healing items</small><strong>'+r.medical+'</strong></div><div><small>Shared stock</small><strong>'+r.stock+'</strong></div></div>'+
    '<p>Minimum '+r.minSquad+' recruits. Current squad and carried supplies apply to this leg only.</p>'+
    (r.blockers.length?'<ul class="tour-blockers">'+r.blockers.map(b=>'<li>'+b+'</li>').join('')+'</ul>':'<p class="gain">Deployment conditions met.</p>')+
    (r.advisories.length?'<ul class="muted">'+r.advisories.map(b=>'<li>'+b+'</li>').join('')+'</ul>':'')+
    '<div class="row">'+button('tour-squad','Manage squad')+button('logistics-open','Plan resupply')+button('menu','Supply shop','supplies')+'</div></section>';
}
function fieldTourMenu(){
  const t=profile.fieldTour,valid=E.validFieldTour(profile);
  const head='<section class="panel briefing field-tour"><h2>Custom Field Tours</h2><p>Build a route of two to four distinct unlocked Field Operation variants. Each leg is a normal deployment with its usual rewards. Clear a leg to advance; a failed or abandoned attempt leaves that leg available. No completion bonus, shared injury rule, or automatic deployment.</p></section>';
  const discard=button('tour-ask',valid?(t&&E.fieldTourNext(t)<0?'Clear completed tour':'Remove saved tour'):'Remove invalid tour metadata');
  const confirm=tourConfirm?'<p class="notice" role="status">Remove the saved itinerary and its local tour summary? Ordinary earned mission rewards, archive and journal remain unchanged.</p><div class="row">'+button('tour-confirm','Confirm removal')+button('tour-cancel','Keep saved tour')+'</div>':discard;
  if(!valid)return head+'<section class="panel field-tour"><h3>Saved tour unavailable</h3><p>The optional itinerary failed validation. Other campaign data is retained. Remove only the invalid tour metadata to plan another route.</p>'+confirm+'</section>';
  if(t){
    const next=E.fieldTourNext(t),complete=next<0,done=complete?t.route.length:next;
    return head+'<section class="panel field-tour"><div class="row spread"><h3>'+(complete?'Tour completed':'Registered tour')+'</h3><strong>'+done+' / '+t.route.length+' cleared</strong></div>'+
      '<progress aria-label="Custom tour progress" value="'+done+'" max="'+t.route.length+'"></progress><ol class="tour-legs">'+t.route.map((id,i)=>{
        const o=E.operations[id],r=t.results[i],l=r.last,kind=l?.won?'cleared':i===next?'current':'waiting';
        return '<li class="tour-leg '+kind+'"><div><strong>'+o.title+'</strong><small>'+ (l?.won?'Cleared':i===next?'Next leg':'Queued')+
          ' · '+r.attempts+' settled attempt'+(r.attempts===1?'':'s')+'</small></div>'+
          (l?'<p>Latest: '+(l.won?'Victory':'Failure')+' · '+l.rounds+' rounds · '+l.standing+'/'+l.deployed+' standing · '+l.suppliesUsed+' supplies used · '+l.credits+' Credits · Journal #'+l.sequence+'</p>':'')+
          (l?button('tour-archive','View mission archive',id,'class="secondary"'):'')+'</li>';
      }).join('')+'</ol>'+
      (complete?'<p class="gain">All planned missions cleared. Normal mission rewards were recorded; there is no extra tour payout.</p>':
        fieldTourReadinessPanel(t.route[next])+'<div class="row">'+button('tour-deploy','Deploy next leg','',(E.fieldTourReadiness(profile,t.route[next])?.ready&&t.results[next].attempts<1000000)?'class="primary"':'disabled')+'</div>')+
      '<div class="row">'+confirm+'</div></section>';
  }
  if(!E.operationsUnlocked(profile))return head+'<section class="panel"><p>Complete Lower Section Rescue to unlock Field Operations.</p>'+button('menu','Open campaign','campaign')+'</section>';
  tourDraft=tourDraft.filter(id=>E.operationUnlocked(profile,id));
  const choices=Object.values(E.operations).filter(o=>E.operationUnlocked(profile,o.id)&&!tourDraft.includes(o.id));
  if(!choices.some(o=>o.id===tourPick))tourPick=choices[0]?.id??'';
  const selection=tourDraft.filter(id=>E.operationUnlocked(profile,id));
  return head+'<section class="panel field-tour"><h3>Plan itinerary</h3><label>Operation / difficulty '+select('tour-pick',choices.map(o=>option(o.id,o.title,tourPick)).join(''),'Unlocked operation and difficulty',choices.length?'':'disabled')+'</label>'+
    '<div class="row">'+button('tour-add','Add to route','',tourPick&&tourDraft.length<E.fieldTourMax?'class="primary"':'disabled')+'</div>'+
    '<ol class="tour-legs">'+selection.map((id,i)=>'<li class="tour-leg"><div><strong>'+E.operations[id].title+'</strong><small>'+E.operations[id].objective+'</small></div><div class="row">'+
      button('tour-up','Move up',id,i>0?'aria-label="Move '+E.operations[id].title+' up"':'disabled')+
      button('tour-down','Move down',id,i<selection.length-1?'aria-label="Move '+E.operations[id].title+' down"':'disabled')+
      button('tour-remove','Remove',id,'aria-label="Remove '+E.operations[id].title+'"')+'</div></li>').join('')+'</ol>'+
    (!selection.length?'<p class="muted">Add the first mission to begin.</p>':'')+
    '<p>'+selection.length+' / '+E.fieldTourMax+' selected · Save at least '+E.fieldTourMin+' distinct variants.</p>'+
    (selection.length?fieldTourReadinessPanel(selection[0]):'')+
    '<div class="row">'+button('tour-register','Save tour','',E.validFieldTourRoute(profile,tourDraft)?'class="primary"':'disabled')+
    button('tour-clear','Clear draft','',tourDraft.length?'':'disabled')+'</div></section>';
}
function fieldTourAction(action,value){
  const t=profile.fieldTour,valid=E.validFieldTour(profile);
  if(action==='tour-squad'){squadReturn='field-tours';menu='squad';return;}
  if(action==='tour-ask'&&t!==undefined){tourConfirm=true;return;}
  if(action==='tour-cancel'){tourConfirm=false;return;}
  if(action==='tour-confirm'&&tourConfirm&&t!==undefined){
    if(commitProfileCandidate(E.removeFieldTour(profile))){tourConfirm=false;tourDraft=[];hubNotice='Tour removed. Earned mission rewards remain.';}
    else hubNotice='Could not save. Tour not removed.';
    return;
  }
  if(!valid)return;
  if(action==='tour-archive'&&t?.route.includes(value)){archiveMission=value;archiveReveal=value;menu='archive';return;}
  if(action==='tour-deploy'&&t){
    state=E.startFieldTourLeg(profile);
    if(state){fieldDirective='';fieldPatrol='';tourConfirm=false;hubNotice='';wireAnimations(state);resetControls();}
    else hubNotice='Next leg is unavailable. Review deployment readiness.';
    return;
  }
  if(t)return;
  if(action==='tour-add'&&tourDraft.length<E.fieldTourMax&&E.operationUnlocked(profile,tourPick)&&!tourDraft.includes(tourPick))tourDraft.push(tourPick);
  if(action==='tour-clear')tourDraft=[];
  if(action==='tour-remove')tourDraft=tourDraft.filter(id=>id!==value);
  const i=tourDraft.indexOf(value),j=i+(action==='tour-up'?-1:1);
  if(['tour-up','tour-down'].includes(action)&&i>=0&&j>=0&&j<tourDraft.length)[tourDraft[i],tourDraft[j]]=[tourDraft[j],tourDraft[i]];
  if(action==='tour-register'){
    if(commitProfileCandidate(E.registerFieldTour(profile,tourDraft))){tourDraft=[];hubNotice='Tour saved. Deploy the first leg when ready.';}
    else hubNotice='Tour not saved. Choose distinct unlocked variants and check browser storage.';
  }
}
function fieldTourResultPanel(){
  if(!state.fieldTour)return '';
  const m=state.fieldTour,labels={completed:'Tour completed · all planned legs cleared.',advanced:'Leg cleared · prepare the next deployment.',retry:'Leg failed · return to the planner to retry.',unrecorded:'Ordinary mission settled, but the tour attempt was not linked to the journal.'};
  return '<section class="record field-tour"><h3>Custom Field Tour · Leg '+(m.leg+1)+' / '+m.route.length+'</h3><p>'+ (labels[state.fieldTourResult]??'Tour progress was not recorded.')+'</p><p>Ordinary mission rewards only.</p></section>';
}

function gauntletProgressPanel() {
  const count=Object.keys(E.gauntlets).filter(id=>E.gauntletRecord(profile,id)).length,run=profile.gauntletRun;
  return '<section class="panel gauntlet-panel"><div class="row spread"><h3>Field Command Gauntlets</h3><strong>'+count+' / 3 tours cleared</strong></div>'+
    '<progress aria-label="Gauntlet tour progress" value="'+count+'" max="3"></progress><p>'+
    (run?E.gauntlets[run.id].title+' · Leg '+(run.legs.length+1)+' / 3 ready for briefing.':'Linked operations. One squad. A shared supply allowance.')+
    '</p>'+button('menu','Open Gauntlets','gauntlets','class="secondary"')+'</section>';
}
function gauntletMenu() {
  const run=profile.gauntletRun,ready=E.gauntletReady(profile),same=run&&E.sameTeam(run.team,E.gauntletTeam(profile));
  const names=Object.fromEntries(E.roster(profile).map(u=>[u.id,u.name]));
  const active=run?'<section class="panel gauntlet-panel gauntlet-active"><div class="row spread"><h3>'+E.gauntlets[run.id].title+'</h3><strong>Leg '+(run.legs.length+1)+' / 3</strong></div>'+
    '<progress aria-label="Current tour progress" value="'+run.legs.length+'" max="3"></progress><p class="gauntlet-budget">'+E.gauntletRemaining(profile)+' shared consumable uses remaining</p>'+
    '<p>Registered squad · '+run.team.map(id=>names[id]).join(' · ')+'</p>'+
    (run.legs.length?'<h4>Injury carryover</h4><ul class="gauntlet-injuries">'+Object.entries(run.legs.at(-1).injuries).map(([id,h])=>'<li>'+names[id]+' · '+h.hp+'/'+h.maxHP+' HP at extraction · '+Math.max(0,h.maxHP-h.hp-E.gauntlets[run.id].recovery)+' HP deficit next deployment</li>').join('')+'</ul>':'<p>First deployment starts at full HP.</p>')+
    '<p>'+(!same?'Restore the four registered recruits to the deployed squad.':!ready?'Check squad supplies and expedition availability.':'Registered squad ready.')+'</p>'+
    '<div class="row">'+button('gauntlet-deploy','Deploy next leg','',same&&ready?'class="primary"':'disabled')+button('gauntlet-squad','Manage squad')+
    (gauntletAbandon?button('gauntlet-abandon','Confirm abandon')+button('gauntlet-cancel','Keep tour'):button('gauntlet-ask','Abandon tour'))+'</div>'+
    (gauntletAbandon?'<p class="notice">Abandoning ends the tour. Prior mission rewards remain; the tour bonus is forfeited.</p>':'')+'</section>':'';
  return '<section class="panel briefing"><h2>Field Command Gauntlets</h2><p>Optional tactical exercises using cleared operations. Register four recruits and keep every recruit standing across three linked deployments. Injuries persist with limited recovery. Consumables share one allowance; tactical orders and innate aid do not spend it.</p>'+
    '<p>Gear, support and stock can be adjusted between legs. Ordinary missions do not change tour progress or carried injuries. Failure or abandonment ends the tour.</p><div class="row">'+button('gauntlet-squad','Manage squad')+button('menu','Field Operations','operations')+'</div></section>'+active+
    '<div class="hub-grid gauntlet-grid">'+Object.entries(E.gauntlets).map(([id,route])=>{
      const record=E.gauntletRecord(profile,id), unlocked=E.gauntletUnlocked(profile,id),current=run?.id===id;
      return '<section class="panel gauntlet-route'+(current?' current-tour':'')+'"><h3>'+route.title+'</h3><p>'+route.budget+' shared uses · '+route.recovery+' HP recovery between legs</p>'+
        '<ol class="gauntlet-legs">'+route.legs.map((leg,i)=>'<li class="'+(current&&i<run.legs.length?'leg-complete':current&&i===run.legs.length?'leg-current':'')+'"><strong>'+E.operations[leg.operation].name+' · '+E.difficulties[E.operations[leg.operation].difficulty].label+'</strong><small>'+(leg.directive?E.fieldDirectives[leg.directive].title:'Standard conditions')+' · '+(current&&i<run.legs.length?'Completed':current&&i===run.legs.length?'Next deployment':profile.records?.[leg.operation]?'Prerequisite cleared':'Clear ordinary variant first')+'</small></li>').join('')+'</ol>'+
        (!unlocked?'<p class="operation-locked">'+(route.requires&&!E.gauntletRecord(profile,route.requires)?'Clear '+E.gauntlets[route.requires].title+' first. ': '')+(route.campaign&&!E.episodeClears(profile,route.campaign)?'Complete Glassline Circuit. ':'')+'Clear all listed ordinary operation variants.</p>':'')+
        (record?'<p class="gain">Clears '+record.clears+' · Best '+record.supplies+' uses / '+record.rounds+' rounds</p>':'<p class="credit-text">First tour clear · '+route.credits+' Credits + '+route.style+' Style Tokens</p>')+
        button('gauntlet-start',current?'Tour active':record?'Register replay':'Register tour',id,!run&&unlocked&&ready?'class="primary"':'disabled')+'</section>';
    }).join('')+'</div><section class="panel"><h3>Circuit Marshal</h3><p>'+ (profile.cosmeticsOwned.includes('gauntletcoat')?'Outfit earned. Equip it in the Armory.':'Complete all three tours to earn the exclusive cosmetic outfit.')+'</p>'+button('menu','Open Armory','cosmetics')+'</section>';
}
function gauntletResultPanel() {
  const result=state.gauntletResult;
  if(!result)return '';
  return '<section class="record gauntlet-panel"><h3>'+E.gauntlets[result.id].title+' · Leg '+(result.leg+1)+' / 3</h3><p>'+
    (result.status==='completed'?'Tour complete · '+(result.credits?'First tour reward +'+result.credits+' Credits and '+result.style+' Style Tokens':'Replay recorded; first-clear bonus already earned')+(result.cosmetic?' · Circuit Marshal outfit earned':''):
      result.status==='advanced'?'Leg cleared · '+E.gauntletRemaining(profile)+' shared uses remain. Injuries carry into the next leg.':'Tour ended · '+(state.phase==='victory'?'A registered recruit fell; ordinary operation rewards retained.':'Operation failed; no tour reward.'))+
    '</p></section>';
}
const rewardFocusLabels={mastery:'Complete mastery',credits:'Credits',supplies:'Supply quantity',levels:'Recruit levels',directives:'First directive clear'};
const rewardStatusLabels={all:'All states',available:'Unlocked',uncleared:'Unlocked, not cleared',cleared:'Cleared',locked:'Locked'};
function rewardItems(items){
  const counts=new Map();for(const item of items)counts.set(item,(counts.get(item)??0)+1);
  return [...counts].map(([item,n])=>journalEscape(item)+' ×'+n).join(' · ');
}
function rewardAmounts(reward){
  return '<strong>'+reward.credits+' Credits</strong> · '+reward.styleTokens+' Style Tokens · +'+reward.levels+
    ' level'+(reward.levels===1?'':'s')+' per participant<p class="muted">'+rewardItems(reward.supplies)+'</p>';
}
function rewardRow(r){
  const status=!r.unlocked?'Campaign locked':!r.directiveReady?'Directive locked':r.cleared?'Cleared · replay':'First clear';
  const showReward=r.next?'<div class="reward-comparison"><div><small>Next successful clear</small>'+rewardAmounts(r.next)+
    '<p class="muted">Base '+r.baseCredits+' · Command Post +'+r.campCredits+(r.firstCredits?' · First clear +'+r.firstCredits:'')+
    (r.masteryCredits?' · Final mastery +'+r.masteryCredits:'')+(r.directiveFirst?' · First directive +'+E.directiveReward+' Style Tokens':'')+
    '</p></div><div><small>Ordinary repeat (after first clear)</small>'+rewardAmounts(r.repeat)+'</div></div>':
    '<p class="muted">No eligible forecast for the selected mode. '+(!r.unlocked?'Unlock this operation first.':'Complete the ordinary difficulty first.')+'</p>';
  return '<article class="panel reward-variant"><div class="row spread"><h3>'+journalEscape(r.name)+' · '+E.difficulties[r.difficulty].label+
    '</h3><span class="tag">'+status+'</span></div><p>'+r.progress.cleared+' / '+r.progress.total+' family clears'+
    (r.masteryNext?' · <strong class="gain">Final mastery clear</strong>':r.progress.mastered?' · Mastered':'')+'</p>'+
    showReward+'<p class="muted">Field directives: '+r.completedDirectives.length+'/'+Object.keys(E.fieldDirectives).length+
    (r.completedDirectives.length?' · '+r.completedDirectives.map(id=>E.fieldDirectives[id].title).join(', '):'')+'</p>'+
    '<p>Minimum squad '+r.minSquad+' · '+r.assigned+' assigned</p>'+
    (r.blockers.length?'<ul class="reward-blockers">'+r.blockers.map(b=>'<li>'+journalEscape(b)+'</li>').join('')+'</ul>':'')+
    (!r.unlocked?'<p>Required: '+r.prerequisites.map(id=>journalEscape(E.episodes[id].title)).join(' · ')+'</p>'+
      (r.nextCampaign?button('reward-prerequisite','Open next campaign briefing',r.id,'class="secondary"'):''):
      button('reward-open',r.directiveReady?'Open exact operation':'Open ordinary operation',r.id,'class="primary"'))+'</article>';
}
function rewardPlannerMenu(){
  const board=E.operationMasteryBoard(profile,rewardFocus,rewardDirective);
  const {counts,families,rows}=board;
  const filtered=rows.filter(r=>(rewardFamily==='all'||r.group===rewardFamily)&&
    (rewardDifficulty==='all'||r.difficulty===rewardDifficulty)&&
    (rewardStatus==='all'||rewardStatus==='available'&&r.unlocked||rewardStatus==='uncleared'&&r.unlocked&&!r.cleared||
     rewardStatus==='cleared'&&r.cleared||rewardStatus==='locked'&&!r.unlocked));
  const pages=Math.max(1,Math.ceil(filtered.length/8));rewardPage=Math.min(rewardPage,pages-1);
  const seen=Object.fromEntries(rows.map(r=>[r.id,r]));
  return '<section class="panel reward-heading"><h2>Field Operations Mastery &amp; Reward Planning</h2>'+
    '<p>Compare rewards from a successful ordinary or directive clear using your current save. Nothing is granted or deployed from this desk.</p>'+
    '<div class="performance-metrics"><div><small>Unlocked variants</small><strong>'+counts.available+' / '+counts.total+
    '</strong></div><div><small>Recorded clears</small><strong>'+counts.cleared+' / '+counts.total+
    '</strong></div><div><small>Families mastered</small><strong>'+counts.mastered+' / '+families.length+
    '</strong></div><div><small>Meets squad &amp; unlock checks</small><strong>'+counts.ready+'</strong></div></div>'+
    '<p class="muted">Gross rewards on victory, not net profit or guaranteed success. Excludes supply use, Gauntlet payouts and unrelated campaign rewards. Patrol replays use ordinary repeat rewards; configure them in Field Operations. Levels apply to deployed participants; no clear reward on failure. Forecasts update with the current save.</p>'+
    '<div class="row">'+button('menu','Field Operations','operations')+button('menu','Command objectives','objectives')+
    button('menu','Manage squad','squad')+button('menu','Logistics','logistics')+'</div></section>'+
    '<section class="panel reward-recommendations"><h3>Suggested next operations</h3><div class="row reward-filters">'+
    '<label>Prioritize '+select('reward-focus',Object.entries(rewardFocusLabels).map(([id,label])=>option(id,label,rewardFocus)).join(''),'Reward priority')+'</label>'+
    '<label>Mode '+select('reward-directive',option('','Ordinary operation',rewardDirective)+Object.entries(E.fieldDirectives).map(([id,d])=>option(id,d.title,rewardDirective)).join(''),'Operation mode')+'</label></div>'+
    (rewardFocus==='directives'&&!rewardDirective?'<p class="muted">Select a Field Directive to prioritize its first-clear Style Token reward.</p>':'')+
    (board.recommendations.length?'<div class="reward-suggestions">'+board.recommendations.map(id=>{
      const r=seen[id];return '<div class="record"><h4>'+journalEscape(r.name)+' · '+E.difficulties[r.difficulty].label+'</h4><p>'+
      (r.masteryNext?'Final mastery clear':!r.cleared?'New difficulty clear':r.directiveFirst?'First directive clear':'Repeat clear')+
      ' · '+r.next.credits+' Credits · '+r.next.styleTokens+' Style Tokens</p>'+button('reward-open','Review operation',id)+'</div>';
    }).join('')+'</div>':'<p>No currently ready operation in this mode. Review campaign, squad and directive requirements below.</p>')+
    '<p class="muted">Suggestions rank eligible variants by selected priority; ties favor final mastery, first clears and lower difficulty. These are not combat-success predictions. Suggestions use all families, regardless of catalog filters.</p></section>'+
    '<section class="panel"><h3>Family mastery</h3><div class="reward-family-grid">'+families.map(f=>
      '<article class="record"><div class="row spread"><h4>'+journalEscape(f.name)+'</h4><span class="tag">'+(!f.unlocked?'Locked':f.progress.mastered?'Mastered':'In progress')+
      '</span></div><div class="operation-progress"><progress max="'+f.progress.total+'" value="'+f.progress.cleared+'" aria-label="'+journalEscape(f.name)+' clear progress"></progress><span>'+
      f.progress.cleared+'/'+f.progress.total+'</span></div>'+
      (f.remainingCredits!==null?'<p>Remaining ordinary first clears: <strong>'+f.remainingCredits+' Credits · '+f.remainingStyleTokens+' Style Tokens</strong></p><p class="muted">Includes family mastery once, at current Command Post level.</p>':
      '<p class="muted">'+(f.progress.mastered?'Mastery bonus already earned.':'Unlock family to forecast remaining first-clear rewards.')+'</p>')+
      button('reward-family', 'Inspect family',f.group)+'</article>').join('')+'</div></section>'+
    '<section class="panel reward-library"><h3 tabindex="-1">Difficulty and reward catalog</h3><div class="row reward-filters">'+
    '<label>Family '+select('reward-family-filter',option('all','All families',rewardFamily)+families.map(f=>option(f.group,journalEscape(f.name),rewardFamily)).join(''),'Operation family')+'</label>'+
    '<label>Difficulty '+select('reward-difficulty',option('all','All difficulties',rewardDifficulty)+Object.entries(E.difficulties).map(([id,d])=>option(id,d.label,rewardDifficulty)).join(''),'Operation difficulty')+'</label>'+
    '<label>Status '+select('reward-status',Object.entries(rewardStatusLabels).map(([id,l])=>option(id,l,rewardStatus)).join(''),'Clear status')+'</label></div>'+
    '<p role="status">'+filtered.length+' matching variants · Page '+(rewardPage+1)+' of '+pages+'</p><div class="reward-variants">'+
    (filtered.slice(rewardPage*8,rewardPage*8+8).map(rewardRow).join('')||'<p>No matching operations.</p>')+'</div>'+
    (pages>1?'<div class="row">'+button('reward-page','Previous','prev',rewardPage===0?'disabled':'')+button('reward-page','Next','next',rewardPage>=pages-1?'disabled':'')+'</div>':'')+'</section>';
}
function rewardPlannerAction(action,value){
  if(menu!=='mastery')return;
  if(action==='reward-page'&&['prev','next'].includes(value)){rewardPage=Math.max(0,rewardPage+(value==='next'?1:-1));return;}
  if(action==='reward-family'&&Object.values(E.operations).some(op=>op.group===value)){
    rewardFamily=value;rewardDifficulty='all';rewardStatus='all';rewardPage=0;rewardCatalogReveal=true;return;
  }
  const row=E.operationRewardForecast(profile,value,rewardDirective);
  if(!row)return;
  if(action==='reward-open'&&row.unlocked){
    fieldDifficulty=row.difficulty;fieldDirective=row.directiveReady?rewardDirective:'';fieldPatrol='';rewardReveal=row.id;
    menu='operations';hubNotice='';return;
  }
  if(action==='reward-prerequisite'&&!row.unlocked&&row.nextCampaign&&E.episodeUnlocked(profile,row.nextCampaign)){
    episode=row.nextCampaign;missionDifficulty='agent';reconEnemy='';menu='campaign';hubNotice='';
  }
}

function operationMenu() {
  const header = '<section class="panel briefing"><h2>Field Operations</h2>';
  if (!E.operationsUnlocked(profile)) return header + '<p>Clear Episode 1 to unlock repeatable operations.</p>'+button('menu','View mastery &amp; unlocks','mastery')+'</section>';
  const assigned = E.roster(profile).filter(unit => profile.units[unit.id].deployed);
  const ready = assigned.length > 0 && assigned.length <= E.deploymentLimit &&
    assigned.every(unit => profile.units[unit.id].items.length <= E.capacity(profile, unit.id));
  const bonus = E.operationFirstClear;
  const groups = Object.values(E.operations).filter(operation => operation.difficulty === 'agent');
  return header + '<p>Earn recruit levels and supplies for the shared stockpile. Through level 7, recruits gain 1 max HP per level and 1 Attack every three levels.</p>' +
    '<p>' + assigned.length + '/' + E.deploymentLimit + ' recruits assigned' +
    (ready ? '.' : ' · Assign a valid squad and check carried supplies.') + '</p>' +
    '<div class="row">' + button('operation-squad', 'Manage squad') + button('menu','Mastery &amp; rewards','mastery','class="primary"') + button('menu','Field Command Gauntlets','gauntlets') + button('menu','Custom Field Tours','field-tours') + returnToCampaignButton() +
    select('field-difficulty', option('all', 'All difficulties', fieldDifficulty) + Object.entries(E.difficulties)
      .map(([id, difficulty]) => option(id, difficulty.label, fieldDifficulty)).join(''), 'Filter Field Operations difficulty') +
    '</div><p class="muted">'+(E.orderCapacity(profile,'field-supply-standard')?'Command Post per deployment: '+E.orderCapacity(profile,'field-supply-standard')+' orders · '+E.reserveCapacity(profile,'field-supply-standard')+' Reserve Activations.':'Build a Command Post to enable tactical orders and Reserve Activations.')+'</p></section>' + directiveSelector() + patrolSelector() + squadSupplyOverview(assigned) + '<div class="hub-grid">' +
    groups.map(base => {
      const unlocked = E.operationUnlocked(profile, base.id);
      const progress = E.operationProgress(profile, base.id);
      const mastery = E.operationMastery;
      return '<section class="panel operation-card" data-objective-operation="'+base.id+'" tabindex="-1"><h3>' + base.name + '</h3><p class="muted">' + base.location + '</p>' +
        (base.logisticsPack?'<p class="muted">Logistics &amp; Escort · '+({escort:'Crew escort',cargo:'Supply recovery',defense:'Infrastructure defense'}[base.logisticsPack])+'</p>':'') +
        (base.stabilization?'<p class="muted">Environmental Stabilization · Moving plumes and source control</p>':base.engineering?'<p class="muted">Field Engineering · Installations, repairs and commissioning</p>':base.signal?'<p class="muted">Signal Interception · Node decoding and evidence extraction</p>':base.medical?'<p class="muted">Emergency Response · Casualty stabilization and evacuation</p>':base.routing?'<p class="muted">Infrastructure Restoration · Ordered routing and native arc hazards</p>':base.containment?'<p class="muted">Containment &amp; Defense · Reinforcement waves and station holds</p>':base.fieldPack?'<p class="muted">Recon &amp; Recovery · '+({recon:'Reconnaissance',recovery:'Cargo recovery',extraction:'Squad extraction'}[base.fieldPack])+'</p>':'') +
        (base.minSquad>1?'<p class="muted">Requires at least '+base.minSquad+' assigned recruits.</p>':'') +
        '<div class="operation-progress"><progress value="' + progress.cleared + '" max="' + progress.total +
        '" aria-label="' + base.name + ' mastery"></progress><span>' + progress.cleared + ' / ' + progress.total +
        ' cleared' + (progress.mastered ? ' · Mastered' : '') + '</span></div>' +
        (progress.mastered ? '<p class="credit-text">All difficulties cleared</p>' :
          '<p class="credit-text">Mastery reward · ' + mastery.credits + ' Credits + ' + mastery.styleTokens + ' Style Tokens</p>') +
        (!unlocked ? '<p class="operation-locked">Locked · Clear ' + E.episodes[base.requires].title + ' in Campaign.</p>' : '') +
        (base.advice ? '<p class="muted">' + base.advice + '</p>' : '') +
        Object.values(E.operations).filter(operation => operation.group === base.group &&
          (fieldDifficulty === 'all' || operation.difficulty === fieldDifficulty)).map(operation => {
          const { levels, credits, supplies } = operation.rewards;
          const label = E.difficulties[operation.difficulty].label;
          const record = profile.records?.[operation.id];
          const directiveReady=!fieldDirective||E.directiveUnlocked(profile,operation.id,fieldDirective);
          const directiveDone=fieldDirective&&E.directivesFor(profile,operation.id).includes(fieldDirective);
          const patrolReady=!fieldPatrol||E.patrolUnlocked(profile,operation.id,fieldPatrol);
          const previewMission=fieldPatrol?E.patrolMission(operation.id,fieldPatrol):fieldDirective?E.directiveMission(operation.id,fieldDirective):operation;
          const adaptive=E.adaptiveEligible(operation.id,operation.difficulty);
          const specialistRestricted=E.specialistEncounter(fieldPatrol)&&!adaptive;
          return '<div class="record" data-reward-operation="'+operation.id+'" tabindex="-1"><h4>' + label + (record ? ' <span class="operation-cleared">Cleared</span>' : '') +
            '</h4><p>' + operation.objective + '</p>' + (operation.containment?escalationBrief(operation):'') + routingBrief(operation) + medicalBrief(operation) + signalBrief(operation) + stabilizationBrief(operation) + engineeringBrief(operation) + missionHonorsPanel(operation.id,true) +
            directiveStatus(profile,operation.id) +
            (fieldDirective?'<p class="directive-inline">'+(!directiveReady?'Locked · Clear this difficulty first.':directiveDone?'Directive cleared · standard replay rewards.':'First directive clear · +'+E.directiveReward+' Style Tokens.')+'</p>':'') +
            (fieldDirective==='gridcontrol'?gridControlRecon(operation.id):'')+
            (fieldPatrol?'<p class="patrol-inline">'+(!patrolReady?(specialistRestricted?'Unavailable · Agent, Veteran or Commander only.':'Locked · Clear this difficulty first.'):E.patrolFormations[fieldPatrol].title+' · Standard replay rewards.')+'</p>':'')+
            '<p class="muted">'+(adaptive?enemyDoctrineLabel(2,operation.difficulty)+' · '+E.coordinationRules[operation.difficulty].detail:'Classic enemies')+'</p>'+
            '<details><summary>Threat roster · ' + previewMission.enemies.length + ' enemies</summary>'+(fieldPatrol?patrolStartMap(previewMission):'')+'<ol>' +
            previewMission.enemies.map(enemy => '<li>' + enemy.name + ' · ' + enemy.branch + ' · ' + enemy.hp + ' HP · Start '+enemy.x+','+enemy.y+
              (adaptive?' · '+E.enemyRoles[E.enemyRole(enemy)].title:'')+enemyAbilityNote(enemy)+'</li>').join('') +
            '</ol></details><p>+' + levels + (levels === 1 ? ' level' : ' levels') + ' per deployed recruit · ' + credits +
            ' Credits</p><p>' + supplies.join(', ') + '</p>' +
            (!record ? '<p class="credit-text">First clear bonus · ' + bonus.credits +
              ' Credits + ' + bonus.supplies.join(', ') + '</p>' : '<p class="muted">Best clear · ' + record.rounds +
                ' rounds · ' + record.standing + '/' + record.deployed + ' standing</p>') +
            button('operation-deploy', 'Deploy · ' + label + (fieldDirective?' · '+E.fieldDirectives[fieldDirective].title:fieldPatrol?' · '+E.patrolFormations[fieldPatrol].title:''), operation.id, unlocked && ready && assigned.length>=(operation.minSquad??1) && directiveReady && patrolReady ? 'class="primary"' : 'disabled') + '</div>';
        }).join('') + '</section>';
    }).join('') + '</div>';
}

function questMenu() {
  return '<h2>Side quests</h2><p>Clear an episode once to unlock its replay contract. Each bonus pays out once.</p>' +
    '<div class="hub-grid">' + E.contracts.map(contract => {
      const done = profile.contracts[contract.id];
      const unlocked = E.episodeClears(profile, contract.episode) > 0;
      return '<section class="panel"><h3>' + contract.title + '</h3><p>' + contract.description +
        '</p><p class="credit-text">' + contract.reward + ' Credits</p>' +
        button('quest', done ? 'Completed' : unlocked ? 'Open mission' : 'Locked', contract.id,
          done || !unlocked ? 'disabled' : '') + '</section>';
    }).join('') + '</div>';
}

function recruitStars(unit) {
  const stars = E.starsOf(unit);
  return '<span class="recruit-stars" aria-label="' + stars + ' stars">' + '★'.repeat(stars) + '</span>';
}

function promotionMeter(loadout) {
  if (!loadout) return '';
  const rank = loadout.promotion ?? 0;
  return '<div class="recruit-promotion"><span>Promotion ' + rank + '/' + E.promotionMax + '</span>' +
    '<progress value="' + rank + '" max="' + E.promotionMax + '" aria-label="Duplicate promotions"></progress></div>';
}

function summonMenu() {
  const recruits = E.bannerRoster(profile).filter(unit => !bannerStar || E.starsOf(unit) === bannerStar)
    .sort((a, b) => E.starsOf(b) - E.starsOf(a) || a.name.localeCompare(b.name));
  const selected = recruits.find(unit => unit.id === bannerPick) ?? recruits[0];
  const loadout = profile.units[selected.id];
  const rates = E.bannerOdds.map((chance, index) => '<span>' + (index + 1) + '★ · ' + chance + '%</span>').join('');
  const filters = option('0', 'All stars', String(bannerStar)) + E.bannerOdds.map((_, index) =>
    option(String(index + 1), (index + 1) + ' stars', String(bannerStar))).join('');
  const roster = recruits.map(unit => option(unit.id, unit.name + ' · ' + E.starsOf(unit) + '★' +
    (profile.units[unit.id] ? ' · Recruited' : ''), selected.id)).join('');
  return '<section class="panel briefing"><h2>Lower Section banner</h2><p>Spend earned Credits to summon one recruit. ' +
    'Recruits within each star tier have equal odds. Vey enters the banner after joining through The Missing Crew.</p>' +
    '<div class="row banner-rates" aria-label="Summon odds">' + rates + '</div>' +
    '<p>Each duplicate gives one promotion. Duplicates after promotion 10 return ' + E.duplicateCredits + ' Credits.</p>' +
    '<details data-key="banner-growth"><summary>How stars and promotions affect stats</summary>' +
    '<p>Each star adds 2 base HP and 1 base Attack. Four-star and five-star recruits also gain 2 and 4 HIT, respectively. ' +
    'Each promotion adds 1 max HP. Promotions 3, 6, and 9 add 1 Attack each. Promotions 5 and 10 add 1 Defense each.</p></details>' +
    button('summon', 'Summon · ' + E.summonPrice + ' Credits', '',
      'class="primary"' + (profile.credits < E.summonPrice ? ' disabled' : '')) + '</section>' +
    '<section class="panel banner-detail"><div class="row">' + select('banner-star', filters, 'Filter by stars') +
    select('banner-recruit', roster, 'Browse recruits') + '</div><div class="banner-recruit">' +
    '<canvas class="summon-figure" data-recruit="' + selected.id +
    '" role="img" aria-label="3D model of ' + selected.name + '"></canvas>' +
    '<div><h3>' + selected.name + ' ' + recruitStars(selected) + '</h3><p>' +
    (selected.bio ?? squadRoles[selected.id]) + '</p><p>' + selected.spirit + ' · ' + selected.branches.join(' / ') +
    '</p><p class="stats">HP ' + E.maxRecruitHP(selected, loadout ?? {}) + ' · ' +
    (loadout ? 'Recruited' : 'Available') + '</p>' + promotionMeter(loadout) +
    '<h4>Skills</h4><ul>' + selected.learning.map(name => '<li><strong>' + name + '</strong> · ' +
      E.skills[name].description + ' · CD ' + E.skills[name].cd + '</li>').join('') + '</ul></div></div></section>';
}

function cosmeticMenu() {
  const roster = E.roster(profile);
  const unit = roster.find(recruit => recruit.id === styleRecruit) ?? roster[0];
  const loadout = profile.units[unit.id];
  const equipped = loadout.cosmetics ?? {};
  const preview = { ...equipped, ...armoryLook };
  const branch = armoryBranch || loadout.branch;
  const detailStatus=globalThis.CINDetail?.status();
  const canSave = Object.values(preview).every(id => !id || profile.cosmeticsOwned.includes(id));
  const presets = ['1', '2'].map(slot => {
    const look = loadout.looks?.[slot];
    return '<div><strong>Look ' + slot + '</strong><p>' + (look ?
      (E.cosmetics[look.outfit]?.name ?? 'Standard outfit') + ' · ' +
      (E.cosmetics[look.effect]?.name ?? 'Standard effect') : 'Empty') + '</p>' +
      button('look-save', 'Save preview', slot, canSave ? '' : 'disabled') +
      button('look-apply', 'Equip look', slot, look ? '' : 'disabled') + '</div>';
  }).join('');
  const selector = select('style-recruit', roster.map(recruit =>
    option(recruit.id, recruit.name, unit.id)).join(''), 'Style recruit');
  const previewSelected = (slot, id) => (armoryLook[slot] ?? equipped[slot]) === id;
  const cards = Object.entries(E.cosmetics).filter(([,item])=>!item.recruit||item.recruit===unit.id).map(([id, item]) => {
    const owned = profile.cosmeticsOwned.includes(id);
    const active = equipped[item.slot] === id;
    const preview = item.slot === 'outfit' ? portrait(unit, id) :
      '<span class="effect-swatch" aria-hidden="true" style="--effect:' + item.colors[0] + '"></span>';
    const action = owned ? button('style-equip', active ? 'Equipped' : 'Equip', id, active ? 'disabled' : '') :
      item.challenge ? '<span class="muted">Earn in Challenge Operations</span>' :
      item.mission ? '<span class="muted">Earn by clearing ' + E.episodes[item.mission].title + '</span>' :
      item.expedition ? '<span class="muted">Earn on the Hidden Freight Spur expedition</span>' :
      item.gauntlets ? '<span class="honor-inline">Complete all three Gauntlets</span>' : item.honors ? '<span class="honor-inline">Earn '+item.honors+' Mission Honors ('+E.honorCount(profile)+' earned)</span>' :
      button('style-unlock', 'Unlock · ' + item.cost + ' Style Tokens', id,
        profile.styleTokens < item.cost ? 'disabled' : '');
    return '<section class="panel cosmetic-card"><div class="recruit-header">' + preview +
      '<div><h3>' + item.name + '</h3><small>' + (item.slot === 'outfit' ? 'Outfit' : 'Weapon effect') +
      (item.recruit?' · Rook only':' · All weapon branches')+'</small></div></div>' +
      '<div class="row">' + button('style-preview', previewSelected(item.slot, id) ? 'Previewing' : 'Try on', id) +
      action + '</div>' +
      (item.price ? '<p class="muted direct-price">Planned direct purchase ' + item.price + '</p>' : '') + '</section>';
  }).join('');
  return '<section class="panel briefing"><div class="row spread"><h2>Armory</h2>' +
    '<div class="credit-balance"><strong>' + profile.styleTokens + '</strong> Style Tokens</div></div>' +
    '<p>Earn Style Tokens through mission clears and side quests. Unlock shared looks once; character-specific looks are marked.</p>' +
    '<section class="collection"><div><h3>Nightwatch Collection</h3><p>Asymmetric field coat and silver shoulder trim. Pair with Violet Flare.</p></div>' +
    button('style-collection', 'Try full look', '', 'class="primary"') +
    button('silhouette-compare', compareSilhouettes ? 'Close silhouette check' : 'Compare silhouettes') + '</section>' +
    (compareSilhouettes ? '<section class="panel"><h3>Silhouette check</h3>' +
      '<p>Both recruits wear Nightwatch and carry a Gun. Compare them at battlefield scale.</p>' +
      '<canvas class="armory-canvas silhouette-canvas" width="940" height="560" aria-label="Two unnamed recruits in Nightwatch carrying the same weapon"></canvas>' +
      button('silhouette-reveal', revealSilhouettes ? 'Hide names' : 'Reveal names') + '</section>' : '') +
    '<div class="armory-layout"><div><canvas class="armory-canvas armory-preview" width="940" height="560" ' +
    'aria-label="3D preview of ' + unit.name + ' with ' + branch + '"></canvas>' +
    '<div class="row armory-framing" role="group" aria-label="Character view">' +
    [['1.6','Full figure'],['2.4','Armor'],['4.2','Portrait']].map(([z,label])=>
      button('armory-frame',label,z,'aria-pressed="'+(armoryZoom===Number(z))+'"')).join('') +
    '</div><div class="row armory-controls">' + button('armory-turn', 'Rotate left', '-1') +
    button('armory-turn', 'Rotate right', '1') +
    button('armory-zoom', 'Zoom out', '-1', armoryZoom <= 0.8 ? 'disabled' : '') +
    button('armory-zoom', 'Zoom in', '1', armoryZoom >= 4.2 ? 'disabled' : '') +
    button('armory-reset-view', 'Reset view') + button('armory-attack', 'Play attack') +
    (Object.hasOwn(Scene.palette, unit.spirit) ? button('armory-spirit', 'Preview ' + unit.spirit) : '') +
    (globalThis.CINRoster?.eligible({...unit,branch,tier:branch===loadout.branch?loadout.tier:1,gear:loadout.gear,cosmetics:{...equipped,...armoryLook}},false,true) ?
      '<div class="row" role="group" aria-label="Rigged animation previews">'+
      button('armory-motion','Walk','walk')+button('armory-motion','Idle','idle')+
      button('armory-motion','Ready','ready')+button('armory-motion','Brace','brace')+button('armory-motion','Focus','focus')+button('armory-motion','Resolve','resolve')+'</div><div class="row" role="group" aria-label="Facial performance previews">'+button('armory-motion','Blink','blink')+button('armory-motion','Cinematic','cinematic')+'</div>' : '') +
    '</div><p class="muted armory-hint">Drag to rotate or use the rotation buttons for a full 360° view. Portrait offers close facial framing; Blink and Cinematic play a short facial performance. ' + (globalThis.CINRosterData?.edition==='web'?'Browser uses tactical meshes by default; load the detail pack for high-detail portraits.':'Desktop includes detailed portraits; the optional detail pack upgrades them.') + '</p></div>' +
    '<div><label>Preview renderer ' + select('scene-detail',option('enhanced','Enhanced',sceneDetail)+option('gpu','WebGL2 (experimental)',sceneDetail)+option('performance','Performance (battle only)',sceneDetail),'Preview renderer')+'</label><div class="panel"><strong>High-detail roster</strong><p class="muted" role="status" aria-live="polite">'+(detailStatus?.message||'Standard roster active.')+'</p><label>Choose detail pack <input type="file" accept="application/json,.json" data-change="detail-file"></label>'+button('detail-hosted','Load hosted pack','',detailStatus?.pending?'disabled':'')+(detailStatus?.pending?button('detail-cancel','Cancel loading'):'')+button('detail-clear','Use standard roster')+'</div><label>Style recruit ' + selector + '</label><label>Preview branch ' +
    select('armory-branch', unit.branches.map(name => option(name, name, branch)).join(''), 'Preview branch') +
    '</label><p><strong>Preview</strong><br>' + (E.cosmetics[preview.outfit]?.name ?? 'Standard outfit') +
    ' · ' + (E.cosmetics[preview.effect]?.name ?? 'Standard effect') + '</p>' +
    '<p class="muted">Field equipment: ' + E.gearSlots.map(slot => E.gearCatalog[loadout.gear?.[slot]]?.name ?? 'Empty').join(' / ') +
    ' · Tier ' + (branch === loadout.branch ? loadout.tier : 1) + '</p>' +
    (!canSave ? '<p class="muted">Unlock the previewed cosmetics to save this look.</p>' : '') +
    '<div class="row">' + button('armory-clear', 'Clear try-on') +
    button('style-reset', 'Reset outfit', 'outfit', equipped.outfit ? '' : 'disabled') +
    button('style-reset', 'Reset weapon effect', 'effect', equipped.effect ? '' : 'disabled') + '</div>' +
    '<div class="armory-presets">' + presets + '</div></div></div></section>' +
    '<div class="hub-grid">' + cards + '</div>';
}

function openLogistics(origin){
  if(!['home','squad','campaign','operations','field-tours','supplies','gauntlets','equipment'].includes(origin))return;
  equipmentPlan=null;equipmentReview=null;equipmentReturn='';
  logisticsReturn=origin;logisticsPlan=E.logisticsDraft(profile);logisticsReview=null;menu='logistics';hubNotice='';
}
function logisticsMenu(){
  const plan=logisticsPlan??(logisticsPlan=E.logisticsDraft(profile)),report=E.logisticsPreview(profile,plan);
  const back=logisticsReturn&&logisticsReturn!=='logistics'?button('logistics-back','Return to '+hubMenus[logisticsReturn],'','class="secondary"'):'';
  const head='<section class="panel logistics-desk"><div class="row spread"><h2>Logistics &amp; Resupply</h2>'+back+'</div>'+
    '<p>Set exact carried consumable quantities for the deployed squad. Return surplus to shared stock first, then pack from owned supplies. Set minimum stock reserves and optionally purchase only the remaining shortages.</p>'+
    '<p class="muted">Nothing changes until you review and confirm. Drafts are discarded when leaving; gear, skills, reserve and expedition recruits stay unchanged.</p>'+
    '<div class="row">'+button('logistics-template','Use current packs','current')+button('logistics-template','Use saved targets','saved')+
    button('logistics-template','Start with empty packs','empty')+button('menu','Review equipment in Loadout Lab','lab','class="secondary"')+button('equipment-open','Plan equipment procurement','','class="secondary"')+'</div></section>';
  if(!report)return head+'<section class="panel"><p class="notice" role="status">Draft or inventory is invalid. Refresh from current packs, saved targets or empty packs; review your squad if the error continues.</p></section>';
  const quantity=(n,max,action,label,attrs)=>select(action,Array.from({length:max+1},(_,i)=>option(i,String(i),n)).join(''),label,attrs);
  const rows=report.rows.map(r=>{
    const u=profile.units[r.id],weapon=Object.hasOwn(E.weapons,u.branch)?u.branch:'Unrecognized branch',tier=Number.isInteger(u.tier)?u.tier:'—';
    const gear=Object.values(u.gear??{}).filter(i=>Object.hasOwn(E.gearCatalog,i)).map(i=>E.gearCatalog[i].name);
    return '<article class="logistics-pack record"><div class="row spread"><h3>'+r.name+'</h3>'+
    '<strong class="'+(r.target.length>r.capacity?'logistics-shortage':'')+'">'+r.target.length+' / '+r.capacity+' slots planned</strong></div>'+
    '<p class="muted">'+weapon+' · Tier '+tier+' · Equipment: '+(gear.length?gear.join(', '):'None equipped')+'</p><p>Currently carried: '+listItems(r.current)+'</p><div class="logistics-quantities">'+E.logisticsItems.map(item=>
      '<label>'+item+' '+quantity(r.target.filter(i=>i===item).length,6,'logistics-pack',r.name+' '+item+' quantity','data-id="'+r.id+'" data-item="'+item+'"')+'</label>').join('')+'</div>'+
    '<p class="muted">Return: '+listItems(r.returns)+' · Pack: '+listItems(r.pack)+'</p></article>';}).join('');
  const ledger='<div class="table-scroll"><table class="logistics-ledger"><thead><tr>'+['Supply','Owned stock','Return','Pack','Minimum reserve','Buy needed','Cost','Projected stock'].map(x=>'<th scope="col">'+x+'</th>').join('')+
    '</tr></thead><tbody>'+report.ledger.map(r=>'<tr><th scope="row">'+r.item+'<small>'+r.price+' Credits each</small></th>'+
      '<td>'+r.stock+'</td><td>'+r.returns+'</td><td>'+r.pack+'</td><td>'+quantity(r.reserve,E.logisticsReserveMax,'logistics-reserve',r.item+' stock reserve','data-item="'+r.item+'"')+'</td>'+
      '<td class="'+(r.deficit?'logistics-shortage':'')+'">'+r.deficit+'</td><td>'+r.cost+'</td><td>'+r.after+'</td></tr>').join('')+'</tbody></table></div>';
  const reviewCurrent=logisticsReview===report.signature&&report.ready;
  return head+'<section class="panel logistics-desk"><h3>Deployed squad allocation</h3>'+
    (rows?'<div class="logistics-pack-grid">'+rows+'</div>':'<p>No deployed recruits. Assign a squad first.</p>')+
    '<p class="muted">Medical, relay and status items use their ordinary rules; deployment-specific restrictions still apply.</p></section>'+
    '<section class="panel logistics-desk"><h3>Shared stock &amp; procurement</h3>'+ledger+
    '<div class="logistics-settings"><label><input type="checkbox" data-change="logistics-procure"'+(plan.procure?' checked':'')+'> Authorize buying the calculated shortages (in-game Credits only)</label>'+
    '<label>Maximum Credits to spend <input type="number" min="0" max="'+Number.MAX_SAFE_INTEGER+'" step="1" data-change="logistics-budget" value="'+plan.budget+'"></label>'+
    '<label><input type="checkbox" data-change="logistics-save"'+(plan.saveTargets?' checked':'')+'> Save packed quantities as squad supply targets</label></div>'+
    '<div class="logistics-metrics">'+[['Current Credits',report.credits],['Units to buy',report.purchases],['Required cost',report.cost],['Projected Credits',report.remaining]].map(([label,value])=>'<div><small>'+label+'</small><strong>'+value+'</strong></div>').join('')+'</div>'+
    (report.blockers.length?'<ul class="tour-blockers">'+report.blockers.map(b=>'<li>'+b+'</li>').join('')+'</ul>':'<p class="gain">Plan is feasible with the selected budget and permissions.</p>')+
    '<p class="muted">Projected stock assumes all shown shortages are purchased. Existing excess stock is retained; the stock reserve is a minimum, not a cap. Saved targets are optional and no earlier recruit targets are removed.</p>'+
    (logisticsReview!==null?'<section class="record logistics-confirm"><h3>Confirm reviewed transaction</h3>'+
      (reviewCurrent?'<p>Spend exactly <strong>'+report.cost+' Credits</strong>, return '+report.rows.reduce((n,r)=>n+r.returns.length,0)+' item(s), pack '+report.rows.reduce((n,r)=>n+r.pack.length,0)+' item(s)'+(plan.saveTargets?', and save these target quantities':'')+'.</p>':'<p class="notice">Inventory, balance or draft changed. Review the current plan again.</p>')+
      '<div class="row">'+button('logistics-confirm','Confirm &amp; apply plan','',reviewCurrent?'class="primary"':'disabled')+button('logistics-cancel','Cancel review')+'</div></section>':
      '<div class="row">'+button('logistics-review','Review transaction','',report.ready?'class="primary"':'disabled')+'</div>')+'</section>';
}
function logisticsEdit(operation,value,dataset,checked){
  const p=logisticsPlan;if(!p)return;
  logisticsReview=null;hubNotice='';
  if(operation==='logistics-pack'||operation==='logistics-reserve'){
    const item=dataset.item,n=Number(value),max=operation==='logistics-pack'?6:E.logisticsReserveMax;
    if(!E.logisticsItems.includes(item)||!/^\d+$/.test(value)||!Number.isInteger(n)||n<0||n>max)return;
    if(operation==='logistics-reserve')p.reserve[item]=n;
    else if(Object.hasOwn(p.targets,dataset.id)){
      const before=p.targets[dataset.id],next=before.filter(i=>i!==item).concat(Array(n).fill(item));
      if(next.length<=6)p.targets[dataset.id]=next;
      else hubNotice='A carried target cannot exceed six items. Reduce another quantity first.';
    }
  }else if(operation==='logistics-budget'){
    const n=Number(value);if(/^\d+$/.test(value)&&Number.isSafeInteger(n)&&n>=0)p.budget=n;
    else hubNotice='Enter a whole, nonnegative Credit budget.';
  }else if(operation==='logistics-procure')p.procure=checked===true;
  else if(operation==='logistics-save')p.saveTargets=checked===true;
}
function logisticsAction(action,value){
  if(action==='logistics-open'){openLogistics(menu);return;}
  if(menu!=='logistics')return;
  if(action==='logistics-back'){
    menu=logisticsReturn||'home';logisticsPlan=null;logisticsReview=null;logisticsReturn='';hubNotice='';return;
  }
  if(action==='logistics-template'&&['current','saved','empty'].includes(value)){
    logisticsPlan=E.logisticsDraft(profile,value);logisticsReview=null;hubNotice=value==='saved'?'Saved squad targets loaded; recruits without a target retain their current pack.':'';return;
  }
  const report=E.logisticsPreview(profile,logisticsPlan);
  if(action==='logistics-review'&&report?.ready){logisticsReview=report.signature;hubNotice='';}
  if(action==='logistics-cancel'){logisticsReview=null;hubNotice='Review cancelled. No changes made.';}
  if(action==='logistics-confirm'){
    const candidate=E.applyLogisticsPlan(profile,logisticsPlan,logisticsReview);
    if(!candidate){logisticsReview=null;hubNotice='Plan not applied. Review the current draft and inventory again.';return;}
    if(commitProfileCandidate(candidate)){
      hubNotice='Resupply completed. '+report.cost+' Credits spent; '+report.remaining+' remaining. No deployment started.';
      logisticsPlan=null;logisticsReview=null;
    }else hubNotice='Could not save. No logistics transaction was applied. Your reviewed plan is still available.';
  }
}

function openEquipment(origin){
  if(!['home','squad','campaign','lab','logistics','camp','objectives'].includes(origin))return;
  logisticsPlan=null;logisticsReview=null;logisticsReturn='';labPending=null;
  equipmentReturn=origin;equipmentPlan=E.equipmentDraft(profile);equipmentReview=null;menu='equipment';hubNotice='';
}
function equipmentMenu(){
  const plan=equipmentPlan??(equipmentPlan=E.equipmentDraft(profile)),r=E.equipmentPreview(profile,plan);
  const back=equipmentReturn?button('equipment-back','Return to '+hubMenus[equipmentReturn],'','class="secondary"'):'';
  const head='<section class="panel equipment-desk"><div class="row spread"><h2>Equipment Procurement &amp; Refinement</h2>'+back+'</div>'+
    '<p>Plan armor and modules across your roster, including reserves. Buy only selected unowned gear, swap owned gear for free, or refine a selected piece once. Gear belongs to the recruit who owns it.</p>'+
    '<div class="row">'+button('equipment-reset','Reset to current equipment')+button('menu','Loadout Lab','lab','class="secondary"')+button('logistics-open','Plan resupply','','class="secondary"')+'</div>'+
    '<p class="muted">Your draft is not saved and does not change the campaign. Leaving discards the draft. Workshop upgrades and Field Alloy must be earned through existing gameplay.</p></section>';
  if(!r)return head+'<section class="panel"><p class="notice" role="status">Draft or equipment data is invalid. Reset to current equipment and review the squad.</p></section>';
  const gearName=id=>E.gearCatalog[id]?.name??'Empty';
  const cards=r.rows.map(row=>{
    const u=profile.units[row.id];
    const slots=row.slots.map(s=>{
      const g=E.gearCatalog[s.gear],target=plan.targets[row.id][s.slot];
      const choices=option('','Empty',s.gear)+Object.entries(E.gearCatalog).filter(([,g])=>g.slot===s.slot).map(([id,g])=>
        option(id,g.name+' · '+(u.gearOwned?.includes(id)?(u.gearRefined?.includes(id)?'Owned, refined':'Owned'):g.price+' Credits')+(u.level<g.level?' · Level '+g.level+' required':''),s.gear)).join('');
      const label=row.name+' '+s.slot;
      return '<div class="equipment-slot"><div class="row spread"><h4>'+s.slot[0].toUpperCase()+s.slot.slice(1)+'</h4><small>Current: '+gearName(s.current)+'</small></div>'+
        '<label>Proposed '+select('equipment-target',choices,label+' target','data-id="'+row.id+'" data-slot="'+s.slot+'"'+(row.away?' disabled':''))+'</label>'+
        (g?'<p class="equipment-bonuses">'+gearStatText(g.bonuses)+(s.refined||target.refine?' · Refinement: '+gearStatText(E.refinementBonus(g)):'')+'</p>':'<p class="muted">No item in this slot.</p>')+
        '<label class="equipment-refine"><input type="checkbox" data-change="equipment-refine" data-id="'+row.id+'" data-slot="'+s.slot+'" aria-label="Refine '+label+'"'+(target.refine?' checked':'')+(!g||s.refined||row.away?' disabled':'')+'> '+(s.refined?'Already refined':'Refine selected piece · '+E.refinementCost.credits+' Credits / '+E.refinementCost.alloy+' Alloy')+'</label>'+
        '<p class="muted">'+(s.buy?'Purchase · ':s.swap?'Free swap / unequip · ':'')+s.creditCost+' Credits · '+s.alloyCost+' Alloy</p>'+
        (s.issues.length?'<ul class="tour-blockers">'+s.issues.map(issue=>'<li>'+issue+'</li>').join('')+'</ul>':'')+'</div>';
    }).join('');
    const stats=row.after?'<div class="equipment-stat-grid">'+Object.entries(row.before).map(([stat,n])=>{
      const after=row.after[stat],delta=after-n;
      return '<div><small>'+gearStatLabels[stat]+'</small><strong>'+n+' → '+after+'</strong><small class="'+(delta>0?'gain':delta<0?'loss':'muted')+'">'+(delta>0?'+':'')+delta+'</small></div>';
    }).join('')+'</div>':'<p class="muted">Stat preview unavailable until the highlighted requirements are met.</p>';
    return '<article class="record equipment-card"><div class="row spread"><h3>'+row.name+'</h3><strong>Level '+row.level+' · '+(row.away?'Expedition':row.deployed?'Deployed':'Reserve')+'</strong></div>'+
      '<div class="equipment-slot-grid">'+slots+'</div><h4>Neutral individual stats</h4>'+stats+'</article>';
  }).join('');
  const current=equipmentReview!==null&&equipmentReview===r.signature&&r.ready;
  const transaction=r.operations.map(op=>'<li>'+r.rows.find(row=>row.id===op.id).name+' · '+op.slot+': '+(op.buy?'Buy &amp; equip '+gearName(op.gear):op.swap?(op.gear?'Equip '+gearName(op.gear):'Unequip'):'Keep '+gearName(op.gear))+(op.refine?' · Refine':'')+'</li>').join('');
  return head+'<section class="panel equipment-desk"><h3>Budget &amp; requirements</h3><div class="logistics-settings">'+
    '<label>Maximum Credits to spend <input type="number" min="0" max="'+Number.MAX_SAFE_INTEGER+'" step="1" value="'+plan.creditsBudget+'" data-change="equipment-credits"></label>'+
    '<label>Maximum Field Alloy to spend <input type="number" min="0" max="'+Number.MAX_SAFE_INTEGER+'" step="1" value="'+plan.alloyBudget+'" data-change="equipment-alloy"></label></div>'+
    '<p>Workshop level '+r.workshop+' / 2 · Refinement unlocks at recruit level 5 and Workshop level 2.</p><div class="logistics-metrics">'+
    [['Current Credits',r.creditBalance],['Credit cost',r.credits],['Projected Credits',r.remainingCredits],['Current Alloy',r.alloyBalance],['Alloy cost',r.alloy],['Projected Alloy',r.remainingAlloy]].map(([label,v])=>'<div><small>'+label+'</small><strong class="'+(v<0?'loss':'')+'">'+v+'</strong></div>').join('')+'</div>'+
    '<p>'+r.purchases+' purchase(s) · '+r.refinements+' refinement(s) · '+r.swaps+' slot change(s)</p>'+
    (r.blockers.length?'<ul class="tour-blockers">'+r.blockers.map(b=>'<li>'+b+'</li>').join('')+'</ul>':'<p class="gain">Plan is feasible within your resources and unlocks.</p>')+
    '</section><section class="panel equipment-desk"><h3>Roster equipment</h3><p class="muted">Stat previews exclude squad support, Clinic, bonds, terrain, status effects and combat effects. Proposed numbers assume the selected gear can be equipped. Negative balances show shortages only.</p>'+
    '<div class="equipment-card-grid">'+cards+'</div></section>'+
    '<section class="panel equipment-desk"><h3>Transaction review</h3>'+
    (transaction?'<ul class="equipment-receipt">'+transaction+'</ul>':'<p>No changes selected.</p>')+
    (equipmentReview!==null?'<section class="record logistics-confirm"><h4>Confirm reviewed equipment transaction</h4>'+
      (current?'<p>Spend exactly <strong>'+r.credits+' Credits and '+r.alloy+' Field Alloy</strong> for the listed changes.</p>':'<p class="notice">Equipment, resources or draft changed. Review the current plan again.</p>')+
      '<div class="row">'+button('equipment-confirm','Confirm &amp; apply plan','',current?'class="primary"':'disabled')+button('equipment-cancel','Cancel review')+'</div></section>':
      button('equipment-review','Review transaction','',r.ready?'class="primary"':'disabled'))+'</section>';
}
function equipmentEdit(operation,value,dataset,checked){
  const p=equipmentPlan;if(!p)return;
  equipmentReview=null;hubNotice='';
  if(operation==='equipment-credits'||operation==='equipment-alloy'){
    const n=Number(value);if(/^\d+$/.test(value)&&Number.isSafeInteger(n)&&n>=0)p[operation==='equipment-credits'?'creditsBudget':'alloyBudget']=n;
    else hubNotice='Enter a whole, nonnegative resource budget.';
    return;
  }
  const {id,slot}=dataset;
  if(!Object.hasOwn(p.targets,id)||!E.gearSlots.includes(slot)||E.expeditionAway(profile,id))return;
  const target=p.targets[id][slot];
  if(operation==='equipment-target'&&(value===''||Object.hasOwn(E.gearCatalog,value)&&E.gearCatalog[value].slot===slot)){
    target.gear=value;target.refine=false;
  }else if(operation==='equipment-refine'&&target.gear&&!profile.units[id].gearRefined?.includes(target.gear))target.refine=checked===true;
}
function equipmentAction(action,value){
  if(action==='equipment-open'){openEquipment(menu);return;}
  if(menu!=='equipment')return;
  if(action==='equipment-back'){
    menu=equipmentReturn||'home';equipmentPlan=null;equipmentReview=null;equipmentReturn='';hubNotice='';return;
  }
  if(action==='equipment-reset'){equipmentPlan=E.equipmentDraft(profile);equipmentReview=null;hubNotice='Draft reset. No equipment changed.';return;}
  const r=E.equipmentPreview(profile,equipmentPlan);
  if(action==='equipment-review'&&r?.ready){equipmentReview=r.signature;hubNotice='';}
  if(action==='equipment-cancel'){equipmentReview=null;hubNotice='Review cancelled. No changes made.';}
  if(action==='equipment-confirm'){
    const candidate=E.applyEquipmentPlan(profile,equipmentPlan,equipmentReview);
    if(!candidate){equipmentReview=null;hubNotice='Plan not applied. Review the current equipment and resources again.';return;}
    if(commitProfileCandidate(candidate)){
      hubNotice='Equipment plan applied. '+r.credits+' Credits and '+r.alloy+' Field Alloy spent; '+r.purchases+' purchased, '+r.refinements+' refined. No deployment started.';
      equipmentPlan=null;equipmentReview=null;
    }else hubNotice='Could not save. No equipment transaction was applied. Your reviewed plan remains available.';
  }
}

function supplyMenu() {
  return '<h2>Supply shop</h2><p>Purchases go to shared stock. Equip supplies from Squad or Campaign prep.</p>'+button('logistics-open','Plan squad resupply','', 'class="primary"') +
    '<div class="hub-grid">' + Object.entries(E.supplyShop).map(([item, cost]) =>
      '<section class="panel"><h3>' + item + '</h3><p>' + E.items[item].description + '</p>' +
      button('buy', 'Buy · ' + cost + ' Credits', item, profile.credits < cost ? 'disabled' : '') +
      '</section>').join('') + '</div>';
}

function ensureLabDraft() {
  if (!labDraft || !E.validLabPlan(profile,labDraft,true)) {
    labDraft=E.captureLab(profile,episode,missionDifficulty);
    labPending=null;
  }
  return labDraft;
}

function labMenu() {
  const plan=ensureLabDraft(),report=E.labAssessment(profile,plan),roster=E.roster(profile);
  if(!report)return '<section class="panel"><h2>Loadout Lab</h2><p class="notice">Current loadout cannot be previewed. Review your squad first.</p>'+button('menu','Review squad','squad')+'</section>';
  const {before,proposed,ready}=report,slots=profile.loadoutLab?.plans??{};
  const choose=(field,label,options,id='')=>'<label>'+label+' '+select('lab-'+field,options,label,id?'data-id="'+id+'"':'')+'</label>';
  const controls='<div class="lab-controls">'+choose('episode','Mission',Object.entries(E.episodes).filter(([id])=>E.episodeUnlocked(profile,id)||id===plan.episode)
      .map(([id,m])=>option(id,m.title+(E.episodeUnlocked(profile,id)?'':' · Locked'),plan.episode)).join(''))+
    choose('difficulty','Difficulty',Object.entries(E.difficulties).map(([id,d])=>option(id,d.name??d.label??id,plan.difficulty)).join(''))+
    choose('support','Support',Object.entries(E.supports).map(([id,s])=>option(id,s.name,plan.support)).join(''))+
    (plan.support==='vale'?choose('extra','Extra carry slot',roster.map(u=>option(u.id,u.name,plan.extra)).join('')):'')+'</div>';
  const slotsHtml=E.labSlots.map(slot=>'<div class="lab-slot"><strong>Plan '+slot+'</strong><span class="muted">'+(slots[slot]?E.episodes[slots[slot].episode].title+' · '+Object.keys(slots[slot].units).length+' recruits':'Empty')+'</span><div class="row">'+
    button('lab-store',slots[slot]?'Replace plan '+slot:'Save plan '+slot,slot,Object.keys(plan.units).length?'':'disabled')+
    button('lab-load','Load plan '+slot,slot,slots[slot]?'':'disabled')+button('lab-delete','Delete plan '+slot,slot,slots[slot]?'':'disabled')+'</div></div>').join('');
  const delta=(a,b)=>b===a?'0':b>a?'+'+(b-a):String(b-a);
  const metric=(label,a,b)=>'<tr><th scope="row">'+label+'</th><td>'+a+'</td><td>'+b+'</td><td>'+delta(a,b)+'</td></tr>';
  const summary=[['Deployed recruits',before.rows.length,proposed.rows.length],['Total starting HP',before.totals.hp,proposed.totals.hp],
    ['Total attack',before.totals.attack,proposed.totals.attack],['Total defense',before.totals.defense,proposed.totals.defense],['Total movement',before.totals.move,proposed.totals.move],
    ['Ranged basic attackers',before.totals.ranged,proposed.totals.ranged],['Recruits with aid abilities',before.totals.aid,proposed.totals.aid],
    ['Medical supplies',before.totals.medical,proposed.totals.medical],['Status-clearing supplies',before.totals.cleanse,proposed.totals.cleanse],
    ['Relay Patches',before.totals.relay,proposed.totals.relay],['Carried items',before.totals.carried,proposed.totals.carried],
    ['Carry capacity',before.totals.capacity,proposed.totals.capacity],['Tactical orders',before.orders,proposed.orders],['Reserve activations',before.reserves,proposed.reserves],
    ['Squad links',before.links,proposed.links]].map(([label,a,b])=>metric(label,a,b)).join('');
  const sheet=(title,row)=>'<div class="lab-stat"><strong>'+title+'</strong>'+(row?
      '<p>'+row.branch+' · Tier '+row.tier+' · '+(E.specializations[row.specialization]?.name??'Generalist')+'</p>'+
      '<p>HP '+row.hp+' · ATK '+row.attack+' · DEF '+row.defense+' · SPD '+row.speed+' · DEX '+row.dex+' · MOV '+row.move+'</p>'+
      '<p>HIT '+row.hit+' · AVO '+row.avo+' · CRIT '+row.crit+' · RNG '+row.range.join('–')+'</p>'+
      '<p>HP bonuses: support +'+row.supportHP+' · clinic +'+row.clinicHP+' · bonds +'+row.bondHP+'</p>'+
      '<p>Skills: '+(row.skills.join(', ')||'None')+' · Technique: '+(row.technique||'Locked')+'</p><p>Traits: '+(row.traits.join(', ')||'None')+'</p>'+
      '<p>Equipment: '+E.gearSlots.map(slot=>E.gearCatalog[row.gear[slot]]?.name??'Empty').join(' / ')+'</p>'+
      '<p>Carried '+row.carried.length+'/'+row.capacity+': '+listItems(row.carried)+'</p>':'<p>Reserve · not deployed</p>')+'</div>';
  const cards=roster.map(u=>{
    const id=u.id,live=profile.units[id],entry=plan.units[id],away=E.expeditionAway(profile,id);
    const a=before.rows.find(r=>r.id===id),b=proposed.rows.find(r=>r.id===id);
    let editor='';
    if(entry){
      const branchOptions=u.branches.map(branch=>option(branch,branch,entry.branch)).join('');
      const tiers=[1,2,3].filter(tier=>E.tierUnlocked(live,entry.branch,tier)).map(t=>option(String(t),'Tier '+t,String(entry.tier))).join('');
      const roles=option('','Generalist',entry.specialization)+(E.specializationUnlocked(live)?Object.entries(E.specializations).map(([key,role])=>option(key,role.name,entry.specialization)).join(''):'');
      const gear=E.gearSlots.map(slot=>choose('gear-'+slot,'Equipment · '+slot,option('','Empty',entry.gear[slot]??'')+
        (live.gearOwned??[]).filter(key=>E.gearCatalog[key].slot===slot).map(key=>option(key,E.gearCatalog[key].name+(live.gearRefined?.includes(key)?' + refined':''),entry.gear[slot])).join(''),id)).join('');
      const toggles=(kind,items,values,limit)=>items.map(name=>'<label class="lab-check"><input type="checkbox" data-change="lab-'+kind+'" data-id="'+id+'" value="'+name+'"'+(values.includes(name)?' checked':values.length>=limit?' disabled':'')+'> '+name+'</label>').join('');
      editor='<div class="lab-controls">'+choose('branch','Weapon branch',branchOptions,id)+choose('tier','Weapon tier',tiers,id)+choose('role','Specialization',roles,id)+gear+'</div>'+
        '<fieldset><legend>Skills · '+entry.skills.length+'/3</legend>'+toggles('skill',u.learning,entry.skills,3)+'</fieldset>'+
        '<fieldset><legend>Traits · '+entry.traits.length+'/2</legend>'+toggles('trait',live.unlocked,entry.traits,2)+'</fieldset>';
    }
    return '<article class="panel lab-recruit"><div class="row spread"><h3>'+u.name+' · Level '+live.level+'</h3>'+button('lab-toggle',entry?'Move to draft reserve':'Add to draft squad',id,
      !entry&&(away||Object.keys(plan.units).length>=E.deploymentLimit)?'disabled':'')+'</div>'+(away?'<p class="notice">On expedition · cannot apply while away.</p>':'')+
      '<div class="lab-compare">'+sheet('Active squad',a)+sheet('Experimental squad',b)+'</div>'+
      (a&&b?'<p class="lab-delta">Change · HP '+delta(a.hp,b.hp)+' · ATK '+delta(a.attack,b.attack)+' · DEF '+delta(a.defense,b.defense)+' · MOV '+delta(a.move,b.move)+' · HIT '+delta(a.hit,b.hit)+' · AVO '+delta(a.avo,b.avo)+'</p>':'')+editor+'</article>';
  }).join('');
  return '<section class="panel lab-head"><div class="row spread"><h2>Tactical Loadout &amp; Squad Readiness Lab</h2>'+button('menu','Back to squad','squad')+'</div>'+
    '<p>Compare a proposed squad with your current loadout using actual neutral-tile combat stats and deployment HP. Only already owned equipment, unlocked tiers, skills and traits are available. Supplies stay with their current holders; manage them in Squad.</p>'+
    controls+'<p class="muted">Mission selection is for readiness only. Applying does not launch a mission or change the current campaign briefing.</p><div class="row">'+
    button('lab-reset','Reset draft from active squad')+button('equipment-open','Plan equipment procurement')+button('lab-review','Review application','',ready?'class="primary"':'disabled')+'</div></section>'+
    '<section class="panel"><h3>Mission readiness · '+E.episodes[plan.episode].title+'</h3><p class="'+(ready?'gain':'notice')+'">'+(ready?'Ready to apply · deployment requirements met':'Application blocked')+' · '+proposed.rows.length+' / '+E.deploymentLimit+' recruits · minimum '+proposed.minSquad+'</p>'+
    '<p>'+proposed.objective+'</p><p class="muted">Initial opposition · '+proposed.enemyCount+' hostiles · '+proposed.enemyHP+' base encounter HP at selected difficulty (before dynamic reinforcements).</p>'+
    (proposed.blockers.length?'<ul class="notice">'+proposed.blockers.map(x=>'<li>'+x+'</li>').join('')+'</ul>':'')+
    (proposed.advisories.length?'<ul class="muted">'+proposed.advisories.map(x=>'<li>'+x+'</li>').join('')+'</ul>':'')+
    (labPending?'<section class="record"><h3>Confirm exact experimental loadout</h3><p>Apply the displayed deployment, support, equipment, skills and traits. No purchases or supply movements.</p><div class="row">'+
      button('lab-confirm','Confirm and apply','',ready?'class="primary"':'disabled')+button('lab-cancel','Cancel application')+'</div></section>':'')+
    '<div class="table-scroll"><table><thead><tr><th scope="col">Squad measure</th><th scope="col">Active</th><th scope="col">Draft</th><th scope="col">Change</th></tr></thead><tbody>'+summary+'</tbody></table></div>'+
    '<p class="muted">Totals are comparisons, not victory predictions. Terrain, status, cover, enemy actions and battle conditions can change actual outcomes.</p></section>'+
    '<section class="panel"><h3>Saved experimental plans</h3><p class="muted">Save a draft without applying it. Loading a plan replaces only the experimental draft.</p><div class="lab-plans">'+slotsHtml+'</div></section>'+
    '<div class="lab-roster">'+cards+'</div>';
}

function editLab(operation,value,id,checked) {
  const plan=E.copy(ensureLabDraft()),entry=plan.units[id],live=profile.units[id];
  if(operation==='lab-episode'&&E.episodeUnlocked(profile,value))plan.episode=value;
  else if(operation==='lab-difficulty'&&Object.hasOwn(E.difficulties,value))plan.difficulty=value;
  else if(operation==='lab-support'&&Object.hasOwn(E.supports,value))plan.support=value;
  else if(operation==='lab-extra'&&Object.hasOwn(profile.units,value))plan.extra=value;
  else if(entry&&live){
    if(operation==='lab-branch'){entry.branch=value;entry.tier=1;}
    else if(operation==='lab-tier')entry.tier=Number(value);
    else if(operation==='lab-role')entry.specialization=value;
    else if(operation.startsWith('lab-gear-')){
      const slot=operation.slice(9);
      if(!E.gearSlots.includes(slot))return;
      if(value)entry.gear[slot]=value;else delete entry.gear[slot];
    }else if(operation==='lab-skill'||operation==='lab-trait'){
      const key=operation==='lab-skill'?'skills':'traits';
      entry[key]=checked?[...new Set([...entry[key],value])]:entry[key].filter(v=>v!==value);
    }else return;
  }else return;
  if(E.validLabPlan(profile,plan,true)){labDraft=plan;labPending=null;hubNotice='';}
  else hubNotice='That experimental choice is not unlocked or exceeds a loadout limit.';
}

function labAction(action,value) {
  const plan=ensureLabDraft();
  if(action==='lab-reset'){labDraft=E.captureLab(profile,plan.episode,plan.difficulty);labPending=null;hubNotice='Draft reset to active squad.';}
  else if(action==='lab-toggle'&&Object.hasOwn(profile.units,value)){
    const next=E.copy(plan);
    if(Object.hasOwn(next.units,value))delete next.units[value];
    else if(!E.expeditionAway(profile,value))next.units[value]=E.labEntry(profile.units[value]);
    if(E.validLabPlan(profile,next,true)){labDraft=next;labPending=null;hubNotice='';}
  }else if(action==='lab-load'&&E.labSlots.includes(value)&&E.validLabPlan(profile,profile.loadoutLab?.plans?.[value])){
    labDraft=E.copy(profile.loadoutLab.plans[value]);labPending=null;hubNotice='Saved plan '+value+' loaded into draft only.';
  }else if(action==='lab-store'||action==='lab-delete'){
    labPending=null;
    const next=action==='lab-store'?E.saveLabPlan(profile,value,plan):E.deleteLabPlan(profile,value);
    if(commitProfileCandidate(next)){hubNotice=action==='lab-store'?'Experimental plan '+value+' saved without applying.':'Experimental plan '+value+' deleted.';}
    else hubNotice='Plan was not saved or deleted. Check the draft and browser storage.';
  }else if(action==='lab-review'){
    labPending=E.labAssessment(profile,plan)?.ready?JSON.stringify(plan):null;
    hubNotice=labPending?'Review the exact draft and confirm application.':'Resolve readiness blockers before applying.';
  }else if(action==='lab-cancel'){labPending=null;hubNotice='Application cancelled.';}
  else if(action==='lab-confirm'){
    const next=labPending===JSON.stringify(plan)?E.applyLabPlan(profile,plan):null;
    labPending=null;
    if(commitProfileCandidate(next)){hubNotice='Experimental loadout applied. Supplies and progression unchanged.';}
    else hubNotice='Loadout not applied. Review readiness and browser storage.';
  }
}

function squadPresets() {
  const current = E.captureSquad(profile);
  const stored = profile.squadPresets ?? {};
  const slots = E.presetSlots.map(slot => '<div class="row"><strong>Slot ' + slot + '</strong>' +
    button('preset-store', stored[slot] ? 'Overwrite slot ' + slot : 'Save to slot ' + slot, slot,
      Object.keys(current.units).length ? '' : 'disabled') +
    button('preset-preview', 'Preview slot ' + slot, slot, stored[slot] ? '' : 'disabled') + '</div>').join('');
  const preset = presetPreview && stored[presetPreview];
  const candidate = preset && E.applySquadPreset(profile, preset);
  let preview = '';
  if (candidate) {
    const roster = E.roster(profile);
    const effective = E.captureSquad(candidate);
    const describe = entry => entry.branch+' Tier '+entry.tier+' · '+(entry.skills.join(', ')||'No skills equipped')+' · '+
      (E.specializations[entry.specialization]?.name??'Generalist')+' · '+E.gearSlots.map(slot=>E.gearCatalog[entry.gear?.[slot]]?.name??'Empty').join(' / ');
    const changes = roster.flatMap(({ id, name }) => {
      const before = current.units[id];
      const after = effective.units[id];
      if (!before && !after) return [];
      if (!after) return [name + ' moves to reserve'];
      const detail = describe(after);
      if (!before) return [name + ' deploys · ' + detail];
      if (JSON.stringify(before) === JSON.stringify(after)) return [];
      return [name + ' · ' + describe(before) + ' → ' + detail];
    });
    const over = roster.filter(({ id }) => candidate.units[id].items.length > E.capacity(candidate, id));
    const describeSupport = ({ support, extra }) => E.supports[support].name + (support === 'vale' ?
      ' · Extra slot to ' + (roster.find(unit => unit.id === extra)?.name ?? 'Unassigned') : '');
    const beforeSupport = describeSupport(current);
    const afterSupport = describeSupport(preset);
    const support = beforeSupport === afterSupport ? afterSupport : beforeSupport + ' → ' + afterSupport;
    preview = '<section class="record"><h3>Preview slot ' + presetPreview + '</h3><p>Support · ' + support + '</p>' +
      (changes.length ? '<ul>' + changes.map(change => '<li>' + change + '</li>').join('') + '</ul>' :
        '<p>Deployment and equipped loadouts match your current squad.</p>') +
      (over.length ? '<p class="notice">Over carry limit · ' + over.map(({ id, name }) =>
        name + ' ' + candidate.units[id].items.length + '/' + E.capacity(candidate, id) +
        (candidate.units[id].deployed ? ' (deployed)' : ' (reserve)')).join(' · ') +
        '. Return excess supplies before deploying affected recruits.</p>' : '') +
      '<div class="row">' + button('preset-apply', 'Apply preset', presetPreview, 'class="primary"') +
      button('preset-cancel', 'Cancel preview') + '</div></section>';
  } else if (preset) {
    preview = '<p class="notice">This preset no longer matches your available squad.</p>';
  }
  return '<section class="panel"><h3>Squad loadout presets</h3><p>Save your deployed squad, specializations, gear and support. Supplies and equipment refinements stay with their current holders.</p>' +
    slots + preview + '</section>';
}

function secondSignalBriefing() {
  const scene = savedEpilogue();
  if (!scene) return '<p>Dispatch logged the new distress call after the last transport reached the platform.</p>';
  return '<p>Dispatch logged ' + scene.crew + ' of ' + E.episodes.lastlight.departure.crew.length +
    ' crew and ' + scene.squad + ' of ' + scene.deployed +
    ' recruits aboard the last transport. The new call came in during the head count.</p>';
}

function objectivePrep(mission) {
  const exitRow = mission.map.findIndex(row => row.includes('X'));
  const exit = exitRow < 0 ? '' : ' at tile ' + coordinate(mission.map[exitRow].indexOf('X'), exitRow);
  if(mission.cargoKeys)return 'Use Interact at both key terminals. The '+((mission.fieldPack==='recovery'||mission.logisticsPack==='cargo')?mission.cargoName:'archive')+' unlocks only after both keys. Collect it to start the '+mission.pickupDeadline[missionDifficulty]+'-round withdrawal window; end the carrier’s activation on the west exit.';
  if(mission.engineering||mission.stabilization)return mission.objective;
  if(mission.signal)return mission.objective;
  if(mission.medical)return 'Stabilize and carry every casualty to an extraction tile; Interact on the exit. Complete by round '+mission.medical.deadline[mission.difficulty]+'.';
  if(mission.routing)return 'Interact at the next ready restoration node. Choose one route at stage 2; native arcs shift. Finish the final node by round '+mission.routing.deadline[mission.difficulty]+'.';
  if(mission.containment)return 'Deploy at least two recruits. Hold '+mission.controlZones.length+' station(s) at each round end for '+mission.controlRounds[mission.difficulty]+' consecutive rounds after all reserves arrive. Lost coverage resets the count. '+(mission.defense?'Keep the relay intact throughout. ':'')+'Finish by round '+mission.containmentDeadline[mission.difficulty]+'.';
  if(mission.controlZones)return 'Deploy at least two recruits. Occupy both ◎ stations at each round’s end for '+mission.controlRounds[missionDifficulty]+' consecutive rounds. If either station is empty or hostile, the count resets.';
  if(mission.evacuation)return 'Defeat the '+(mission.exitGuard??'Aperture Warden')+'. End each recruit’s activation on either west exit. The first departure starts a '+mission.evacuation.windows[missionDifficulty]+'-round evacuation window; every deployed recruit must survive and exit.';
  if (mission.departure) return 'Open the boarding lane and hold the signal for ' + mission.departure.rounds +
    ' full ' + (mission.departure.rounds === 1 ? 'round' : 'rounds') +
    '. End crew activations on the transport' + exit + ', then board the surviving squad.';
  if (mission.tracePanels) return (mission.traceRequired === 2 ? 'Use Interact at both access panels, in either order. The relay activates only after the second panel. Keep the relay intact for ' : 'Use Interact at either access panel to start the trace. Keep the relay intact for ') +
    mission.defense.rounds + ' full rounds after the activation round. A Relay Patch is on the south route.';
  if (mission.defense) return 'Protect the relay for ' + mission.defense.rounds + ' full rounds. ' +
    'Pack a Relay Patch to restore integrity during the defense.';
  if (mission.reinforcements) return 'Search the east shelter with Interact. End both workers’ activations at extraction' +
    exit + '. The north cargo gate is optional. Elevated shots from two or more tiles gain +10 HIT.' +
    (mission.reinforcements[missionDifficulty] ? ' Enemy reinforcements arrive in round ' +
      mission.reinforcements[missionDifficulty].round + ' at the marked south entry.' : '');
  if (mission.rescueWindow) return 'Use Interact at the power console, then at the maintenance shelter. ' +
    'After the power-up round you have ' + mission.rescueWindow[missionDifficulty] +
    ' full rounds to end both crew activations on the lift' + exit + '.';
  if(mission.escort?.screenRange)return 'Search the freight shelter using Interact. Both workers join the order next round. Move each unarmed worker onto a west exit and end their activation with a living recruit within '+mission.escort.screenRange+' tiles. Both must survive and depart.';
  if (mission.escort) return (mission.escort.caller ?
    'Restore the service exit to release Len. Len joins the turn order next round.' :
    'Use Interact at the search sites to locate the missing crew.') +
    ' End each rescued civilian’s activation on extraction' + exit + '.';
  if (mission.sweep) return 'Use Interact at each of the '+(mission.sweepCount??2)+' '+((mission.deepworks||mission.fieldPack==='recon')?'survey bays':mission.aftermath==='command'?'dispatch bays':'maintenance bays')+'. Clear the patrol to finish.';
  if (mission.commander) return 'Use Interact beside both shield relays. After the shield drops, clear marked tiles before the commander next acts, then attack during recovery.' + (mission.commander.surge ? ' Below half health, the Sentinel telegraphs a wider pulse with +2 damage.' : '');
  if (mission.logLockdown) return 'Taking the authorization log starts the timer. End the carrier’s activation on the west exit or unlock the southeast exit at its marked console. ' +
    'You have ' + mission.logLockdown[missionDifficulty] + ' additional rounds after pickup. Shutters close with two rounds and one round left.';
  if (mission.lockdown) return 'The countdown starts when a recruit first enters dispatch. After that round, you have ' +
    mission.lockdown[missionDifficulty] + ' full rounds to collect the dispatch record with Interact and get its carrier to extraction' +
    exit + '. Another recruit can recover the record if the carrier falls.';
  if (mission.pickupDeadline) return 'Collect the ' + mission.cargoName + ' with Interact to start the countdown. ' +
    'Extract its carrier within ' + mission.pickupDeadline[missionDifficulty] + ' additional rounds. Another recruit can recover a dropped module.';
  if (mission.stationLog) return 'Collect the ' + (mission.cargoName ?? 'station log') + ' with Interact. If the carrier falls, another recruit can recover it. ' +
    'End the carrier’s activation on extraction' + exit + '.';
  if (mission.gates) return 'Bring both breakers online before reaching the control station. Vey can repair a damaged gate.';
  if (mission.map.some(row => row.includes('L'))) {
    return 'Restore lift power, then move a recruit onto the freight lift and use Interact.';
  }
  return 'Move onto or beside the vault relay and use Interact to free the crew.';
}

function squadSupplyOverview(assigned, context = '') {
  const rows = assigned.map(unit => {
    const { items, level, branch, tier } = profile.units[unit.id];
    const free = E.capacity(profile, unit.id) - items.length;
    const upgrades = unit.branches.flatMap(other => [2, 3].filter(next =>
      E.tierUnlocked(profile.units[unit.id], other, next) && (other !== branch || next > tier))
      .map(next => other + ' T' + next));
    const planned = profile.supplyPlan?.[unit.id];
    return '<tr><th scope="row">' + unit.name + '</th><td>' + level + '</td><td>' + branch + ' · Tier ' + tier +
      '</td><td>' + (upgrades.length ? upgrades.join(', ') : '—') + '</td><td>' + listItems(items) +
      '</td><td>' + (free >= 0 ? free : Math.abs(free) + ' over') + '</td><td>' +
      (planned ? listItems(planned) : '—') + '</td><td>' +
      button('supply-edit', 'Edit ' + unit.name, unit.id) + '</td></tr>';
  }).join('');
  const hasPlan = assigned.some(unit => Object.hasOwn(profile.supplyPlan ?? {}, unit.id));
  return '<section class="panel readiness"><div class="row spread"><h3>Squad supplies</h3>' +
    (context ? '<strong>' + context + '</strong>' : '') + '</div>' +
    (rows ? '<div class="table-scroll"><table><thead><tr>' +
      ['Recruit', 'Level', 'Equipped branch', 'Upgrades available', 'Carried', 'Free slots', 'Saved supplies', 'Loadout']
        .map(label => '<th scope="col">' + label + '</th>').join('') +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p>No recruits assigned.</p>') +
    '<p class="link-readiness">Squad links · <strong>'+E.linkCapacity(profile,'rescue',assigned.map(u=>u.id))+' / 2</strong> available per deployment. Bond after 3 shared surviving victories; one use per pair and round.</p>'+
    '<p class="muted">Shared stock · ' + listItems(profile.stock) + '</p><div class="row">' +
    button('logistics-open','Plan resupply','', 'class="primary"') + button('equipment-open','Plan equipment procurement','','class="secondary"') +
    button('supply-save', 'Save current supply plan', '', assigned.length ? '' : 'disabled') +
    button('supply-restock', 'Restock deployed squad', '', hasPlan ? 'class="primary"' : 'disabled') +
    '</div></section>';
}

function campaignReadiness(mission, assigned, ready) {
  const clinicHP = E.campLevel(profile, 'clinic') * 2;
  const clearCredits = E.campLevel(profile, 'command') * 8;
  const campBenefits = [clinicHP ? '+' + clinicHP + ' squad HP' : '',
    clearCredits ? '+' + clearCredits + ' Credits on clear' : ''].filter(Boolean);
  return '<section class="panel readiness"><h3>Campaign readiness</h3><p>' + objectivePrep(mission) + '</p>' +
    (campBenefits.length ? '<p>Base Camp · ' + campBenefits.join(' · ') + '</p>' : '') +
    '<p class="muted">'+(E.orderCapacity(profile,episode)?'Tactical orders · '+E.orderCapacity(profile,episode)+' available per deployment, at most one per round. Reserve Activations · '+E.reserveCapacity(profile,episode)+' per deployment, at most one per round.':'Tactical orders and Reserve Activations unlock after the opening rescue with a built Command Post.')+'</p>' +
    (assigned.some(unit=>E.bondBonus(profile,unit.id,assigned.map(u=>u.id))) ?
      '<p class="gain">Bond HP at deployment · '+assigned.map(unit=>unit.name+' +'+E.bondBonus(profile,unit.id,assigned.map(u=>u.id))).join(' · ')+'</p>' : '') +
    (E.operationsUnlocked(profile) ? button('readiness-operations', 'Train in Field Operations') :
      '<p class="muted">Field Operations unlocks after Episode 1.</p>') + '</section>' +
    squadSupplyOverview(assigned, mission.title + ' · ' + E.difficulties[missionDifficulty].label) +
    '<div class="row readiness-deploy">' + button('menu', 'Open Loadout Lab', 'lab') + button('menu', 'Open Armory', 'cosmetics') + button('deploy', 'Deploy squad', '', 'class="primary"' +
      (ready ? '' : ' disabled')) + '</div>';
}

function prepare(squadOnly = false) {
  const roster = E.roster(profile);
  const over = roster.filter(unit => profile.units[unit.id].deployed &&
    profile.units[unit.id].items.length > E.capacity(profile, unit.id));
  const assigned = roster.filter(unit => profile.units[unit.id].deployed);
  const support = profile.support;
  const mission = E.difficultyMission(episode, missionDifficulty);
  const unlocks = campaignEpisodes.filter(([id, entry]) => !E.episodeUnlocked(profile, id) && entry.requires)
    .map(([, entry]) => '<li>' + entry.title + ' · Clear ' + E.episodes[entry.requires].title + '</li>').join('');
  const navigation = campaignEpisodes.map(([id, entry], index) => {
    const available = E.episodeUnlocked(profile, id);
    const label = 'Episode ' + (index + 1) + ' · ' + entry.title +
      (E.episodeClears(profile, id) ? ' ✓' : available ? '' : ' · Locked');
    return button('episode', label, id, (episode === id ? 'class="chosen" aria-pressed="true"' :
      'aria-pressed="false"') + (available ? '' : ' disabled title="Clear ' + E.episodes[entry.requires].title + '"'));
  }).join('');
  const sideMissions = Object.entries(E.episodes).filter(([id, entry]) => (entry.expedition || entry.aftermath) && E.episodeUnlocked(profile, id))
    .map(([id, entry]) => button('episode', 'Side mission · ' + entry.title +
      (E.episodeClears(profile, id) ? ' ✓' : ''), id, 'aria-pressed="' + (episode === id) + '"')).join('');
  const help = '<details class="panel" data-key="first-deployment"><summary>How to play</summary>' +
    '<ol><li>Pick a mission and up to four recruits. Open Carried supplies to pack items.</li>' +
    '<li>On your turn, choose a highlighted tile to move. Then choose an action and a target.</li>' +
    '<li>Review the forecast before confirming. Choose End activation when finished.</li></ol>' +
    '<p>Grid view gives you a flat map. Select an enemy in the timeline to inspect its attack range.</p></details>';
  const missionSelection = '<details class="panel mission-selection" data-key="mission-selection"><summary>Mission selection &amp; unlocks</summary>' +
    '<nav class="row episode-nav" aria-label="Mission select">' + navigation + sideMissions + '</nav>' +
    recoveryPanel(true) + deepworksPanel(true) + glasslinePanel(true) + escalationPanel(true) +
    (unlocks ? '<details class="panel" data-key="episode-locks"><summary>How to unlock Episodes</summary><ul>' + unlocks + '</ul></details>' : '') + '</details>';
  let html = '<section class="panel briefing"><div class="tag">' + (mission.escalation ? 'Escalation Operations / ' : mission.glassline ? 'Glassline Circuit / ' : mission.deepworks ? 'Deepworks Trials / ' : mission.recovery ? 'Recovery Circuit / ' : 'Lower Section / ') + mission.location + '</div>' +
    '<h2>' + mission.title + '</h2><div class="radio"><strong>' +
    (mission.recovery || mission.escalation ? 'Field Command · Simulation briefing' : mission.stationLog || mission.tracePanels ? 'Len · Maintenance' : 'Maintenance crew · Emergency channel') + '</strong>' +
    '<p>' + mission.briefing + '</p>' + (mission.escort?.caller ? secondSignalBriefing() : '') + '</div>' +
    (Object.hasOwn(E.campaignRecruits, episode) && !profile.units[E.campaignRecruits[episode]] ?
      '<p class="gain">First clear recruit · ' + ([...E.summonPool, E.technician]
        .find(unit => unit.id === E.campaignRecruits[episode])).name + '</p>' : '') +
    '<p><strong>Objective:</strong> ' + mission.objective + ' ' + mission.route + '</p>' + campaignRecord(mission) + missionHonorsPanel(episode) + difficultyControl() +
    '<div class="row spread"><span class="muted">' + assigned.length + ' / ' + E.deploymentLimit + ' field units · 1 support · ' +
    E.episodeClears(profile, episode) + ' mission clears</span></div>' + (over.length ? '<p class="notice">Return excess supplies from ' +
      over.map(unit => unit.name).join(', ') + ' or reassign the extra slot before deploying.</p>' : '') + '</section>';
  if (!squadOnly && assigned.length<(mission.minSquad??1)) html += '<p class="notice">This mission requires at least '+mission.minSquad+' deployed recruits.</p>';
  if (!squadOnly&&mission.escalation) html+=escalationBrief(mission);
  if (!squadOnly) html += help + campaignReadiness(mission, assigned, assigned.length >= (mission.minSquad??1) && assigned.length <= E.deploymentLimit && !over.length) + missionSelection + tacticalRecon(mission, 'campaign');
  if (squadOnly) html = '<h2>Squad</h2><p>' + assigned.length + ' / ' + E.deploymentLimit + ' deployed</p>' +
    button('menu', squadReturn === 'field-tours' ? 'Return to Field Tours' : squadReturn === 'gauntlets' ? 'Return to Gauntlets' : squadReturn ? 'Return to mission briefing' : 'Back to campaign', squadReturn || 'campaign') + button('menu', 'Open Loadout Lab', 'lab') + squadSupplyOverview(assigned) + squadPresets();
  html += '<section class="panel"><div class="row spread"><h2>Support &amp; supplies</h2>' +
    select('support', Object.entries(E.supports).map(([id, entry]) =>
      option(id, entry.name + ' · ' + entry.role + ' · Lv ' + profile.supports[id].level, support)).join(''), 'Support') +
    '</div><p>' + E.supportText(profile, support) + '</p>';
  if (support === 'vale') {
    html += '<label>Extra slot ' + select('extra', roster.map(unit => option(unit.id,
      unit.name + (profile.units[unit.id].deployed ? '' : ' (reserve)'), profile.extra)).join(''), 'Extra slot recipient') + '</label>';
  }
  html += '<p class="muted">Stockpile · ' + listItems(profile.stock) + '</p></section><div class="prep-grid">';
  if (roster.length > E.deploymentLimit) {
    html = html.replace('<div class="prep-grid">', '<p class="muted">Uncheck a deployed recruit to free a slot for a reserve.</p><div class="prep-grid">');
  }
  const visible = squadOnly ? roster.filter(unit =>
    (squadView === 'all' || profile.units[unit.id].deployed === (squadView === 'deployed')) &&
    (!squadSpirit || unit.spirit === squadSpirit) &&
    (!squadWeapon || unit.branches.includes(squadWeapon))) : roster;
  if (squadOnly) {
    html = html.replace('<div class="prep-grid">', '<div class="row squad-filter">' +
      select('squad-view', [['all','All recruits'],['deployed','Deployed'],['reserve','Reserves']]
        .map(([id,label]) => option(id,label,squadView)).join(''), 'Filter squad') +
      select('squad-spirit', option('', 'All Spirits', squadSpirit) + Object.keys(Scene.palette)
        .map(spirit => option(spirit, spirit, squadSpirit)).join(''), 'Filter by Spirit') +
      select('squad-weapon', option('', 'All weapons', squadWeapon) + Object.keys(E.weapons)
        .map(weapon => option(weapon, weapon, squadWeapon)).join(''), 'Filter by weapon availability') +
      '</div><div class="prep-grid">');
    if (!visible.length) html += '<p>No recruits in this group.</p>';
  }
  for (const unit of visible) {
    const loadout = profile.units[unit.id];
    const stats = E.stats({ ...unit, ...loadout, status: {} });
    html += '<section class="panel"><div class="recruit-header">' + portrait(unit) + '<div><h3>' + unit.name + '</h3><small class="unit-color ' +
      unit.spirit.toLowerCase() + '">' + unit.spirit + ' · Lv ' + loadout.level + ' · ' + recruitStars(unit) + '</small>' +
      '<p class="role">' + (unit.bio ?? squadRoles[unit.id]) + '</p></div></div>' + promotionMeter(loadout) + button('career-open','View service record',unit.id) +
      '<label><input type="checkbox" data-change="deploy-unit" data-id="' + unit.id + '"' +
      (loadout.deployed ? ' checked' : assigned.length >= E.deploymentLimit || E.expeditionAway(profile, unit.id) ? ' disabled' : '') +
      '> ' + (loadout.deployed ? 'Deployed' : E.expeditionAway(profile, unit.id) ? 'On expedition' : 'Reserve') + '</label><label>Weapon branch ' +
      select('branch', unit.branches.map(name => option(name, name, loadout.branch)).join(''),
        unit.name + ' weapon branch', 'data-id="' + unit.id + '"') + '</label>' +
      '<label>Tier ' + select('tier', option('1', 'Tier 1', String(loadout.tier)) +
        (E.tierUnlocked(loadout, loadout.branch) ? option('2', 'Tier 2 · +1 Attack', String(loadout.tier)) : '') +
        (E.tierUnlocked(loadout, loadout.branch, 3) ? option('3', 'Tier 3 · +2 Attack', String(loadout.tier)) : ''),
      unit.name + ' weapon tier', 'data-id="' + unit.id + '"') + '</label>' +
      weaponMastery(unit, loadout) + specializationPanel(unit,loadout) +
      '<p class="stats">HP ' + E.maxRecruitHP(unit, loadout) + ' · ATK ' + stats.attack + ' · DEF ' + stats.defense +
      ' · SPD ' + stats.speed + ' · DEX ' + stats.dex + ' · MOV ' + stats.move + '<br>HIT ' +
      stats.hit + ' · AVO ' + stats.avo + ' · CRIT ' + stats.crit + '% · RNG ' + stats.range.join('–') + '</p>' +
      branchComparison(unit, loadout, stats) + equipmentPanel(unit, loadout) + '<details data-key="' + unit.id + '-load"><summary>Skills ' + loadout.skills.length +
      '/3 · Traits ' + loadout.traits.length + '/2</summary><div class="loadouts"><h3>Skills</h3>';
    for (const name of unit.learning) html += toggle('skill', unit.id, name, loadout.skills,
      E.skills[name].description + ' · CD ' + E.skills[name].cd, 3);
    html += '<h3>Traits</h3>';
    for (const name of loadout.unlocked) html += toggle('trait', unit.id, name, loadout.traits, E.traits[name].description, 2);
    if (!loadout.unlocked.includes('Rescue Bond') && unit.id === 'rook') {
      html += '<small>Locked · ' + E.traits['Rescue Bond'].description + '</small>';
    }
    html += '</div></details><details data-key="' + unit.id + '-items"><summary>Carried supplies ' +
      loadout.items.length + '/' + E.capacity(profile, unit.id) + '</summary><div class="supplies-pair">' +
      '<div><strong>Carried</strong><p>' + listItems(loadout.items) + '</p><div class="row">';
    for (const name of new Set(loadout.items)) html += button('return', 'Return ' + name, unit.id + '|' + name);
    html += '</div></div><div><strong>Shared stock</strong><div class="row">';
    if (!profile.stock.length) html += '<p class="muted">Empty</p>';
    for (const name of new Set(profile.stock)) {
      html += button('take', unitItemLabel(name, profile.stock), unit.id + '|' + name,
        loadout.items.length >= E.capacity(profile, unit.id) ? 'disabled' : '');
    }
    html += '</div></div></div></details></section>';
  }
  return html + '</div>';
}

function unitItemLabel(name, stock) {
  return 'Take ' + name + ' (' + stock.filter(item => item === name).length + ')';
}

function toggle(kind, id, name, equipped, description, limit) {
  const checked = equipped.includes(name);
  return '<label><input type="checkbox" data-change="' + kind + '" data-id="' + id + '" value="' +
    name + '"' + (checked ? ' checked' : '') + (!checked && equipped.length >= limit ? ' disabled' : '') +
    '> ' + name + ' <small>· ' + description + '</small></label>';
}

function statusText(unit) {
  const status = [];
  if (unit.status.pendingSlow) status.push('▼ Slow next round');
  if (unit.status.slow) status.push('▼ Slowed this round');
  if (unit.status.root) status.push('◆ Root through activation');
  if (unit.status.stun) status.push('✦ Stun through activation');
  if (unit.resistant) status.push('✦ Stun resistance through normal activation');
  if (unit.status.burn) status.push('▲ Burn ' + unit.status.burn + ' · 3 HP/tick');
  if (unit.status.poison) status.push('● Poison ' + unit.status.poison + ' · ' +
    Math.ceil(unit.maxHP * 0.15) + ' HP/tick');
  if (unit.overwatch) status.push('◎ Overwatch');
  if (unit.status.smoke) status.push('▧ Smoke cover (+25 AVO)');
  if (unit.guard) status.push('▣ Guard');
  return status.join(' · ');
}

function effectMarkers(unit) {
  const icons = [
    ['pendingSlow', '▼', 'ice'], ['slow', '▼', 'ice'], ['root', '◆', 'ice'],
    ['stun', '✦', 'ice'], ['burn', '▲', 'fire'], ['poison', '●', 'bloom']
  ];
  return '<span class="effects" aria-hidden="true">' + icons.filter(([key]) => unit.status[key])
    .map(([, symbol, color]) => '<span class="' + color + '">' + symbol + '</span>').join('') + '</span>';
}

function attackTargets(unit) {
  if (unit.side !== 'ally' || unit.civilian || state.turn.acted) return { tiles: new Set(), healing: false };
  if(mode==='link-assault'||mode==='link-exchange'){
    const assault=mode==='link-assault';
    const tiles=E.live(state).filter(target=>assault?E.linkPartners(state,'assault',target).length:!E.linkBlock(state,'exchange',target));
    return {tiles:new Set(tiles.map(target=>coordinate(target.x,target.y))),healing:!assault};
  }
  if(mode.startsWith('order-')) {
    const order=mode.slice(6);
    const tiles=E.live(state).filter(target=>!E.orderBlock(state,order,target));
    return {tiles:new Set(tiles.map(target=>coordinate(target.x,target.y))),healing:true};
  }
  const name = mode.startsWith('skill-') ? skillByIndex(Number(mode.slice(6))) : '';
  const skill = E.skills[name];
  if (mode !== 'basic' && !skill) return { tiles: new Set(), healing: false };
  const tiles = E.live(state).filter(target => !E.attackBlock(state, target, name));
  return { tiles: new Set(tiles.map(target => coordinate(target.x, target.y))), healing: E.isAid(skill) };
}

function movePreview() {
  return mode === 'move' && selected && E.active(state).side === 'ally' ?
    E.movementPath(state, selected.x, selected.y) : null;
}

function initiativeLabel(actor) {
  const index = state.order.indexOf(actor.id);
  if (actor.extracted) return 'Extracted';
  if (actor.hp <= 0) return 'Down';
  if (index === state.index) return 'Now';
  if (index < state.index) return index < 0 ? 'Next round' : 'Acted';
  if (actor.status.stun) return 'Stunned';
  if (state.reserve?.used.some(entry=>entry.round===state.round&&entry.actor===actor.id)) return 'Reserved';
  const next = state.order.slice(state.index + 1).find(id =>
    E.live(state).some(unit => unit.id === id && !unit.status.stun));
  return next === actor.id ? 'Next' : 'Upcoming';
}

// UI-only keyboard settings and cursor. Neither is part of the campaign/checkpoint.
function loadTacticalPreferences() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(tacticalKey)); } catch {}
  return { shortcuts: saved?.shortcuts !== false, visibility: saved?.visibility === 'standard' ? 'standard' : 'high' };
}
function saveTacticalPreferences() {
  try { localStorage.setItem(tacticalKey, JSON.stringify(tacticalPreferences)); } catch {}
}
function tacticalPreferenceControls() {
  return '<fieldset class="tactical-preferences"><legend>Keyboard &amp; visibility</legend>' +
    '<label><input type="checkbox" data-change="tactical-shortcuts"' + (tacticalPreferences.shortcuts ? ' checked' : '') +
    '> Single-key action shortcuts</label><label>Battlefield cursor ' +
    select('tactical-visibility',option('high','High visibility',tacticalPreferences.visibility)+option('standard','Standard',tacticalPreferences.visibility),'Battlefield cursor visibility') +
    '</label><small>Arrow keys and native button activation remain available when shortcuts are off.</small></fieldset>';
}
function tacticalMap() { return E.missionFor(state.episode).map; }
function tacticalTileExists(x,y) {
  return Number.isInteger(x) && Number.isInteger(y) && y >= 0 && x >= 0 &&
    typeof tacticalMap()[y]?.[x] === 'string' && !['#','W'].includes(tacticalMap()[y][x]);
}
function ensureTacticalCursor(unit=E.active(state)) {
  if (tacticalCursor && tacticalTileExists(tacticalCursor.x,tacticalCursor.y)) return tacticalCursor;
  tacticalCursor = {x:unit.x,y:unit.y};
  if (!tacticalTileExists(unit.x,unit.y)) {
    const map=tacticalMap();
    for (let y=0;y<map.length;y++) for(let x=0;x<map[y].length;x++) if(tacticalTileExists(x,y)) {
      tacticalCursor={x,y};return tacticalCursor;
    }
  }
  return tacticalCursor;
}
// A candidate is a coordinate that can be selected for the current command, not a committed action.
function tacticalTargets(unit=E.active(state)) {
  if (state?.phase!=='battle' || !unit || unit.side!=='ally') return [];
  if (mode==='move') return !state.turn.moved && (!state.turn.acted || state.turn.reposition) ?
    E.reachable(state,unit).filter(p=>tacticalTileExists(p.x,p.y)).sort((a,b)=>a.y-b.y||a.x-b.x) : [];
  if (state.turn.acted || unit.civilian || mode==='overwatch' || mode==='order-advance') return [];
  if (mode==='assist') {
    const assisted=selected && E.unitAt(state,selected.x,selected.y);
    const destinations=E.assistDestinations(state,assisted);
    const points=destinations.length ? destinations : E.live(state).filter(u=>E.assistDestinations(state,u).length);
    return points.map(({x,y})=>({x,y})).filter(p=>tacticalTileExists(p.x,p.y)).sort((a,b)=>a.y-b.y||a.x-b.x);
  }
  const aim=attackTargets(unit).tiles;
  const candidates=[];
  tacticalMap().forEach((row,y)=>[...row].forEach((_,x)=>{
    if (!tacticalTileExists(x,y)) return;
    const target=E.unitAt(state,x,y);
    const legal=mode==='interact' ? Boolean(E.interaction(state,x,y).kind) :
      mode==='use'||mode==='handoff' ? E.itemTargetAvailable(state,target,itemIndex,mode==='handoff') ||
        (mode==='use' && E.relayPatchAvailable(state,x,y,itemIndex)) :
      aim.has(coordinate(x,y));
    if (legal) candidates.push({x,y});
  }));
  return candidates;
}
function tacticalModeName() {
  if (mode.startsWith('skill-')) return skillByIndex(Number(mode.slice(6))) || 'Skill';
  if (mode.startsWith('order-')) return E.tacticalOrders[mode.slice(6)]?.title || 'Order';
  if (mode.startsWith('link-')) return E.linkManeuvers[mode.slice(5)]?.title || 'Squad link';
  return {move:'Move',basic:'Basic Attack',interact:'Interact',assist:'Assist reposition',use:'Use item',handoff:'Hand off',overwatch:'Overwatch'}[mode] || 'Inspect';
}
function tacticalCursorLabel() {
  const cursor=ensureTacticalCursor();
  return drawnTiles.find(t=>t.x===cursor.x&&t.y===cursor.y)?.label || ('Tile '+coordinate(cursor.x,cursor.y));
}
function tacticalNavigator(unit,targets) {
  const friendly=unit.side==='ally';
  return '<section class="tactical-navigator" aria-label="Battlefield navigator"><div class="row spread">' +
    '<strong>Battlefield navigator</strong><span class="tactical-count" data-tactical-count>' +
    (friendly?tacticalModeName()+' · '+targets.length+' selectable tile'+(targets.length===1?'':'s'):'Enemy activation · Inspect only')+'</span></div>' +
    '<p id="tactical-cursor-readout" class="tactical-readout">'+tacticalCursorLabel()+'</p>' +
    '<div class="row tactical-navigation-controls">' +
      button('cursor','Focus map','focus','aria-label="Focus battlefield tile"') +
      button('cursor','Active unit','home','aria-label="Focus active unit tile"') +
      button('cursor','Previous target','previous',targets.length?'':'disabled')+
      button('cursor','Next target','next',targets.length?'':'disabled')+'</div>' +
    '<p id="tactical-map-help" class="tactical-help"><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> Grid coordinates · <kbd>Home</kbd> Active unit · <kbd>Page Up</kbd>/<kbd>Page Down</kbd> Previous/next selectable tile · <kbd>Enter</kbd>/<kbd>Space</kbd> Select · <kbd>Tab</kbd> Leave map. Navigation does not spend actions; use the existing confirmation controls. Assist selects a destination to reposition directly.</p>' +
    '<p class="tactical-feedback" id="tactical-feedback" role="status" aria-live="polite">'+tacticalFeedback+'</p></section>';
}
function tacticalTileElement(x,y) {
  return game.querySelector?.((flatView?'.fallback-board .cell':'.scene .tile-hit')+'[data-value="'+coordinate(x,y)+'"]');
}
function tacticalFeedbackText(value) {
  tacticalFeedback=value;
  const node=game.querySelector?.('#tactical-feedback');
  if(node)node.textContent=value;
}
function syncTacticalCursor() {
  if(state?.phase!=='battle') return;
  const cursor=ensureTacticalCursor(),key=coordinate(cursor.x,cursor.y);
  const selector=flatView?'.fallback-board .cell':'.scene .tile-hit';
  for (const tile of game.querySelectorAll(selector)) {
    const current=tile.dataset.value===key && !tile.disabled;
    tile.tabIndex=current?0:-1;
    tile.classList?.toggle('keyboard-cursor',current&&tacticalCursorVisible);
  }
  const readout=game.querySelector?.('#tactical-cursor-readout');
  if(readout)readout.textContent=tacticalCursorLabel();
}
function focusTacticalCursor(preventScroll=false) {
  if(state?.phase!=='battle') return;
  const cursor=ensureTacticalCursor();
  tacticalCursorVisible=true;
  // A panned/zoomed 3D map can place a focused tile outside the visible scene.
  // Recenter only when necessary and do not persist automatic camera movement.
  if (!flatView) {
    const tile=drawnTiles.find(t=>t.x===cursor.x&&t.y===cursor.y);
    const project=Scene.camera(cameraAngle,false,cameraView);
    const [x,y]=project(cursor.x+.5,cursor.y+.5,tile?.elevation??0);
    if(x<55||x>Scene.width-55||y<40||y>Scene.height-40){
      const center=Scene.camera(cameraAngle,false,{zoom:cameraView.zoom});
      const [cx,cy]=center(cursor.x+.5,cursor.y+.5,tile?.elevation??0);
      cameraView=normalizeBattleView({...cameraView,panX:Scene.width/2-cx,panY:Scene.height/2-cy});
      // Avoid recursive focusing inside render; the caller focuses the newly rendered map.
      render(false,true);
    }
  }
  syncTacticalCursor();
  tacticalTileElement(cursor.x,cursor.y)?.focus({preventScroll});
}
function navigateTacticalCursor(direction) {
  if(state?.phase!=='battle') return;
  const unit=E.active(state),current=ensureTacticalCursor(unit);
  let next=null;
  if(direction==='focus') next=current;
  else if(direction==='home') next={x:unit.x,y:unit.y};
  else if(direction==='next'||direction==='previous'){
    const targets=tacticalTargets(unit),i=targets.findIndex(p=>p.x===current.x&&p.y===current.y);
    if(!targets.length){tacticalFeedbackText('No selectable tiles for this command.');return;}
    next=targets[i<0?(direction==='next'?0:targets.length-1):(i+(direction==='next'?1:-1)+targets.length)%targets.length];
    tacticalFeedbackText('Selectable tile '+(targets.findIndex(p=>p.x===next.x&&p.y===next.y)+1)+' of '+targets.length+'. Press Enter or Space to select.');
  } else {
    const delta={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]}[direction];
    if(!delta)return;
    const map=tacticalMap();
    let x=current.x+delta[0],y=current.y+delta[1];
    while(y>=0&&y<map.length&&x>=0&&x<map[y].length){
      if(tacticalTileExists(x,y)){next={x,y};break;}
      x+=delta[0];y+=delta[1];
    }
    if(!next){tacticalFeedbackText('No navigable tile in that direction.');return;}
    tacticalFeedbackText('');
  }
  if(next&&tacticalTileExists(next.x,next.y)){
    tacticalCursor={x:next.x,y:next.y};focusTacticalCursor();
  }
}
function isTacticalTile(node) {
  return node?.dataset?.action==='tile' && (node.classList?.contains('cell')||node.classList?.contains('tile-hit')||node.classList?.contains('unit-hit'));
}
function adoptTacticalTile(node) {
  if(!isTacticalTile(node)||state?.phase!=='battle')return false;
  const [x,y]=node.dataset.value.split(',').map(Number);
  if(!tacticalTileExists(x,y))return false;
  tacticalCursor={x,y};tacticalCursorVisible=true;syncTacticalCursor();return true;
}

function board(unit) {
  const canMove = unit.side === 'ally' && !state.turn.moved && (!state.turn.acted || state.turn.reposition);
  const paths = new Set(mode === 'move' && canMove ? E.reachable(state, unit).map(p => coordinate(p.x, p.y)) : []);
  const watched = state.units.find(other => other.id === inspected && other.hp > 0);
  const projection = Scene.camera(cameraAngle, false, cameraView);
  const previewRoute = movePreview();
  const threats = threatOverlay ? E.enemyThreats(state, previewRoute?.at(-1)) : null;
  const route = new Map((previewRoute ?? []).map((step, index) => [coordinate(step.x, step.y), index]));
  const aim = attackTargets(unit);
  const assisted = mode === 'assist' && selected ? E.unitAt(state, selected.x, selected.y) : null;
  const assistTiles = new Set(E.assistDestinations(state, assisted).map(p => coordinate(p.x, p.y)));
  const cursor = ensureTacticalCursor(unit);
  const candidates = tacticalTargets(unit);
  const candidateKeys = new Set(candidates.map(p=>coordinate(p.x,p.y)));
  const grid = [];
  const hits = [];
  const actorHits = [];
  drawnTiles = [];
  const mission = E.missionFor(state.episode);
  const stabilization=E.stabilizationStatus(state);
  const yardTileNames = mission.reinforcements && { E: 'Reinforcement entry', S: 'Crew shelter', K: 'Maintenance catwalk', a: 'Cargo gate console' };
  const pumpTileNames = mission.rescueWindow && { P: 'Lift power console', S: 'Maintenance shelter', X: 'Rescue lift', K: 'Control room' };
  mission.map.forEach((row, y) => [...row].forEach((symbol, x) => {
    const actor = E.unitAt(state, x, y);
    const pickup = x === mission.pickup?.x && y === mission.pickup.y && state.pickup;
    const line = mission.gates?.[symbol.toUpperCase()];
    const gateState = line ? state.gates[symbol.toUpperCase()] : '';
    const gate = line && symbol === symbol.toUpperCase();
    const breaker = line && !gate;
    const searchName = state.episode === 'missing' && symbol === 'S' ?
      (y < 3 ? 'North office' : 'South workshop') + (state.searched.includes(coordinate(x, y)) ? ' · Checked' : ' · Unchecked') : '';
    const stationStatus = symbol === 'J' ? 'Control station · ' +
      (Object.values(state.gates).includes('offline') ? 'Awaiting power' : 'Ready') : '';
    const callerConsole = mission.escort?.caller && symbol === 'a';
    const log = state.stationLog;
    const logHere = log && !log.carrier && log.x === x && log.y === y;
    const carriesLog = actor && actor.id === log?.carrier;
    const cargo = mission.cargoName ?? 'station log';
    const logLabel = logHere ? (log.dropped ? 'Dropped ' + cargo : mission.lockdown ? 'Dispatch terminal' : mission.cargoName ? 'Recover ' + cargo : 'Station log terminal') :
      symbol === 'D' ? (mission.lockdown ? 'Dispatch terminal' : mission.cargoName ? cargo + ' terminal' : 'Control booth') : '';
    const tracePanel = mission.tracePanels?.[symbol];
    const yard = E.yardTerrain(x, y, state.episode);
    const annexTileNames = mission.logLockdown && {
      D: 'Authorization log terminal', a: 'Service exit console', H: 'Service extraction', K: 'Observation deck'
    };
    const shieldRelay = mission.commander?.relays[symbol];
    const relayPowered = shieldRelay && state.commander.relays.includes(symbol);
    const pulseMarked = state.commander?.marked.includes(coordinate(x, y));
    const escalationEntry=mission.escalation&&mission.entries.some(([a,b])=>a===x&&b===y);
    const marker=stabilizationTile(stabilization,coordinate(x,y));
    const eng=E.engineeringStatus(state),engSite=eng?.sites.find(z=>z.key===coordinate(x,y)),engCache=eng?.cache===coordinate(x,y),engConsole=eng?.console===coordinate(x,y);
    const engReady=eng?.sites.every(z=>z.integrity===3),engMark=engSite?(engSite.integrity===3?'✓':engSite.integrity===0?'×':String(engSite.integrity)):engCache?(eng.cacheCollected?'✓':'K'):engConsole?(eng.commissioned?'✓':engReady?'◆':'×'):'';
    const engLabel=engSite?engSite.name+' · Integrity '+engSite.integrity+'/3':engCache?'Material cache · '+(eng.cacheCollected?'Collected':'Available'):engConsole?'Field control · '+(eng.commissioned?'Commissioned':engReady?'Ready':'Locked'):'';
    const sig=E.signalStatus(state),sigNode=sig?.nodes.find(n=>n.key===coordinate(x,y)),sigArchive=sig?.archive.key===coordinate(x,y),sigCarrier=Boolean(sig?.carrier&&sig.carrier===actor?.id&&!sig.extracted);
    const sigLabel=sigNode?sigNode.name+' · '+(sig.decoded.includes(sigNode.key)?'Decoded':'Undecoded'):sigArchive?'Evidence archive · '+(sig.carrier?'Recovered':sig.decoded.length===sig.nodes.length?'Ready':'Locked'):sig&&symbol==='X'?'Evidence extraction · Interact as carrier':'';
    const med=E.medicalStatus(state),medPatient=med?.patients.find(p=>p.x===x&&p.y===y),medCache=med?.cache.key===coordinate(x,y),medCarrier=med?.patients.find(p=>p.carrier===actor?.id);
    const medLabel=medPatient?medPatient.name+' · '+medPatient.status:medCache?'Mission kit cache · '+(med.cacheCollected?'Collected':'Available'):med&&symbol==='X'?'Casualty extraction · Interact while carrying':'';
    const routeStatus=E.routingStatus(state),routeNode=routeStatus?.nodes.find(n=>n.x===x&&n.y===y);
    const routeArc=E.routingHazards(state).includes(coordinate(x,y));
    const gridSurge = routeArc||E.gridHazards(state).includes(coordinate(x,y));
    const gridControl = E.gridControls(state).find(c=>c.x===x&&c.y===y);
    const controlZone = mission.controlZones&&E.controlStatus(state).find(zone=>zone.x===x&&zone.y===y);
    const lockedExit=Boolean(mission.evacuation&&symbol==='X'&&!E.evacuationOpen(state));
    const keyLocked=Boolean(logHere&&mission.cargoKeys&&!mission.cargoKeys.every(key=>state.searched.includes(key)));
    const terrain = marker?.label || engLabel || sigLabel || medLabel || (routeNode?routeNode.name+' · Stage '+routeNode.stage+' · '+routeNode.status:'') || (controlZone?controlZone.name+' · '+(controlZone.held?'Occupied by squad':'Not held'):'') || (lockedExit?'Evacuation exit · locked until Warden defeated':'') || (keyLocked?(mission.logisticsPack==='cargo'?'Emergency supplies · locked until both keys recovered':mission.fieldPack==='recovery'?'Service lockbox · locked until both keys recovered':'Archive terminal · locked until both keys recovered'):'') || (shieldRelay ? shieldRelay + ' shield relay · ' + (relayPowered ? 'Online' : 'Offline') : '') || (tracePanel ? tracePanel + ((state.tracePanel === symbol || state.traceActivated?.includes(symbol)) ? ' · Active' : '') :
      mission.tracePanels && symbol === 'R' ? 'Trace relay' : '') || (log?.dropped && logHere ? logLabel : '') || annexTileNames?.[symbol] || yardTileNames?.[symbol] || pumpTileNames?.[symbol] || logLabel || searchName || stationStatus || (callerConsole ? 'Station console · ' + (gateState === 'open' ? 'Restored' : 'Offline') : mission.escort?.caller && symbol === 'X' ? 'Extraction · ' + (state.gates.A === 'open' ? 'Route open' : 'Route sealed') : '') || (line ? line.name + (gate ? ' gate · ' + gateState : ' breaker · ' +
      (gateState === 'offline' ? 'offline' : 'online')) : { '#': 'Wall', W: 'Deep water · Impassable', '~': 'Fire', V: 'Vault relay', C: 'Cover', K: 'High ground', Q: (mission.escalation?'Signal terminal':mission.cargoKeys?'Key terminal':(mission.deepworks||mission.fieldPack==='recon') ? 'Survey bay' : mission.aftermath === 'command' ? 'Dispatch bay' : 'Maintenance bay') + ' · ' + (state.searched.includes(coordinate(x, y)) ? 'Searched' : 'Unchecked'), P: 'Power junction', O: 'Dispatch office', U: 'Service stairs', L: 'Freight lift', R: 'Evacuation relay', S: 'Search site', X: 'Extraction', J: 'Control station', F: 'Departure console' }[symbol] ?? 'Floor');
    const key = coordinate(x, y);
    const danger = threats?.get(key);
    const threat = danger?.length || (!threatOverlay && watched?.side === 'enemy' && symbol !== '#' && symbol !== 'W' && (!gate || gateState === 'open') &&
      E.inRange(watched, { x, y }, E.stats(watched).range, state));
    const supplyTarget = unit.side === 'ally' && (mode === 'use' || mode === 'handoff') &&
      (E.itemTargetAvailable(state, actor, itemIndex, mode === 'handoff') ||
        (mode === 'use' && E.relayPatchAvailable(state, x, y, itemIndex)));
    const coverage = (mode === 'overwatch' && unit.branch === 'Gun' && !state.turn.acted) || unit.overwatch;
    const watchedTile = coverage && symbol !== '#' && symbol !== 'W' && (!gate || gateState === 'open') &&
      E.inRange(unit, { x, y }, E.stats(unit).range, state);
    const tile = { x, y, actor, pickup, threat, gate, gateId: gate ? symbol : '', gateState, breaker, station: symbol === 'J' || symbol === 'F', tracePanel: tracePanel ? symbol : '', traceOnline: Boolean(state.traceActivated?.includes(symbol)), logHere, carriesLog:sigCarrier||carriesLog, ...(marker??{}), ...(engMark?{engineeringMark:engMark}:{}), ...(sigNode||sigArchive?{signalMark:sigNode?(sig.decoded.includes(sigNode.key)?'✓':'?'):sig.carrier?'✓':sig.decoded.length===sig.nodes.length?'◆':'×'}:{}), booth: symbol === 'D', dispatch: symbol === 'O' || symbol === 'D', stairs: symbol === 'U', entry: symbol === 'E'||escalationEntry, water: symbol === 'W', controlRoom: symbol === 'K' || (mission.rescueWindow && symbol === 'P'),
      highGround: yard?.high, coverFacing: yard?.cover, shieldRelay, relayPowered, pulseMarked, gridSurge, gridControl, controlZone, lockedExit,keyLocked,
      elevation: yard ? yard.high ? 0.25 : 0 : symbol === 'W' ? -0.28 : symbol === 'K' || (mission.rescueWindow && symbol === 'P') ? 0.16 : 0, wall: symbol === '#', fire: symbol === '~',
      cover: symbol === 'C', search: symbol === 'S' || symbol === 'Q', extraction: symbol === 'X' || (mission.serviceExit && symbol === 'H'), searched: state.searched.includes(key), relay: symbol === 'R', power: symbol === 'P', lift: symbol === 'L', powered: marker?Boolean(marker.stabilizationSite?.stabilized||marker.stabilizationReady):engSite?engSite.integrity===3:engConsole?Boolean(engReady):engCache?eng.cacheCollected:sigNode?sig.decoded.includes(sigNode.key):sigArchive?Boolean(sig.carrier):routeNode?routeNode.status==='online':state.powered, vault: symbol === 'V', path: paths.has(key), active: actor === unit,
      aim: supplyTarget || assistTiles.has(key) ? 'aid' : aim.tiles.has(key) ? (aim.healing ? 'aid' : 'attack') : watchedTile ? 'overwatch' : '',
      selected: selected?.x === x && selected?.y === y };
    const isCursor=cursor.x===x&&cursor.y===y;
    const keyboardClass=isCursor&&tacticalCursorVisible?' keyboard-cursor':'';
    drawnTiles.push(tile);
    const classes = ['cell', tile.wall && 'wall', tile.water && 'water', tile.fire && 'fire', (tile.vault || tile.power || tile.lift || tile.relay || tile.search || tile.extraction || tile.logHere || tile.booth || tile.tracePanel || gate || breaker || tile.station) && 'vault',
      escalationEntry && 'escalation-entry', pickup && 'pickup', (carriesLog||sigCarrier) && 'cargo-carrier', tile.aim && 'aim-' + tile.aim, tile.path && 'path', threat && 'threat', actor?.side,
      tile.highGround && 'high-ground', pulseMarked && 'command-pulse', marker?.stabilizationHazard && 'stabilization-hazard', marker?.stabilizationNext && 'stabilization-next', gridSurge && 'grid-surge', gridControl && 'grid-control-tile', gridControl?.used && 'grid-control-spent', controlZone && 'control-zone', controlZone?.held && 'zone-held', (lockedExit||keyLocked)&&'objective-locked', shieldRelay && 'shield-relay', tile.coverFacing && 'cover-' + tile.coverFacing, tile.active && 'active', tile.selected && 'target', route.get(key) && 'planned-step', isCursor&&tacticalCursorVisible&&'keyboard-cursor'].filter(Boolean).join(' ');
    const label = [terrain, escalationEntry?'Reserve entry tile':'', gridControl ? gridControl.title+' · '+(gridControl.used?'Spent':'Ready') : '', pulseMarked ? 'Command pulse target' : '', gridSurge ? 'Grid surge · 4 HP at activation end (2 with Guard)' : '', tile.highGround ? 'High ground' : '', tile.coverFacing ? 'Cover faces ' + tile.coverFacing : '', danger?.length ? 'Threatened by ' + danger.map(enemy => enemy.name).join(', ') : '', tile.aim === 'aid' ? 'Valid support target' : tile.aim === 'attack' ? 'Valid attack target' : tile.aim === 'overwatch' ? 'Overwatch coverage' : '', candidateKeys.has(key)?'Selectable for '+tacticalModeName():'',tile.path?'Reachable destination':'',tile.selected?'Selected':'', pickup || '', tile.active ? 'Active unit' : '', carriesLog ? 'Carrying ' + cargo : '', medCarrier?'Carrying '+medCarrier.name:'', sigCarrier?'Carrying evidence':'', actor ? actor.name + ' ' + actor.hp + ' HP ' + statusText(actor) : '',key]
      .filter(Boolean).join(' · ');
    tile.label=label;
    const attributes = ' title="' + label + '" aria-label="' + label + '"';
    const gridTab=' tabindex="'+(flatView&&isCursor&&!tile.wall&&!tile.water?'0':'-1')+'"';
    const sceneTab=' tabindex="'+(!flatView&&isCursor?'0':'-1')+'"';
    grid.push(button('tile', actor ? actor.name[0] + '<span class="hp">' + actor.hp + '</span>' + effectMarkers(actor) + (carriesLog || medCarrier || sigCarrier ? ' ◆' : '')
      : marker?marker.mark:engMark?engMark:sigNode?(sig.decoded.includes(sigNode.key)?'✓':'?'):sigArchive?(sig.carrier?'✓':'◆'):medPatient?({injured:'+',stable:'S',carrying:'↗',evacuated:'✓'}[medPatient.status]):medCache?(med.cacheCollected?'✓':'K'):routeNode?(routeNode.status==='online'?'✓':routeNode.status==='ready'?String(routeNode.stage):routeNode.status==='bypassed'?'×':'◇'):escalationEntry?'↳':gridControl ? (gridControl.used?'×':gridControl.id==='ground'?'⊥':'⇄') : controlZone ? '◎' : lockedExit||keyLocked?'×':gridSurge ? 'ϟ' : pulseMarked ? '!' : tile.traceOnline ? '✓' : logHere ? '◆' : pickup ? '+' : gate ? (gateState === 'open' ? '▱' : ['damaged', 'sealed'].includes(gateState) ? '×' : '▥') : breaker ? (callerConsole || mission.logLockdown ? '◆' : symbol === 'a' ? 'Ⅰ' : 'Ⅱ') : ({ H: '↥', K: '▲', E: '!', N: 'Ⅰ', T: 'Ⅱ', U: '≋', W: '≈', '~': '▲', V: '◇', C: '▧', P: 'ϟ', L: '⇧', R: '◈', S: tile.searched ? '✓' : '?', Q: tile.searched ? '✓' : '?', X: '↥', J: '◆', F: '◆' }[symbol] ?? ''), key,
      'class="' + classes + '"' + attributes + gridTab + (route.get(key) ? ' data-step="' + route.get(key) + '"' : '') + (tile.wall || tile.water ? ' disabled' : '')));
    if (tile.wall || tile.water) return;
    const region = Scene.hitRegion(projection, x, y, actor, tile.elevation);
    hits.push(button('tile', '', key, 'class="tile-hit' + (tile.selected ? ' picked' : '') + keyboardClass + '" style="' +
      region.floor + '"' + attributes + sceneTab));
    if (actor) actorHits.push(button('tile', '', key, 'class="unit-hit' + (tile.selected ? ' picked' : '') + '" style="' + region.unit + '"' +
      attributes + ' tabindex="-1" aria-hidden="true"'));
  }));
  return '<div class="camera-tools row"><span class="tag">Battlefield</span>' +
    button('rotate', 'Rotate left', '-1', flatView ? 'disabled' : '') +
    button('rotate', 'Rotate right', '1', flatView ? 'disabled' : '') +
    button('camera-zoom', 'Zoom out', '-1', flatView || cameraView.zoom <= 0.85 ? 'disabled' : '') +
    button('camera-zoom', 'Zoom in', '1', flatView || cameraView.zoom >= 1.8 ? 'disabled' : '') +
    button('view', flatView ? '3D view' : 'Grid view') +
    (!state.practice ? button('threat-overlay', 'Enemy threat', '', 'aria-pressed="' + threatOverlay + '"' +
      (threatOverlay ? ' class="chosen"' : '')) : '') +
    (!state.practice ? button('position-planner', 'Position planner', '', 'aria-pressed="' + positionPlannerOpen + '"' +
      (positionPlannerOpen ? ' class="chosen"' : '')) : '') +
    '<details class="field-settings" data-key="field-settings"><summary>Battle settings</summary><div class="row">' +
    button('camera-center', 'Center on active unit', '', flatView ? 'disabled' : '') +
    button('camera-reset', 'Reset camera', '', flatView ? 'disabled' : '') + '</div>' +
    (!flatView ? '<div class="row pan-controls" role="group" aria-label="Pan battlefield">' +
      [['left', '←'], ['up', '↑'], ['down', '↓'], ['right', '→']].map(([direction, icon]) =>
        button('camera-pan', icon, direction, 'aria-label="Pan ' + direction + '"')).join('') + '</div>' : '') +
    '<label class="scene-detail">3D graphics ' + select('scene-detail', option('enhanced','Enhanced',sceneDetail) + option('gpu','WebGL2 (experimental)',sceneDetail) +
      option('performance','Performance',sceneDetail), '3D graphics quality') + '</label>' +
    battlePaceControls() + audioControls() + tacticalPreferenceControls() + '</details></div>' +
    (threatOverlay && !state.practice ? '<p class="threat-note">Coral outlines show possible enemy move-and-attack reach on the current board.</p>' : '') +
    tacticalNavigator(unit,candidates) + '<div class="' + (flatView ? 'grid-view' : '') + (tacticalPreferences.visibility==='high'?' tactical-high-visibility':'') + '"><div class="scene" role="group" aria-label="3D tactical map" aria-describedby="tactical-map-help"'+(flatView?' aria-hidden="true"':'')+'>' +
    '<canvas aria-hidden="true"></canvas>' + hits.join('') + actorHits.join('') +
    '<span class="field-location">Lower Section · ' + mission.location + '</span></div>' +
    '<div class="board fallback-board" role="group" aria-label="Tactical grid" aria-describedby="tactical-map-help"'+(!flatView?' aria-hidden="true"':'')+'>' + grid.join('') + '</div></div>' +
    '<details class="field-legend" data-key="field-legend"><summary>Map legend</summary><p class="legend">Fire adds Burn +2 on arrival · + Supplies · ▧ Cover gives +12 AVO' +
    (mission.stabilization?' · S open source · × interlocked · ½ isolated · ✓ sealed · ≋ plume · dot for next round · ◇ purge console · ◆ ready':mission.engineering?' · × damaged/unbuilt or locked · 1/2 integrity · ✓ full · K material cache · ◆ ready control':mission.signal?' · ? signal node · ✓ decoded · ◆ evidence or carrier · ↥ extraction':mission.medical?' · + casualty · S stabilized · K kit cache · ◆ carrier · ↥ extraction':mission.routing?' · Numbered nodes: ready · ◇ locked · ✓ online · × bypassed · ϟ exposed arc':mission.escalation ? ' · ↳ Reserve entry'+(mission.containment?' · ◎ Control stations · Occupy all at round end':'')+(mission.escalationBays?' · ? Terminal record':'')+(mission.defense?' · ◈ Transmission relay':'') : state.workshop ? ' · Simulation arena' : state.practice ? '' : state.episode === 'rescue' ? ' · ◇ Vault relay' : mission.cargoKeys ? (mission.logisticsPack==='cargo'?' · ? Access keys · × Locked supplies · ◆ Supplies · ↥ Extraction':mission.fieldPack==='recovery'?' · ? Key terminals · × Locked lockbox · ◆ Lockbox · ↥ Extraction':' · ? Key terminals · × Locked archive · ◆ Archive · ↥ Extraction') : mission.controlZones ? ' · ◎ Control stations · Occupy both at round end' : mission.evacuation ? ' · × Locked exit · ↥ Open exit · End activation to evacuate' : mission.tracePanels ? ' · Ⅰ North panel · Ⅱ South panel · ◈ Trace relay' : mission.defense ? ' · ◈ Evacuation relay' : mission.logLockdown ? ' · ▲ High ground · ▧ Directional cover · ◆ Log or service console · ↥ Extraction' : mission.stationLog ? ' · ◆ ' + (mission.cargoName ?? 'Station log') + ' · ↥ Extraction' : mission.sweep ? (mission.fieldPack==='recon'?' · ? Survey bay':mission.aftermath === 'command' ? ' · ? Dispatch bay' : ' · ? Maintenance bay') : mission.escort?.caller ? ' · ◆ Station console · ▥ Service exit gate · ↥ Extraction' : mission.reinforcements ? ' · ▲ High ground · ▧ Directional cover (marked edge) · Ⅰ Cargo gate console · ? Crew shelter · ! Reinforcement entry · ↥ Extraction' : mission.gates ? ' · Ⅰ North breaker · Ⅱ South breaker · ▥ Offline · ▱ Open · × Damaged · ◆ Control station' : mission.departure ? ' · ◆ Departure console · ◈ Signal · ↥ Transport' : mission.rescueWindow ? ' · ≈ Deep water · ϟ Lift power · ? Shelter · ↥ Rescue lift' : mission.escort ? ' · ? Search site · ↥ Extraction' : ' · ϟ Power junction · ⇧ Freight lift') + '</p>' +
    (['surge','gridcontrol'].includes(state.directive)?'<p class="legend">Amber ϟ = grid surge · 4 HP damage at activation end (Guard: 2); alternates each round.</p>':'') +
    (mission.escalation?'<p class="legend">Marked reserve entry tiles are walkable; occupied entries may delay arrivals.</p>':'')+
    (state.directive==='gridcontrol'?'<p class="legend">Lavender ⊥ Grounding Station · ⇄ Phase Switch · × Spent console. Both are walkable floor.</p>':'') +
    '<p class="legend aim-legend">Violet move · Coral attack target · Teal support target · Gold Overwatch coverage</p><p class="legend">3D markers: ◇ interact · ↥ extraction · ◆ cargo · ▣ Guard · ◎ Overwatch</p>' +
    '<p class="legend">Select an enemy or its initiative entry to inspect basic attack range from its current tile.</p></details>';
}

function rescueTip(unit) {
  if (state.episode !== 'rescue' || rescueTipsDismissed || unit.side !== 'ally' ||
      (E.episodeClears(profile, 'rescue') && !replayRescueTips)) return '';

  const relay = { x: 9, y: 1 };
  let tip;
  if (state.turn.reposition && !state.turn.moved && !unit.status.root) {
    tip = 'You can still reposition. Choose a highlighted tile or end the activation.';
  } else if (state.turn.acted) {
    tip = 'Choose End activation when you’re ready to pass control.';
  } else if (mode === 'interact' || E.distance(unit, relay) <= 1) {
    tip = 'Stand on or beside the vault relay. Choose Interact, select the relay, then Confirm to free the crew.';
  } else if (mode === 'use' || mode === 'handoff') {
    tip = 'Choose a supply, then choose an eligible ally. Use a Medkit to restore HP or hand it to an adjacent ally with room.';
  } else if (mode === 'link-assault' || mode === 'basic' || mode.startsWith('skill-')) {
    tip = 'Choose a highlighted target. HIT raises the chance to connect, while AVO and cover lower it. A surviving defender may counter after a hit if you are in reach.';
  } else if (mode === 'move' && state.turn.moved) {
    tip = 'Choose Basic Attack to preview enemies in reach, or end the activation to move the next recruit.';
  } else {
    tip = 'Choose a highlighted tile, review the route, then confirm. Cover improves Avoid and fire applies Burn. Reach the vault relay through the central breach or south passage.';
  }

  return '<div class="rescue-tip row spread"><p role="status">' + tip + '</p>' +
    button('dismiss-rescue-tips', 'Hide mission tips') + '</div>';
}

function annexProgress() {
  const mission = E.episodes.missing;
  const crewOut = E.missionSummary(state).crewExtracted;
  return '<ul class="annex-progress row" aria-label="Rescue progress">' +
    mission.map.flatMap((row, y) => [...row].flatMap((symbol, x) => {
      if (symbol !== 'S') return [];
      const room = y < 3 ? 'North office' : 'South workshop';
      const checked = state.searched.includes(coordinate(x, y));
      return '<li>' + room + ' · ' + (checked ? 'Checked' : 'Unchecked') + '</li>';
    })).join('') + '<li>Crew at extraction · ' + crewOut + '/' + mission.escort.count + '</li></ul>';
}

function callerProgress(unit) {
  const len = state.units.find(actor => actor.civilian);
  const open = state.gates.A === 'open';
  const ready = !len ? 'Waiting for release' : len.extracted ? 'Extracted' :
    len.hp <= 0 ? 'Incapacitated' : unit === len ? 'Active now' :
    !state.order.includes(len.id) ? 'Joins next round' :
    state.order.indexOf(len.id) > state.index ? 'Scheduled this round' : 'Acted this round';
  const atExit = len && len.hp > 0 && E.missionFor(state.episode).map[len.y][len.x] === 'X';
  return '<ul class="annex-progress row" aria-label="Rescue progress">' +
    '<li>Service exit · ' + (open ? 'Open' : 'Sealed') + '</li><li>Len · ' + ready +
    '</li><li>Extraction · ' + (len?.extracted ? 'Complete' : atExit ? 'End Len’s activation' :
      open ? 'Southwest tile' : 'Behind sealed gate') + '</li></ul>';
}

function boardingRoster() {
  return '<ul class="annex-progress row" aria-label="Squad boarding status">' +
    state.units.filter(unit => unit.side === 'ally' && !unit.civilian).map(unit =>
      '<li>' + unit.name + ' · ' + (unit.extracted ? 'Aboard' : unit.hp > 0 ? 'Pending' : 'Incapacitated') + '</li>'
    ).join('') + '</ul>';
}

const squadRadio = {
  rescue: [
    ['arrival', () => true, [
      ['rook', 'We’re through the breach. Vault team, move up.'],
      ['iven', 'The central lane is exposed. Check the south passage if it gets crowded.']
    ]],
    ['vault-open', battle => battle.phase === 'victory', [
      ['nera', 'The vault’s open. Take your time on the threshold. We’re right here.'],
      ['rook', 'Clear a path and keep them together.']
    ]]
  ],
  service: [
    ['lift-power', battle => battle.powered, [
      ['iven', 'The lift motor’s running. We have power at the landing.'],
      ['nera', 'Tell the crew we’re ready. Keep the way to the lift clear.']
    ]]
  ],
  siege: [
    ['relay-hit', battle => battle.relayIntegrity < E.episodes.siege.defense.integrity, [
      ['iven', 'The relay took a hit. We’re still transmitting.'],
      ['tarn', 'Hold this lane. Someone watch the other approach.']
    ]]
  ],
  missing: [
    ['crew-found', battle => battle.units.some(unit => unit.civilian), [
      ['nera', 'We found them. Give them room to move.'],
      ['rook', 'Lead them out. Call out if they need a stop.']
    ]]
  ],
  blackout: [
    ['breakers-online', battle => Object.values(battle.gates).every(gate => gate !== 'offline'), [
      ['iven', 'Both breakers are live. The station should answer now.'],
      ['rook', 'Then let’s get to it before the next gate drops.']
    ]]
  ],
  signalorigin: [
    ['trace-start', battle => battle.traceStart !== undefined, [
      ['iven', 'The relay is tracing the command. Keep the patrol away from it.'],
      ['nera', 'Watch the other approach. We need the relay intact until the trace finishes.']
    ]]
  ],
  secondsignal: [
    ['caller-released', battle => battle.gates.A === 'open', [
      ['nera', 'Len, stay with us. The service exit is open.'],
      ['iven', 'The southwest gate leads to extraction. Keep the lane clear.']
    ]]
  ],
  lastlight: [
    ['squad-boarding', battle => battle.departureStage === 'board', [
      ['tarn', 'The platform’s clear enough. Squad, move to the transport.'],
      ['nera', 'Call in as you board. We need a head count.']
    ]]
  ]
};

function finaleRadio(battle) {
  const { crewExtracted, squadBoarded, deployed } = E.missionSummary(battle);
  const crewTotal = E.episodes.lastlight.departure.crew.length;
  const crew = crewExtracted === crewTotal ? 'Both crew members made it aboard.' :
    crewExtracted + ' of ' + crewTotal + ' crew members made it aboard.';
  const squad = squadBoarded === deployed ? 'The whole squad is aboard. Close the doors.' :
    squadBoarded + ' of ' + deployed + ' recruits made it aboard. Send Command the names of anyone missing.';
  return [['nera', crew], ['rook', squad]];
}

function recordSquadRadio(battle) {
  const exchanges = squadRadio[battle.episode];
  if (!exchanges) return;
  const heard = battle.radioEvents ??= [];
  for (const [id, reached] of exchanges) {
    if (!heard.includes(id) && reached(battle)) heard.push(id);
  }
}

function squadRadioPanel(battle) {
  const exchanges = squadRadio[battle.episode] ?? [];
  const latest = exchanges.find(([id]) => id === battle.radioEvents?.at(-1));
  const lines = battle.episode === 'lastlight' && battle.phase === 'victory' ? finaleRadio(battle) : latest?.[2];
  if (!lines) return '';
  const speakers = new Map(E.roster(battle.snapshot).map(unit => [unit.id, unit.name]));
  const available = new Set(battle.units.filter(unit => unit.side === 'ally' && !unit.civilian && unit.hp > 0)
    .filter(unit => battle.phase !== 'victory' || battle.episode !== 'lastlight' || unit.extracted)
    .map(unit => unit.id));
  return '<section class="panel squad-radio" aria-label="Squad radio"><h3>Squad radio</h3>' +
    lines.map(([id, line]) => {
      const speaker = available.has(id) ? speakers.get(id) : 'Field Command';
      return '<p><strong>' + speaker + '</strong> · ' + line + '</p>';
    }).join('') + '</section>';
}

function battle() {
  const unit = E.active(state);
  const enemy = unit.side === 'enemy';
  const mission = E.battleMission(state);
  const { defense, escort, gates: junction, departure } = mission;
  const summary = departure ? E.missionSummary(state) : null;
  const departureObjective = departure && {
    controls: '1 / 3 · Open the boarding lane at the far console',
    hold: '2 / 3 · Signal ' + state.relayIntegrity + '/' + departure.integrity +
      ' · Full rounds held ' + Math.min(state.departureHeld ?? 0, departure.rounds) + '/' + departure.rounds +
      ' · Crew boarded ' + summary.crewExtracted + '/' + departure.crew.length,
    board: '3 / 3 · End each surviving recruit’s turn on the transport tile · Squad aboard ' + summary.squadBoarded
  }[state.departureStage];
  const practiceObjective = state.practice && E.drills[state.practice.drill].objective;
  const callerObjective = escort?.caller && (state.gates.A === 'open' ?
    'Service exit open · Escort Len to extraction and end Len’s activation there' :
    'Restore the service exit at the station console');
  const log = state.stationLog;
  const logCarrier = log?.carrier && state.units.find(actor => actor.id === log.carrier);
  const cargo = mission.cargoName ?? 'station log';
  const logObjective = log && (logCarrier ? logCarrier.name + ' carries the ' + cargo + ' · End their activation on extraction' :
    'Use Interact to ' + (log.dropped ? 'recover the dropped ' + cargo + ' at tile ' + coordinate(log.x, log.y) :
      'collect the ' + cargo + (mission.lockdown ? ' at the dispatch terminal' : mission.cargoName ? ' at the loading station' : ' at the control booth')));
  const civicObjective = mission.aftermath === 'broadcast' && (state.searched.length ? 'Evacuees at west dispatch · ' + E.missionSummary(state).crewExtracted + '/2' : 'Search the east shelter');
  const sweepObjective = mission.sweep && (mission.fieldPack==='recon'?'Survey sites checked ':'Bays searched ') + state.searched.length + '/' + (mission.sweepCount??2) + ' · Patrol remaining ' +
    E.live(state).filter(actor => actor.side === 'enemy').length;
  const traceObjective = mission.tracePanels && (state.traceStart === undefined ?
    (mission.traceRequired===2 ? 'Activate both panels · '+(state.traceActivated?.length??0)+'/2 online' : 'Start the trace at either access panel using Interact') :
    'Trace active · Relay ' + state.relayIntegrity + '/' + defense.integrity + ' · Full rounds held ' +
    Math.max(0, state.round - state.traceStart - 1) + '/' + defense.rounds);
  const timedCargoObjective = mission.pickupDeadline && (state.lockdownDeadline === undefined ?
    'Collect the ' + cargo + ' to start the countdown · ' + logObjective :
    'Loading deck closes at end of round ' + state.lockdownDeadline + ' · ' + logObjective);
  const exchangeObjective = mission.lockdown && (state.lockdownDeadline === undefined ?
    'Enter dispatch to start the countdown · ' + logObjective :
    'Lockdown at end of round ' + state.lockdownDeadline + ' · ' + logObjective);
  const pumpObjective = mission.rescueWindow && (!state.powered ? 'Restore lift power at the control room console' :
    (state.searched.length ? 'Escort both workers to the lift · Crew aboard ' + E.missionSummary(state).crewExtracted + '/2' :
      'Lift powered · Search the maintenance shelter') + ' · Lift shuts down at end of round ' + state.rescueDeadline);
  const wave = mission.reinforcements?.[E.battleDifficulty(state)];
  const waveStatus = !wave ? '' : (state.reinforcementsArrived ?? 0) >= wave.count ?
    ' · Reinforcements arrived' : state.round >= wave.round ? ' · Reinforcements waiting at south entry' :
      ' · Reinforcements in ' + (wave.round - state.round) + ' round(s) · South entry';
  const yardObjective = (state.searched.length ?
    'Escort crew to dispatch · Extracted ' + E.missionSummary(state).crewExtracted + '/2' : 'Reach the east crew shelter') +
    ' · Cargo gate ' + (state.gates?.A === 'open' ? 'open' : 'closed') + waveStatus;
  const annexObjective = mission.logLockdown && ((state.lockdownDeadline === undefined ?
    'Take the authorization log to start lockdown' : logCarrier ?
      logCarrier.name + ' carries the log · Extract by the end of round ' + state.lockdownDeadline :
      'Recover the dropped log · Extract by the end of round ' + state.lockdownDeadline) +
    ' · Service exit ' + (state.gates.A === 'open' ? 'open' : 'sealed') +
    ' · Shutters ' + Object.keys(mission.shutters).filter(id => state.gates[id] === 'sealed').length + '/2 closed');
  const command = state.commander;
  const bossObjective = command && (command.relays.length ? 'Phase 1 · Disable the shield relays · ' +
    (2 - command.relays.length) + '/2 offline' : command.marked.length ?
    (command.surge ? 'Phase 3 · Sentinel surge incoming · wider marked area and +2 damage' : 'Phase 2 · Command pulse incoming on marked tiles at the commander’s next activation') :
    command.recovering ? 'Phase 2 · Commander recovering · +4 base damage and no counters' :
    'Phase 2 · Shield down · Defeat the '+(mission.deepworks?'Iron Sentinel':'commander'));
  const glasslineObjective=mission.cargoKeys?(state.searched.length<mission.cargoKeys.length?
    'Terminal keys '+state.searched.length+'/'+mission.cargoKeys.length+' · Recover both before opening the '+((mission.fieldPack==='recovery'||mission.logisticsPack==='cargo')?mission.cargoName:'archive'):
    'Both keys recovered · '+(state.lockdownDeadline===undefined?'Collect the '+((mission.fieldPack==='recovery'||mission.logisticsPack==='cargo')?mission.cargoName:'archive')+' to start the timer':logObjective+' · Extract by end of round '+state.lockdownDeadline)):
    mission.controlZones? 'Stations '+E.controlStatus(state).filter(z=>z.held).length+'/2 occupied · Consecutive round-end holds '+state.controlHeld+'/'+E.controlRequired(state):
    mission.evacuation?(!E.evacuationOpen(state)?'Defeat the '+(mission.exitGuard??'Aperture Warden')+' · exits locked':
      'Exit open · Squad evacuated '+E.missionSummary(state).squadBoarded+'/'+E.missionSummary(state).deployed+' · '+(state.evacStart===undefined?'First departure starts the timer':'Exit closes at end of round '+E.evacuationDeadline(state))):'';
  const esc=E.escalationStatus(state);
  const escObjective=esc?(esc.complete?(mission.containment?'Final phase · Hold '+E.controlStatus(state).filter(z=>z.held).length+'/'+mission.controlZones.length+' stations · Streak '+state.controlHeld+'/'+E.controlRequired(state):'Final phase · Clear remaining hostiles'):'Repel incoming reinforcements')+' · Waves '+esc.wavesArrived+'/'+esc.totalWaves+' · Deadline R'+esc.deadline+
    (mission.escalationBays?' · Terminals '+esc.secured+'/2 '+(esc.complete?'available':'locked'):'')+(mission.defense?' · Relay '+state.relayIntegrity+'/'+mission.defense.integrity:''):'';
  const eng=E.engineeringStatus(state);
  const stability=E.stabilizationStatus(state);
  const stabilizationObjective=stability?(stability.ready?'Purge at '+stability.console:'Sources sealed '+stability.sites.filter(z=>z.stabilized).length+'/'+stability.sites.length)+' · Deadline R'+stability.deadline:'';
  const engineeringObjective=eng?'Installations '+eng.sites.filter(z=>z.integrity===3).length+'/'+eng.sites.length+' · Materials '+eng.materials+' · Deadline R'+eng.deadline:'';
  const sig=E.signalStatus(state);
  const signalObjective=sig?'Signals '+sig.decoded.length+'/'+sig.nodes.length+' · Alert '+sig.alert+'/'+sig.limit+' · Deadline R'+sig.deadline:'';
  const med=E.medicalStatus(state);
  const medicalObjective=med?'Evacuated '+med.evacuated+'/'+med.patients.length+' · Mission kits '+med.kits+' · Deadline R'+med.deadline:'';
  const restoration=E.routingStatus(state);
  const restorationObjective=restoration?'Restoration '+restoration.stage+'/'+restoration.total+' · Next: '+restoration.nodes.filter(n=>n.status==='ready').map(n=>n.name+' ('+n.key+')').join(' or ')+' · Deadline R'+restoration.deadline:'';
  const objective = state.workshop ? mission.objective+' · Opponents remaining '+E.live(state).filter(u=>u.side==='enemy').length : stabilizationObjective || engineeringObjective || signalObjective || medicalObjective || restorationObjective || escObjective || glasslineObjective || civicObjective || bossObjective || (mission.logLockdown && annexObjective) || (mission.reinforcements && yardObjective) || practiceObjective || pumpObjective || callerObjective || exchangeObjective || timedCargoObjective || logObjective || sweepObjective || traceObjective || (departureObjective ?? (junction ? (Object.values(state.gates).includes('offline') ?
    'Activate both breakers' : 'Both breakers online · Reach the control station') +
    ' · ' + Object.entries(junction).map(([id, gate]) => (id === 'A' ? 'Ⅰ ' : 'Ⅱ ') + gate.name + ' gate ' + state.gates[id]).join(' · ') :
    escort ? (state.units.some(actor => actor.civilian) ?
    '↥ End crew activations on extraction · Crew out ' + E.missionSummary(state).crewExtracted + '/' + escort.count+(escort.screenRange?' · Living escort required within '+escort.screenRange+' tiles':'') :
    (mission.escort.screenRange?'Search the east freight shelter using Interact':'Search the north office or south workshop using Interact')) : defense ? '◈ Relay integrity ' + state.relayIntegrity + '/' + defense.integrity +
    ' · Rounds held ' + (state.round - 1) + '/' + defense.rounds : state.episode === 'rescue' ? '◇ Reach the vault relay and release the crew' :
    state.powered ? '⇧ Board the freight lift · Lift online · Move onto the lift and Interact' :
      'ϟ Restore lift power at the south junction'));
  const timeline = state.order.map(id => {
    const actor = state.units.find(other => other.id === id);
    const timing = initiativeLabel(actor);
    return button('inspect', '<span>' + actor.name + '</span><small>' + timing +
      ' · SPD ' + state.initiative[id] + (actor.status.pendingSlow ? ' ↓' : '') + '</small>', id,
    'aria-pressed="' + (id === inspected) + '" class="' +
      (timing === 'Now' ? 'chosen' : timing === 'Next' ? 'initiative-next' : timing === 'Reserved' ? 'initiative-reserved' :
        ['Acted', 'Extracted', 'Down'].includes(timing) ? 'spent' : '') + '"');
  }).join('');
  const watched = state.units.find(other => other.id === inspected);
  const stats = E.stats(watched ?? unit);
  const info = watched ?? unit;
  return '<section class="panel battle-heading"><div class="row spread"><h2>Round ' + state.round +
    (state.practice ? '' : ' · ' + E.difficulties[E.battleDifficulty(state)].label) + '</h2>' +
    (state.academy ? academyControls() : state.workshop ? workshopControls() : state.practice ? trainingControls() : '<div class="row">' +
      (state.episode === 'rescue' && (rescueTipsDismissed || (E.episodeClears(profile, 'rescue') && !replayRescueTips)) ?
        button('show-rescue-tips', 'Show mission tips') : '') + button('suspend-battle', 'Suspend battle') + button('abort', state.gauntlet?'Abort gauntlet':'Abort to prep') + '</div>') + '</div><div class="timeline" aria-label="Initiative">' + timeline + '</div></section>' +
    '<div class="battle"><div class="battlefield"><section class="panel field-panel">' +
     '<p class="objective"><strong>Objective</strong> · ' + objective + '</p>' + (state.academy?academyChecklist():'') +
    (state.fieldTour?'<div class="gauntlet-battle"><strong>Custom Field Tour · Leg '+(state.fieldTour.leg+1)+' / '+state.fieldTour.route.length+'</strong><span>Normal operation rules and rewards</span></div>':'')+
    (state.gauntlet?'<div class="gauntlet-battle"><strong>'+E.gauntlets[state.gauntlet.id].title+' · Leg '+(state.gauntlet.leg+1)+'/3</strong><span>'+E.gauntletBudget(state)+' shared uses left · Keep all four recruits standing</span></div>':'')+
    (mission.escalation?escalationBattlePanel(state):'')+routingBattlePanel(state)+medicalBattlePanel(state)+signalBattlePanel(state)+stabilizationBattlePanel(state)+engineeringBattlePanel(state)+
    (mission.controlZones?'<div class="glassline-objective">'+E.controlStatus(state).map(z=>'<span class="'+(z.held?'zone-ready':'zone-wait')+'">'+z.name+' · '+(z.held?'Held':'Not held')+'</span>').join('')+'</div>':'')+
    (mission.escort?.screenRange&&state.units.some(u=>u.civilian)?'<div class="glassline-objective">'+state.units.filter(u=>u.civilian).map(u=>{const protector=E.escortScreen(state,u);return '<span class="'+(u.extracted||protector?'zone-ready':'zone-wait')+'">'+u.name+' · '+(u.extracted?'Escorted out':u.hp<=0?'Lost':protector?'Escorted by '+protector.name:'No recruit within '+mission.escort.screenRange+' tiles')+'</span>';}).join('')+'</div>':'')+
    (mission.evacuation&&E.evacuationOpen(state)?'<div class="glassline-objective">'+state.units.filter(u=>u.side==='ally'&&!u.civilian).map(u=>'<span class="'+(u.extracted?'zone-ready':'zone-wait')+'">'+u.name+' · '+(u.extracted?'Evacuated':'On field')+'</span>').join('')+'</div>':'')+
    (state.directive?'<section class="directive-battle"><strong>'+E.fieldDirectives[state.directive].title+'</strong><p>'+E.fieldDirectives[state.directive].detail+'</p>'+(state.directive==='surge'?'<p class="directive-inline">Round '+state.round+' marked tiles: '+E.gridHazards(state).join(' · ')+'</p>':'')+gridControlHUD()+'</section>':'') +
    (state.patrol?'<section class="patrol-battle"><strong>'+E.patrolFormations[state.patrol].title+'</strong><p>Patrol replay · Standard rewards</p>'+(E.specialistEncounter(state.patrol)?'<p>Inspect hostiles to see their ability, range and live cooldown.</p>':'')+'</section>':'')+
    (escort?.caller ? callerProgress(unit) : state.episode === 'missing' ? annexProgress() : '') + (state.departureStage === 'board' ? boardingRoster() : '') + rescueTip(unit) + board(unit) + positionPlanner(unit) + '</section>' +
    combatOutcome() + squadRadioPanel(state) + '<section class="panel"><h3>Field log</h3><ol class="log">' +
    state.log.slice(0, 12).map(line => '<li>' + line + '</li>').join('') + '</ol></section></div>' +
    '<aside class="battle-sidebar" aria-label="Battle commands"><section class="panel command"><div><span class="tag">' + (enemy ? 'Enemy activation' : unit.civilian ? 'Crew activation' : 'Squad activation') +
    '</span><h2>' + unit.name + '</h2>' + activationStatus(unit) + '</div>' + (enemy ? '<p>Resolving enemy action…</p>' : commands(unit) + (tacticalPreferences.shortcuts?'<p class="shortcut-guide"><kbd>M</kbd> Move · <kbd>A</kbd> Attack · <kbd>I</kbd> Interact · <kbd>1</kbd>–<kbd>3</kbd> Equipped skills · <kbd>U</kbd> Use item · <kbd>H</kbd> Hand off · <kbd>E</kbd> End activation · <kbd>Esc</kbd> Cancel pending confirmation</p>':'<p class="shortcut-guide">Single-key shortcuts off. Use the action controls and map navigation.</p>')) +
    '<p class="notice battle-notice" role="status">' + message + '</p></section><section class="panel unit-inspection"><h3>' + info.name +
    ' · ' + info.branch + '</h3><p class="muted">Initiative: ' + initiativeLabel(info) + '</p><p>' + info.hp + '/' + info.maxHP + ' HP · ' +
    (info.civilian ? 'Unarmed' : info.counter ? 'Counter available' : 'Counter spent') + '</p><p class="stats">ATK ' + stats.attack +
    ' · DEF ' + stats.defense + ' · SPD ' + stats.speed + ' · DEX ' + stats.dex + ' · MOV ' + stats.move +
    ' · HIT ' + stats.hit + ' · AVO ' + stats.avo + ' · CRIT ' + stats.crit + '% · RNG ' +
    stats.range.join('–') + '</p><p class="muted">' + (statusText(info) || 'No active statuses') +
    '</p>'+(state.enemyAI&&info.side==='enemy'&&info.id!==mission.commander?.id?enemyRoleNote(info,state.enemyAI,E.battleDifficulty(state)):'')+(info.side==='enemy'?enemyAbilityNote(info,true):'')+'</section></aside></div>';
}

function combatOutcome() {
  if (!combatReport.length) return '';
  return '<section class="combat-outcome" aria-label="Latest exchange" role="status"><h3>Latest exchange</h3><ul>' +
    combatReport.map(attack => {
      const result = attack.aid ? [attack.heal ? '+' + attack.healing + ' HP' : '', attack.aidLabel].filter(Boolean).join(' · ') :
        attack.damage ? (attack.critical ? 'Critical · ' : '') + (attack.blocked ? 'Guarded · ' : '') + attack.damage + ' damage' : 'Dodge';
      return '<li class="' + (attack.aid ? 'exchange-aid' : attack.critical ? 'exchange-critical' : '') + '">' +
        (attack.retaliation ? 'Counter · ' : '') + attack.fromName + ' → ' + attack.toName +
        (attack.link ? ' · '+attack.link : attack.technique ? ' · ' + attack.technique : attack.aid ? ' · ' + attack.name : '') +
        ' · ' + result + (attack.effect ? ' · ' + attack.effect.toUpperCase() : '') + '</li>';
    }).join('') + '</ul></section>';
}

function activationStatus(unit) {
  const { acted, moved, reposition } = state.turn;
  const movement = moved ? 'Spent' : unit.status.root ? 'Rooted' :
    acted && !reposition ? 'Closed' : E.reachable(state, unit).length ?
      (acted ? (state.turn.advanceLimit?'Advance · max 2 tiles':'Reposition') : 'Ready') : 'No open tile';
  const action = unit.civilian ? 'Unarmed' : acted ? 'Spent' : 'Ready';
  const counter = unit.civilian ? 'Unarmed' : unit.status.stun ? 'Stunned' : unit.counter ? 'Ready' : 'Spent';
  return '<p class="activation-hp">' + unit.hp + '/' + unit.maxHP + ' HP</p>' +
    '<dl class="activation-status" aria-label="Remaining activation">' +
    [['Move', movement], ['Action', action], ['Counter', counter]].map(([label, value]) =>
      '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>').join('') + '</dl>';
}

function tacticalOrderPanel(unit) {
  if (!state.tactical || !state.tactical.capacity || (state.academy?.lesson==='commander'&&E.academyStage(state)!==1)) return '';
  const left=E.ordersRemaining(state);
  const spent=state.tactical.used.some(order=>order.round===state.round);
  return '<section class="tactical-orders"><div class="row spread"><h3>Tactical orders</h3><span class="order-balance">'+left+' / '+state.tactical.capacity+'</span></div>'+
    '<p class="muted">'+(spent?'Order issued this round.':!left?'All orders spent.':'One order per round · uses normal action.')+'</p>'+
    '<div class="order-options">'+Object.entries(E.tacticalOrders).map(([id,order])=>{
      const viable=id==='advance'?!E.orderBlock(state,id,unit):E.live(state).some(target=>!E.orderBlock(state,id,target));
      return '<div>'+button('mode',order.title,'order-'+id,(mode==='order-'+id?'class="chosen" ':'')+(!viable?'disabled':''))+'<small>'+order.detail+'</small></div>';
    }).join('')+'</div></section>';
}
function squadLinkPanel(unit) {
  if(!state.links?.capacity||(state.academy?.lesson==='commander'&&E.academyStage(state)!==3))return '';
  const remaining=E.linksRemaining(state), usedRound=state.links.used.some(entry=>entry.round===state.round);
  const assault=E.live(state).some(target=>E.linkPartners(state,'assault',target).length);
  const exchange=E.linkPartners(state,'exchange').length>0;
  const partners=E.live(state).filter(other=>other.side==='ally'&&!other.civilian&&other.id!==unit.id&&E.bondCount(state.snapshot,unit.id,other.id)>=E.bondClearTarget);
  return '<section class="tactical-orders squad-links" aria-label="Squad link maneuvers"><div class="row spread"><h3>Squad links</h3><span class="order-balance">'+remaining+' / '+state.links.capacity+'</span></div>'+
    '<p class="muted">'+(!remaining?'All links spent.':usedRound?'Link issued this round.':'One use per pair and round · partner spends counter.')+'</p>'+
    '<p class="link-partners">'+(partners.length?'Bonded on field: '+partners.map(p=>{const used=state.links.used.some(e=>[e.actor,e.partner].includes(unit.id)&&[e.actor,e.partner].includes(p.id));return p.name+(used?' (pair spent)':p.status.stun?' (stunned)':!p.counter?' (counter spent)':'');}).join(' · '):'No bonded partner on the field.')+'</p>'+
    '<div class="order-options">'+Object.entries(E.linkManeuvers).map(([id,maneuver])=>'<div>'+
      button('mode',maneuver.title,'link-'+id,(mode==='link-'+id?'class="chosen" ':'')+(!(id==='assault'?assault:exchange)?'disabled':''))+
      '<small>'+maneuver.detail+'</small></div>').join('')+'</div></section>';
}
function reservePanel(unit) {
  if(!state.reserve?.capacity||(state.academy?.lesson==='commander'&&E.academyStage(state)!==2))return '';
  const remaining=E.reservesRemaining(state);
  const usedRound=state.reserve.used.some(entry=>entry.round===state.round);
  const targets=E.reserveTargets(state);
  const reason=!remaining?'All Reserve Activations spent.':usedRound?'Reserve Activation used this round.':
    state.turn.moved||state.turn.acted?'Reserve before moving or acting.':!targets.length?'No eligible later combatant.':'Choose when this recruit will act in this round.';
  return '<section class="tactical-orders reserve-panel" aria-label="Reserve Activation"><div class="row spread"><h3>Reserve Activation</h3><span class="order-balance">'+remaining+' / '+state.reserve.capacity+'</span></div>'+
    '<p class="muted">'+reason+'</p>'+
    (targets.length?'<details data-key="reserve-'+unit.id+'"><summary>Choose a later activation</summary><p class="muted">Spend one reserve charge; retain your move and action. The other turns keep their order. Guard and Overwatch have already expired; counters do not refresh.</p>'+
      '<div class="order-options">'+targets.map(after=>{
        const between=state.order.slice(state.index+1,state.order.indexOf(after.id)+1)
          .map(id=>state.units.find(a=>a.id===id)).filter(a=>a.hp>0&&!a.extracted&&!a.status.stun);
        return '<div>'+button('reserve-activation','Hold until after '+after.name,after.id,'aria-label="Reserve '+unit.name+' until after '+after.name+'"')+
          '<small>Before '+unit.name+': '+between.map(a=>a.name+(a.side==='enemy'?' (hostile)':'')).join(' → ')+'</small></div>';
      }).join('')+'</div></details>':'')+'</section>';
}
function commands(unit) {
  const { acted, moved, reposition } = state.turn;
  const cmd = (value, label, disabled) => {
    const key={move:'M',basic:'A',interact:'I',use:'U',handoff:'H'}[value] ||
      (value.startsWith('skill-') ? String(unit.skills.indexOf(skillByIndex(Number(value.slice(6))))+1) : '');
    return button('mode',label,value,(mode===value?'class="chosen" ':'')+
      (!disabled&&tacticalPreferences.shortcuts&&key&&key!=='0'?'aria-keyshortcuts="'+key+'" ':'')+
      (disabled?'disabled':''));
  };
  const endAttrs='class="primary"'+(tacticalPreferences.shortcuts?' aria-keyshortcuts="E"':'');
  if (unit.civilian) return cmd('move', 'Move', moved || unit.status.root) +
    '<p>Move to safety. End this activation on the extraction tile to leave.</p>' + preview(unit) +
    button('end', 'End activation', '', endAttrs);
  let html = '<div class="row">' + cmd('move', 'Move', moved || (acted && !reposition) || unit.status.root) +
    cmd('basic', 'Basic Attack', acted) + cmd('interact', 'Interact', acted) +
    button('guard', 'Guard +' + E.guardBonus(unit) + ' DEF', '', acted ? 'disabled' : '') + '</div><div class="row">';
  for (const name of unit.skills) {
    const remaining = E.ready(unit, name);
    html += cmd('skill-' + indexOfSkill(name), name + (E.isTechnique(name) ? ' · Technique' : '') + (remaining ?
      ' · ready act. ' + unit.cooldowns[name] + ' (' + remaining + ' away)' : ''), acted || remaining);
  }
  html += '</div>';
  if (unit.items.length) {
    html += '<div class="row">' + select('battle-item', unit.items.map((name, index) =>
      option(String(index), name + ' · ' + E.items[name].description, String(itemIndex))).join(''), 'Carried item') +
      cmd('use', E.supplySealed(state)?'Use item · sealed':E.gauntletSupplyBlocked(state)?'Use item · budget exhausted':'Use item', acted || E.supplySealed(state) || E.gauntletSupplyBlocked(state)) + cmd('handoff', 'Hand off', acted) + '</div>';
  }
  if (unit.branch === 'Gun') html += cmd('overwatch', 'Preview Overwatch', acted);
  if (unit.technician) html += cmd('assist', 'Assist reposition', acted);
  return '<div class="action-preview">' + preview(unit) + '</div><div class="action-options">' + html + '</div>' + squadLinkPanel(unit) + tacticalOrderPanel(unit) + reservePanel(unit) + (endConfirmation ?
    '<div class="end-confirm" role="group" aria-label="Confirm end activation"><p role="status">An action is still available.</p><div class="row">' +
      button('end-confirm', 'End anyway', '', 'class="primary"') + button('end-cancel', 'Keep playing', '', 'aria-keyshortcuts="Escape"') + '</div></div>' :
    button('end', 'End activation', '', endAttrs));
}

function positionPlanner(unit) {
  if (!positionPlannerOpen || state.practice) return '';
  const current=E.positionIntel(state);
  if (!current) return '<section class="position-planner" aria-label="Tactical Position Planner"><h3>Position planner</h3><p>Available during a living ally’s activation.</p></section>';
  const route=movePreview();
  const projected=route?.length>1?E.positionIntel(state,route.at(-1)):null;
  const report=projected??current;
  const immediate=data=>data.incoming.filter(enemy=>enemy.beforeNextAlly).length;
  const card=(data,title)=>'<div class="position-card'+(data===projected?' position-selected':'')+'"><h4>'+title+
    ' · '+coordinate(data.x,data.y)+'</h4><dl><div><dt>HP after local hazards</dt><dd>'+data.endHP+' / '+data.hp+'</dd></div>'+
    '<div><dt>Threats before next ally</dt><dd>'+immediate(data)+'</dd></div>'+
    '<div><dt>Threats remaining this round</dt><dd>'+data.incoming.length+'</dd></div>'+
    '<div><dt>Attackable hostiles</dt><dd>'+(data.armed?data.outgoing.length:'—')+'</dd></div></dl></div>';
  const shotText=shot=>shot.hit+'% hit · '+shot.damage+' damage · '+shot.crit+'% crit ('+shot.critDamage+' damage)';
  const incoming=report.incoming.length?'<ol class="position-threats">'+report.incoming.map(enemy=>
    '<li><strong>'+enemy.name+'</strong><span class="position-timing">'+(enemy.beforeNextAlly?'Before next ally':'Later this round')+'</span>'+
    '<small>'+enemy.action+' from '+coordinate(enemy.from.x,enemy.from.y)+' · '+shotText(enemy.shot)+'</small></li>').join('')+'</ol>':
    '<p>'+(report.endHP?'No ordinary hostile attack with a nonzero hit chance found for the remaining round.':'Local hazards would incapacitate this ally if nothing changes.')+'</p>';
  const outgoing=report.armed?(report.outgoing.length?'<div class="position-shots">'+report.outgoing.map(target=>
    '<section><h4>'+target.name+' · '+target.hp+' HP</h4><ul>'+target.actions.map(action=>
    '<li><strong>'+action.name+'</strong><small>'+shotText(action)+'</small><small>'+
    (action.counter?'Possible counter · '+action.counterHit+'% hit · '+action.counterDamage+' damage':action.counterReason)+'</small></li>').join('')+'</ul></section>').join('')+'</div>':'<p>No legal offensive action from this tile.</p>'):
    '<p>'+(unit.civilian?'Unarmed crew member.':'Action already spent.')+'</p>';
  return '<section class="position-planner" aria-label="Tactical Position Planner"><div class="row spread"><h3>Position planner · '+unit.name+'</h3>'+
    '<span class="position-readonly">Preview only</span></div><p class="muted">Select a legal Move destination to compare without spending movement or an action.</p>'+
    '<div class="position-comparison">'+card(current,'Current')+(projected?card(projected,'Proposed · '+projected.steps+(projected.steps===1?' step':' steps')):'')+'</div>'+
    '<div class="position-alerts" role="status">'+(report.fire?'<p>Fire on arrival · Burn +2.</p>':'')+
    (report.hazards.length?'<p>End-of-activation hazards: '+report.hazards.map(h=>h.name+' '+h.damage+' HP').join(' · ')+'.</p>':'')+
    (report.pulse?'<p>'+report.pulse.name+' pulse marked · '+report.pulse.damage+' HP if still marked at its next resolving activation'+(report.pulse.thisRound?' this round':' (timing can change)')+'.</p>':'')+
    (report.dispatchDeadline!==null?'<p>Route enters dispatch · lockdown due at end of round '+report.dispatchDeadline+'.</p>':'')+'</div>'+
    '<details data-key="position-incoming"><summary>Incoming estimates · '+report.incoming.length+'</summary>'+incoming+
    '<p class="muted">One highest expected-damage possibility per ordinary hostile, not an AI prediction. No simulated actions, objective priorities, reinforcements or future rounds. Assumes the ally ends here without further actions; attacks, extraction and other turns can change exposure.</p></details>'+
    '<details data-key="position-outgoing"><summary>Available attacks · '+report.outgoing.reduce((n,target)=>n+target.actions.length,0)+'</summary>'+outgoing+
    '<p class="muted">Basic attacks and equipped ready offensive skills/techniques only. Hit and counter forecasts use the arrival snapshot. Aid, squad links, orders and interactions use their own previews.</p></details></section>';
}

function destinationThreat(unit, destination) {
  const enemies = E.enemyThreats(state, destination).get(coordinate(destination.x, destination.y)) ?? [];
  const remaining = state.order.slice(state.index + 1).map(id =>
    E.live(state).find(actor => actor.id === id && !actor.status.stun)).filter(Boolean);
  const nextAlly = remaining.findIndex(actor => actor.side === unit.side);
  const first = remaining.slice(0, nextAlly < 0 ? remaining.length : nextAlly).filter(actor => enemies.includes(actor));
  return '<p class="threat-note">' + (first.length ? 'Before your next ally this round: ' +
    first.map(enemy => enemy.name).join(', ') + '. ' : '') +
    (enemies.length ? 'Possible threats: ' + enemies.map(enemy => enemy.name).join(', ') :
      'No enemy can reach this destination on the current board.') + '</p>';
}

function preview(unit) {
  if (state.turn.acted && !(mode === 'move' && state.turn.reposition)) return '<p>Action spent.</p>';
  if (mode === 'move') {
    const route = movePreview();
    if (route) {
      const steps = route.length - 1;
      const pulse = state.commander?.marked.includes(coordinate(selected.x, selected.y)) ?
        '<p class="threat-note">This tile is marked for the command pulse.</p>' : '';
      const surge=(E.gridHazards(state).includes(coordinate(selected.x,selected.y))||E.routingHazards(state).includes(coordinate(selected.x,selected.y)))?'<p class="directive-inline">Grid surge · ending here deals 4 HP (2 with Guard).</p>':'';
      const marker=stabilizationTile(E.stabilizationStatus(state),coordinate(selected.x,selected.y));
      const plume=marker?.stabilizationHazard||marker?.stabilizationNext?'<p class="directive-inline">'+marker.label+'.</p>':'';
      const exposure = pulse + surge + plume + (threatOverlay ? destinationThreat(unit, selected) : '');
      return '<p>' + steps + (steps === 1 ? ' step' : ' steps') + ' to tile ' + coordinate(selected.x, selected.y) +
        '.</p>' + exposure + button('confirm-move', 'Confirm move', '', 'class="primary"') + button('cancel-move', 'Cancel route', '', 'aria-keyshortcuts="Escape"');
    }
    return '<p class="muted">' + (state.turn.moved ? 'Movement spent.' : unit.status.root ?
      'Root prevents movement.' : 'Select a highlighted tile to preview its route.') + '</p>';
  }
  if(mode==='link-assault'){
    if(!selected)return '<p>Select a highlighted hostile. The opening attack and normal retaliation resolve before the follow-up.</p>';
    const target=E.unitAt(state,selected.x,selected.y),partners=E.linkPartners(state,'assault',target);
    if(!partners.length)return '<p>No ready bonded partner can attack the selected hostile from here.</p>';
    const shot=E.forecast(unit,target,null,state);
    return '<section class="attack-preview link-preview" aria-label="Linked assault forecast"><h3>'+target.name+' · '+target.hp+' HP</h3>'+
      '<div class="forecast"><div><strong>Opening basic attack</strong><p>'+shot.hit+'% hit · '+shot.damage+' damage</p><small>'+shot.crit+'% crit · '+shot.critDamage+' critical damage</small></div>'+
      '<div><strong>'+(shot.counter?'Counter possible':'No counter')+'</strong><p>'+(shot.counter?shot.counterHit+'% hit · '+shot.counterDamage+' damage · '+shot.counterCrit+'% crit':shot.counterReason)+'</p></div></div>'+
      '<p>Follow-up requires an opening hit and both initiator and hostile to survive. No follow-up critical or retaliation. Charge and partner counter are spent even if the opening attack misses.</p>'+
      partners.map(partner=>{const follow=E.linkForecast(state,partner,target);return '<div class="link-followup"><strong>'+partner.name+'</strong><span>'+follow.hit+'% hit · '+follow.damage+' damage</span>'+
        button('confirm-link-assault','Confirm with '+partner.name,partner.id,'class="primary"')+'</div>';}).join('')+'</section>';
  }
  if(mode==='link-exchange'){
    if(!selected)return '<p>Select an adjacent highlighted bonded recruit on safe ground.</p>';
    const partner=E.unitAt(state,selected.x,selected.y),reason=E.linkBlock(state,'exchange',partner);
    if(reason)return '<p>'+reason+'</p>';
    const plume=[unit,partner].some(u=>E.stabilizationStatus(state)?.hazards.includes(coordinate(u.x,u.y)))?
      '<p class="directive-inline">A moving plume will damage anyone ending an activation here.</p>':'';
    const danger=[unit,partner].some(u=>(E.gridHazards(state).includes(coordinate(u.x,u.y))||E.routingHazards(state).includes(coordinate(u.x,u.y))))?'<p class="directive-inline">Grid surge marked: ending an activation here still causes damage.</p>':'';
    return '<section class="link-preview"><h3>Cover Exchange · '+partner.name+'</h3><p>Swap '+coordinate(unit.x,unit.y)+' ↔ '+coordinate(partner.x,partner.y)+'. Your move and action are spent; '+partner.name+' spends their counter but retains their normal activation.</p>'+danger+plume+
      button('commit','Confirm exchange','','class="primary"')+'</section>';
  }
  if (mode==='order-advance') {
    const reason=E.orderBlock(state,'advance',unit);
    return '<p>'+ (reason||E.tacticalOrders.advance.detail) +'</p>'+(!reason?button('order-advance','Confirm Coordinated Advance','','class="primary"'):'');
  }
  if (mode.startsWith('order-')) {
    const id=mode.slice(6),order=E.tacticalOrders[id];
    if(!order)return '<p>Unknown order.</p>';
    if(!selected)return '<p>'+order.detail+' Select a highlighted ally.</p>';
    const target=E.unitAt(state,selected.x,selected.y),reason=E.orderBlock(state,id,target);
    const forecast=id==='aid'&&target&&!reason?' · Restore '+Math.min(5,target.maxHP-target.hp)+' HP'+(target.status.root?' · Remove Root':'')+(target.status.stun?' · Remove Stun':''):'';
    return '<p>'+(reason||order.title+' → '+target.name+forecast)+'</p>'+(!reason?button('commit','Confirm '+order.title,'','class="primary"'):'');
  }
  if (mode === 'overwatch') return '<p>Gold tiles show where you can fire once when an enemy ends a move before your next activation.</p>' +
    button('overwatch', 'Set Overwatch', '', 'class="primary"');
  if (!selected) return mode === 'assist' ? '<p>Select an adjacent wounded ally.</p>' :
    '<p class="muted">Select a tile to preview the action.</p>';
  const { x, y } = selected;
  const target = E.unitAt(state, x, y);
  const d = E.distance(unit, selected);
  const commit = button('commit', 'Confirm', '', 'class="primary"');
  if (mode === 'assist') {
    const destinations = E.assistDestinations(state, target);
    return destinations.length ? '<p>Move ' + target.name + ' one tile.</p><div class="row">' +
      destinations.map(({ x, y }) => button('assist-move', 'Tile ' + x + ', ' + y, coordinate(x, y))).join('') +
      '</div>' : '<p>Select an adjacent wounded ally with an open tile nearby.</p>';
  }
  if (mode === 'interact') {
    const action = E.interaction(state, x, y);
    if(action.kind==='grid-control'){
      const affected=E.live(state).filter(u=>action.marked.includes(coordinate(u.x,u.y)));
      return '<div class="grid-control-preview"><p>'+action.message+'</p><p>'+
        (action.marked.length?(affected.length?'Currently on the new marked tiles: '+affected.map(u=>u.name).join(', ')+'.':'No living units are currently on the new marked tiles.'):'Directive-marked tiles become safe from directive grid damage.')+
        ' Damage is only applied when a unit ends its activation; movement can change these risks.'+(E.routingStatus(state)?' Native routing arcs are unaffected.':'')+'</p></div>'+commit;
    }
    if (action.kind !== 'pickup') return '<p>' + action.message + '</p>' + (action.kind ? commit : '');
    return '<p>Pick up ' + state.pickup + ' · ' + E.items[state.pickup].description + '.</p>' +
      (unit.items.length < unit.cap ? commit : '<p>Inventory full. Leave it or choose an item to swap.</p>' +
        unit.items.map((name, index) => button('swap', 'Swap ' + name, index)).join(''));
  }
  if (mode === 'use' && E.supplySealed(state)) return '<p>Field consumables are sealed for this directive.</p>';
  if (mode === 'use' || mode === 'handoff') {
    const item = E.items[unit.items[itemIndex]];
    if (mode === 'use' && item?.relay) {
      return '<p>' + item.description + '.</p>' + (E.relayPatchAvailable(state, x, y, itemIndex) ? commit : '');
    }
    if (mode === 'use' && item?.crewOnly && (!target?.civilian || target.hp >= target.maxHP)) {
      return '<p>Choose a wounded crew member.</p>';
    }
    if (!item || !target || target.side !== 'ally' || d > 1) return '<p>Choose an eligible ally within reach.</p>';
    if (!E.itemTargetAvailable(state, target, itemIndex, mode === 'handoff')) {
      return '<p>' + (mode === 'handoff' ? 'Choose an adjacent squad member with a free slot.' :
        'This item cannot be used on the selected unit.') + '</p>';
    }
    return '<p>' + (mode === 'use' ? item.description : 'Hand off ' + unit.items[itemIndex]) +
      ' → ' + target.name + '</p>' + commit;
  }
  const name = mode.startsWith('skill-') ? skillByIndex(Number(mode.slice(6))) : '';
  const skill = E.skills[name];
  const reason = E.attackBlock(state, target, name);
  if (reason) return '<p>' + reason + '</p>';
  if (E.isAid(skill)) return '<p>' + skill.description + ' · ' + target.name + '</p>' + commit;
  const shot = E.forecast(unit, target, skill, state);
  const terrainLine = modifiers => {
    if (!modifiers) return '';
    const details = [modifiers.highHit ? 'High ground +' + modifiers.highHit + ' HIT' : '',
      modifiers.coverAvo ? 'Cover +' + modifiers.coverAvo + ' AVO for defender' :
        modifiers.flanked ? 'Cover flanked' : ''].filter(Boolean);
    return details.length ? '<small class="terrain-forecast">' + details.join(' · ') + '</small>' : '';
  };
  const counter = shot.counter ?
    '<strong class="counter-risk">Counter possible</strong><p>' + shot.counterHit + '% hit · ' + shot.counterDamage +
    ' damage · ' + shot.counterCrit + '% crit</p><small>After a hit, if the target survives.</small>' + terrainLine(shot.counterTerrain) :
    '<strong>No counter</strong><small>' + shot.counterReason + '</small>';
  const effect = skill ? '<p class="forecast-effect">' + skill.description +
    (skill.effect?.[0] === 'stun' && target.resistant ? ' · Target resists Stun' : '') + '</p>' : '';
  return '<section class="attack-preview" aria-label="Combat forecast"><h3>' + target.name +
    ' <small>' + target.hp + '/' + target.maxHP + ' HP</small></h3><div class="forecast"><div><strong>' + (name || 'Basic Attack') + '</strong><p><b>' + shot.hit +
    '%</b> hit · <b>' + shot.damage + '</b> damage</p><small>' + shot.crit + '% crit · ' + shot.critDamage +
    ' crit damage</small>' + (shot.recovering ? '<small>Recovery · +4 base damage</small>' : '') + terrainLine(shot.terrain) + '</div><div><span class="forecast-counter-label">Counterattack</span>' + counter +
    '</div></div>' + effect + button('commit', 'Confirm attack', '', 'class="primary"') + '</section>';
}

function recruitProgression() {
  const units = state.units.filter(unit => unit.side === 'ally' && !unit.civilian);
  const cards = units.map(unit => {
    const before = state.snapshot.units[unit.id];
    const after = profile.units[unit.id];
    const learned = after.unlocked.filter(trait => !before.unlocked.includes(trait));
    const tier = E.tierUnlocked(after, unit.branch) && !E.tierUnlocked(before, unit.branch);
    const tier3 = E.tierUnlocked(after, unit.branch, 3) && !E.tierUnlocked(before, unit.branch, 3);
    const technique = E.techniqueUnlocked(after, unit.branch) && !E.techniqueUnlocked(before, unit.branch);
    const gear = Object.values(E.gearCatalog).filter(entry => before.level < entry.level && after.level >= entry.level);
    return '<li><strong>' + unit.name + '</strong><span>Level ' + before.level + ' → ' + after.level +
      ' · ' + unit.branch + ' clears ' + (before.progress[unit.branch] ?? 0) + ' → ' +
      after.progress[unit.branch] + '</span>' +
      (tier ? '<span class="gain">' + unit.branch + ' Tier 2 unlocked</span>' : '') +
      (tier3 ? '<span class="gain">' + unit.branch + ' Tier 3 unlocked</span>' : '') +
      (technique ? '<span class="gain">' + E.branchTechniques[unit.branch] + ' unlocked</span>' : '') +
      (gear.length ? '<span class="gain">' + gear.map(entry => entry.name).join(', ') + ' available</span>' : '') +
      learned.map(trait => '<span class="gain">' + trait + ' unlocked</span>').join('') +
      (learned.length || tier || tier3 || technique || gear.length ? button('review-loadout', 'Open ' + unit.name + '’s loadout', unit.id) : '') + '</li>';
  }).join('');
  return '<h3>Recruit progression</h3><ul class="progression">' + cards + '</ul>';
}

function campaignEnding() {
  return '<section class="record"><h3>Lower Section evacuation complete</h3>' +
    '<p>The doors seal. For the first time since the distress call, the radio goes quiet.</p>' +
    '<ul>' + campaignEpisodes.filter(([, mission]) => mission.requires !== 'lastlight').map(([id, mission], index) =>
      '<li>Episode ' + (index + 1) + ' · ' + mission.title + ' — ' + E.episodeClears(profile, id) +
      ' clear(s)</li>').join('') + '</ul></section>';
}

const fieldRecaps = {
  rescue: ['Maintenance vault with the armored doors open', 'Vault open · Crew rescued'],
  service: ['Powered freight lift ascending along its guide rails', 'Freight lift departed · Crew extracted'],
  lastlight: ['The last transport leaving the departure platform', 'Last transport away'],
  missing: ['Rescued maintenance crew gathered at the lit extraction point', 'Rescued crew at extraction'],
  signalorigin: ['Powered switching-room relay', 'Trace complete · East Freight Exchange identified'],
  secondsignal: ['Len at the lit pump station extraction point', 'Service exit open · Len extracted'],
  siege: ['Evacuation platform with the cleared route illuminated', 'Evacuation route clear']
};

function fieldEnvironment() {
  if(state?.episode==='glasslinecache')return {site:'glassline-vault',keyReady:state.searched.length===2};
  if(state?.episode==='glasslinewatch')return {site:'glassline-bridge'};
  if(state?.episode==='glasslineexit')return {site:'glassline-gantry',open:E.evacuationOpen(state),alarm:state.evacStart!==undefined};
  if (state?.episode === 'deepworkssurvey') return {site:'deepworks-switchyard'};
  if (state?.episode === 'deepworksfoundry') return {site:'deepworks-foundry',panel:state.tracePanel,panels:state.traceActivated,
    integrity:state.relayIntegrity,capacity:E.episodes.deepworksfoundry.defense.integrity};
  if (state?.episode === 'deepworkssentinel') return {site:'deepworks-sentinel',changed:[],alarm:!state.commander.relays.length,
    surge:state.commander.surge,boss:E.live(state).find(unit=>unit.id==='iron-sentinel')};
  if (state?.episode === 'recoveryroute') return { site: 'recovery-spire', alarm: state.lockdownDeadline !== undefined };
  if (state?.episode === 'recoveryflood') return { site: 'recovery-flood', powered: state.powered };
  if (state?.episode === 'recoverybastion') return { site: 'recovery-bastion', panel: state.tracePanel,
    integrity: state.relayIntegrity, capacity: E.episodes.recoverybastion.defense.integrity };
  if (state?.episode === 'annexcommander') return {
    site: 'annexcommander', changed: [], alarm: !state.commander.relays.length,
    boss: E.live(state).find(unit => unit.id === E.episodes.annexcommander.commander.id)
  };
  if (state?.episode === 'northannex') {
    const changed = lastAnnexState === state ? Object.keys(state.gates).filter(id => state.gates[id] !== lastAnnexGates[id]) : [];
    return { site: 'northannex', changed, alarm: state.lockdownDeadline !== undefined, serviceOpen: state.gates.A === 'open' };
  }
  if (state?.episode === 'civilevac') return { site: 'freightyard', restored: true };
  if (state?.episode === 'freightyard') return { site: 'freightyard', gateOpening: animateCargoGate };
  if (state?.episode === 'echoes') return { site: 'gallery', powered: state.powered };
  if (state?.episode === 'exchange') return { site: 'exchange', alarm: state.lockdownDeadline !== undefined };
  if (state?.episode === 'signalorigin') return { site: 'switching', panel: state.tracePanel,
    integrity: state.relayIntegrity, capacity: E.episodes.signalorigin.defense.integrity };
  const operation = E.operations[state?.episode];
  if (operation?.stabilization) return {site:'stabilization-'+(state.episode.split('-')[1])};
  if (operation?.sweep || state?.episode === 'ordertrace') return { site: 'annex' };
  if (state?.episode === 'transfer' || operation?.cargoName) return { site: 'transfer', crate: Boolean(operation?.cargoName) };
  if (state?.episode === 'secondsignal') return { site: 'pump', open: state.gates.A === 'open' };
  if (state?.episode === 'lastlight') {
    return { site: 'departure', stage: state.departureStage, integrity: state.relayIntegrity,
      capacity: E.episodes.lastlight.departure.integrity, departed: state.phase === 'victory' };
  }
  if (state?.episode === 'blackout') return { site: 'junction', gates: state.gates };
  if (state?.episode === 'missing') return { site: 'annex' };
  if (state?.episode === 'service') {
    return { site: 'freight', powered: state.powered, departed: state.phase === 'victory' };
  }
  if (state?.episode === 'rescue') return { site: 'vault', opened: state.phase === 'victory' };
  if (!state || !E.missionFor(state.episode).defense) return null;
  return { site: 'platform', capacity: E.missionFor(state.episode).defense.integrity, integrity: state.relayIntegrity,
    evacuated: state.phase === 'victory' };
}

function results() {
  if(state.academy)return academyResults();
  if(state.workshop)return workshopResults();
  if (state.practice) return '<section class="panel"><h2>' +
    (state.phase === 'victory' ? 'Drill complete' : 'Drill ended') +
    '</h2><p>Reset to try the same setup again.</p>' + trainingControls() + '</section>';
  const challenge = state.episode === E.relayChallenge.id;
  const operation = E.operations[state.episode];
  const recap = fieldRecaps[challenge ? 'siege' : state.episode];
  const won = state.phase === 'victory';
  const next = nextEpisode(state.episode);
  const mission = E.missionFor(state.episode);
  if (won && mission.departure && epiloguePage !== null) return epilogueScene(savedEpilogue(), false);
  return '<section class="panel"><span class="tag">Mission result · ' + E.difficulties[E.battleDifficulty(state)].label + '</span><h2>' +
    (won ? mission.victory : state.failureReason ?? 'Squad incapacitated') + '</h2>' +
    (won ? '<div class="radio"><strong>' + (operation || mission.recovery || mission.escalation ? 'Field Command' : (mission.escort?.caller || mission.stationLog || mission.tracePanels) ? 'Len · Maintenance' : 'Maintenance crew · Emergency channel') + '</strong>' +
      '<p>' + mission.debrief + '</p></div>' : '') +
    (won && recap ? '<figure class="evacuation-recap"><canvas aria-label="' + recap[0] +
      '"></canvas><figcaption>' + recap[1] + '</figcaption></figure>' : '') +
    (state.campCredits ? '<p>Command Post bonus · +' + state.campCredits + ' Credits</p>' : '') +
    (state.campJobReady ? '<p>Workshop kit ready to collect at Base Camp.</p>' : '') +
    (state.expeditionRemaining !== undefined ? '<p>Expedition · ' + expeditionProgress(state.expeditionRemaining) + '</p>' : '') +
    fieldTourResultPanel() + gauntletResultPanel() + escalationHistory(state.escalationEvents,state.episode,E.battleDifficulty(state)) + containmentHistory(state.containmentChecks,state.episode,E.battleDifficulty(state),state.escalationEvents) + routingHistory(state.routingEvents,state.episode,new Map(state.units.map(u=>[u.id,u.name]))) + medicalHistory(state.medicalEvents,E.medicalStatus(state)?.lost,state.episode,new Map(state.units.map(u=>[u.id,u.name]))) + signalHistory(state.signalEvents,state.signalChecks,E.signalStatus(state)?.lost,state.episode,new Map(state.units.map(u=>[u.id,u.name]))) + stabilizationHistory(state.stabilizationEvents,state.episode,new Map(state.units.map(u=>[u.id,u.name]))) + engineeringHistory(state.engineeringEvents,state.engineeringChecks,state.episode,new Map(state.units.map(u=>[u.id,u.name]))) + (won ? squadRadioPanel(state) : '') + missionMetrics(E.missionSummary(state), mission) + combatOutcome() + tacticalPerformance(E.combatReport(state),new Map(state.units.map(u=>[u.id,u.name]))) +
    (won && mission.departure ? boardingRoster() : '') +
    (state.fieldKitUses.length ? '<h3>Field kit effects</h3><ul>' + state.fieldKitUses.map(use =>
      '<li>' + use.name + ' · ' + use.detail + '</li>').join('') + '</ul>' : '') +
    (won && state.newRecord ? '<p class="gain">New ' + (operation ? 'operation' : challenge ? 'challenge' : 'campaign') + ' record</p>' : '') +
    (won && !challenge ? recruitProgression() : '') +
    (state.directive?'<section class="record directive-result"><h3>Field Directive · '+E.fieldDirectives[state.directive].title+'</h3><p>'+(won?state.directiveReward?'First clearance · +'+state.directiveReward+' Style Tokens':'Cleared again · normal operation rewards':'Not cleared · no directive reward')+'</p></section>':'') +
    gridControlHistory(state.gridControlsUsed,new Map(state.units.map(u=>[u.id,u.name])))+
    (state.patrol?'<section class="record patrol-battle"><h3>Patrol formation · '+E.patrolFormations[state.patrol].title+'</h3><p>'+(won?'Cleared · Standard replay rewards':'Not cleared')+'</p></section>':'')+
    (won && state.alloyReward !== undefined ? '<p class="gain">Field Alloy recovered · +'+state.alloyReward+' · Reserve '+profile.alloy+'</p>' : '') +
    (state.tactical?.used.length ? '<section class="record"><h3>Tactical orders issued</h3><ul class="order-history">'+state.tactical.used.map(order=>'<li>Round '+order.round+' · '+E.tacticalOrders[order.id].title+' · '+(state.units.find(u=>u.id===order.actor)?.name??'Recruit')+'</li>').join('')+'</ul></section>' : '') +
    (won && state.earnedHonors?.length ? '<section class="record mission-honors"><h3>Mission Honors</h3><div class="honor-list">'+state.earnedHonors.map(id=>'<div class="honor-earned"><strong>'+E.missionHonors[id].title+'</strong><small>'+(state.newHonors.includes(id)?'New commendation earned':'Previously earned')+'</small></div>').join('')+'</div>'+
      (state.honorCosmetics?.length?'<p class="gain">Armory unlocked · '+state.honorCosmetics.map(id=>E.cosmetics[id].name).join(' · ')+'</p>':'')+'</section>':'') +
    linkHistory(state.links?.used,new Map(state.units.map(u=>[u.id,u.name])))+
    reserveHistory(state.reserve?.used,new Map(state.units.map(u=>[u.id,u.name])))+
    careerResultPanel() +
    (won && state.newBonds?.length ? '<p class="gain">New squad bonds · '+state.newBonds.map(pair=>pair.join(' &amp; ')).join(' · ')+'</p>' : '') +
    (won && mission.departure ? campaignEnding() : '') +
    (message ? '<p role="status" class="notice">' + message + '</p>' : '') +
    '<p>' + (won ? resultNote : state.fieldTour ? 'Return to Field Tours to prepare and retry the leg.' : state.gauntlet ? 'Register a new tour to try again.' : 'Retry with your original squad, branches, loadouts, and supplies.') + '</p>' +
    '<div class="row">' + (!won && !state.gauntlet && !state.fieldTour ? button('retry', 'Retry mission', '', 'class="primary"') : '') +
    (won && state.episode === 'annexcommander' ? button('yard-open', 'Return to the freight yard', '', 'class="primary"') : '') +
    (won && next ? button('next', 'Prep for ' + E.episodes[next].title, '', 'class="primary"') : '') +
    (!won && Object.hasOwn(E.episodes, state.episode) && E.operationsUnlocked(profile) ?
      button('readiness-operations', 'Train in Field Operations') : '') +
    (operation ? returnToCampaignButton() : '') +
    (won && (state.episode === 'rescue' || mission.aftermath || mission.recovery || mission.escalation) ?
      button('results-home', 'Return to Field Command') : '') +
    (won && state.episode === 'rescue' ? button('review-loadout', 'Review squad and supplies') : '') +
    (state.replay&&profile.battleReplay?.attempt===profile.runHistory?.[state.episode]?.[0]?.journalSequence&&E.validBattleReplay(profile)?button('results-replay','Review recorded battle','','class="primary"'):'') + button('results-journal','View campaign journal') + button('results-career','View recruit service records') + button('prep', state.fieldTour ? 'Return to Field Tours' : state.gauntlet ? 'Return to Gauntlets' : operation ? 'Return to Field Operations' : challenge ? 'Return to challenges' : 'Return to prep', '', won && !next ? 'class="primary"' : '') + '</div></section>';
}

function nextEpisode(id) {
  return Object.keys(E.episodes).find(candidate => E.episodes[candidate].requires === id && !E.episodes[candidate].aftermath);
}

function render(enemyPlayback = false, skipTacticalFocus = false) {
  if (reportBattle !== state) {
    combatReport = [];
    reportBattle = state;
  }
  if (attackFrames.length) combatReport = attackFrames;
  if (state) recordSquadRadio(state);
  if(state?.workshop&&state.phase!=='battle'&&!state.settled){
    const candidate=state.academy?E.settleAcademy(profile,state):E.settleWorkshop(profile,state);
    if(candidate){
      profile=candidate;
      if(!save())message='Practice result recorded for this session only; browser storage unavailable.';
    }else message='Practice result could not be recorded. Campaign data was not changed.';
  }
  if (state?.phase === 'victory' && !state.practice && !state.workshop && !state.settled) settleVictory();
  if (state?.phase === 'failure' && !state.practice && !state.workshop && !state.settled) {
    profile = E.archiveFailure(state);
    suspendedBattle = null;
    if (!save()) message = 'This run was archived for this session only.';
  }
  checkpointActiveBattle();
  const open = [...game.querySelectorAll('details[open]')].map(details => details.dataset.key);
  FieldAudio.setBattle(state?.phase === 'battle');
  const focus = document.activeElement;
  const key = focus?.dataset?.action ?? focus?.dataset?.change;
  const value = focus?.dataset?.action ? focus.dataset.value : focus?.dataset?.id;
  const mapFocused = isTacticalTile(focus);
  const battleFocused = Boolean(focus?.closest?.('.battle, .battle-heading'));
  const gameFocused = Boolean(game.contains?.(focus));
  const focusedSummary = focus?.tagName==='SUMMARY' ? focus.closest?.('details[data-key]')?.dataset.key : null;
  const nextHubMenu = !state && !suspendedBattle ? menu : null;
  const revealHubGroup = nextHubMenu!==renderedHubMenu ? hubGroupKey(nextHubMenu) : null;
  game.innerHTML = guestSaveWarning() + (!state ? hub(open, revealHubGroup) : state.phase === 'battle' ? battle() : results());
  renderedHubMenu = nextHubMenu;
  stopAnimation?.();
  const canvas = game.querySelector?.('.scene canvas');
  if (state?.phase === 'battle' && canvas && !flatView) {
    const environment = fieldEnvironment();
    const animate = !reducedMotion() &&
      (environment?.changed?.length || animateCargoGate || attackFrames.length > 0 || E.live(state).some(unit => lastActors.some(old =>
        old.id === unit.id && (old.x !== unit.x || old.y !== unit.y))));
    stopAnimation = Scene.paint(canvas, cameraAngle, drawnTiles, lastActors, attackFrames, moveFrames,
      animate, false, false, environment, 1, { ...cameraView, pace: playbackScale(enemyPlayback), route: movePreview(), fadeWalls: true, detail: sceneDetail });
  }
  const estate = !state && game.querySelector?.('.estate-preview');
  if (estate && menu === 'camp') {
    const items = Object.fromEntries(Object.entries(profile.camp?.facilities ?? {})
      .map(([prop, { plot, level }]) => [plot, { prop, level }]));
    Scene.paintEstate(estate, 'camp', items);
  }
  if (estate && menu === 'rooms') {
    const items = Object.fromEntries(Object.entries(profile.rooms?.[roomSelection] ?? {})
      .map(([plot, prop]) => [plot, { prop }]));
    Scene.paintEstate(estate, 'room', items);
  }
  const yardCanvas = !state && menu === 'yard' && game.querySelector?.('.scene canvas');
  if (yardCanvas) stopAnimation = paintAftermath(yardCanvas);
  yardArrival = false;
  const recap = game.querySelector?.('.evacuation-recap canvas');
  if (recap) {
    const tiles = E.missionFor(state.episode).map.flatMap((row, y) => [...row].map((symbol, x) => ({
      x, y, wall: symbol === '#', relay: symbol === 'R', cover: symbol === 'C',
      vault: symbol === 'V', fire: symbol === '~', power: symbol === 'P', lift: symbol === 'L',
      search: symbol === 'S', extraction: symbol === 'X', tracePanel: E.episodes[state.episode]?.tracePanels?.[symbol] ? symbol : '', station: symbol === 'F', searched: state.searched.includes(coordinate(x, y))
    })));
    const environment = fieldEnvironment();
    if (environment.site === 'pump') {
      const exit = tiles.find(tile => tile.extraction);
      const len = state.units.find(unit => unit.civilian && unit.extracted);
      if (len) exit.actor = { ...len, x: exit.x, y: exit.y, hp: null };
      for (const [id, gate] of Object.entries(E.missionFor(state.episode).gates)) {
        tiles.find(tile => tile.x === gate.x && tile.y === gate.y).gate = true;
      }
      const consoleTile = tiles.find(tile => E.missionFor(state.episode).map[tile.y][tile.x] === 'a');
      consoleTile.breaker = true;
    }
    if (environment.site === 'annex') {
      state.units.filter(unit => unit.civilian && unit.extracted).forEach((unit, index) => {
        const tile = tiles.find(tile => tile.x === 1 + index && tile.y === 3);
        tile.actor = { ...unit, x: tile.x, y: tile.y, hp: null };
      });
    }
    const animate = environment.departed && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    stopAnimation = Scene.paint(recap, cameraAngle, tiles, [], [], new Map(), animate,
      false, false, environment);
  }
  const commandCanvas = !state && !suspendedBattle && menu === 'home' && game.querySelector?.('.command-canvas');
  if (commandCanvas) {
    const squad = commandSquad();
    const recruit = squad.find(unit => unit.id === commandRecruit);
    stopAnimation = recruit ? Scene.paintArmory(commandCanvas, commandAngle, recruit, armoryAttack) :
      Scene.paintCommand(commandCanvas, squad);
  }
  if (!state && menu === 'summons') {
    const banner = E.bannerRoster(profile);
    for (const figure of game.querySelectorAll('.summon-figure')) {
      const unit = banner.find(recruit => recruit.id === figure.dataset.recruit);
      const loadout = profile.units[unit.id];
      Scene.paintArmory(figure, 1, { ...unit, branch: loadout?.branch ?? unit.branches[0],
        cosmetics: loadout?.cosmetics }, '', { zoom: 1.5, focus: .39 });
    }
  }
  const studio = !state && menu === 'cosmetics' && game.querySelector?.('.armory-preview');
  if (studio) paintArmoryPreview(studio, armoryAttack);
  const comparison = compareSilhouettes && !state && menu === 'cosmetics' &&
    game.querySelector?.('.silhouette-canvas');
  if (comparison) Scene.paintComparison(comparison, armoryAngle,
    E.recruits.filter(unit => unit.id === 'rook' || unit.id === 'iven'), revealSilhouettes);
  armoryAttack = '';
  animateCargoGate = false;
  lastAnnexState = state?.episode === 'northannex' && state.phase === 'battle' ? state : null;
  lastAnnexGates = lastAnnexState ? { ...state.gates } : null;
  lastActors = state?.phase === 'battle' ? E.live(state).map(({ id, x, y }) => ({ id, x, y })) : [];
  attackFrames = [];
  moveFrames = new Map();
  for (const details of game.querySelectorAll('details')) details.open = open.includes(details.dataset.key) || details.dataset.key===revealHubGroup;
  if (archiveReveal) {
    const target=game.querySelector('[data-key="'+archiveReveal+'"]');
    if(target){target.open=true;target.querySelector('summary')?.focus();}
    archiveReveal='';
  } else if(objectiveFocus){
    const card=[...game.querySelectorAll('[data-objective-key]')].find(el=>el.dataset.objectiveKey===objectiveFocus);
    const target=card??game.querySelector('.objective-library h3');
    target?.setAttribute('tabindex','-1');target?.focus();objectiveFocus='';
  } else if(rewardCatalogReveal){
    game.querySelector('.reward-library h3')?.focus();rewardCatalogReveal=false;
  } else if(rewardReveal){
    const target=[...game.querySelectorAll('[data-reward-operation]')].find(el=>el.dataset.rewardOperation===rewardReveal);
    target?.focus();rewardReveal='';
  } else if(revealObjectiveOperation){
    const target=game.querySelector('[data-objective-operation="'+revealObjectiveOperation+'"]');
    target?.focus();revealObjectiveOperation='';
  } else if (revealLoadout || revealSupplies) {
    const detailKey = revealSupplies ? revealSupplies + '-items' : revealLoadout + '-load';
    const details = game.querySelector('[data-key="' + detailKey + '"]');
    if (details) {
      details.open = true;
      details.querySelector('summary')?.focus();
    }
    revealLoadout = '';
    revealSupplies = '';
  } else if (key==='reserve-activation'&&state?.phase==='battle') {
    game.querySelector('[data-action="inspect"][data-value="'+E.active(state).id+'"]')?.focus({preventScroll:true});
  } else if (endConfirmation && key === 'end') {
    game.querySelector('[data-action="end-cancel"]')?.focus({ preventScroll: true });
  } else if (!endConfirmation && key === 'end-cancel') {
    game.querySelector('[data-action="end"]')?.focus({ preventScroll: true });
  } else if (key === 'continue-campaign' && !state && menu === 'campaign') {
    const heading=game.querySelector('.briefing h2');heading?.setAttribute('tabindex','-1');heading?.focus();
  } else if (focusedSummary) {
    [...game.querySelectorAll('details[data-key]')].find(el=>el.dataset.key===focusedSummary)?.querySelector('summary')?.focus({preventScroll:true});
  } else if (mapFocused && state?.phase==='battle') {
    if(!skipTacticalFocus)focusTacticalCursor(true);
  } else if (key) {
    const matching=[...game.querySelectorAll('[data-action], [data-change]')].find(el =>
      !el.disabled && el.getClientRects().length && ((el.dataset.action === key && el.dataset.value === value) ||
      (el.dataset.change === key && el.dataset.id === value && (focus.type !== 'checkbox' || focus.value === el.value))));
    if(matching)matching.focus({preventScroll:true});
    else if((battleFocused||gameFocused)&&state?.phase==='battle'&&!skipTacticalFocus)focusTacticalCursor();
    else if(battleFocused){const heading=game.querySelector('h2');heading?.setAttribute('tabindex','-1');heading?.focus({preventScroll:true});}
  }
  if (state?.phase === 'battle' && E.active(state).side === 'enemy' && enemyTimer === null) {
    const current = state;
    enemyTimer = setTimeout(() => {
      enemyTimer = null;
      if (state !== current) return;
      E.enemyTurn(state);
      resetControls();
      render(true);
    }, Math.round(480 * playbackScale(true) * (reducedMotion() ? 0.52 : 1)));
  }
}

function resetControls() {
  endConfirmation = false;
  mode = 'move';
  selected = null;
  inspected = null;
  message = '';
  itemIndex = 0;
  tacticalCursor = null; tacticalFeedback = '';
  tacticalCursorVisible = false;
}

function paintArmoryPreview(canvas, attack = '') {
  const recruit = E.roster(profile).find(unit => unit.id === styleRecruit);
  const loadout = profile.units[recruit.id];
  stopAnimation = Scene.paintArmory(canvas, armoryAngle, {
    ...recruit, branch: armoryBranch || loadout.branch, tier: !armoryBranch || armoryBranch === loadout.branch ? loadout.tier : 1, gear: loadout.gear, cosmetics: { ...loadout.cosmetics, ...armoryLook }
  }, attack, { detail:sceneDetail==='gpu'?'gpu':'enhanced', orbit: armoryOrbit, portrait:armoryZoom===4.2, zoom: attack && !['walk','idle','ready','brace','focus','resolve','blink','cinematic'].includes(attack) ? Math.min(armoryZoom, 1.45) : armoryZoom });
}

game.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !event.target.matches?.('.armory-preview')) return;
  const canvas = event.target;
  canvas.setPointerCapture(event.pointerId);
  armoryDrag = { id: event.pointerId, x: event.clientX, canvas };
});

game.addEventListener('pointermove', event => {
  if (!armoryDrag || armoryDrag.id !== event.pointerId || !armoryDrag.canvas.isConnected) return;
  const delta = event.clientX - armoryDrag.x;
  if (!delta) return;
  armoryDrag.x = event.clientX;
  armoryOrbit = (armoryOrbit + delta * 0.7) % 360;
  stopAnimation?.();
  paintArmoryPreview(armoryDrag.canvas);
});

game.addEventListener('lostpointercapture', event => {
  if (armoryDrag?.id === event.pointerId) armoryDrag = null;
});

game.addEventListener('focusin', event => { adoptTacticalTile(event.target); });

document.addEventListener?.('keydown', event => {
  if (state?.phase !== 'battle' || event.defaultPrevented || event.isComposing ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      event.target?.closest?.('input, select, textarea, [contenteditable]:not([contenteditable="false"])')) return;
  if(game.contains && !game.contains(event.target))return;
  const key=event.key.toLowerCase();
  if(isTacticalTile(event.target)){
    const direction={arrowleft:'left',arrowright:'right',arrowup:'up',arrowdown:'down',home:'home',pageup:'previous',pagedown:'next'}[key];
    if(direction){event.preventDefault();navigateTacticalCursor(direction);return;}
  }
  if(event.repeat||(!tacticalPreferences.shortcuts&&key!=='escape'))return;
  const unit=E.active(state);
  if(unit.side!=='ally')return;
  if(endConfirmation&&key!=='escape')return;
  const {acted,moved,reposition}=state.turn;
  let action,value;
  if(key==='m'&&!moved&&!unit.status.root&&(!acted||reposition)){action='mode';value='move';}
  else if(['a','i'].includes(key)&&!unit.civilian&&!acted){action='mode';value=key==='a'?'basic':'interact';}
  else if(['1','2','3'].includes(key)&&!unit.civilian&&!acted){
    const skill=unit.skills[Number(key)-1];
    if(skill&&!E.ready(unit,skill)){action='mode';value='skill-'+indexOfSkill(skill);}
  } else if(['u','h'].includes(key)&&!unit.civilian&&!acted&&unit.items.length){
    if(key==='h'||(!E.supplySealed(state)&&!E.gauntletSupplyBlocked(state))){action='mode';value=key==='u'?'use':'handoff';}
  } else if(key==='e'&&!endConfirmation)action='end';
  else if(key==='escape'&&endConfirmation)action='end-cancel';
  else if(key==='escape'&&movePreview())action='cancel-move';
  if(!action)return;
  event.preventDefault();
  FieldAudio.unlock();
  handleBattle(action,value);
  render();
  if(endConfirmation&&action==='end')game.querySelector('[data-action="end-cancel"]')?.focus({preventScroll:true});
});

game.addEventListener('input', event => {
  if(!state&&!suspendedBattle&&menu==='journal'&&event.target.dataset.change==='journal-query'){
    const position=event.target.selectionStart;
    journalSearch(event.target.value);
    render();
    const input=game.querySelector('[data-change="journal-query"]');
    if(input&&Number.isInteger(position))input.setSelectionRange?.(position,position);
  }
});

game.addEventListener('change', event => {
  const { dataset, value, checked } = event.target;
  const operation = dataset.change;
  if (!operation) return;
  if(operation==='detail-file'){if(!state&&menu==='cosmetics'&&globalThis.CINDetail){const file=event.target.files?.[0];if(file){const promise=CINDetail.loadFile(file);render();promise.then(()=>{if(!state&&menu==='cosmetics')render();});}}return;}
  if(operation.startsWith('reward-')){
    if(!state&&!suspendedBattle&&menu==='mastery'){
      if(operation==='reward-family-filter'&&(value==='all'||Object.values(E.operations).some(op=>op.group===value)))rewardFamily=value;
      if(operation==='reward-difficulty'&&(value==='all'||Object.hasOwn(E.difficulties,value)))rewardDifficulty=value;
      if(operation==='reward-status'&&Object.hasOwn(rewardStatusLabels,value))rewardStatus=value;
      if(operation==='reward-focus'&&E.operationPlanningFocus.includes(value))rewardFocus=value;
      if(operation==='reward-directive'&&(value===''||Object.hasOwn(E.fieldDirectives,value)))rewardDirective=value;
      rewardPage=0;render();
      [...game.querySelectorAll('[data-change^="reward-"]')].find(c=>c.dataset.change===operation)?.focus({preventScroll:true});
    }return;
  }
  if(operation.startsWith('equipment-')){
    if(!state&&!suspendedBattle&&menu==='equipment'){
      const focused=document.activeElement===event.target;equipmentEdit(operation,value,dataset,checked);render();
      if(focused)Array.from(game.querySelectorAll('[data-change^="equipment-"]')).find(c=>c.dataset.change===operation&&c.dataset.id===dataset.id&&c.dataset.slot===dataset.slot)?.focus({preventScroll:true});
    }return;
  }
  if(operation.startsWith('logistics-')){
    if(!state&&!suspendedBattle&&menu==='logistics'){
      const focused=document.activeElement===event.target;logisticsEdit(operation,value,dataset,checked);render();
      if(focused)Array.from(game.querySelectorAll('[data-change^="logistics-"]')).find(c=>c.dataset.change===operation&&c.dataset.id===dataset.id&&c.dataset.item===dataset.item)?.focus({preventScroll:true});
    }
    return;
  }
  if(operation.startsWith('objective-')){
    if(!state&&!suspendedBattle&&menu==='objectives'){
      if(operation==='objective-category'&&Object.hasOwn(E.objectiveCategories,value))objectiveCategory=value;
      if(operation==='objective-recruit'&&E.roster(profile).some(r=>r.id===value))objectiveRecruit=value;
      if(operation==='objective-filter'&&['all','unfinished','ready','blocked','complete'].includes(value))objectiveFilter=value;
      objectivePage=0;render();
    }return;
  }
  if(state?.phase==='battle' && ['tactical-shortcuts','tactical-visibility'].includes(operation)){
    if(operation==='tactical-shortcuts')tacticalPreferences.shortcuts=checked===true;
    else if(['high','standard'].includes(value))tacticalPreferences.visibility=value;
    saveTacticalPreferences();render();return;
  }
  if (operation.startsWith('lab-')) {
    if (!state && !suspendedBattle && menu==='lab') {editLab(operation,value,dataset.id,checked);render();}
    return;
  }
  if (operation === 'scene-detail' && (state?.phase === 'battle' || (!state && menu==='cosmetics'))) {
    sceneDetail = ['performance','gpu'].includes(value) ? value : 'enhanced';
    saveCamera();
    render();
    return;
  }
  if (!state && menu === 'squad' && operation === 'squad-view') {
    if (['all', 'deployed', 'reserve'].includes(value)) squadView = value;
    render();
    return;
  }
  if (!state && menu === 'squad' && operation === 'squad-spirit') {
    if (!value || Object.hasOwn(Scene.palette, value)) squadSpirit = value;
    render();
    return;
  }
  if (!state && menu === 'squad' && operation === 'squad-weapon') {
    if (!value || Object.hasOwn(E.weapons, value)) squadWeapon = value;
    render();
    return;
  }
  if (!state && !suspendedBattle && menu === 'field-tours' && operation === 'tour-pick') {
    if(E.operationUnlocked(profile,value)&&!tourDraft.includes(value))tourPick=value;render();return;
  }
  if (!state && menu === 'operations' && operation === 'field-directive') {
    if (value==='' || Object.hasOwn(E.fieldDirectives,value)) {fieldDirective=value;if(value)fieldPatrol='';}
    render();
    return;
  }
  if (!state && menu === 'operations' && operation === 'field-patrol') {
    if (value==='' || Object.hasOwn(E.patrolFormations,value)) {fieldPatrol=value;if(value)fieldDirective='';}
    render();
    return;
  }
  if (!state && menu === 'operations' && operation === 'field-difficulty') {
    if (value === 'all' || Object.hasOwn(E.difficulties, value)) fieldDifficulty = value;
    render();
    return;
  }
  if (!state && menu === 'summons' && operation === 'banner-star') {
    const stars = Number(value);
    if (Number.isInteger(stars) && stars >= 0 && stars <= E.bannerOdds.length) bannerStar = stars;
    render();
    return;
  }
  if (!state && menu === 'summons' && operation === 'banner-recruit') {
    if (E.bannerRoster(profile).some(unit => unit.id === value)) bannerPick = value;
    render();
    return;
  }
  if (!state && !suspendedBattle && menu === 'workshop' && operation.startsWith('workshop-')) {
    const key=operation.slice(9);
    if(Object.hasOwn(E.workshopChoices,key)&&Object.hasOwn(E.workshopChoices[key],value)){
      const candidate={...workshopDraft,[key]:['count','rounds'].includes(key)?Number(value):value};
      if(E.validWorkshopConfig(candidate))workshopDraft=candidate;
    }
    workshopPending=null;render();return;
  }
  if (!state && menu === 'training' && operation === 'training-branch') {
    const recruit = E.roster(profile).find(unit => unit.id === trainingRecruit && !E.expeditionAway(profile, unit.id)) ??
      E.roster(profile).find(unit => !E.expeditionAway(profile, unit.id));
    if (recruit?.branches.includes(value)) trainingBranch = value;
    render();
    return;
  }
  if (!state && !suspendedBattle && menu === 'journal' && operation.startsWith('journal-')) {
    if(operation==='journal-query')journalSearch(value);
    if(operation==='journal-category'&&Object.hasOwn(journalCategories,value))journalCategoryFilter=value;
    if(operation==='journal-outcome'&&Object.hasOwn(journalOutcomes,value))journalOutcome=value;
    if(operation==='journal-difficulty'&&(value==='all'||Object.hasOwn(E.difficulties,value)))journalDifficulty=value;
    journalPage=0;render();return;
  }
  if (operation==='career-recruit'&&!state&&!suspendedBattle&&menu==='career') {
    if(E.roster(profile).some(u=>u.id===value))careerRecruit=value;render();return;
  }
  if (operation === 'replay-event' && !state && menu === 'replay') {
    const i=Number(value);if(Number.isSafeInteger(i)&&i>=0&&i<(profile.battleReplay?.frames.length??0))replayIndex=i;render();return;
  }
  if (operation === 'archive-mission' && !state && menu === 'archive') {
    archiveMission = value;
    archiveContextIndex = 0;
    epiloguePage = null;
    render();
    return;
  }
  if (operation === 'archive-context' && !state && menu === 'archive') {
    const number=Number(value);
    if(Number.isSafeInteger(number)&&number>=0&&number<E.archiveLimit)archiveContextIndex=number;
    render();
    return;
  }
  if (operation === 'mission-difficulty' && !state && ['campaign', 'challenges'].includes(menu)) {
    if (Object.hasOwn(E.difficulties, value)) {
      missionDifficulty = value;
      if (menu === 'campaign') rememberBriefing();
    }
    reconEnemy = '';
    render();
    return;
  }
  if (operation === 'recon-enemy' && !state) {
    if (reconMission()?.enemies.some(unit => unit.id === value)) reconEnemy = value;
    render();
    return;
  }
  if (operation === 'training-recruit' && !state && menu === 'training') {
    if (Object.hasOwn(profile.units, value) && !E.expeditionAway(profile, value)) {
      trainingRecruit = value;
      trainingBranch = '';
    }
    render();
    return;
  }
  if (operation === 'save-file') {
    const file = event.target.files?.[0];
    if (!state && menu === 'saves' && file) previewBackup(file);
    return;
  }
  if (state?.phase === 'battle' && ['battle-speed', 'short-enemy'].includes(operation)) {
    if (operation === 'battle-speed' && ['normal', 'fast'].includes(value)) battlePace.speed = value;
    if (operation === 'short-enemy') battlePace.shortEnemy = checked;
    try {
      localStorage.setItem(paceKey, JSON.stringify(battlePace));
    } catch {
      // The current setting still applies until the browser is closed.
    }
    clearTimeout(enemyTimer);
    enemyTimer = null;
    render();
    return;
  }
  if (operation.startsWith('audio-')) {
    FieldAudio.unlock();
    FieldAudio.setVolume(operation.slice(6), Number(value));
    FieldAudio.setBattle(state?.phase === 'battle');
    return;
  }
  if (operation === 'style-recruit') {
    if (Object.hasOwn(profile.units, value)) {
      styleRecruit = value;
      armoryBranch = '';
      armoryLook = {};
    }
    hubNotice = '';
  } else if (operation === 'armory-branch') {
    if (E.roster(profile).find(unit => unit.id === styleRecruit)?.branches.includes(value)) armoryBranch = value;
  } else if (operation === 'specialization') {
    if (!state && ['squad','campaign'].includes(menu) && Object.hasOwn(profile.units,dataset.id)) {
      const previous=E.copy(profile);
      if (E.setSpecialization(profile,dataset.id,value)) {
        hubNotice='Tactical specialization updated.';
        if (!save()) {profile=previous;hubNotice='Browser storage unavailable. Specialization change cancelled.';}
      } else hubNotice='Specialization unavailable.';
    }
    render();
    return;
  } else if (operation === 'battle-item') itemIndex = Number(value);
  else {
    const loadout = profile.units[dataset.id];
    if (operation === 'support' || operation === 'extra') profile[operation] = value;
    if (operation === 'deploy-unit') E.setDeployment(profile, dataset.id, checked);
    if (operation === 'branch') {
      loadout.branch = value;
      loadout.tier = 1;
    }
    if (operation === 'tier' && E.tierUnlocked(loadout, loadout.branch, Number(value))) loadout.tier = Number(value);
    if (operation === 'skill' || operation === 'trait') {
      const list = loadout[operation + 's'];
      if (checked) list.push(value);
      else list.splice(list.indexOf(value), 1);
    }
    save();
  }
  render();
});

game.addEventListener('click', event => {
  const control = event.target.closest('button[data-action]');
  if (!control) return;
  FieldAudio.unlock();
  const { action, value } = control.dataset;
  if (action === 'guest-export' || action === 'guest-raw') {
    if (cloud?.active || ['new', 'saved'].includes(guestSave.status)) return;
    try {
      if (action === 'guest-raw') {
        if (guestSave.unreadable === null) return;
        downloadSave(guestSave.unreadable, 'silver-city-original-checkpoint.json');
      } else exportBackup();
      guestSave.notice = 'Download requested.';
    } catch { guestSave.notice = 'Download could not be started.'; }
    render(); return;
  }
  if(['detail-hosted','detail-clear','detail-cancel'].includes(action)){if(!state&&menu==='cosmetics'&&globalThis.CINDetail){if(action==='detail-clear'){CINDetail.clear();render();}else if(action==='detail-cancel'){CINDetail.cancel();render();}else if(!CINDetail.status().pending){const promise=CINDetail.loadHosted();render();promise.then(()=>{if(!state&&menu==='cosmetics')render();});}}return;}
  if(action==='cursor'&&state?.phase==='battle'){navigateTacticalCursor(value);return;}
  if(action==='tile'&&state?.phase==='battle')adoptTacticalTile(control);
  if (action === 'epilogue-replay' && !state && menu === 'archive' && archiveMission === 'lastlight' && savedEpilogue()) {
    epiloguePage = 0;
    render();
    return;
  }
  if (action === 'epilogue-close' || action === 'epilogue-next') {
    epiloguePage = action === 'epilogue-next' && epiloguePage === 0 ? 1 : null;
    render();
    return;
  }
  if (!state && suspendedBattle) {
    handleSuspendedMenu(action);
    render();
    return;
  }
  if(action.startsWith('reward-')){
    if(!state&&!suspendedBattle&&menu==='mastery'){rewardPlannerAction(action,value);render();}return;
  }
  if(action.startsWith('equipment-')){
    if(!state&&!suspendedBattle){equipmentAction(action,value);render();}return;
  }
  if(action.startsWith('logistics-')){
    if(!state&&!suspendedBattle){logisticsAction(action,value);render();}return;
  }
  if(action.startsWith('tour-')){
    if(!state&&!suspendedBattle&&menu==='field-tours'){fieldTourAction(action,value);render();}return;
  }
  if(action.startsWith('objective-')){
    if(!state&&!suspendedBattle&&menu==='objectives'){objectiveAction(action,value);render();}return;
  }
  if(action.startsWith('lab-')){
    if(!state&&!suspendedBattle&&menu==='lab'){labAction(action,value);render();}
    return;
  }
  if(!state&&menu==='academy'&&action==='academy-start'){
    state=E.startAcademy(profile,value);
    if(state){wireAnimations(state);resetControls();hubNotice='';}
    else hubNotice='This lesson is locked or unavailable.';
    render();return;
  }
  if(state?.academy&&['academy-retry','academy-exit','academy-next','academy-workshop'].includes(action)){
    const id=state.academy.lesson,finished=state.phase==='victory';
    if(action==='academy-next'&&(!finished||E.academyOrder[E.academyOrder.indexOf(id)+1]!==value||!E.academyUnlocked(profile,value)))return;
    if(action==='academy-workshop'&&(!finished||!['capstone','commander'].includes(id)))return;
    clearTimeout(enemyTimer);enemyTimer=null;
    state=action==='academy-retry'?E.startAcademy(profile,id):action==='academy-next'?E.startAcademy(profile,value):null;
    if(action==='academy-workshop'){workshopDraft=E.academyConfig('capstone');workshopPending=null;}
    menu=action==='academy-workshop'?'workshop':'academy';hubNotice='';
    if(state)wireAnimations(state);
    resetControls();render();return;
  }
  if(!state&&menu==='workshop'&&action.startsWith('workshop-')){
    const w=E.workshopData(profile);
    if(!E.validWorkshop(profile)){render();return;}
    if(action==='workshop-start'){
      workshopPending=null;
      state=E.startWorkshop(profile,workshopDraft);
      if(state){wireAnimations(state);resetControls();hubNotice='';}
      else hubNotice='Cannot start this simulation with the current squad.';
    }else if(action==='workshop-default'){workshopDraft=E.copy(E.workshopDefault);workshopPending=null;}
    else if(action==='workshop-load'&&E.workshopSlots.includes(value)&&w.presets[value]){
      workshopDraft=E.copy(w.presets[value]);workshopPending=null;hubNotice='Scenario '+value+' loaded.';
    }else if(action==='workshop-store'&&E.workshopSlots.includes(value)){
      if(w.presets[value])workshopPending={action,slot:value,config:E.copy(workshopDraft)};
      else hubNotice=commitProfileCandidate(E.saveWorkshopPreset(profile,value,workshopDraft))?'Scenario '+value+' saved.':'Could not save scenario.';
    }else if(action==='workshop-delete'&&E.workshopSlots.includes(value)&&w.presets[value])workshopPending={action,slot:value};
    else if(action==='workshop-cancel')workshopPending=null;
    else if(action==='workshop-confirm'&&workshopPending){
      const {action:pending,slot,config}=workshopPending;
      const next=pending==='workshop-store'?E.saveWorkshopPreset(profile,slot,config):E.deleteWorkshopPreset(profile,slot);
      hubNotice=commitProfileCandidate(next)?'Scenario '+slot+(pending==='workshop-store'?' saved.':' deleted.'):'Could not save scenario change.';
      workshopPending=null;
    }
    render();return;
  }
  if(state?.workshop&&!state.academy&&['workshop-retry','workshop-exit'].includes(action)){
    const config=E.copy(state.workshop);
    clearTimeout(enemyTimer);enemyTimer=null;
    state=action==='workshop-retry'?E.startWorkshop(profile,config):null;
    workshopDraft=config;workshopPending=null;menu='workshop';hubNotice='';
    if(state)wireAnimations(state);
    resetControls();render();return;
  }
  if(state?.workshop&&['deploy','retry','abort','prep','next','suspend-battle','results-journal','results-career','results-home','review-loadout','yard-open','readiness-operations'].includes(action))return;
  if (!state && menu === 'journal' && action.startsWith('journal-')) {
    if(action==='journal-section'&&Object.hasOwn(journalSections,value)){
      journalSection=value;journalPage=0;journalDossier='';
    }
    if(action==='journal-reset'){
      journalQuery='';journalCategoryFilter='all';journalOutcome='all';journalDifficulty='all';journalPage=0;
    }
    if(action==='journal-page'&&['prev','next'].includes(value))journalPage=Math.max(0,journalPage+(value==='next'?1:-1));
    if(action==='journal-dossier'&&E.journalMission(profile,value)){journalSection='dossiers';journalDossier=value;}
    if(action==='journal-dossier-close')journalDossier='';
    if(action==='journal-archive')openJournalArchive(value);
    if(action==='journal-briefing'&&Object.hasOwn(E.episodes,value)&&E.episodeUnlocked(profile,value)){
      episode=value;menu='campaign';rememberBriefing();reconEnemy='';swapRecruit='';
    }
    render();return;
  }
  if(!state&&!suspendedBattle&&['squad','campaign'].includes(menu)&&action==='career-open'){
    if(E.roster(profile).some(u=>u.id===value)){careerRecruit=value;menu='career';hubNotice='';}
    render();return;
  }
  if(!state&&menu==='career'&&action==='career-archive'&&E.validCareer(profile)){
    const e=profile.career?.recruits[careerRecruit]?.recent.find(r=>r.mission+':'+r.n===value);
    if(e&&(profile.runHistory?.[e.mission]??[]).some(r=>r.journalSequence===e.n))openJournalArchive(value);
    render();return;
  }
  if(action==='results-career'&&state&&!state.practice&&!state.workshop&&!state.academy&&state.settled&&state.phase!=='battle'){
    careerRecruit=state.units.find(u=>u.side==='ally'&&!u.civilian)?.id??'rook';
    state=null;menu='career';resetControls();render();return;
  }
  if (!state && menu==='replay' && action==='replay-step') {
    const i=Number(value);if(Number.isSafeInteger(i)&&i>=0&&i<(profile.battleReplay?.frames.length??0))replayIndex=i;render();return;
  }
  if (!state && menu==='replay' && action==='replay-archive' && profile.battleReplay && E.validBattleReplay(profile)) {
    openJournalArchive(profile.battleReplay.mission+':'+profile.battleReplay.attempt);render();return;
  }
  if(action==='results-replay'&&state&&!state.practice&&!state.workshop&&state.settled&&state.phase!=='battle'&&state.replay&&
    profile.battleReplay?.attempt===profile.runHistory?.[state.episode]?.[0]?.journalSequence&&E.validBattleReplay(profile)){
    state=null;menu='replay';replayIndex=0;resetControls();render();return;
  }
  if(action==='results-journal'&&state&&!state.practice&&state.settled&&state.phase!=='battle'){
    state=null;menu='journal';journalSection='timeline';journalQuery='';journalCategoryFilter='all';
    journalOutcome='all';journalDifficulty='all';journalPage=0;resetControls();render();return;
  }
  if (action === 'yard-open' && E.episodeClears(profile, 'annexcommander') &&
      (!state || state.phase === 'victory')) {
    state = null;
    resetControls();
    menu = 'yard';
    yardArrival = true;
    yardConversation = '';
    yardChoice = '';
    hubNotice = '';
    render();
    return;
  }
  if (!state && menu === 'yard' && action.startsWith('yard-')) {
    if (action === 'yard-talk' && Object.hasOwn(yardWorkers, value)) yardConversation = value;
    if (action === 'yard-choice' && !profile.annexAftermath && Object.hasOwn(E.aftermathRoutes, value)) yardChoice = value;
    if (action === 'yard-confirm') {
      const candidate = E.chooseAftermath(profile, yardChoice);
      if (candidate) {
        const previous = profile;
        profile = candidate;
        if (save()) {
          yardChoice = '';
          hubNotice = 'Campaign decision saved.';
        } else {
          profile = previous;
          hubNotice = 'Browser storage is unavailable. Your choice was not committed.';
        }
      }
    }
    if (action === 'yard-operation' && E.episodes[value]?.aftermath && E.episodeUnlocked(profile, value)) {
      episode = value;
      menu = 'campaign';
      rememberBriefing();
    }
    render();
    return;
  }
  if (action === 'suspend-battle' && state?.phase === 'battle' && !state.practice && !state.workshop) {
    suspendBattle();
    render();
    return;
  }
  if (action === 'readiness-operations' && E.operationsUnlocked(profile) &&
      (!state && menu === 'campaign' || state?.phase === 'failure' && Object.hasOwn(E.episodes, state.episode))) {
    campaignReturn = state ? { episode: state.episode, difficulty: E.battleDifficulty(state) } :
      { episode, difficulty: missionDifficulty };
    state = null;
    menu = 'operations';
    hubNotice = save() ? '' : 'Campaign return point is available for this session.';
    resetControls();
    render();
    return;
  }
  if (action === 'readiness-return' && campaignReturn &&
      (!state && menu === 'operations' || state && state.phase !== 'battle' && Object.hasOwn(E.operations, state.episode))) {
    ({ episode, difficulty: missionDifficulty } = campaignReturn);
    campaignReturn = null;
    state = null;
    menu = 'campaign';
    hubNotice = save() ? '' : 'Campaign prep is open. Browser storage is unavailable.';
    resetControls();
    render();
    return;
  }
  if (!state) {
    if(menu==='gauntlets'&&action.startsWith('gauntlet-')){
      if(action==='gauntlet-squad'){squadReturn='gauntlets';menu='squad';}
      if(action==='gauntlet-ask'&&profile.gauntletRun)gauntletAbandon=true;
      if(action==='gauntlet-cancel')gauntletAbandon=false;
      if(action==='gauntlet-start'||action==='gauntlet-abandon'&&gauntletAbandon){
        const previous=E.copy(profile);
        const changed=action==='gauntlet-start'?E.beginGauntlet(profile,value):E.abandonGauntlet(profile);
        gauntletAbandon=false;
        if(changed&&!save()){profile=previous;hubNotice='Browser storage unavailable. Tour change cancelled.';}
        else if(changed)hubNotice=action==='gauntlet-start'?'Tour registered. Prepare for the first leg.':'Tour abandoned.';
      }
      if(action==='gauntlet-deploy'){
        state=E.startGauntletLeg(profile);
        if(state){fieldDirective=state.directive??'';fieldPatrol='';gauntletAbandon=false;wireAnimations(state);resetControls();}
        else hubNotice='Restore the registered squad and check supplies before deployment.';
      }
      render();return;
    }
    if ((menu === 'camp' && action.startsWith('camp-')) || (menu === 'rooms' && action.startsWith('room-'))) {
      manageBase(action, value);
      render();
      return;
    }
    if (menu === 'expeditions' && E.expeditionUnlocked(profile)) {
      if (action === 'expedition-mission' && E.episodeUnlocked(profile, value)) {
        episode = value;
        rememberBriefing();
        menu = 'campaign';
        swapRecruit = '';
        reconEnemy = '';
        render();
        return;
      }
      const reserves = E.roster(profile).filter(unit => !profile.units[unit.id].deployed);
      expeditionTeam = expeditionTeam.filter(id => reserves.some(unit => unit.id === id));
      if (action === 'expedition-select' && !profile.expedition && reserves.some(unit => unit.id === value)) {
        if (expeditionTeam.includes(value)) expeditionTeam = expeditionTeam.filter(id => id !== value);
        else if (expeditionTeam.length < 2) expeditionTeam.push(value);
      }
      if ((action === 'expedition-send' && E.sendExpedition(profile, value, expeditionTeam)) ||
          (action === 'expedition-redeploy' && E.redeployExpedition(profile))) {
        expeditionTeam = [];
        hubNotice = 'Expedition dispatched.';
        if (!save()) hubNotice += ' Browser storage is unavailable.';
      }
      if (action === 'expedition-claim') {
        const reward = E.claimExpedition(profile);
        if (reward) {
          hubNotice = 'Expedition rewards added to your inventory.';
          if (!save()) hubNotice += ' Browser storage is unavailable.';
        }
      }
    }
    if (['campaign', 'squad'].includes(menu) && ['gear-buy', 'gear-equip', 'gear-remove', 'gear-refine'].includes(action)) {
      const [id, selection] = value.split('|');
      const recruit = E.roster(profile).find(unit => unit.id === id);
      const gear = Object.hasOwn(E.gearCatalog, selection) && E.gearCatalog[selection];
      const previous = E.copy(profile);
      const changed = action === 'gear-refine' ? E.refineGear(profile,id,selection) : action === 'gear-buy' ? E.purchaseGear(profile, id, selection) :
        action === 'gear-equip' ? gear && E.equipGear(profile, id, gear.slot, selection) :
        E.equipGear(profile, id, selection);
      if (changed) {
        hubNotice = recruit.name + ' · ' + (action === 'gear-remove' ? 'Equipment removed.' : action==='gear-refine'?gear.name+' refined.':gear.name + ' equipped.');
        if (!save()) {
          profile = previous;
          hubNotice = 'Browser storage is unavailable. Equipment change cancelled.';
        }
      } else hubNotice = 'Equipment change unavailable.';
      render();
      return;
    }
    if (['campaign', 'squad', 'operations'].includes(menu)) {
      if (action === 'supply-edit' && Object.hasOwn(profile.units, value)) {
        if (menu === 'campaign') rememberBriefing();
        if (menu !== 'squad') squadReturn = menu;
        menu = 'squad';
        revealSupplies = value;
      }
      if (action === 'supply-save') {
        const plan = E.captureSupplyPlan(profile);
        if (Object.keys(plan).length) {
          profile.supplyPlan = { ...profile.supplyPlan, ...plan };
          hubNotice = 'Supply targets saved for the deployed squad.';
          if (!save()) hubNotice += ' Browser storage is unavailable.';
        }
      }
      if (action === 'supply-restock') {
        const report = E.restockSquad(profile);
        hubNotice = report.map(({ name, added, missing }) => [
          name + ': ' + (added.length ? 'packed ' + listItems(added) : 'no items added'),
          ...missing.map(({ item, reason }) => item + ' missing (' + reason + ')')
        ].join(' · ')).join(' | ') || 'No supply plan for the deployed squad.';
        if (report.some(entry => entry.added.length) && !save()) hubNotice += ' Browser storage is unavailable.';
      }
    }
    if (action === 'operation-squad' && menu === 'operations') {
      squadReturn = 'operations';
      menu = 'squad';
    }
    if (action === 'formation-swap' || action === 'formation-reset') {
      const mission = reconMission();
      if (mission) {
        const id = menu === 'campaign' ? episode : E.relayChallenge.id;
        const order = E.deploymentPositions(profile, mission, formations[id]).map(unit => unit.id);
        if (action === 'formation-reset') {
          delete formations[id];
          swapRecruit = '';
        } else if (order.includes(value)) {
          if (!order.includes(swapRecruit)) swapRecruit = value;
          else {
            const from = order.indexOf(swapRecruit);
            const to = order.indexOf(value);
            [order[from], order[to]] = [order[to], order[from]];
            if (from !== to) formations[id] = order;
            swapRecruit = '';
          }
        }
      }
    }
    if (action === 'recon-inspect' && reconMission()?.enemies.some(unit => unit.id === value)) reconEnemy = value;
    if (action === 'recon-squad' && value === menu && reconMission()) {
      swapRecruit = '';
      squadReturn = menu;
      menu = 'squad';
      presetPreview = '';
    }
    if (menu === 'home') {
      const recruit = commandSquad().find(unit => unit.id === commandRecruit);
      if (action === 'command-recruit' && (!value || commandSquad().some(unit => unit.id === value))) {
        if (value !== commandRecruit) commandAngle = 1;
        commandRecruit = value;
      }
      if (recruit && action === 'command-turn' && ['-1', '1'].includes(value)) {
        commandAngle = (commandAngle + Number(value) + Scene.angles.length) % Scene.angles.length;
      }
      if (recruit && action === 'command-effect') {
        armoryAttack = 'weapon';
        FieldAudio.strike({ branch: recruit.branch, element: '', damage: 1 });
      }
      if (recruit && action === 'command-armory' && value === recruit.id) {
        styleRecruit = recruit.id;
        armoryBranch = '';
        armoryAngle = commandAngle;
        armoryOrbit = 0;
        armoryLook = {};
        compareSilhouettes = false;
        revealSilhouettes = false;
        menu = 'cosmetics';
        hubNotice = '';
      }
    }
    if (menu==='home' && ((action==='recovery-open'&&E.recoveryEpisodes.includes(value))||
      (action==='deepworks-open'&&E.deepworksEpisodes.includes(value))||(action==='glassline-open'&&E.glasslineEpisodes.includes(value))||(action==='escalation-open'&&E.escalationEpisodes.includes(value))) && E.episodeUnlocked(profile,value)) {
      episode = value;
      menu = 'campaign';
      hubNotice = '';
      rememberBriefing();
      swapRecruit = '';
    }
    if (action === 'continue-campaign' && menu === 'home') {
      episode = briefing?.episode ?? nextCampaignOperation() ?? episode;
      menu = 'campaign';
      hubNotice = '';
    }
    if (action === 'menu' && Object.hasOwn(hubMenus, value)) {
      workshopPending=null;labPending=null;objectiveReset=false;tourConfirm=false;
      logisticsPlan=null;logisticsReview=null;logisticsReturn='';equipmentPlan=null;equipmentReview=null;equipmentReturn='';
      const returnToBriefing = menu === 'campaign' && ['cosmetics', 'squad'].includes(value);
      if (returnToBriefing) rememberBriefing();
      menu = value;
      if(menu==='replay')replayIndex=0;
      epiloguePage = null;
      swapRecruit = '';
      squadReturn = returnToBriefing ? 'campaign' : '';
      presetPreview = '';
      pendingBackup = null;
      importRequest++;
      hubNotice = '';
    }
    if (menu === 'squad') {
      if (action === 'preset-cancel') presetPreview = '';
      if (E.presetSlots.includes(value)) {
        if (action === 'preset-preview') presetPreview = value;
        if (action === 'preset-store') {
          const preset = E.captureSquad(profile);
          if (E.validSquadPreset(profile, preset)) {
            profile.squadPresets ??= {};
            profile.squadPresets[value] = preset;
            presetPreview = '';
            hubNotice = save() ? 'Squad saved to slot ' + value + '.' : 'Preset saved for this session.';
          }
        }
        if (action === 'preset-apply' && presetPreview === value) {
          const candidate = E.applySquadPreset(profile, profile.squadPresets?.[value]);
          if (candidate) {
            profile = candidate;
            presetPreview = '';
            hubNotice = save() ? 'Squad preset applied.' : 'Preset applied for this session.';
          } else if (Object.keys(profile.squadPresets?.[value]?.units ?? {}).some(id => E.expeditionAway(profile, id))) {
            hubNotice = 'A recruit in this preset is on an expedition.';
          }
        }
      }
    }
    if (menu === 'saves') {
      if (action === 'save-export') {
        try {
          exportBackup();
          hubNotice = 'Save download requested.';
        } catch {
          hubNotice = 'Could not start the save download. Your campaign progress is still available.';
        }
      }
      if (action === 'save-cancel') pendingBackup = null;
      if (action === 'save-confirm' && pendingBackup) {
        if (save(pendingBackup, null, true)) {
          campaignReturn = null;
          profile = pendingBackup;logisticsPlan=null;logisticsReview=null;logisticsReturn='';equipmentPlan=null;equipmentReview=null;equipmentReturn='';tourDraft=[];tourPick='';tourConfirm=false;
          labDraft=null;labPending=null;
          briefing = null;
          missionDifficulty = 'agent';
          pendingBackup = null;
          episode = nextCampaignOperation() ?? 'rescue';
          commandRecruit = '';
          styleRecruit = 'rook';
          armoryBranch = '';
          armoryLook = {};
          hubNotice = 'Backup restored.';
        } else {
          hubNotice = 'Backup could not be saved. Your current checkpoint was kept.';
        }
      }
    }
    if (action === 'quest') {
      const contract = E.contracts.find(entry => entry.id === value);
      if (contract && E.episodeClears(profile, contract.episode) && !profile.contracts[contract.id]) {
        episode = contract.episode;
        rememberBriefing();
        menu = 'campaign';
        hubNotice = contract.title + ' · ' + contract.description;
      }
    }
    if (action === 'summon') {
      const result = E.summon(profile);
      if (result) {
        bannerStar = 0;
        bannerPick = result.unit.id;
        const name = result.unit.name + ' · ' + E.starsOf(result.unit) + '★';
        hubNotice = !result.duplicate ? name + ' joined your reserves.' : result.capped ?
          name + ' · Max promotion · ' + E.duplicateCredits + ' Credits returned.' :
          name + ' reached promotion ' + result.promotion + '/' + E.promotionMax + '.';
        if (!save()) hubNotice += ' Save unavailable this session.';
      }
    }
    if (action === 'style-preview' && Object.hasOwn(E.cosmetics, value) && (!E.cosmetics[value].recruit||E.cosmetics[value].recruit===styleRecruit)) {
      armoryLook[E.cosmetics[value].slot] = value;
    }
    if (action === 'style-collection' && menu === 'cosmetics') {
      armoryLook = { outfit: 'nightwatch', effect: 'violetflare' };
    }
    if (action === 'silhouette-compare') {
      compareSilhouettes = !compareSilhouettes;
      revealSilhouettes = false;
    }
    if (action === 'silhouette-reveal') revealSilhouettes = !revealSilhouettes;
    if (action === 'armory-clear') armoryLook = {};
    if (action === 'armory-turn' && menu === 'cosmetics') {
      armoryOrbit = (armoryOrbit + 30 * Number(value)) % 360;
    }
    if (action === 'armory-frame' && menu === 'cosmetics' && ['1.6','2.4','4.2'].includes(value)) {
      armoryZoom = Number(value);
      if(armoryZoom!==4.2&&['blink','cinematic'].includes(armoryAttack))armoryAttack='';
    }
    if (action === 'armory-zoom' && menu === 'cosmetics') {
      armoryZoom = Math.max(0.8, Math.min(4.2, Math.round((armoryZoom + Number(value) * 0.2) * 10) / 10));
      if(armoryZoom!==4.2&&['blink','cinematic'].includes(armoryAttack))armoryAttack='';
    }
    if (action === 'armory-reset-view' && menu === 'cosmetics') {
      armoryAngle = 1;
      armoryOrbit = 0;
      armoryZoom = 1.6;
      if(['blink','cinematic'].includes(armoryAttack))armoryAttack='';
    }
    if (action === 'armory-motion' && ['walk','idle','ready','brace','focus','resolve','blink','cinematic'].includes(value)) {armoryAttack=value;if(['blink','cinematic'].includes(value))armoryZoom=4.2;}
    if (action === 'armory-attack' || action === 'armory-spirit') {
      const recruit = E.roster(profile).find(unit => unit.id === styleRecruit);
      armoryAttack = action === 'armory-spirit' ? 'spirit' : 'weapon';
      FieldAudio.strike({
        branch: armoryBranch || profile.units[recruit.id].branch,
        element: armoryAttack === 'spirit' ? recruit.spirit : '',
        damage: 1
      });
    }
    if (action === 'look-save' && E.saveLook(profile, styleRecruit, value,
      { ...profile.units[styleRecruit].cosmetics, ...armoryLook })) {
      hubNotice = 'Look ' + value + ' saved.';
      if (!save()) hubNotice += ' Save unavailable this session.';
    }
    if (action === 'look-apply' && E.applyLook(profile, styleRecruit, value)) {
      armoryLook = {};
      hubNotice = 'Look ' + value + ' equipped.';
      if (!save()) hubNotice += ' Save unavailable this session.';
    }
    if (action === 'style-unlock' && E.cosmetics[value] && (!E.cosmetics[value].recruit||E.cosmetics[value].recruit===styleRecruit) && E.unlockCosmetic(profile, value)) {
      const item = E.cosmetics[value];
      E.equipCosmetic(profile, styleRecruit, item.slot, value);
      delete armoryLook[item.slot];
      hubNotice = item.name + ' unlocked and equipped.';
      if (!save()) hubNotice += ' Save unavailable this session.';
    }
    if (action === 'style-equip' && E.cosmetics[value] &&
        E.equipCosmetic(profile, styleRecruit, E.cosmetics[value].slot, value)) {
      delete armoryLook[E.cosmetics[value].slot];
      hubNotice = E.cosmetics[value].name + ' equipped.';
      if (!save()) hubNotice += ' Save unavailable this session.';
    }
    if (action === 'style-reset' && E.equipCosmetic(profile, styleRecruit, value, '')) {
      delete armoryLook[value];
      hubNotice = 'Standard style equipped.';
      if (!save()) hubNotice += ' Save unavailable this session.';
    }
    if (action === 'buy' && E.buySupply(profile, value)) {
      hubNotice = value + ' added to shared stock.';
      if (!save()) hubNotice += ' Save unavailable this session.';
    }
  }
  if (action === 'take' || action === 'return') {
    const [id, item] = value.split('|');
    E.transfer(profile, id, item, action === 'return');
    save();
  }
  if (action === 'episode' && !state && E.episodeUnlocked(profile, value)) {
    episode = value;
    rememberBriefing();
    swapRecruit = '';
  }
  if ((action === 'training-start' && !state && menu === 'training') ||
      (state?.practice && ['training-reset', 'training-exit'].includes(action))) {
    const drill = state?.practice.drill ?? value;
    const recruit = state?.practice.recruitId ??
      (E.roster(profile).find(unit => unit.id === trainingRecruit && !E.expeditionAway(profile, unit.id)) ??
        E.roster(profile).find(unit => !E.expeditionAway(profile, unit.id))).id;
    clearTimeout(enemyTimer);
    enemyTimer = null;
    const practiceUnit = E.roster(profile).find(unit => unit.id === recruit);
    const branch = state?.practice.branch ?? (practiceUnit.branches.includes(trainingBranch) ? trainingBranch : undefined);
    state = action === 'training-exit' ? null : E.startTraining(profile, drill, recruit, branch);
    if (state) wireAnimations(state);
    resetControls();
  } else if (action === 'operation-deploy' && !state && menu === 'operations') {
    state = E.startOperation(profile, value, undefined, fieldDirective,fieldPatrol);
    if (state) wireAnimations(state);
    resetControls();
  } else if (action === 'challenge-deploy' && !state && menu === 'challenges') {
    state = E.startChallenge(profile, formations[E.relayChallenge.id], missionDifficulty);
    if (state) wireAnimations(state);
    resetControls();
  } else if (action === 'deploy' || action === 'retry' && !state?.gauntlet && !state?.fieldTour) {
    state = action !== 'retry' ? E.start(profile, episode, formations[episode], missionDifficulty) :
      Object.hasOwn(E.operations, state.episode) ? E.startOperation(profile, state.episode, state.formation, state.directive,state.patrol) :
      state.episode === E.relayChallenge.id ? E.startChallenge(profile, state.formation, E.battleDifficulty(state)) :
      E.start(profile, state.episode, state.formation, E.battleDifficulty(state));
    if (state) wireAnimations(state);
    resetControls();
  } else if (action === 'results-home' && state?.phase === 'victory') {
    state = null;
    menu = 'home';
    resetControls();
  } else if (action === 'prep' || action === 'abort' || action === 'next' || action === 'review-loadout') {
    if(Object.hasOwn(E.operations,state?.episode)){fieldDirective=state.directive??'';fieldPatrol=state.patrol??'';}
    menu = action === 'review-loadout' ? 'squad' : state?.fieldTour ? 'field-tours' : state?.gauntlet ? 'gauntlets' : Object.hasOwn(E.operations, state?.episode) ? 'operations' :
      state?.episode === E.relayChallenge.id ? 'challenges' : 'campaign';
    if (action === 'review-loadout') {
      revealLoadout = value;
      squadReturn = Object.hasOwn(E.operations, state?.episode) ? 'operations' : 'campaign';
      if (state?.phase === 'victory') episode = nextEpisode(state.episode) ?? episode;
    }
    if (action === 'next') {
      episode = nextEpisode(state.episode) ?? episode;
      rememberBriefing();
    }
    const abortingGauntlet=action==='abort'&&state?.gauntlet;
    if (suspendedBattle || abortingGauntlet) {
      const checkpoint = suspendedBattle;
      const priorProfile=profile;
      if(abortingGauntlet){profile=E.copy(profile);E.abandonGauntlet(profile);}
      suspendedBattle = null;
      if (!save()) {
        profile=priorProfile;
        suspendedBattle = checkpoint;
        message = 'Could not remove the suspended battle from browser storage.';
        render();
        return;
      }
    }
    clearTimeout(enemyTimer);
    enemyTimer = null;
    state = null;
    resetControls();
  } else if (state?.phase === 'battle') handleBattle(action, value);
  render();
});

function wireAnimations(battle) {
  battle.onMove = (unit, path) => moveFrames.set(unit.id, path);
  battle.onStrike = (from, to, skill, damage, retaliation, effect, blocked, critical, link = '') => {
    const name = skill && Object.keys(E.skills).find(name => E.skills[name] === skill);
    const technique = E.isTechnique(name) ? name : '';
    const element = skill && !technique ? from.spirit : '';
    FieldAudio.strike({ branch: from.branch, element, damage, retaliation, blocked });
    const color = technique ? '#dcc5ff' : skill ? Scene.palette[from.spirit] ?? '#fca483' : E.cosmetics[from.cosmetics?.effect]?.colors[0] ?? '#eee3ff';
    attackFrames.push({ attacker: from.id, defender: to.id, fromName: from.name, toName: to.name,
      fallen: to.hp <= 0 ? { ...to } : null, from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y },
      color, ranged: E.distance(from, to) > 1, branch: from.branch, finish: skill ? null : from.cosmetics?.effect, damage, retaliation, effect, element, blocked, critical, technique, link });
  };
  battle.onAid = (from, to, detail) => {
    const aidLabel = detail.aidLabel || [detail.clear ? 'CLEANSE' : '', detail.smoke ? 'CONCEAL' : ''].filter(Boolean).join(' · ');
    attackFrames.push({ aid:true, attacker:from.id, defender:to.id, fromName:from.name, toName:to.name,
      from:{x:from.x,y:from.y}, to:{x:to.x,y:to.y}, color:'#a6f2dc', branch:from.branch,
      ...detail, aidLabel: aidLabel || (detail.heal && !detail.healing ? 'FULL HP' : '') });
  };
}

function handleBattle(action, value) {
  tacticalFeedback = '';
  const unit = E.active(state);
  if (action === 'end-confirm' && !endConfirmation) return;
  if (action !== 'end' && action !== 'end-confirm') endConfirmation = false;
  if (action === 'dismiss-rescue-tips') rescueTipsDismissed = true;
  if (action === 'show-rescue-tips') {
    rescueTipsDismissed = false;
    replayRescueTips = true;
  }
  if (action === 'view') flatView = !flatView;
  if (action === 'threat-overlay' && !state.practice) threatOverlay = !threatOverlay;
  if (action === 'position-planner' && !state.practice) positionPlannerOpen = !positionPlannerOpen;
  if (action === 'camera-reset') {
    cameraAngle = 1;
    cameraView = normalizeBattleView();
  }
  if (action === 'camera-zoom') {
    const zoom = Math.round((cameraView.zoom + Number(value) * 0.2) * 100) / 100;
    const limitedZoom = normalizeBattleView({ zoom }).zoom;
    const scale = limitedZoom / cameraView.zoom;
    cameraView = normalizeBattleView({ zoom: limitedZoom, panX: cameraView.panX * scale, panY: cameraView.panY * scale });
  }
  if (action === 'camera-pan') {
    const [dx, dy] = { left: [85, 0], right: [-85, 0], up: [0, 62], down: [0, -62] }[value] ?? [0, 0];
    cameraView = normalizeBattleView({ ...cameraView, panX: cameraView.panX + dx, panY: cameraView.panY + dy });
  }
  if (action === 'camera-center') {
    const project = Scene.camera(cameraAngle, false, { zoom: cameraView.zoom });
    const [x, y] = project(unit.x + 0.5, unit.y + 0.5, 0.25);
    cameraView = normalizeBattleView({ ...cameraView, panX: Scene.width / 2 - x, panY: Scene.height / 2 - y });
  }
  if (action === 'rotate') cameraAngle = (cameraAngle + Number(value) + Scene.angles.length) % Scene.angles.length;
  if (action.startsWith('camera-') || ['view', 'rotate'].includes(action)) saveCamera();
  if (action === 'inspect') inspected = value;
  if (action === 'tile') {
    const [x, y] = value.split(',').map(Number);
    const target = E.unitAt(state, x, y);
    const assisted = mode === 'assist' && selected ? E.unitAt(state, selected.x, selected.y) : null;
    if (assisted && E.assist(state, assisted, x, y)) {
      selected = { x, y };
      message = 'Ally repositioned.';
      return;
    }
    message = '';
    if (unit.side === 'ally' && mode === 'move' && !target && !E.movementPath(state, x, y)) {
      message = state.turn.moved ? 'This recruit has already moved.' :
        state.turn.acted && !state.turn.reposition ? 'This recruit has already acted.' :
        unit.status.root ? 'Root prevents movement.' : 'Choose a highlighted destination.';
      return;
    }
    selected = { x, y };
    if (target) inspected = target.id;
  }
  if (unit.side === 'enemy') return;
  if(action==='reserve-activation'){
    const after=state.units.find(target=>target.id===value);
    if(E.reserveActivation(state,after)){
      resetControls();
      message=unit.name+' reserved until after '+after.name+'.';
    } else message='That Reserve Activation is unavailable.';
    return;
  }
  if (action === 'mode') {
    tacticalFeedback = '';
    mode = value;
    selected = null;
    message = '';
  }
  if (action==='order-advance' && mode==='order-advance') {
    if(E.issueOrder(state,'advance',unit)){mode='move';selected=null;message='Coordinated Advance ready · choose a route up to two tiles.';}
    else message='That order is unavailable.';
  }
  if (action === 'cancel-move' && mode === 'move') selected = null;
  if (action === 'confirm-move' && mode === 'move' && selected) {
    if (!E.move(state, selected.x, selected.y)) message = 'That route is unavailable.';
    selected = null;
  }
  if (action === 'assist-move' && mode === 'assist' && selected) {
    const [x, y] = value.split(',').map(Number);
    if (E.assist(state, E.unitAt(state, selected.x, selected.y), x, y)) {
      selected = { x, y };
      message = 'Ally repositioned.';
    }
  }
  if (action === 'overwatch' && E.overwatch(state)) message = 'Overwatch set.';
  if (action === 'guard' && E.guard(state)) message = 'Guard active.';
  if (action === 'end' && !unit.civilian && !state.turn.acted) {
    endConfirmation = true;
    return;
  }
  if (action === 'end' || action === 'end-confirm') {
    E.finishTurn(state);
    resetControls();
  }
  if ((action === 'commit' || action === 'swap' || action==='confirm-link-assault'&&mode==='link-assault') && selected) {
    const { x, y } = selected;
    const target = E.unitAt(state, x, y);
    let done;
    if (mode === 'interact') {
      const closedCargoGate = state.episode === 'freightyard' && state.gates.A !== 'open';
      done = E.interact(state, x, y, action === 'swap' ? Number(value) : undefined);
      animateCargoGate = done && closedCargoGate && state.gates.A === 'open';
    }
    else if (mode === 'use' && E.items[unit.items[itemIndex]]?.relay) done = E.useRelayPatch(state, x, y, itemIndex);
    else if (mode === 'use' || mode === 'handoff') done = E.itemAction(state, target, itemIndex, mode === 'handoff');
    else if (mode==='link-assault'&&action==='confirm-link-assault') done=E.linkAssault(state,target,E.live(state).find(u=>u.id===value));
    else if (mode==='link-exchange'&&action==='commit') done=E.linkExchange(state,target);
    else if (mode==='order-brace'||mode==='order-aid') done=E.issueOrder(state,mode.slice(6),target);
    else if (mode === 'basic' || mode.startsWith('skill-')) done = E.attack(state, target, mode.startsWith('skill-') ? skillByIndex(Number(mode.slice(6))) : '');
    message = done ? '' : 'That action is unavailable.';
    if (done && state.phase === 'battle') {
      if (E.active(state) !== unit) resetControls();
      else if (state.turn.reposition) mode = 'move';
      itemIndex = 0;
    }
  }
}

function settleVictory() {
  suspendedBattle = null;
  profile = E.settle(state);
  if (briefing?.episode === state.episode) briefing = null;
  if (state.episode === 'lastlight') {
    const summary = E.missionSummary(state);
    profile.lastLightEpilogue = { crew: summary.crewExtracted, deployed: summary.deployed,
      boarded: state.units.filter(unit => unit.side === 'ally' && !unit.civilian && unit.extracted).map(unit => unit.id) };
    epiloguePage = 0;
  }
  if (Object.hasOwn(E.operations, state.episode)) {
    resultNote = 'Earned ' + state.creditReward + ' Credits. Added to shared stock: ' +
      state.supplyRewards.join(', ') + '.';
    if (state.directiveReward) resultNote += ' First Field Directive clearance: +'+state.directiveReward+' Style Tokens.';
    if (state.masteryEarned) resultNote += ' Operation mastered! Includes ' + E.operationMastery.credits +
      ' bonus Credits and ' + state.styleReward + ' Style Tokens.';
    if (!save()) resultNote += ' Browser storage is unavailable. Progress will last for this session.';
    return;
  }
  if (state.episode === E.relayChallenge.id) {
    resultNote = state.challengeReward ? 'Relay Crest unlocked in the Armory.' :
      state.relayIntegrity === E.relayChallenge.defense.integrity ? 'Full integrity bonus achieved.' : 'Finish at full relay integrity to earn the bonus.';
    resultNote += ' Carried supplies were restored.';
    if (!save()) resultNote += ' Browser storage is unavailable. Progress will last for this session.';
    return;
  }
  resultNote = 'Earned ' + state.creditReward + ' Credits and ' + state.styleReward + ' Style Tokens. ';
  if (state.missionCosmetic) resultNote += E.cosmetics[state.missionCosmetic].name + ' unlocked in the Armory. ';
  if (state.contractRewards.length) resultNote += 'Contract complete: ' +
    state.contractRewards.map(contract => contract.title).join(', ') + '. ';
  resultNote += 'Support gained one level. Unused supplies were retained and mission supplies went into the stockpile. ';
  const next = nextEpisode(state.episode);
  if (next && !E.episodeUnlocked(state.snapshot, next)) resultNote += E.episodes[next].title + ' unlocked. ';
  const unlockedOperations = Object.values(E.operations).filter(operation => operation.difficulty === 'agent' &&
    operation.requires === state.episode && E.operationUnlocked(profile, operation.id) &&
    !E.operationUnlocked(state.snapshot, operation.id));
  if (unlockedOperations.length) resultNote += 'Field Operation unlocked: ' + unlockedOperations.map(operation => operation.name).join(', ') + '. ';
  const earned = E.roster(profile).filter(unit => !state.snapshot.units[unit.id]);
  if (earned.length) resultNote += earned.map(unit => unit.name).join(', ') + ' joined the reserve roster. ';
  if (state.episode==='recoverybastion' && E.deepworksUnlocked(profile) && !E.deepworksUnlocked(state.snapshot)) {
    resultNote += 'Deepworks Trials unlocked at Field Command. ';
  }
  if(state.episode==='deepworkssentinel'&&E.glasslineUnlocked(profile)&&!E.glasslineUnlocked(state.snapshot))resultNote+='Glassline Circuit unlocked at Field Command. ';
  if (E.episodes[state.episode]?.aftermath) {
    resultNote += 'Lower Section arc complete. Recovery Circuit unlocked at Field Command. ';
  }
  if (!save()) resultNote += 'Browser storage is unavailable. Progress will last for this session.';
}

render();

cloud?.start({
  idle: () => !state,
  snapshot: serializedCheckpoint,
  validate(data) {
    const { suspended, readinessReturn, briefing, ...candidate } = JSON.parse(data);
    readBackup(JSON.stringify({ format: 'silver-city-3d-save', version: 1, profile: candidate }));
    if (suspended && (!suspended.battle?.snapshot || suspended.version !== 1 ||
        suspended.battle.phase !== 'battle' || !Array.isArray(suspended.battle.units) || !E.validTacticalState(suspended.battle) || !sameGauntletCheckpoint(suspended.battle,candidate) || !sameJournalCheckpoint(suspended.battle,candidate) || !E.validCommandObjectives(suspended.battle.snapshot) ||
        JSON.stringify(suspended.battle.snapshot.commandObjectives??null)!==JSON.stringify(candidate.commandObjectives??null))) {
      throw new Error('The saved battle checkpoint is invalid.');
    }
  },
  download(data) {
    if (!data) return;
    const { suspended, readinessReturn, briefing, ...candidate } = JSON.parse(data);
    exportBackup(candidate);
  }
});
