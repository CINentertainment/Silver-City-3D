> **Enhancement 106 review candidate — 0.90.0:** Resilient optional graphics loading. Armory gets a cancel control, a 45-second loading deadline, safe retry and existing-detail preservation on failed replacement. The original 088 packet, standard graphics, gameplay and saves are unchanged. See [ENHANCEMENT_106.md](ENHANCEMENT_106.md).

> **Enhancement 104 review candidate — 0.89.0:** Command Hub and First Deployment. Six everyday destinations, four expandable groups, a briefing-first mission selection, visible keyboard focus, and unchanged gameplay, graphics and guest checkpoint protections. Approved generation 103 remains authoritative. See [ENHANCEMENT_104.md](ENHANCEMENT_104.md).

> **Enhancement 102 review candidate — 0.88.0:** Guest Checkpoint Protection and Recovery. Truthful local save status, corrupt original preservation, best-effort competing-tab detection, and explicit backup recovery. All Enhancement 100 graphics retained; approved generation 101 remains authoritative. See [ENHANCEMENT_102.md](ENHANCEMENT_102.md).

> **Enhancement 100 review candidate — 0.87.0:** Surface Realism and Material Response. Original UV-space fabric, leather and brushed-alloy relief, material-specific lighting and unchanged anatomy/rigs, source pack and gameplay. See [ENHANCEMENT_100.md](ENHANCEMENT_100.md). Generation 99 remains approved.

> **Enhancement 098 review candidate — 0.86.0:** Full-body Anatomy and Fitted Armor. Nine identity-specific weighted body profiles, tapered armor silhouettes and the 096 sculpt/groom carried into full-figure Armory; original topology, clips, weapon grip and Performance retained. See [ENHANCEMENT_098.md](ENHANCEMENT_098.md).

> **Enhancement 096 review candidate — 0.85.0:** Individualized Portrait Sculpture and Directional Hair. Original bind-space face meshes and smooth swept hair, crop, long tresses and braid; no tactical or source-pack changes. See [ENHANCEMENT_096.md](ENHANCEMENT_096.md).

> **Enhancement 094 review candidate — 0.84.0:** Facial Realism and Cinematic Character Graphics. Original rigged roster with true eyelid deformation, bounded blinks, subtle gaze and expressive movement, closer portrait framing and complexion-preserving facial lighting. See [ENHANCEMENT_094.md](ENHANCEMENT_094.md).

> **Enhancement 092 review candidate — 0.83.0:** Character Animation Realism. Contact-aware procedural gait and skeletal blending across original rigs, subtle pelvis/chest/head motion, smoother branch-timed combat and facial transitions. Exact meshes, gameplay and Performance retained. See [ENHANCEMENT_092.md](ENHANCEMENT_092.md).

> **Enhancement 090 review candidate — 0.82.0:** Material-aware lighting and atmospheric integration. Enhanced and WebGL2 share the revised material response; optional high-detail asset pack remains the exact approved 088 file. See [ENHANCEMENT_090.md](ENHANCEMENT_090.md).

> **Build 0.81.0 — Enhancement 088 (review candidate).** Original nine-model detail roster, higher-density close-up sculpts and 512px material banks as a separate hash-verified optional file. Select detail-roster-088.json in Armory; the default remains self-contained and all previous game art and rules are retained. See [ENHANCEMENT_088.md](ENHANCEMENT_088.md). Approved generation 87 remains active.

> **Build 0.80.0 — Enhancement 087 (review candidate).** Opt-in WebGL2 depth raster for original textured mesh sprites, proven CPU fallback, retained gameplay and art. Native GLES shader testing is complete; real browser/hardware acceptance remains pending. See [ENHANCEMENT_087.md](ENHANCEMENT_087.md). Approved generation 86 remains active. Export a save before review.

> **Build 0.79.0 — Enhancement 086 (local review candidate).** Original 085 environmental meshes and textured scenery integrated into existing scenes, with bounded CPU depth raster, compact browser edition and unchanged gameplay/character assets. See [ENHANCEMENT_086.md](ENHANCEMENT_086.md). The approved channel remains generation 84 until publication authorization and owner review are complete. Export a save before review.

> **Build 0.78.0 — Enhancement 084 (review candidate).** Advanced human-form character art integration, nine looks, 22-joint rigs, seven clips, Rook field look, facial poses, lighting refinement, compact browser edition. Paired with approved CIN Studios 1.39.0. See [ENHANCEMENT_084.md](ENHANCEMENT_084.md). Export a save before review; install through the Update Manager only after approval.

> **Build 0.77.0 — Enhancement 082 (review candidate).** Original textured starter roster for Rook, Iven, Nera and Tarn, paired tactical/close-up LODs, five skeletal clips and offline lightweight runtime copies. Paired with approved CIN Studios 1.38.0. See [ENHANCEMENT_082.md](ENHANCEMENT_082.md). Export a save before review; install through the Update Manager only after owner approval.

> **Current build 0.76.0 — Enhancement 080 review candidate.** First original portable rigged character pilot for default Sword Rook, with two embedded GLB LODs, skinned clip playback, tailored uniform, verified procedural fallback, unchanged gameplay and saves. Paired with approved CIN Studios 1.37.0. See [ENHANCEMENT_080.md](ENHANCEMENT_080.md). Export a save before review; install through the Update Manager only after owner approval.

> **Previous build 0.75.0 — approved Enhancement 078.** Export a save backup before updating. Story, roster, gameplay engine and save key are unchanged; no new runtime dependencies.

# Silver City · Lower Section Rescue 3D

**Human-Form Graphics III — Anatomy, Tailoring & Natural Stance**

- Individual anatomical profiles for Rook, Iven, Nera, Tarn, Vey, Cairn, Lumen and Sable. Continuous sculpted skin mesh with recessed orbits, brow ridges, nose bridge, cheek and chin contour; curved eyes, eyelids, iris, lips and fitted beard detail follow its surface.
- Refined hairstyle and hairline contours; fitted apparel and armor silhouette, muted metal response, reduced shoulder/knee guard bulk, practical pouch geometry and coat folds.
- Asymmetric standing stance, relaxed free hands, subtle pelvis weight transfer and shoulder counter-rotation/follow-through during existing movement and attack animations. No changes to tiles, pick geometry, action costs or save data.
- Close-up mesh uses higher-density face samples; Enhanced and Performance keep shared landmarks, weapons and silhouette. No external assets or model downloads. These are original stylized procedural human-form meshes, not photorealistic authored or skinned characters.
- Paired review target: CIN Studios 1.36.0, Enhancement 077's approved branch. The update channel remains at generation 77 until Enhancement 078 is approved and published. Standalone HTML is for review; export save first.

---

> **Current build 0.74.0.** Export a save backup before updating. The original story, roster, gameplay engine and save key are unchanged. Rebuilt standalone and web HTML are included; no new dependencies are required.

# Silver City · Lower Section Rescue 3D

**Build 0.74.0 · Human-Form Graphics II — Articulation & Materials (Enhancement 076)**

- Movement animation follows the actual rendered grid route, with distance-driven alternating gait, foot clearance, pelvis lift, and gentle turns at corners. It stops at the existing destination; no movement cost, rule, collision, or action change.
- Close-up figures have refined eyes, brows, lips, hair contours, woven fabric grain, brushed armor, tailored seams and stitched cuffs. Split coats use multi-section drape geometry that flexes with the gait.
- Enhanced scenery includes more dimensional city silhouettes, recessed windows, wall-adjacent lighting and floor patina; directional contact shadows remain distinct from tactical rings.
- Both Enhanced and Performance settings retain exact tile picking, labels, forecast markers, reduced-motion behavior, original missions and roster. Fine material sampling is restricted to close-up meshes. This remains an original stylized procedural renderer rather than photorealistic hand-authored skeletal models.

Paired with the published CIN Studios 1.36.0 branch (Enhancement 075). Opening the HTML file tests the candidate; it does not install it or modify the GitHub main branch. Export your save before switching versions.

---

> **Current build 0.73.0.** Export a save backup before updating. The original story, roster and save key are retained. Rebuilt standalone and web HTML are included; no new dependencies are required.

# Silver City · Lower Section Rescue 3D

**Build 0.73.0 · Environmental Stabilization Operations & Human-Form Graphics (Enhancement 074)**

Open **Field Operations** after the corresponding campaign clear. Three original 11×8 maps expand the catalog to **29 mission families / 116 difficulty variants**. Deploy at least two recruits.

| Operation | Unlock | Sources | Deadline (Recruit / Agent / Veteran / Commander) |
| --- | --- | ---: | --- |
| Fume Gate Purge | Service Line | 2 | 22 / 21 / 20 / 19 |
| Coolant Loop Balance | Blackout Junction | 2 | 23 / 22 / 21 / 20 |
| Vapor Sump Seal | Relay Under Siege | 3 | 25 / 24 / 23 / 22 |

- Isolate and seal each source with local interactions, one action per turn. Gun specialists can isolate at exactly two tiles with line of sight. Vey can seal an eligible open source in a single adjacent interaction.
- Source-specific violet plume paths move at round boundaries; current and next-round tiles are visible on the board. An open source deals 4 damage at activation end, isolated 2, sealed zero; Guard halves damage. Both teams are affected, and Grid Control does not suppress source plumes.
- Respect the interlocks and confirm the final purge at the console before the inclusive deadline. Combat elimination alone does not win. Progress, receipts and outcomes are validated in portable saves and after-action records.
- The Enhanced graphics profile now uses smoothly lit, anatomically tapered human-form geometry with improved faces, hair, hands, armor, clothing and environmental materials. Live and forecast markers are distinct by shape and text, not color alone. Performance uses lower mesh detail with unchanged interaction geometry. The model remains stylized rather than photorealistic. Both editions share the same renderer and require no external model files.

**Qualification:** 475/475 game tests (17 more than the published 0.72.0 baseline), 320/320 paired CIN Studios 1.35.0 backend tests, 160/160 Studio UI tests (**955/955 combined**). Prepared synthetic squads completed 12 base, 48 directive and 42 eligible alternate patrol deployments, plus a three-leg stabilization tour. All 116 ordinary and 464 directive first/repeat payout forecasts matched controlled settlements. A final independent comparison of the exact 074 engine against verified published 072 matched 997 deployment configurations, 51,813 action transitions and 328 accepted settlements, all with replay/journal records; the engine bytes remained unchanged during the graphics update. Both generated builds rebuilt identically. The exact 296-path Studio 073 source was paired in an isolated test copy; only the game-version assertion was changed. Loopback smoke served both exact inline scripts with enforced CSP hashes, exercised distribution and history workflows, and reported 34 readiness probes, zero blockers. Native Canvas renders reviewed for four recruits, an existing battle and all three stabilization environments. The initial graphics-focused test exposed and corrected a pre-existing out-of-bounds dashed-forecast ring iteration; all final tests passed. Actual Chromium/Windows/mobile browser visual and assistive-tech usability, frame rate, real hosted synchronization and normally progressed human balance remain pending; no owner data or saves were modified.

---

> **Current build 0.72.0.** Export a save backup before updating. The original story, roster and save key are retained. Rebuilt standalone and web HTML are included; no new dependencies are required.

# Silver City · Lower Section Rescue 3D

**Build 0.72.0 · Lower Section Field Engineering & Defensive Installations (Enhancement 072)**

Open **Field Operations** after the corresponding campaign clear. Three original 11×8 maps expand the catalog to **26 mission families / 104 difficulty variants**. Deploy at least two recruits.

| Operation | Unlock | Installations | Deadline (Recruit / Agent / Veteran / Commander) |
| --- | --- | ---: | --- |
| Concourse Brace Installation | Service Line | 2 | 23 / 22 / 21 / 20 |
| Pumpworks Shield Repair | Blackout Junction | 2 | 23 / 22 / 21 / 20 |
| Refuge Barrier Commissioning | Relay Under Siege | 3 | 26 / 25 / 24 / 23 |

- Start with two mission materials and one installation at 1/3 integrity; additional sites start at zero. Interact on or adjacent to the one-time cache for eight more materials (ten in Refuge). Build from zero at a cost of two materials (+3 integrity); repair at 1/3 or 2/3 for one material (+1). Each interaction costs the action. Materials are separate from carried items and from permanent camp inventory; Sealed Supply Kits does not remove these mission-specific resources.
- At each completed round, every nonzero installation with a living hostile within two Manhattan grid tiles loses one integrity, independent of the number of contacts. This is an abstract fictional turn-based rule, not a real construction or defense simulation. Destroyed installations can be rebuilt; repairs and construction consume the finite mission budget.
- Restore every site to full integrity, then explicitly Interact with the field control on or adjacent to its tile. Clearing every hostile is not required; defeating hostiles alone never wins. Failure occurs on squad defeat or at the end of the inclusive deadline without commissioning. Failed missions do not receive clear rewards.
- Both editions include objective briefings, accessible tile labels, grid/3D integrity markers, materials, deadlines, and history; bounded action and round-pressure receipts derive installation integrity and materials. Replays preserve objective metrics; consistency checks are not cryptographic proof.
- Standard rewards, mastery, directives, alternate patrols, reward planning, command objectives and custom field tours integrated. No story chapter, music, outside artwork, dependencies or save-key changes. Export a backup before switching; do not downgrade after generating new mission records.

**Qualification:** 458/458 game tests (11 added), 314/314 paired CIN Studios 1.34.0 Python tests, 155/155 Studio interface tests (**927/927 combined**). Prepared synthetic squads completed all 12 base, 48 directive and 42 eligible alternate patrol configurations using legal actions; a three-leg engineering tour completed. All 104 ordinary and 416 directive first/repeat payout forecasts checked. Comparison against 0.71.0 matched 895 pre-existing deployment configurations, 45,738 action transitions and 321 accepted settlements with journals and replay records. Both game editions rebuild deterministically. Paired Studio source remains byte-identical to the qualified Enhancement 071 candidate; only a disposable test copy changes the expected game-version assertion. Local HTTP smoke verified exact game scripts/CSP, distribution verification, 33 readiness probes and zero blockers. Human balance, actual Windows/mobile visual and accessibility acceptance, real production packages and hosted sync remain pending. No owner files or real saves touched.

---

# Silver City · Lower Section Rescue 3D

**Build 0.71.0 · Lower Section Signal Interception & Evidence Recovery (Enhancement 070)**

Open **Field Operations** after the corresponding campaign clear. Three original 11×8 maps expand the catalog to **23 mission families / 92 difficulty variants**. Deploy at least two recruits.

| Operation | Unlock | Nodes | Deadline (Recruit / Agent / Veteran / Commander) |
| --- | --- | ---: | --- |
| Signal Vault Intercept | Service Line | 2 | 20 / 19 / 18 / 17 |
| Echo Relay Watch | Blackout Junction | 2 | 20 / 19 / 18 / 17 |
| Ghost Archive Recovery | Relay Under Siege | 3 | 23 / 22 / 21 / 20 |

- Interact on or adjacent to each signal node, in any order. Then recover the archive; only the evidence carrier can complete the mission by standing on either exit and selecting Interact. Every action uses an activation. Success does not require defeating all enemies.
- At each completed round, at least one living hostile within two Manhattan grid tiles of any living recruit raises alert by one regardless of the number of contacts. This is an abstract grid-distance rule, not real-world tradecraft or a line-of-sight simulation. Alert limits are 10 / 9 / 8 / 8, respectively. Reaching the limit, losing the carrier or squad, or ending the final round without extraction fails without victory rewards.
- Mission briefing, node and archive states, carrier, extraction, alert and deadline appear in both editions. Grid and 3D objective glyphs, accessible tile labels, debrief and run history use derived game state. Bounded action and completed-round receipts are validated in checkpoints and saved run archives; replay records preserve objective metrics. These consistency checks are not cryptographic proof.
- Integrates ordinary and repeat rewards, mastery, directives, alternate patrols, reward planning, command objectives and custom field tours. No story chapter, artwork, soundtrack, dependency or save-key change. Export a backup before switching versions; do not downgrade after generating new mission records.

**Qualification:** 447/447 game tests (11 added), 307/307 paired CIN Studios 1.33.0 Python tests, 150/150 Studio interface tests (**904/904 combined**). Prepared synthetic squads completed all 12 base, 48 directive and 42 eligible alternate patrol configurations using legal moves/actions; a three-leg custom tour also completed. All 92 ordinary and 368 directive first/repeat payout forecasts checked. The old-catalog comparison before the final signal-only receipt-cap guard matched 793 configurations, 39,783 action transitions and 301 accepted settlements including journals and replay records. Standalone and web editions rebuild deterministically. Paired source remained byte-identical, with the expected game version assertion changed only in a disposable test copy. Local HTTP smoke verified exact served game scripts, CSP, Studio flows, 32 in-process readiness probes and zero blockers. Real Windows/mobile visuals, representative human balance and hosted sync remain pending. No owner data or real saves touched.

---

# Silver City · Lower Section Rescue 3D

**Build 0.70.0 · Lower Section Emergency Response & Casualty Recovery Operations (Enhancement 068)**

Open **Field Operations** after the relevant campaign clear. The three new optional, original 11×8 maps expand the catalog to **20 mission families / 80 difficulty variants**. Deploy at least two recruits.

| Operation | Unlock | Casualties | Deadline (Recruit / Agent / Veteran / Commander) |
| --- | --- | ---: | --- |
| Concourse Triage | Service Line | 2 | 20 / 19 / 18 / 17 |
| Tramway Casualty Recovery | Blackout Junction | 2 | 20 / 19 / 18 / 17 |
| Shelter Evacuation | Relay Under Siege | 3 | 23 / 22 / 21 / 20 |

- Start with one mission kit; collect the map's one-time cache for the remaining kits. These are abstract objective resources, separate from recruit inventory and unaffected by the Sealed Supply Kits directive. Interact adjacent to or on a casualty to stabilize using one kit, then Interact again on a later activation to carry them. A recruit may carry only one casualty at once. Stand on either western extraction tile and Interact to evacuate. Each step consumes an action.
- Completing every evacuation wins immediately, even with surviving foes. Losing a carrier (and therefore their casualty), losing the squad, or reaching the end of the inclusive deadline without completing evacuation fails without clear rewards.
- Mission briefing, objective HUD, accessible terrain labels, Grid markers, casualty/carrier status, kit cache, extraction coordinates and debrief/history appear in both editions. The checkpoint and run archive carry bounded objective receipts, deriving the patient and kit state without independent editable counters. Replays retain objective metrics; validation detects inconsistent receipts, counts, deadline and terminal conditions. These are game-state consistency checks, not cryptographic proof.
- Standard mastery, first/repeat rewards, Field Directives, patrols, command objectives, reward planning and custom tours are integrated. No story chapter, soundtrack, outside assets, dependency or save-key change. Back up before switching; do not downgrade after generating new mission records.

**Qualification:** 436/436 game tests (10 added), 301/301 paired CIN Studios 1.32.0 Python tests and 146/146 Studio interface tests (**883/883 combined**). All 12 base, 48 directive and 42 eligible alternate patrol deployments completed with legal actions and prepared synthetic squads; three-leg custom tour completed. All 80 ordinary first/repeat and 320 directive first/repeat controlled payout forecasts checked. Both editions rebuild identically. Earlier old-catalog comparison (before the final medical-only receipt-order guard) against published 0.69.0 verified 691 configurations, 33,751 identical action transitions and 289 identical accepted settlements with replay/journal records. Paired Studio source remains byte-identical; only a disposable test copy changes its expected game-version assertion. No actual owner data or saves touched. Human balance with normally progressed recruits, actual Windows/mobile visual/accessibility and hosted synchronization acceptance remain pending.

---

**Build 0.69.0 · Lower Section Infrastructure Restoration & Power Routing Operations (Enhancement 066)**

Open **Field Operations** after its campaign prerequisite. Three original optional mission families extend the catalog to **17 families / 68 variants**. Each requires at least two recruits and has Recruit, Agent (Standard), Veteran and Commander variants.

| Mission | Unlock | Ordered objectives | Deadline (rounds, by difficulty) |
| --- | --- | --- | --- |
| Lumen Grid Restart | Service Line clear | Intake → upper or lower route → lampworks terminal | 18 / 17 / 17 / 16 |
| Flowworks Service Restart | Blackout Junction clear | Intake → upper or lower distributor → flow regulator → service terminal | 20 / 19 / 19 / 18 |
| Beaconline Reroute | Relay Under Siege clear | Intake → high or low path → phase regulator → beacon console | 20 / 19 / 19 / 18 |

- Interact on or adjacent to the next unoccupied-by-enemy node, using one action per activation. The stage-two choice cannot be reversed during that attempt; its alternative is bypassed. Selecting a branch repositions exposed native arc tiles. Standing on an active arc at activation end inflicts 4 HP (2 with Guard); coincident directive hazards do not double the damage. Directive grounding suppresses its own overlay, not the native route hazard. Successful final activation shuts down native arcs and completes the mission even with surviving hostiles; total squad loss or expiry fails the mission without a clear reward. The deadline includes the final round.
- Mission brief, Grid/3D markers, live stage, selected route, arc coordinates, remaining time and results identify what to do next. Checkpoints and archive use bounded ordered interaction receipts (stage node, actor, round and coordinates); validation rejects inconsistent stages, branch, deadline, actor and terminal evidence. Replays and backup validation recognize the new metrics. Receipts are game-state evidence, not cryptographic proof.
- Existing first-clear, repeat, mastery, command objectives, alternate patrols, Field Directives, reward planner and custom Field Tours are extended to these operations. No new story chapter, external assets, dependencies or save key. Back up before switching; do not downgrade after generating new operation records.
- **Qualification:** 426/426 game tests, including nine added tests. Prepared synthetic squads completed all 12 base, 48 directive and 42 eligible alternate patrol variants with legal actions and a three-leg custom tour. Controlled settlement checks cover all 68 first/repeat and 272 first/repeat directive reward forecasts. Both editions rebuild deterministically. Actual human play with normally progressed recruits, Windows/mobile visual and hosted synchronization acceptance remain pending.

**Paired qualification:** CIN Studios 1.31.0 backend 295/295 and interface 141/141; total **862/862** across both applications. All 268 published Studio source paths remain identical; the disposable test copy changes only its expected game-version assertion. Loopback integration: exact script/CSP parity, 30 readiness probes and zero blockers, prior package-library/localization workflows verified. Against verified published 0.68.0 engine: **589 existing deployment configurations, 27,835 identical action transitions, 266 identical accepted settlements and replay/journal records**. No owner data or real saves touched.


---

**Build 0.68.0 · Lower Section Containment & Defense Operations (Enhancement 064)**

Open **Field Operations** after the rescue. Three original optional mission families extend the catalog to **14 families / 56 variants**, using the existing Recruit, Agent (Standard), Veteran and Commander difficulties. Each requires at least two deployed recruits and its own campaign milestone.

| Mission | Unlock | Tactical objective |
| --- | --- | --- |
| Shelter Relay Defense | Relay Under Siege clear | Protect a 12-integrity relay through two reinforcement waves; hold the shelter station for 1/2/2/3 consecutive completed rounds. |
| Twin Junction Hold | Service Line clear | Survive two waves and occupy both separate junction stations at 1/2/2/3 consecutive round ends. |
| Pressure Lock Containment | Blackout Junction clear | Protect a 14-integrity relay through three waves, then occupy both lock stations for 1/2/3/3 consecutive completed rounds. |

- The two-wave missions schedule arrivals in rounds 2 and 4; the three-wave mission also has a round-6 wave. Recruit gets one reinforcement per wave, higher difficulties get two. Occupied entry tiles delay reserves until the next round boundary. Initial patrol elimination does not complete a mission.
- Hold counting starts only when every reinforcement has arrived. A station is held only if a living combat recruit occupies the tile at round end. Missing coverage resets the streak, and hostiles do not need to be defeated if the actual hold condition succeeds. Relay destruction, fewer living recruits than required stations, or the operation deadline ends the attempt. The two-wave deadlines are 13/13/14/15 rounds; three-wave deadlines are 15/15/16/17. Finishing the last required hold exactly at the deadline is valid.
- Mission cards display wave forecasts, station coordinates, hold durations, and relay requirements. Live HUD, grid markers, objective panels, results and archive distinguish arrival, final hold and reset states. The existing 3D view consumes the same tactical symbols. Bounded round-end receipts and reinforcement events are checked in resumable checkpoints and saved runs; results retain actual progress. Review and backup validation reject inconsistent wave IDs, receipts, terminal states or counts. Historical receipts are game-state evidence, not cryptographic proof.
- Existing rewards, first clears, mastery, directives, eligible alternate patrols, honors, custom Field Tours, replay and Campaign Command Objectives include the new operations. No new currency, campaign canon, external assets, dependency or save key. Preserve a version-1 backup before updating and do not downgrade after saving new operation records.
- **Qualification:** 417/417 game tests. Prepared synthetic squads completed all 12 base variants, 48 directives (including Grid Control), 42 eligible alternate patrol variants and a three-leg custom tour using legal game actions. Both editions rebuilt deterministically. Actual human balance with normally progressed recruits, Windows/mobile visual and hosted synchronization checks remain pending.

**Paired qualification:** CIN Studios 1.30.0 backend 288/288 and interface 136/136; total **841/841** across both applications. A disposable Studio copy changes only the expected game-version assertion. Loopback integration: exact script/CSP parity, 29 readiness probes and zero blockers; original package-library flow passed. Against the verified published 0.67.0 engine: **487 existing deployment configurations, 22,558 identical action transitions, 203 identical accepted settlements**. No actual owner data or real saves touched.

---

**Build 0.67.0 · Lower Section Logistics & Escort Operations (Enhancement 062)**

Open Field Operations after the rescue. Three original Lower Section mission families expand the catalog to **11 families / 44 variants** (Recruit, Agent/Standard, Veteran and Commander). Each requires at least two deployed recruits, valid carried supplies and its own campaign milestone.

| Mission | Unlock | Objective |
| --- | --- | --- |
| Freight Crew Escort | Service line clear | Search the freight shelter, then manually move both unarmed workers to either west exit. Each worker ends their activation on extraction with a living recruited squad member within two Manhattan tiles. Both must survive; without an escort, the worker waits. |
| Emergency Stores | Blackout clear | Recover two access keys, collect emergency supplies, and extract the carrier before the stockroom seals. The pickup starts a 10/9/8/7-round withdrawal window (Recruit/Agent/Veteran/Commander). A fallen carrier drops the supplies; another can recover them without resetting the deadline. |
| Pump Control Defense | Relay Under Siege clear | Hold an eight-integrity pump relay for 2/2/3/4 full rounds. Repair with ordinary Relay Patches or a technician. Relay destruction or squad defeat fails the operation. |

All three use newly authored 11×8 tactical maps with cover, different approaches, original patrol placements and optional replay formations/Field Directives. Freight workers join the next round's initiative after search; the live objective shows whether each worker currently has a nearby recruit, and the departure log names the escort. Positioning is measured on the tactical grid, not line-of-sight; extraction does not require the whole squad to leave. No real-world location or external canon is added. The emergency supply keys are searched once; the timer does not start until pickup. The infrastructure objective lasts its full window even if enemies are defeated early.

The existing Mastery & rewards planner, journal, honors, field records, after-action replay, custom field tours and exact difficulty/directive rewards automatically include the new families. Existing progression, currency, ordinary first-clear/mastery rules, campaign story and Agent/Standard identifiers remain unchanged. Existing version-1 profile backups and known mission checkpoints retain their save key; new convoy checkpoints include bounded departure receipts and release round. The game uses original tactical-grid environments (no new outside assets or music). Export a save backup before upgrading; new mission records should be opened with this build or newer, not downgraded.

**Qualification:** 408/408 automated game tests; all 12 new base difficulties, 48 directive trials (including Grid Control), 42 eligible alternate patrol trials and a three-leg custom tour completed through seeded legal game actions with prepared squads. Not a human-play balance certification. Paired with CIN Studios 1.29.0; actual Windows/mobile visual and hosted acceptance remain pending.

---

**Build 0.66.0 · Field Operations Mastery & Reward Planning Desk (Enhancement 060)**

Open **Mastery & rewards** from the hub, Home's Field Operations card or the Field Operations screen. The desk is read-only and includes all eight original operation families and 32 existing difficulty variants; it respects the original Agent/Standard save identity.

- See which exact difficulties have recorded first clears, unlocked/locked families, current mastery, outstanding campaign prerequisites and the next reachable campaign briefing. A locked or directive-ineligible variant does not show an eligible next-clear estimate. The minimum squad, deployed count, carry capacity and expedition absences are advisory checks, not a combat-success prediction.
- Compare the gross Credits, Style Tokens, level grants and counted shared-stock supplies for the next successful clear against an ordinary repeat. The ledger itemizes base Credits, current Command Post bonus, once-only first clear and final family mastery bonuses. Stage filters distinguish actual recorded clears from uncleared or locked variants. First-directive rewards are conditional on the exact ordinary clear and the saved directive record. Patrol variants use ordinary repeat rewards; the existing Field Operations selection remains separate.
- Family cards show the total gross Credits and mastery Style Tokens for completing remaining ordinary first clears once, assuming the current Command Post level. The one-time family mastery award is included exactly once. No supply costs, additional Gauntlet payouts, unrelated campaign rewards, odds or simulated outcomes are included.
- Choose a recommendation focus: family mastery, Credits, quantity of awarded supplies, recruit levels or first clear of a selected Field Directive. Eligible candidates are ranked by the selected objective, with deterministic tie breaking. Suggestions span all families independently of catalog filters (family, difficulty and clear status). The variant catalog pages eight at a time.
- Review an exact operation with the mode and difficulty preselected (an ineligible directive opens its ordinary variant instead and is labeled accordingly); navigation does not deploy, award or spend anything. Campaign navigation opens the next reachable prerequisite. The player confirms deployment in the existing screen. No new reward pathway, campaign canon, mechanics, save schema, save key or dependency. Planner selections are transient and read from current profile state.

**Qualification:** 399/399 game tests including 13 new; all 32 ordinary first-clear and repeat forecasts and all 128 first/repeat directive combinations matched controlled settlement (synthetic terminal fixtures). Both generated editions tested for exact navigation and byte-unchanged saved profile. Full paired and baseline qualification below in CHANGELOG.md. Actual Windows/mobile visual, representative human play and hosted synchronization remain pending.

---

**Build 0.65.0 · Equipment Procurement & Refinement Planner (Enhancement 058)**

Open **Equipment** from Field Command, or use contextual links from Campaign preparation, Squad, Logistics, Base Camp and Loadout Lab. The planner covers the unlocked roster (deployed and reserve), shows expedition absences, and does not change deployment.

- Choose one armor and one module target per recruit, including empty slots; view owned/refined status, the six existing catalog pieces, existing prices, level requirements and stat tradeoffs. A selected unowned piece is purchased and equipped for its existing price. Owned swaps and unequips are free; ownership and prior refinements remain with the original recruit. An already refined item cannot be refined again.
- Optionally refine the selected piece as part of the same plan, including a new purchase. The original requirements apply: recruit level 5, Workshop level 2, 40 Credits and 2 Field Alloy. The existing equipment desk still supports individually refining an owned unequipped item; this planner refines the selected loadout piece only.
- Set separate Credit and Field Alloy spending limits. See total purchase/refinement cost, projected balances, blockers and a per-recruit transaction summary. Negative projected balances show shortages, not debt. Neutral individual stat comparisons use the real engine's HP, Attack, Defense, Speed, Move, HIT and AVO formulas; they exclude squad support/Clinic/bonds, terrain, status and combat effects. A locked or unavailable row has no valid projected stats.
- Review and explicitly confirm the exact transaction. No partial spend on invalid, stale, over-budget or insufficient-resource plans; changes to balances, roster/equipment, Workshop, expedition or draft require a fresh review. A registered Gauntlet or suspended/live battle blocks planner application. Expedition recruits cannot be modified but may be left unchanged while other recruits are planned. No automatic deployment.
- The transaction uses ordinary purchase/equip/refine functions on a copied profile; only after successful checkpoint writing is the candidate retained. A synchronous storage failure restores the original profile and keeps the reviewed draft for retry. No new currency, reward source, campaign progression, equipment types, save schema, save key or dependency. Drafts and review receipts are transient; navigation or reload discards them. The separate Loadout Lab and supply planner remain available. Existing version-1 backups and the web checkpoint adapter accept the resulting conventional save.

**Qualification:** 386/386 game tests (12 new, including 200 seeded ordinary-API comparisons), 266/266 Studio Python tests with the single expected game-version assertion updated in a disposable copy of published 1.27.0 and 123/123 unchanged Studio interface tests (**775/775 combined**). Real loopback: 26 readiness probes, zero blockers, exact paired game script/CSP parity. Verified 0.64.0 engine baseline: 385 configurations, 17,988 matching action transitions, 158 identical accepted settlements. Both generated editions rebuilt deterministically. Actual Windows/mobile visual/keyboard and assistive-technology acceptance, representative human play and hosted synchronization remain pending.

---

**Build 0.64.0 · Logistics & Resupply Planning Desk (Enhancement 056)**

Open **Logistics** from Field Command. Contextual links from Squad, Campaign preparation, Field Operations, Custom Field Tours and the Supply Shop return to the originating screen without starting a mission.

- Initialize the draft from current carried packs, existing saved squad targets (current packs for recruits without targets), or empty target packs. Each deployed recruit's current branch/tier, equipped gear, carried items, and capacity are shown. Set exact target quantities for the six existing consumables. Vale's additional slot and ordinary deployment limits apply; gear/skills remain managed in Squad and Loadout Lab, with a direct equipment-review link. Reserve or expedition recruits and their packs are untouched.
- Surplus carried items from all deployed recruits are returned to shared stock first. The ledger shows owned stock, planned returns and packing, a minimum remaining stock reserve of 0–12 for each supply, shortfalls, existing unit prices, total required cost, and projected stock and Credits. Shared stock and duplicate item quantities are counted once. Existing excess stock is retained; no items are sold or discarded.
- Procurement is off by default. Explicitly authorize buying only the calculated shortages and set a maximum in-game Credit spend. Invalid quantities, over-capacity targets, empty/oversized squad, deployed expedition absence, missing procurement permission, insufficient funds or over-budget plans prevent applying any part of the plan.
- Review and then explicitly confirm the exact current transaction. Changes to the draft, balance, shared stock, deployed recruits/packs, carry capacity, away status or saved targets invalidate the reviewed proposal. Successful confirmation uses existing purchases and transfers as one saved candidate; an exception writing the browser checkpoint rolls back the entire candidate. No mission automatically starts, no rewards are issued, and no Gauntlet/custom-tour progress changes. A new plan may be reviewed after application.
- Optionally save the resulting quantities as the existing deployed-squad restock targets without removing other recruits' saved targets. Drafts, stock reserve preferences and review confirmations are temporary; leaving the desk discards them. Inventory order is not a target; the plan specifies item quantities. The old per-recruit/manual stock transfers and Supply Shop are unchanged. Existing campaign save key, version-1 portable backup and cloud adapter are reused. Suspended/live battle screens do not permit planner actions. Sealed supplies, relay/crew-only restrictions and other mission rules remain unchanged. This is advisory inventory preparation, not a prediction of victory.

**Qualification:** 374/374 game tests (12 new), 259/259 unchanged Studio backend tests against the exact authenticated 0.63.0 fixture, and 119/119 Studio interface tests (**752/752 combined**). Includes 200 seeded item-conservation allocations; exact old purchase/transfer equivalence; stale, cancelled and failed-save paths in both editions; optional existing saved targets, backup/reload, suspended-state protection and mock web adapter. Actual integrated Silver City 0.64.0 / CIN Studios 1.26.0: exact script/CSP parity, 25 readiness probes, zero blockers. Authenticated 0.63.0 baseline ordinary/marked combat parity: 385 configurations, 17,988 matching transitions and 158 matching settlements. Both standalone and web outputs rebuilt deterministically. Actual Windows/mobile visual, keyboard, representative human play, and hosted cloud-account acceptance remain pending.

---

**Build 0.63.0 · Custom Field Operations & Expedition Planner (Enhancement 054)**

Open **Field Tours** from Field Command or Field Operations after clearing the opening rescue. Add any two to four **distinct unlocked base operation variants** (including different difficulties), adjust the order, and save the tour. Choose deployments explicitly; the route is not a new campaign arc, Base Camp dispatch or fixed Gauntlet.

- The next-leg briefing shows its true objective, minimum squad size, current deployed recruits, carried supply capacity, healing-item count, shared stock and deployment blockers. Readiness describes deployment eligibility, not a prediction of victory.
- Change squad, equipment, support and supplies between legs using existing menus. A registered fixed Gauntlet must be finished or abandoned before deploying a custom tour leg. Base Camp expedition absences and carry-capacity violations block deployment.
- A legitimate marked victory advances the saved itinerary. A failure records the latest result for that leg and leaves it available to retry. Aborting or discarding a suspended attempt does not settle or advance it. Ordinary operations, Gauntlets, and practice do not advance the route.
- The saved route retains the latest settled result per leg and its attempt count, rounds, standing/deployed recruits, supplies used, ordinary credits and journal sequence. Mission Archive and Campaign Journal keep their existing bounded histories; the planner does not fabricate a full historical record. Remove a finished or unwanted tour explicitly to register another; earned rewards and archive entries remain.
- Ordinary operation rules, first-clear/mastery/replay rewards, bonds, honors, squad progress and existing save format remain unchanged. No tour bonus, new cosmetic, automatic deployment, separate shared injury or supply-budget rule, new campaign canon, dependencies or save key. A version-1 backup includes the saved itinerary; local/cloud checkpoint validation binds a marked deployment to the exact registered route. Invalid optional local itinerary metadata can be explicitly removed without deleting the campaign.


**Qualification:** 362/362 game tests, 253/253 unchanged Studio backend tests with exact published 0.62.0 fixture, 116/116 unchanged Studio interface tests (731/731 combined). Four legal-action custom tour legs matched ordinary reward/progression settlement. Legacy engine parity: 384 deployments, 17,928 identical transitions and 158 identical accepted settlements. Both packages deterministic; real integrated 0.63.0 + Studio 1.25.0 served exact scripts/CSP and passed 24 launch-readiness probes with zero blockers. Actual Windows/mobile visuals, human gameplay and hosted authentication/cloud synchronization are pending; VM coverage includes a mocked cloud checkpoint adapter, not a live cloud account.

---

**Build 0.62.0 · Lower Section Recon & Recovery Mission Pack (Enhancement 052)**

Open **Field Operations** after the opening rescue. Three optional original Lower Section assignments extend Field Command from five to eight operation families and from 20 to 32 independently recorded difficulty variants.

| Assignment | Campaign prerequisite | Tactical objective |
| --- | --- | --- |
| Conduit Survey | Clear Service Line | Interact with three separated survey bays and clear the patrol. |
| Lockbox Recovery | Clear Blackout Junction | Secure both key terminals, collect the service lockbox, and bring the carrier to the west exit before the collection-triggered lockdown. |
| Breakwater Extraction | Clear Relay Under Siege | Deploy at least two recruits, defeat the Breakwater Warden, then evacuate every deployed recruit alive through either west exit. First departure starts the withdrawal clock. |

- Each map has authored cover, movement corridors, deployment slots, hostile placements, staggered starts, surge patterns and two Grid Control switches. Recruit/Agent/Veteran/Commander use the existing scaling, reward and difficulty model; the lockbox windows are 9/8/7/6 rounds and extraction windows 7/6/5/4 rounds. Dropped cargo can be recovered without resetting its deadline. Other enemies need not be defeated to complete either extraction objective.
- Each exact difficulty's first clear unlocks its four Field Directives and eligible alternate patrols. Across all eight families: 128 directive variants, 64 Crossed/Staggered Patrol variants and 48 Specialist/Support variants. Recruit remains ineligible for specialist formations. All existing mission IDs, maps, Gauntlet legs, combat rules and rewards are preserved.
- Pin the three new mastery goals in **Campaign Command Objectives**; ordinary first-clear and four-difficulty mastery awards remain once-only. Results, Journal, Career Records, After-Action Archive and Battle Replay reflect actual objective progress. Objective-specific checkpoint and archive checks reject inconsistent sites, cargo, evacuations or clear records. Save key and version-1 backup unchanged; export a backup before updating. Do not downgrade after recording any new operations.
- New maps and op names are optional game-only assignments, not locked story chapters or new canon. No new media, music, service, engine dependency or paid content.

**Qualification:** 350/350 game tests, 247/247 paired Studio backend tests against the exact 0.61.0 fixture and 112/112 Studio interface tests (709/709 combined). All 12 new standard difficulty variants, 48 directive variants and 42 eligible alternate patrol variants achieved seeded legal-action clears using prepared synthetic squads; mastery, repeat rewards, save/resume, objective failure and archive consistency were checked. Against authenticated 0.61.0: 282 legacy deployment configurations, 12,709 exact action transitions and 125 identical accepted settlements. Both packages deterministic; actual integrated 0.62.0 with CIN Studios 1.24.0 exact script/CSP parity and 23-probe readiness audit with zero blockers. Actual Windows visual/keyboard, human balance with normally progressed recruits and hosted acceptance remain pending; browser executable unavailable.

---

**Build 0.61.0 · Campaign Command Objectives & Progress Tracker (Enhancement 050)**

Open **Objectives** from the main menu or the Command objectives panel on Home. Pin up to 12 objectives, organized into short- and long-term priorities. These are player-selected priorities, not deadlines or new quests.

- Browse campaign first clears and all-difficulty mastery, the Annex aftermath (without revealing the unchosen route), Field Operation mastery, recruited characters’ level 3/5/7 and branch tier-3 unlocks, specialization selection, gear acquisition/refinement, and deployed squad supply targets. Filter by objective category, recruit and status; browse eight untracked suggestions per page. Locked campaign prerequisites point to the next available briefing.
- Each card shows live completion and requirement counts, applicable credit and Field Alloy deficits, Workshop level, recruit availability, and actual supply coverage. Supply readiness accounts for shared stock, duplicate item targets, capacity and missing plans; it is not a promise of mission success. Available balances are not reserved across pins; gear costs exclude facility construction or upgrades. Readiness can decrease as items or currency are used.
- Explicitly move an objective between priority groups or remove it. Open the appropriate mission/difficulty, Field Operation family, recruit loadout, expedition or squad preparation screen without deploying, purchasing or restocking. The tracked board and its Home summary update from ordinary campaign state, including older difficulty credit as represented by the existing engine.
- Only versioned objective identifiers and priorities are saved in the existing campaign checkpoint and version-1 portable save. No new save key, reward, unlock, combat action, stat, asset, server or dependency changes. Objective edits are hub-only; failed checkpoint writes roll back. Invalid imported metadata is rejected, and invalid local metadata can be explicitly reset without deleting other campaign progress. A recoverable local suspended battle retains its combat state; its pin metadata is synchronized from the outer campaign. Cloud checkpoint validation rejects inconsistent pins.

**Qualification:** 341/341 game tests (15 new objective tests), 241/241 Studio backend tests against the exact published 0.60.0 fixture, 106/106 Studio interface tests, 688/688 combined. Against the authenticated 0.60.0 engine, 132 synthetic deployment configurations plus 12 corrected Glassline checks, 6,995 exactly matching transitions and 48 accepted settlements with identical game progression after excluding only the new pins. Nine inconsistent initial Glassline fixtures were rejected by both engines and all nine passed with the correction. Both HTML builds deterministic; actual 0.61.0 paired with unchanged CIN Studios 1.23.0, exact served script/CSP and 22-probe zero-blocker readiness audit. Actual Windows/mobile visuals, assistive technology, representative human play and hosted acceptance remain pending; Chromium's executable was absent.

---

**Build 0.60.0 · Tactical Controls & Accessibility (Enhancement 048)**

The **Battlefield navigator** is available in real deployments, practice and related battle modes, in both 3D and Grid views. It uses the same coordinates and validation as the existing mouse/touch interface.

- Tab onto the active map tile (one tab stop for the visible battlefield; the hidden view and duplicate 3D actor hit regions are excluded). Arrow keys follow map coordinates, skip impassable walls/deep water and stop at the edge. Home returns to the active unit; Page Up/Page Down cycle backward/forward through selectable tiles for the current command. The navigator includes equivalent focus/active/previous/next buttons for pointer or touch use. Cycling moves focus, not units, and does not select or spend an action.
- The current tile readout includes coordinates, terrain, active/selected state, available action targets, unit HP/status and applicable objective, hazard or threat information. Cursor styling is distinct from the selected-action marker, with high-visibility pattern and standard modes. A panned/zoomed 3D view recenters a focused tile only when it would otherwise be outside the useful map area.
- Enter/Space activates the focused tile through the normal button action. Review the existing movement route, combat forecast, interaction or support preview, then navigate to its explicit confirmation button; there is no keyboard auto-commit. Assist reposition preserves its existing two-tile selection flow, where selecting a valid destination performs the reposition. Link-assault partner choice and inventory swaps retain their original explicit controls. Tab/Shift+Tab exit the map normally.
- M Move, A Basic Attack, I Interact, 1–3 equipped ready skills, U Use item, H Hand off and E End activation. Escape cancels a pending end confirmation or movement preview. Commands honor existing availability, cooldowns, item seals and budgets; character-key shortcuts ignore editors, modifier combinations, held keys and enemy turns. End activation retains its existing unused-action confirmation.
- In Battle settings → Keyboard & visibility, turn single-key shortcuts off or choose cursor visibility. Arrow/Home/Page keys, Escape cancellation and native button activation remain available. Preferences use a separate browser-local key, not the campaign/save format. No engine, roster, story, art, audio, reward, difficulty or campaign save changes. The cursor itself is transient and resets for new activations/deployments.

**Qualification:** 326/326 game tests (14 new DOM-contract cases), including both playable editions, exactly matching keyboard-versus-pointer movement and checkpoint evidence, plus 237 synthetic mission configurations per edition / 6,294 read-only command-target scans. All 229 Studio backend tests against the exact published 0.59.0 fixture and 96 Studio DOM tests passed (651/651 combined); actual 0.60.0 served by unchanged CIN Studios 1.22.0 with exact script/CSP parity, verification and a 21-probe zero-blocker readiness audit. Browser executable unavailable; actual Windows/mobile keyboard, screen-reader and visual acceptance, representative human play and hosted acceptance remain pending. Export a version-1 save before switching builds.

---

**Build 0.59.0 · Recruit Service Records & Career Progression (Enhancement 046)**

Open **Service Records** from Field Command, choose a recruit, or open a dossier from Squad, Campaign preparation or a settled field result.

- Persistent individual service totals: settled deployments, clear/failure counts, clear rate, surviving at outcome, first-clear participation, Veteran/Commander clears, weapon-branch participation, and participation in the existing squad's earned mission honors. The current level, promotion, branch, tier and branch mastery are displayed independently of career statistics.
- Per-recruit cumulative actual combat telemetry (strikes/hits, enemy HP removed, HP lost/restored, direct finishes, movement, supplies, interactions, and other tactical contributions). Legacy suspended missions can record actual participation and final survival without claiming missing combat measurements. The UI shows measured-attempt coverage explicitly.
- Ten descriptive career milestones earned from recorded service, including first deployment/clear, experience, elite clears, survival, healing, finishes, interactions and coordination. Result view identifies newly achieved milestones; none unlock mechanics, modify recruits or change campaign rewards.
- Retains the latest ten individual deployment summaries, including branch, mission, difficulty, outcome, recorded contribution, and squad honor participation. Link to the matching detailed after-action archive only while it is retained. Totals persist beyond individual summaries and the existing journal/archive retention limits. No previous history is inferred; if a prior executable preserved optional fields but created journal-only attempts, the gap is displayed instead of retroactively crediting them.
- Records update once when a real campaign, Field Operation, challenge or Gauntlet leg settles; reserve/expedition members not deployed are excluded. Training, Workshop, Academy, expeditions, unfinished and abandoned battles do not create service records. The current save key, optional version-1 backup format and suspended checkpoint remain compatible. Career state is validated against retained journal and archive evidence, bounded to 150,000 serialized characters and ten recent summaries per recruited character; malformed optional data is isolated, not repaired or silently overwritten. Recover using an intact backup. Validation is structural, not cryptographic proof of past local gameplay.
- No new server, service, asset or dependency. Service history is private campaign save data and does not change the original story, recruit roster, AI or rewards.

**Qualification:** 312/312 game tests, 218/218 paired CIN Studios 1.21.0 Python tests against their exact 0.58.0 pinned game fixture, and 94/94 Studio DOM tests (624/624 combined). The actual 0.59.0 game was separately served by unchanged Studio 1.21.0: successful isolated launcher, game script/CSP parity, readiness audit with 21 probes and zero blockers, and owner checklist stale-invalidation workflow. Against authenticated 0.58.0 source, 240 legacy configurations plus 24 corrected Glassline fixture rechecks, 16,434 exact action transitions, and 113 accepted settlements with identical non-career state and valid career records. Both engines rejected the same 19 initially inconsistent Glassline fixture terminals; correction qualified all 19. Deterministic HTML builds. Actual interactive Windows visual/keyboard, representative human play and hosted deployment acceptance remain pending; browser binary unavailable in this test environment.

---

**Build 0.58.0 · Battle Replay & Tactical Review (Enhancement 044)**

Open **Battle Replay** from Field Command, the matching After-Action Archive, or a completed recorded battle result. The game records actual accepted action boundaries, positions and HP, stance, objective progress, initiative changes, recruit performance counters and engine log messages. Enemy activations are grouped rather than presented as an invented frame-by-frame reenactment.

- Step to first, previous, next or last retained event, or choose an event by round/actor. Inspect a read-only tactical grid, combatant roster, objective counts/state, event log, contiguous event deltas, squad contribution and observed opportunities to review missed strikes or HP loss. These are observations, not proof of a tactical mistake or a better hypothetical outcome.
- One latest captured completed real attempt is retained per campaign, linked to its exact journal/after-action record. The current running recording is part of the existing suspend/resume checkpoint; legacy battles without a recorder continue unchanged. Training drills, Workshop and Academy simulations do not overwrite a real result.
- Bounded to 80 snapshots / 96,000 serialized characters for the in-progress recording, with deployment and the latest consecutive tail retained. Explicit omissions appear in the review. No comparison across a retention gap; at most ten engine log lines per event. The older replay is replaced only by a new recorded result; earlier outcomes and analytics remain in the regular archive.
- Read-only review uses the existing save key and version-1 backup format. The optional replay is validated before rendering; corrupted local replay data is discarded separately from campaign data, while invalid portable backups are rejected. Actual combat and rewards never consult replay data. No additional services, analytics collection or external data.

**Qualification:** 300/300 game tests, 210/210 paired Studio backend and 91/91 Studio interface tests (601/601 combined). The published 0.57.0 engine comparison covered 240 configurations plus 24 corrected Glassline fixture rechecks, 16,434 identical transitions, and 113 exact successful settlement comparisons with valid recorded replays. Both engines rejected the same 19 initially inconsistent Glassline fixture terminals; the corrected fixture qualified all 19. Deterministic HTML, paired local launch, live served script/CSP parity and existing video/press routes verified. CIN Studios 1.20.0 (Enhancement 043) remains byte-identical. Windows interactive visual, keyboard, representative human play and hosted acceptance remain pending.

---

**Build 0.57.0 · Tactical Loadout & Squad Readiness Lab (Enhancement 042)**

Open **Loadout Lab** from the main navigation, Squad or Campaign readiness. The lab is a separate experimental draft; choosing a recruit, branch, tier, equipment, specialization, learned skill, unlocked trait or support does not change the campaign until you explicitly apply the reviewed draft.

- Compare current and proposed squad composition, neutral-tile combat attributes, actual starting HP including support/clinic/bond bonuses, attack ranges, unlocked techniques and carried supplies. Per-recruit current/proposed cards and deltas complement aggregate squad totals.
- Choose an unlocked campaign mission and difficulty for objective, initial opposition, minimum deployed count and readiness context. Lock, expedition, carry-capacity and registered Gauntlet conflicts block application. Advisory warnings do not predict victory. Field Operations/Workshop simulations and live formations are separate.
- Store up to three independent experimental plans in the existing version-1 save. Load a plan into the draft, replace/delete it explicitly or reset from the active squad. Saving a plan is not equipping it; the active and experimental values remain separate.
- Review and confirm a ready draft to apply it atomically. Cancel, edit or navigate away to invalidate confirmation. Browser storage failure rolls back the change. Only existing owned gear and unlocked progression choices are accepted. Supplies and refinements stay with their holders; no purchases, transfers, XP, currency, unlocks, injuries, or mission progress are granted. The selected lab mission does not modify the current campaign briefing.
- Existing save key, standard backups and both game editions are retained. Older saves need no new fields. Drafts exist only in the running session unless saved in a plan slot; real carried supplies remain editable in the existing Squad screen.

**Qualification:** 290/290 game tests, 204/204 paired CIN Studios 1.19.0 backend and 88/88 interface tests (582/582 combined). Against the authenticated 0.56.0 engine, 432 legacy deployments, 32,554 identical transitions, 165 identical settlements, and 1,728 exact recruit neutral-stat/starting-HP projections. Deterministic HTML builds, isolated launch, live HTTP/CSP and video-hub regression verified. Windows visual/keyboard, human play and hosted verification remain pending (Chromium binary unavailable in test environment).

---

**Build 0.56.0 · Advanced Tactical Academy**

The existing six Foundations lessons remain intact. Pass the original Academy Field Exercise to unlock six additional guided exercises. Every exercise uses a fixed four-recruit training squad, Recruit difficulty, authored simulation positions, and the same live combat engine. No real or campaign-earned Command Post, bond, supplies, squad roster, or reserve permissions are required. The advanced lessons grant only the abilities and temporary charges needed for the exercise.

| Advanced lesson | Pass condition |
|---|---|
| Command · Coordinated Advance | Complete a normal move, issue Coordinated Advance and actually perform the additional legal move. |
| Command · Squad Support | Issue Brace Order and Emergency Aid in separate rounds. |
| Initiative · Reserve Activation | Reserve before moving/acting, then have the deferred recruit act and end that activation in the same round. |
| Squad Links · Cover Exchange | Resolve a legal exchange with an adjacent temporarily bonded recruit. |
| Squad Links · Linked Assault | Resolve a legal shared-target maneuver. Opening miss, target-down and all resolved follow-up outcomes count; qualifying depends on correct action selection, not random hit success. |
| Advanced Command Qualification | Stage 1: issue Brace or Emergency Aid. Stage 2: complete a deferred activation. Stage 3: resolve a Squad Link. Stage 4: clear four opponents by round eight, retaining at least two recruits standing. |

The final exercise unlocks command, initiative and coordination permissions in that order. The live stage tracker and normal action previews explain progress. Completing the final stage earns an Academy-only **Command qualified** certificate derived from the saved successful attempt. Each lesson retains attempt count, pass count, best successful rounds and last outcome/checklist. Retrying or failing a previously passed lesson never revokes the certificate. The original save key and optional version-1 Academy extension remain unchanged; older profiles automatically retain their six foundational records without invented advanced completions.

Training is not a campaign unlock. Temporary abilities and bonds disappear at simulation exit; the standard supply limits, same-round rules and real action cost remain intact. No currency, XP, permanent items, roster changes, campaign injury, archive, journal or Workshop progress. Abandoned exercises are not recorded, and active training cannot be suspended. The basic capstone still transfers its configuration to a free-form Workshop draft; ordinary Workshop does not grant these temporary abilities and saved presets remain unchanged. This local record is not competitive anti-cheat certification.

**Qualification:** 281/281 game tests; 198/198 published CIN Studios 1.18.0 backend and 83/83 interface, 562/562 total. Twelve seeded advanced curricula (72/72 lessons, 566 activations), plus all original six-lesson curricula. Against authenticated published 0.55.0 source, 325 legacy deployment configurations, 11,342 identical battle transitions and 165 exact settlements. Representative synthetic full archive and 12 Academy results with suspended escalation battle: 855,676 UTF-8 bytes (not a maximum proof). Both HTML builds deterministic; paired local HTTP/CSP, launcher and showcase privacy smoke passed. Windows visual/keyboard, representative human balance/playtesting and live hosted verification remain pending.

---

**Build 0.55.0 · Tactical Academy**

Open **Tactical Academy** from the main menu, Training Grounds or Challenge Workshop, including on a new campaign. Six guided, progressive lessons share the original simulation arena and real combat rules. A standardized four-recruit squad at starter level is created for each lesson independently of the player's deployed roster, campaign loadouts, expeditions and funds. The training difficulty is Recruit.

| Lesson | Pass condition |
|---|---|
| Cover & Guard | Move onto a cover tile and Guard on that activation. |
| Move & Act | Move and perform a legal offensive attack on the same activation (a miss still counts). |
| Field Recovery | Restore positive HP with a practice medical item. |
| Reactive Defense | Resolve an allied counterattack (a hit is not required). |
| Squad Coordination | At least two distinct recruits deal actual HP damage; at least two recruits remain standing. |
| Academy Field Exercise | Defeat all three simulated opponents within eight rounds with at least two recruits standing. |

Each lesson shows an objective, contextual hints, a round limit and live objective checks. Pass a lesson to unlock the next; already passed lessons can be replayed. Failing a lesson retains the prior unlocks and best successful round count. Clearing the enemies before meeting a non-clear objective does not confer a pass; squad defeat takes precedence. In-progress or aborted training is not persisted, and Restart lesson or Exit to Academy never settles unfinished exercises. The end-of-lesson screen shows the exact objective evidence, rounds, standing squad and existing combat measurements. After passing the capstone, **Practice capstone in Workshop** transfers its scenario settings into the free-form Workshop editor (the Workshop uses your current deployed squad); saved scenario slots are not overwritten.

Academy records track completed attempts, successful attempts, best passing rounds and the last measured objective outcome per lesson. They use the existing local/portable save format as an optional validated extension; older profiles have no inferred completion. Back up before upgrading. No campaign rewards, story progression, XP, items, credits, injuries, mission archive, Workshop records or competitive rankings are changed by an Academy attempt. The six foundational Academy lessons and free-form Workshop cannot use Tactical Orders, Reserve Activations or Squad Links. Advanced Academy exercises use only their explicitly enabled temporary command permissions. Neither simulation mode can use campaign suspend/resume.

Qualification: **273/273 game tests**, **192/192 Studio backend**, **80/80 Studio interface** on published Studio 1.17.0, **545/545 combined**. Twelve seeded curricula completed all six lessons (72/72 objectives, 333 activations), with legal player actions and real enemy AI. Against 0.54.0, 319 ordinary deployment configurations, 11,296 exact battle transitions and 159 exact settlements matched. Representative archive including full Academy records and suspended escalation battle: 854,350 UTF-8 bytes below 1 MiB (not a maximum-size proof). Both editions and isolated Studio launcher/live HTTP integration passed; actual Windows visual/keyboard, representative human play and hosted acceptance remain pending.

**Build 0.54.0 · Reinforcement & Escalation Operations**

After completing the opening rescue, select **Continue escalation operations** at Field Command, or use the Escalation missions section in Campaign. Three original, optional Field Command exercises unlock sequentially; they do not add story canon. Deploy at least two available recruits. All four difficulties are supported.

- **Gate Under Pressure** — clear the opening patrol and both arriving waves. Defeating the initial patrol early does not complete the mission.
- **Signal Vault** — repel two waves, then use Interact to secure both distinct terminal records once every reserve has entered. Defeat the remaining hostiles.
- **Last Signal** — keep the transmission relay above zero integrity while confronting three waves, then clear all remaining attackers. The relay must survive until the mission ends; technicians and Relay Patches use the existing repair mechanics.

The briefing shows the actual difficulty-specific initial enemies, forecast wave rounds, reserve branches and HP, entry tiles and round deadline (Recruit 18, Agent 16, Veteran 15, Commander 14). Recruit has one enemy per wave; the other difficulties have two, with progressively scaled attributes and later-wave pressure. At each round boundary, new opponents join that round's live initiative. Occupied entry tiles are never overwritten: pending reserves use the next available authored entry or wait for the next round. There is no premature victory if arrivals are delayed. Reinforcement entries are marked on recon and live maps. The live objective distinguishes the arrival phase and final phase, including remaining enemies, terminal status and relay integrity where applicable. A deadline failure, squad defeat or relay destruction does not earn rewards.

The circuit has three ordinary mission clearances and 12 difficulty clearances tracked in the mastery panel, existing Mission Honors, standard campaign clear/replay rewards and independent archive records with actual reinforcement identity, arrival round and entry tile. No new currency, purchase, extra mastery payout or competitive rankings. Existing missions, workshop mode, save key and backup format are retained. New records and suspended deployments are validated; export a backup first and do not downgrade a save containing new progression.

Qualification: **263/263 game tests**, **184/184 Studio backend** and **75/75 Studio interface tests** with Studio 1.16.0 (Enhancement 035). Thirty-six seeded synthetic real-combat deployments using actual movement, attacks, skills, items, objectives and enemy AI yielded 35 wins, one failure and 1,185 activations with valid terminal settlement. The representative filled archive and one suspended escalation battle occupied 852,994 UTF-8 bytes, below the 1 MiB limit; this is not a maximum-size proof. Both packaged editions, deterministic rebuild, live local launch, HTTP/CSP and Studio backups passed. Actual Windows visual/keyboard, representative human balance/playtesting and hosted deployment remain pending.

---

**Build 0.53.0 · Tactical Challenge Workshop**

Open **Challenge Workshop** from Field Command, including on a fresh campaign. It is an independent combat simulation mode, not a story mission or an extension of passive Training Grounds drills.

- Choose a Balanced Patrol, Close Pressure or Ranged Screen formation; select two, three or four active simulated opponents. Choose compact or spread squad positions, Recruit/Agent/Veteran/Commander difficulty, equipped supplies / a temporary practice kit / no supplies, and full or 60% starting HP. Inspect both sides' starting positions before deployment.
- Choose **Clear the arena** (defeat all opponents before the round limit) or **Survive the exercise** (at least one recruit standing after the selected number of full rounds, or eliminate all opponents earlier). The four-, six- and eight-round limits apply to both objectives; losing the entire squad fails either objective. The fixed cover arena and classic live enemy AI use existing combat, status, initiative, terrain, support, guard, forecast and equipment rules. No free-form map or individual-enemy editor; the formation, size and conditions are configurable from the curated choices.
- Use the current deployed, available squad and copied loadouts, equipment, support, camp HP and existing bond HP bonuses. Temporary medical kits and consumed equipment remain in the simulation. Tactical Orders, Reserve Activations and squad links do not participate in the workshop.
- Save exact scenario settings to three preset slots, load or explicitly replace/delete them, and retry the same settings. The slots store scenario options, not a frozen squad or random seed. Update the deployed squad separately. Existing passive Training Grounds and reward-bearing Challenge Operations are unchanged.
- Completed exercises report detailed per-recruit performance through the existing telemetry interface and maintain independent total/success counts and the most recent 12 aggregate summaries. No campaign currency, recruit XP, unlocks, item consumption, injury, bonds, campaign archive/journal entries, camp job or expedition progress. Aborted/restarted/closed unfinished exercises have no record; an active simulation never becomes a campaign checkpoint.
- Workshop data is an optional validated extension of the existing version-1 save and backup. Three presets and 12 retained aggregate records are bounded, and older saves have no inferred workshop history. Export a backup before updating. Do not use an older build to expect the new desk or its validation. Local simulations are not a competitive anti-cheat system.

Automated qualification: **252/252 game tests** (240 prior plus eight workshop engine and four packaged interface tests); **177/177 Studio Python** and **71/71 Studio DOM** tests on the exact published 1.15.0 tree. In 144 synthetic actual-AI scenarios with 3,792 activations, each terminal record validated and the original profiles were unchanged. A representative full measured archive, 60 journal entries, all three practice presets and 12 practice summaries plus one suspended campaign remained 791,646 UTF-8 bytes under the 1 MiB limit; not a maximum-size proof. Reproducible standalone and web builds, local launcher and loopback HTTP/CSP verification passed. Human Windows visual/keyboard, representative gameplay and hosted acceptance remain pending.


**Build 0.52.0 · Campaign Journal and Mission Codex**

Open **Journal** in Field Command, or **View campaign journal** after a finished deployment. The journal has three sections:

- **Operation timeline:** newest-first compact summaries of completed campaign, Field Operation, Challenge and Gauntlet attempts, including failures, difficulty, directive/patrol or tour context, first clears, rounds, standing recruits and supplies consumed. Search, filter by mission type/outcome/difficulty, and page through the latest 60 summaries. The count of recorded attempts persists beyond the retained window.
- **Mission dossiers:** currently unlocked missions only, with the established briefing, objective and route guidance. Debriefs appear only after the first clear. Select a dossier to open its campaign briefing or the existing archive/operations interface.
- **Field codex:** progressively revealed game-world references and exercise descriptions, derived from existing game text and campaign evidence rather than new novel canon. The chosen Annex aftermath determines which route becomes available. Campaign milestones reflect existing clears, the chosen aftermath, and unlocked optional circuits.

The timeline begins with the first attempt settled in this build. Earlier saves retain their original records, progress and detailed per-mission archives. Their global sequence and dates are unavailable, so the journal does not invent them. Up to five full after-action reports remain available per mission; a retained matching report opens its exact attempt and comparison group. If details have rotated out, the compact summary remains and links to the mission archive instead. Training drills, unfinished deployments and aborts do not count. The journal is informational: no additional rewards, unlocks, combat changes or competitive ranking.

The save key and version-1 backup envelope are unchanged. The new optional journal section includes a versioned, bounded sequence and strict record/reference validation. Older browser checkpoints/portable backups without it remain accepted; valid newer suspended snapshots must match the campaign journal. Invalid browser-local journal data is isolated from settlement; use a valid backup to recover it. Export a save before updating, and avoid downgrading after recording new progress. Standalone and integrated website editions are both rebuilt without new assets, audio or dependencies.

Automated qualification: 240/240 game tests, 170/170 paired CIN Studios 1.14.0 backend tests, 65/65 paired Studio DOM tests. Exact 0.51.0 comparison: 267 configurations, 10,017 identical battle-state transitions (including telemetry), 267 equivalent settlements after removing only new journal fields; 116 naturally terminal. Representative filled archive plus 60 summaries and suspended battle: 777,774 UTF-8 bytes, under the existing 1 MiB limit (not a worst-case guarantee). Isolated launcher, live HTTP route/script/CSP and private Studio workflow parity passed. Manual Windows visual, keyboard/accessibility, real player and hosted acceptance remain pending.

**Build 0.51.0 · Advanced After-Action Analysis**

Complete a new campaign, Field Operation, Challenge Operation or Gauntlet leg (win or lose) and open **Tactical performance** in the result. After returning to Field Command, choose **Archive**, select an operation, then use **Comparable deployment** to analyze retained attempts on the same mission, difficulty, directive/patrol, fixed tour and leg, and classic/adaptive/coordinated AI generation. Older generic best-clear records are preserved and identified as all-variant comparisons. The new analysis includes up to five retained attempts per mission, not lifetime analytics. Compare retained victory rate, survival, fastest clear, fewest consumables on a clear, average clear rounds, and per-attempt outcomes. The latter two best values can come from different clearances.

Measured squad and individual recruit performance shows:
- Direct strikes, hits, critical hits, counter strikes, hit rate, actual enemy HP removed (not forecast or overkill), direct finishes and actual recruit HP lost.
- HP restored by recruit actions, including self and crew aid; consumables spent, supplies handed off, interaction count, assistance, guards, Overwatch set, tactical orders, links initiated, reserve activations and recruit-controlled Move path tiles. Counters, Overwatch and linked follow-ups count under the actual striker, not necessarily the active recruit.
- Status/grid losses and boss pulse damage are counted as recruit HP lost. Indirect enemy status/terrain damage is not credited as direct dealt damage or direct finishes. Forced movement, linked swaps and assisted repositioning are not ordinary Move distance. Handoffs are not consumables.
- Outcome, difficulty and reward records from older battles remain available; detailed measures are explicitly unavailable instead of zero. New measured attempts aggregate only with measured peers (zero-strike hit rate is unavailable). Training and abandoned attempts are not archived. Resume preserves existing optional telemetry, retry begins fresh. The existing five-run retention limit and all-time best-clear system remain unchanged.

The counters are descriptive local save data, not a competitive anti-cheat or lifetime audit system. Validation checks version, exact deployed IDs, bounded integer counts, basic relationships, supply count and survival consistency. No AI, damage, hit rates, action economy, rewards, balance, maps, story, assets/audio, dependency, save key or backup format change. Export a backup before updating; older builds do not record these counters and should not be used to continue a new-format battle.

Automated qualification: 228/228 game tests (218 prior plus 8 engine and 2 packaged UI tests), 267 measured and 267 legacy scenarios with 13,698 exact non-telemetry transitions compared to published 0.50.0; paired CIN Studios 1.13.0 passed 159 Python and 64 DOM tests. Isolated launcher and live HTTP game script/CSP checks passed. Manual Windows rendering, keyboard/accessibility and representative human play remain pending.

**Build 0.50.0 · Advanced Enemy AI and Tactical Coordination**

New eligible Agent, Veteran and Commander deployments after the opening rescue use coordinated enemy AI (generation 2). Standard operations, Field Directives and alternate Patrol formations all use the same versioned decision system. Recruit, opening rescue, Training, Challenge Operations and fixed Gauntlet legs keep their classic behavior. Old suspended battles retain their previously stored AI generation (legacy classic or generation 1 adaptive); retry starts a new deployment with current rules. Older archive entries retain their original generation.

Hostiles still make one legal move and one normal action. They assess the current initiative order and the remaining legal attack positions of living, unstunned hostile peers: a peer must still be due before the threatened recruit's next activation this round (or the recruit has already acted). A bounded follow-up preference considers estimated attack pressure and spent counters. When choosing an attack position, enemies can prefer opposite approach angles and actually exposed directional cover. These preferences do **not** add damage, special hit modifiers, team bonus attacks or guaranteed follow-ups. They avoid unnecessary crowding, unsafe tiles and Overwatch using the existing forecast, range and path rules. Expected incoming basic fire from still-due recruits at current positions informs defensive placement; wounded Veteran and Commander enemies may Guard instead of taking a poor exchange. Existing relay strikes, sabotage, boss pulses, support abilities, terrain, cooldowns, roots, stuns and action limits remain authoritative.

| Difficulty | Coordinated behavior |
| --- | --- |
| Agent | Measured follow-up and attack-angle preference; no elective low-health defensive hold |
| Veteran | Stronger teamwork and emphasis on defensive positioning |
| Commander | More aggressive follow-up and cross-angle pressure; defensive hold when warranted |

Vanguard, Skirmisher, Ranged Watch, Sentinel and Field Medic retain the earlier role capabilities, now with coordinated tendencies. Recon, Field Operation threat roster labels, individual unit inspection and suspended battle/Archive identify the doctrine. Field log records the chosen tactical intent (Coordinated follow-up, Cross-angle pressure, Cover flank, Field support, Defensive hold, Direct engagement or Advance and guard) when the ordinary action is reached; actual hit, miss, counter and aid lines remain the source of outcomes. This is static-board heuristic coordination, not a predictive script or promised attack; actual moves, earlier actions, losses, status changes and player choices can change decisions. Tactical Position Planner continues to show possible threats, not predicted enemy choices.

No new enemy stats, assets/audio, abilities, maps, story, rewards, currencies, dependencies or save keys. Export a backup before updating, and do not downgrade after recording generation-2 progress. Standalone and web HTML rebuilt deterministically.

Automated qualification: 218/218 game tests (209 prior plus 9 new); previously seeded 70 alternate patrols and 20 Grid Control variants cleared with prepared synthetic squads. Original Commander Glassline evacuation seed passes after aggression calibration. Exact published 0.49.0 comparison: 262 initial deployment states identical aside from eligible AI marker, 403 classic/adaptive old checkpoint cases and 10,982 exact state transitions. CIN Studios 1.12.0 paired backend and UI tests 152/152 and 59/59. Manual Windows visuals, keyboard/accessibility and normally progressed player balance remain pending.

**Build 0.49.0 · Grid Control and Environmental Tactics**

After clearing the exact Recruit, Agent, Veteran or Commander Field Operation variant, select **Grid Control** under Field Directives. This is a distinct fourth optional directive for all five existing operation families, adding 20 replay conditions and bringing the total to 80 directive clearances. No new map, story, enemy, gear, ability, or objective is required. Read Grid control recon before deploying for the two hazard patterns and console coordinates.

Four marked floor tiles alternate each round. Both sides take 4 HP grid damage at activation end (2 with Guard), after Burn/Poison. Passing over a tile, toggling a console, or changing patterns causes no immediate damage. Two single-use walkable controls present a tactical choice:

| Control | Effect | Duration |
| --- | --- | --- |
| Grounding Station | Suppress all marked grid tiles, for allies and hostiles | Rest of current round **and** next full round |
| Phase Switch | Redirect the hazard to the opposite pattern; previously marked tiles clear | Rest of current round only |

Use **Interact** while standing on or adjacent to the chosen console with a living, unstunned combat recruit. Preview the new marked tiles and units currently standing on them; confirm to spend the usual action (not a consumable, Tactical Order or extra activation). Only one control per round, neither can be used twice, and both are unavailable while the grid is grounded. A hostile occupying the console blocks the interaction. Grounding can keep an enemy safe, and redirecting the grid can expose your own squad; neither action guarantees damage or a successful attack. The next-round readout assumes no new control action.

Recon and combat HUD show console status, current/next marked coordinates, action readiness and remaining uses. Both Enhanced and Performance 3D settings and Grid view have distinct lavender control symbols and amber hazard glyphs; tile labels and the field log communicate state without relying on color. Position Planner and adaptive enemy movement use the live hazard calculation. Results and Archive record each console used, actor and round. The checkpoint persists the exact event sequence and derives current suppression/polarity; malformed, repeated, impossible-round or wrong-actor entries fail validation. On retry, both controls reset; the original three directives, normal campaign/operations, Patrol formations, fixed Gauntlets, training and challenges are unchanged. Grid Control is mutually exclusive with other deployment modifiers, and earns the existing one-time 20 Style Tokens per exact variant plus ordinary replay rewards (no extra bonus on repeats). The save key and backup format remain unchanged; back up first and do not downgrade after saving new progress.

Automated verification: 209/209 game tests, including 20 seeded legal-action Grid Control clears with prepared synthetic squads (22 console actions, all four squad members standing in each), both game editions, canvas geometry, and 150 original 0.48.0 cases/3,229 exact state transitions. Paired CIN Studios 1.11.0 backend and UI suites passed 147/147 and 54/54. Live integration and deterministic builds verified; manual Windows visuals, keyboard/accessibility and representative player balance acceptance remain pending.

**Build 0.48.0 · Specialist Patrols and Support Encounters**

After clearing an exact **Agent, Veteran or Commander** Field Operation difficulty, select **Specialist Patrol** or **Support Detail** in Patrol formations. This adds 30 optional encounters across the five operation families and three eligible difficulties, for 70 total alternate encounters including the original 40. Specialist Patrol retains the original starts and equips a role-based hostile ability; Support Detail uses the existing Staggered Watch start arrangement with the final roster member designated as a Field Medic. Its existing weapon, identity and base statistics remain unchanged.

| Role | Hostile ability | Range (tiles) | Effect | Cooldown (subsequent activations) |
| --- | --- | --- | --- | --- |
| Vanguard | Breach Strike | 1 | +2 attack power | 2 |
| Skirmisher | Trip Cut | 1 | Root through next activation; avoids counters; −1 attack power | 3 |
| Ranged Watch | Suppressor Bolt | 2–4 | −4 Speed next round; −1 attack power | 2 |
| Sentinel | Bulwark Bash | 1 | Push one clear tile; avoids counters; −1 attack power | 2 |
| Field Medic | Field Stabilizer | 1–2 | Restore up to 5 HP and clear Burn/Poison on another living hostile | 3 |

Attack effects require a hit; using an ability spends the normal action and cooldown even on a miss. Medic aid spends the same regular action and cooldown, cannot heal itself or revive fallen units, and is selected only when a meaningful heal or cleanse is legal. It weighs aid against regular attack opportunities. Existing relay/gate/boss and Overwatch behavior remains authoritative. No added activations, player skills, stat buffs, objectives or rewards. The threat overlay and Position Planner include legal offensive abilities and never treat aid as damage. Threat estimates are possibilities, not a prediction of AI choice.

Open **Threat roster** before deployment to see identity, start coordinate, role, ability, range and cooldown; select a hostile during battle to see its current ability readiness and remaining activations. The combat log identifies ability use. Formation selection is mutually exclusive with Field Directives; Recruit, opening rescue, Training, Challenge Operations and Gauntlets retain their existing rules. Standard gameplay, Crossed Patrol and Staggered Watch remain unchanged. The checkpoint preserves formation, ability assignment and cooldown; retry resets cooldown; After-Action Archive and backup retain the formation marker without changing save key or backup format. Export a save first and do not downgrade after recording new progress.

All 70 alternate encounters completed seeded legal-action qualification with prepared synthetic squads; the 120 standard/directive/original-patrol cases and 2,568 state transitions matched the published 0.47.0 engine. Manual Windows rendering, keyboard and gameplay balance with normally progressed squads remain pending.

**Build 0.47.0 · Adaptive Enemy Intelligence and Patrol Formations**

New post-opening Agent, Veteran and Commander campaign deployments and ordinary Field Operations (including Field Directives) use deterministic role-aware enemy decisions. Vanguard, Skirmisher, Ranged Watch and Sentinel readouts describe tendencies in recon and unit inspection. Enemies score legal attack positions using the existing hit/critical/counter forecasts, current ally/enemy positions, available skills, cover, hazards and Overwatch. When no legal attack is available they can approach through walkable routes rather than scoring straight-line distance alone. Reinforcement, relay, gate, boss, hazard and action rules remain unchanged; no stat buffs or extra turns. These are tendencies, not a guarantee of a particular enemy action. Tactical Position Planner continues to show possible threats, not a prediction of this decision routine.

In Field Operations, clear an exact difficulty first to unlock two additional encounter formations: **Crossed Patrol** (rotates existing enemy starting positions) and **Staggered Watch** (alternate authored starting positions). Select a formation, open the Threat roster for a numbered start map and enemy role/coordinate list, then deploy. Both formations are available for all five operation families and four difficulties: 40 alternate variants. They use the same maps, enemies, statistics, objectives and ordinary replay rewards. No separate mastery, currency or first-clear award. A patrol formation and Field Directive are mutually exclusive; the latest non-original selection clears the other. Gauntlet legs remain fixed and do not offer alternate formations.

Recruit, Lower Section Rescue, Training, Challenge Operations and the fixed Gauntlet tours retain classic enemy behavior, as do old suspended checkpoints without the new marker. Gauntlet classic AI intentionally retains its calibrated cross-leg supply and injury budget. Retry is a new deployment using the selected formation and current eligible AI. The checkpoint preserves the chosen formation and AI version; completed attempts record the formation and adaptive marker in the After-Action Archive and portable profile backup. No change to save key, backup format version, map geometry, story or assets. The initial 40 alternate seeded victories used prepared synthetic squads, not representative player progression; manual Windows visual, keyboard and balance acceptance remains pending.

**Build 0.46.0 · Tactical Position Planner**

During any living ally's activation outside Training, toggle **Position planner** in the battlefield toolbar. Select Move and a legal destination: the planner compares the current tile with the proposed tile, before spending any movement or action. The display is derived from the live board and works in Grid and both 3D graphics settings. It also works for escorted crew (no offensive actions), Challenge Operations, Field Directives, and gauntlet legs, including older suspended battles. The toggle is session-only; reloading returns it to off.

- **Position comparison:** exact legal route length, projected HP after local Burn/Poison/Grid surge ticks if the ally ends there without further actions, number of ordinary hostiles with a nonzero hit opportunity before the next ally and across the remaining round, and count of legal offensive targets. Fire arrival, telegraphed commander pulse and dispatch-entry deadline are separate warnings, not added to the local hazard total.
- **Incoming estimates:** one highest hit-and-crit-weighted damage possibility per currently living, unstunned ordinary enemy still due this round, showing a plausible attack tile, basic/ready offensive skill, hit, damage and critical odds. It uses movement constraints, walls/closed gates and the current initiative order, including Reserve Activations, anticipates the enemy's next cooldown tick and Guard expiry, and estimates after the active ally's local HP ticks and Smoke expiry.
- **Available attacks:** expand the proposed or current position's legal basic attacks, equipped ready offensive Skills and Techniques. Show exact arrival-snapshot hit, base and critical damage and conditional retaliation estimates; shielded commanders and unavailable actions are excluded. Support, items, interactions, tactical orders and squad links retain their dedicated previews.
- This is **advisory**, not a full AI simulation or guarantee of safety. Static estimates do not simulate other allies' or hostiles' actions, objective-focused enemy behavior, reinforcements, extraction, future rounds, or actions taken after moving. A marked pulse resolves independently. The existing enemy threat overlay still offers broader current-board movement-and-attack reach. Use normal confirmation to actually move or act.

No added stats, currency, damage, rewards, rules, dependencies, save fields or story canon. Existing deployment and save compatibility remain unchanged. Export a backup before switching builds; use the same game origin. Both standalone and integrated editions include the planner. Automated tests exercise all available campaign difficulties, operation/directive combinations, a gauntlet leg, crew, legacy checkpoints and both packaged interfaces. Manual Windows visual/keyboard and representative human gameplay acceptance remain pending.

**Build 0.45.0 · Initiative Reserve**

After clearing the opening rescue, build the Command Post for one **Reserve Activation** per deployment or upgrade to level 2 for two. Before a living combat recruit has moved or acted, open Reserve Activation and choose any living, unstunned combatant later in the same round. Preview the intervening turns (hostiles marked) before committing. The recruit moves to immediately after that combatant in the initiative queue, retaining their ordinary movement and action; every other combatant keeps their relative turn order. Use at most one reserve per round.

- The selected recruit's Guard and Overwatch have already expired at the original activation opening. Reserving does not restore them or refresh their counter. Cooldowns and activation counts advance only at the actual activation; Burn, Poison, Root, Stun, Smoke, and Unstable Grid continue to follow their normal rules, including if the deferred recruit is hit, stunned, or incapacitated in the meantime. No new round or extra action is granted.
- Reserve is a separate charge from Tactical Orders, Squad Links and consumables, including the gauntlet shared supply budget. It does not change Honor criteria, XP, rewards, equipment or story canon. Available in campaign and Field Operations including directives and each gauntlet leg; excluded in Training and Challenge Operations.
- Deployment readiness displays capacity; the battle panel previews the shift, initiative marks the reserved recruit, and result and After-Action Archive list use and target with round. Local suspension preserves the exact reordered queue, charge and cooldowns. Portable save exports preserve completed-run history, as before; older suspended battles have no Reserve Activation until a new deployment.

Export a save backup before updating, retain the same save origin and avoid downgrading after saving new progress. Both standalone and integrated web editions are rebuilt from the same sources without additional dependencies. Automated qualification includes a legal-action Commander Sweep with two reserves, all four recruits standing; manual Windows visual/input and human balance acceptance remain pending.

**Build 0.44.0 · Squad Link Maneuvers**

Three surviving campaign or Field Operation victories together establish a recruit pair's bond. The existing +1 starting HP per bonded deployed partner (max +2) is unchanged. After the opening rescue, deploy bonded recruits together to unlock up to two squad link uses (one per distinct bonded pair, max one link per round). Links are separate from Tactical Orders and consumables, work in campaign and Field Operations including directives and gauntlet legs, and reset on each deployment. Practice and Challenge Operations are excluded.

- **Linked Assault:** choose a hostile in basic weapon range and a ready bonded partner within three tiles and clear line of sight. Both recruits must have basic range and line of sight to the same hostile. Your normal attack (including potential critical and retaliation) resolves first. If it hits and you and the target survive, your partner independently rolls their regular hit chance and deals half their normal forecast damage, rounded up, with no critical or additional retaliation. The link charge and partner counter are spent at confirmation, even if the opening attack misses or defeats the target.
- **Cover Exchange:** choose an adjacent bonded combat recruit on safe, walkable, non-fire ground. Neither recruit can be rooted or stunned; your movement and action must be available. They swap tiles, spending your movement and action and your partner's counter. The partner keeps their regular activation. Movement triggers ordinary dispatch entry rules; objectives and end-of-activation hazards still follow their existing rules.

The squad screen shows bond progression and potential charges. During battle, eligible targets are highlighted in the existing Grid/3D views, and confirmations forecast the opening strike, retaliation, follow-up hit/damage or position exchange. The mission summary and After-Action Archive record link usage and outcomes. Constraints and spent charges persist in suspended battles; old checkpoints retain their original rules until the next deployment. No extra XP, drops, credits, Style Tokens, story events or skill slots are granted. Export a backup before updating; do not downgrade after recording new progress.

**Build 0.43.0 · Field Command Gauntlets**

Open Gauntlets from Field Command or Field Operations. Each tour requires a standard clear of every listed operation/difficulty. Register exactly four combat recruits; all must stand at the conclusion of all three legs. Squad members may not be substituted between legs, but equipment, stock, support and other campaign progress remain editable.

| Tour | Linked operations | Shared consumable uses | HP deficit recovered after each leg | First tour reward |
| --- | --- | --- | --- | --- |
| Supplyline Traverse | Agent Supply Run → Reinforced Maintenance Sweep → Relay Watch | 6 | 5 | 70 Credits + 25 Style Tokens |
| Relay Crossing | Veteran Unstable Grid Relay Watch → Reinforced Crossing Watch → Signal Cache | 5 | 4 | 110 Credits + 40 Style Tokens |
| Glassline Vanguard | Commander Reinforced Maintenance Sweep → Unstable Grid Signal Cache → Sealed Crossing Watch | 4 | 3 | 160 Credits + 60 Style Tokens |

Tours unlock sequentially; Glassline Vanguard also requires Last Aperture. Every leg retains ordinary operation rewards, progression, honors and applicable directive first-clear rewards. At the next deployment, a recruit starts at their current max HP minus the previous extraction's unrecovered HP deficit (minimum 1). Consumed items, including Relay Patches, spend the shared allowance; handoffs, innate aid, technician repair and tactical orders do not. Ordinary missions between legs neither advance the tour nor erase stored injuries. Defeat, casualty victory or abandonment ends an active tour without a tour-completion bonus; already-earned leg rewards remain. A defeated or abandoned leg follows the normal pre-mission stock restoration rule. Replay completion is recorded without another tour bonus. The best record favors fewer consumables, then fewer rounds.

Complete all three tours to earn **Circuit Marshal**, a cosmetic-only outfit. Track deployment eligibility, injuries, budget, first-clear rewards and progress in the Gauntlets panel; battle, results and Archive identify each leg. Suspension preserves the active tour; JSON backup includes between-leg progress and validates gauntlet data. No new story canon, purchases or dependencies. Keep the existing save origin; back up before upgrading and avoid downgrading.
 
**Build 0.42.0 · Glassline Circuit**

Complete either Annex Aftermath route, all three Recovery Circuit missions and all three Deepworks Trials to unlock Glassline Circuit. Field Command and Campaign track three sequential, replayable, original training simulations with all four campaign difficulties. These exercises add no story canon.

| Mission | Tactical objective | Recruit / Agent / Veteran / Commander |
| --- | --- | --- |
| Keyline Recovery | Search both key terminals in either order, then collect the signal archive and end the carrier’s activation at the west exit. Dropped cargo can be recovered without restarting the timer. | 9 / 8 / 7 / 6 additional rounds after pickup |
| Crossline Watch | Deploy at least two recruits. Occupy both marked stations with living combat recruits at each round’s end. Vacant or hostile station resets the count. | 2 / 2 / 3 / 4 consecutive round-end holds |
| Last Aperture | Defeat the Aperture Warden. End each deployed recruit’s activation at either west exit. First withdrawal starts the timer; every recruit must survive and evacuate. Other patrol members need not be eliminated. | 6 / 5 / 4 / 4 additional rounds after first withdrawal |

Standard campaign rewards, honors, archive entries, and replays remain available. The first Last Aperture victory earns the **Glassline Fieldcoat** (cosmetic only, no purchase or stat bonus). New objective counters, status markers, recon, differentiated 3D environments, and Grid controls work in the standalone and integrated web builds. Mission state and deadlines survive suspend/resume; existing saves retain the same save key and backup format. Export a backup first and do not downgrade a new-format save.

**Build 0.41.0 · Field Directives**

After clearing an individual Field Operation difficulty, revisit it with one optional deployment condition. Choose the directive in Field Operations and inspect the modified threat roster before deploying. A standard clear of the exact variant is required; campaign, Challenge Operations and training are unchanged.

- **Reinforced Patrol:** one extra difficulty-scaled Shield sentry begins on clear floor. Complete the original objectives; Sweep requires removal of every patrol member, including the sentry.
- **Sealed Supply Kits:** carried consumables, including Relay Patches, cannot be used. Handoffs, pickups, Spirit aid, technician repair, Guard and unlocked Tactical Orders still work.
- **Unstable Grid:** three marked floor tiles alternate each round. Either side ending an activation on a marked tile takes 4 HP damage after status damage (2 while guarding). The 3D bolt, Grid view, battle log and movement preview show the current marks. Movement across a marked tile does not itself cause damage.

Track up to 60 independent clearances (three conditions across all 20 existing operation variants). Each first directive clear grants 20 earned Style Tokens in addition to ordinary replay rewards; repeats, defeats and aborts do not award another directive bonus. Field Command, Field Operations, results and Archive display progress. Directives cannot stack, and replay rewards do not change earlier campaign events.

The save key and backup format remain unchanged. Old profiles start with no directive clearances; older suspended standard battles retain their original rules. New directive checkpoints preserve their condition and exact round on resume; retry preserves the condition. Export a backup before updating, and do not downgrade after recording new progress. The standalone and web editions share the same source; no new dependencies or narrative canon.

**Build 0.40.0 · Tactical Command and Mission Honors**

After clearing the opening rescue, build the Command Post and upgrade it to level 2 for one or two Tactical Orders per deployment. Orders consume the active combat recruit's normal action, are limited to one per round, and reset on deployment. They are available in the campaign and repeatable Field Operations, not training or Challenge Operations.

- **Coordinated Advance:** after normal movement, spend an action to move up to two more tiles through a legal route. It does not grant another attack or bypass Root, terrain or Overwatch.
- **Brace Order:** grant a living combat recruit Guard and restore their counter (self or ally within two tiles and clear line of sight).
- **Emergency Aid:** heal a living ally, including a civilian, for up to five HP and remove Root and Stun within two tiles and clear line of sight. It cannot revive, remove Burn or Poison, or spend field supplies.

Earn persistent **Mission Honors** by winning campaign missions and individual Field Operation difficulty variants: Everyone Home (all four deployed recruits survive and everyone is extracted where applicable), Field Discipline (no supplies or orders used), and Elite Service (Veteran or Commander). Each Honor counts once per mission or operation variant. At 12 Honors earn the Command Weave uniform; at 30 earn Distinction Arc, a weapon impact cosmetic. Both are free, cosmetic-only unlocks. Field Command shows the milestones, preparation shows applicable Honors, and results and Archive show achievements and orders issued.

Existing profiles, missions, story canon, save key and backup version remain intact. Suspended older battles resume under their original rules (no new orders or Honors until a fresh deployment); old clears are not retroactively credited. Export your save before updating; do not downgrade after saving new progress. The standalone and web editions are built from the same source without additional dependencies.

**Build 0.39.0 · Deepworks Trials and Squad Progression**

Complete either Annex Aftermath route and all three Recovery Circuit missions to unlock the optional Deepworks Trials in Field Command or Campaign. The three trials unlock sequentially and can be replayed at any of the four campaign difficulties.

- **Switchyard Survey:** search three distinct survey bays and defeat the remaining patrol.
- **Foundry Transfer:** activate both access panels, then defend the relay for the required full rounds. Protect its integrity.
- **Iron Sentinel:** disable both shield relays; watch for marked pulse zones, use the Sentinel's recovery window, and prepare for its wider, stronger pulse after the surge is announced.

Deepworks victories award Field Alloy (three on a first clear, one on a repeat, plus one on Veteran or Commander, up to 999 total). In Squad, refine an owned armor or module once at recruit level 5 and Workshop level 2 for two Alloy and 40 earned Credits. Refined armor grants +1 Defense; refined modules grant +4 Hit.

At level 5 and four total weapon branch clears, a recruit may choose a specialization for free: Vanguard (+3 HP, +1 Defense, −1 Speed), Pathfinder (+1 Movement, −1 Defense), or Marksman (+6 Hit, +1 Attack, −3 HP), or retain Generalist. Changes apply on the next deployment; recruits away on expeditions cannot change their loadout. Squad presets retain specializations but not currency, ownership or refinement purchases.

Two recruits bond after surviving three shared campaign or Field Operations victories. Each deployed bonded partner grants one additional starting HP, capped at two per recruit. Practice and challenges do not build bonds; earlier victories do not create retroactive bonds.

The trials have their own original 3D environments, mission briefings, tactical markers, reward records and save checkpoints, without changing existing story canon. Existing 0.38 saves remain compatible. Export your backup before updating and do not load a 0.39 save in an older build. No additional dependencies or real-money purchases.

**Build 0.38.0 · Field Presentation**

The existing tactical game now features enhanced Lower Section environments, layered skylines, lit structural platforms, detailed walls, floor and water surfaces, clearer HP/objective markers, visible armor and modules, and all five Spirit impact styles. Critical damage and support actions show their actual results in the Latest exchange, including when animation is disabled. Physical weapon techniques retain distinct neutral effects.

In battle, open **Battle settings → 3D graphics** to choose Enhanced or Performance. Enhanced uses a 2× canvas backing resolution and extra environmental detail. Performance uses 1× resolution and simpler terrain; both retain the same tactical markers, camera and actual game mechanics. Graphics preferences are stored locally, separate from campaign saves. Grid view and reduced motion remain available.

Open **Armory** to preview equipped gear, tier markings, your cosmetic look, weapon attacks and each recruit's Spirit effect. Cosmetic previews do not change equipped tactical gear.

Existing 0.37 progress and suspended missions are compatible. No change to story, map layout, gameplay balance, save schema or dependencies. Export a backup before updating.

**Build 0.37.0 · Character Mastery and Equipment**

Open **Squad** to inspect a recruit's branch mastery and equipment alongside their HP, tactical stats and Spirit skills.

- Tier 2 unlocks at **level 2 + 1 clear** on that branch; Tier 3 at **level 5 + 4 clears** on that branch (+2 Attack total over Tier 1). Switch branches to train a different specialization.
- At **level 3 + 2 clears**, each of the 12 weapon branches unlocks one automatic technique (a separate fourth battle command if three Spirit skills are equipped). Techniques use normal action, range, counter and cooldown rules. Only the current trained branch technique is active.
- Two equipment slots, **Armor** and **Module**, offer six permanent pieces with tactical benefits and trade-offs. Unlock pieces at levels 2–4 and purchase them for 45–75 earned Credits per recruit. Purchase equips the item; swapping owned gear or removing it is free. Gear is not transferable. Defense is floored at zero.
- Gear affects actual starting HP, combat forecasts, initiative and movement. Squad presets store equipped gear, not ownership or credits. Old presets leave current gear alone. Victory results highlight new branch and equipment unlocks.

Existing 0.36 saves (including suspended battles) remain compatible; older active battles keep their original loadout until the next deployment. Make a backup before updating: 0.37 gear and Tier 3 saves are not supported by older builds. No new story canon or real-money purchases are introduced.

**Build 0.36.0 · Recovery Circuit and control polish**

Finish either Annex Aftermath route to unlock a separate, optional three-mission campaign of Field Command simulations. Open Recovery Circuit at Field Command or Campaign.

- **Service Spire:** recover a relay module on a raised loading deck, then extract before the pickup-triggered deadline.
- **Floodgate Relief:** navigate impassable water, restore temporary lift power and escort both workers to extraction.
- **Signal Bastion:** start the emergency uplink from either access panel and protect it for the required full rounds.

Each mission supports all four campaign difficulties, its own tactical briefing, progression, rewards, archive records, save checkpoints and 3D terrain. The exercises are game-only scenarios and do not establish new book or RESYN canon. West- and south-facing cover now protect the marked side. Navigation, game commands, disclosures and state indicators received a consistent visual treatment without changing board hitboxes.

See PLAYTEST.md for acceptance checks. Existing 0.35 progress works with 0.36; saves containing new records cannot reliably be read by older versions.

**Build 0.35.0 · Field Operations and Campaign Progression**

Five repeatable Field Operation families now offer twenty difficulty variants. Clear Relay Under Siege to unlock Crossing Watch; clear the blackout episode to unlock Signal Cache. Clear all four difficulties in an operation family for a one-time 80 Credit and 15 Style Token mastery bonus. Existing Standard clears count as Agent. Preview enemy rosters, track clears and records, and find available operations and replay contracts in Field Command.

Export a save backup before updating from 0.34. This update retains the existing save key and imports prior progress; saves containing new missions or contracts are not supported by older builds. Both packaged HTML files include the new build; no extra dependencies are required.

**Build 0.34.0 · Gameplay Completion**

Extract over your existing Silver City 3D folder and reopen `Play-Silver-City.html` from the same location. The web build is in `web/silver-city/play/index.html`. The game now checkpoints live missions automatically and offers **Resume battle** after a reload. Manual **Suspend battle** is still available. Downloaded save backups retain campaign progress, while active battle checkpoints live in browser storage and in configured account sync.

Use **How to unlock Episodes** in Campaign to see prerequisites. The opening rescue unlocks Dove and the second Episode unlocks Gannet. Training lets you try an alternate weapon or practice field supplies without using campaign items. After Annex Commander, Field Command leads to the freight-yard decision and then the selected operation.

Run `node build.js` and `node --test` from the extracted source. Automated coverage includes both packaged entry points, a move/reload/resume cycle, decision and outcome checks for both aftermath branches with targeted scenarios, repeatable Field Operations, Workshop and expedition rewards, duplicate promotion, and cloud revision conflicts. A separate scripted run completed the first six Episodes via game controls. A continuous playthrough of the later Episodes and live desktop browser testing remain pending.

 

**Build 0.33.0** brings the roster to 38 playable recruits. Open **Summons** to browse bios, skills, primary and alternate weapon branches, and the disclosed odds for all five star tiers. Summons use earned Credits. A duplicate adds one permanent character promotion, up to ten. After reaching ten, further duplicates return 35 Credits. Promotion ranks and new recruits are included in existing save backups. Equip up to three available skills in **Squad** and customize the recruit in **Armory**.

**Base Camp** lets you build, upgrade, and relocate facilities. First select a facility, then choose an open plot. The Clinic increases starting HP and the Command Post increases clear Credits in campaign missions and Field Operations. Queue a kit at the Workshop, win one eligible mission, then return to collect the supplies. **Rooms** lets you place, replace, and remove free decorations in your quarters and squad lounge. Camp progress and room layouts are included in campaign backups.

**The Annex Aftermath** is available after defeating the Annex Commander. Select **Return to the freight yard** from the victory screen or Home. Talk to Iri and Bren, then confirm how to use the authorization log. Broadcasting it unlocks **Open Corridor**. Sending it to Field Command unlocks **Order Trace**. The decision is stored in your campaign and save backups.

**Annex Commander** unlocks after North Control Annex. Disable both relays with Interact, then leave marked tiles before the commander acts again. During recovery, attacks against the commander deal +4 base damage and cannot be countered.

**North Control Annex** unlocks after Freight Yard Ambush. Taking the authorization log starts lockdown. End the carrier’s activation on the west exit or open the southeast gate at the service console. A squadmate can recover a dropped log, and the original timer continues.

**Freight Yard Ambush** unlocks after East Freight Exchange. Rescue both workers, then escort them to the dispatch exit. The north gate is optional. Veteran reinforcements arrive in round 5 and Commander reinforcements begin in round 4.

Field Command shows the current briefing and difficulty, cloud or local save status, expedition returns, available Field Operations, and squad resupply needs. Use Return to mission briefing after reviewing supplies or visiting the Armory.


## Desktop battle controls

The battlefield and sticky command panel sit side by side on desktop.
Check Move, Action, and Counter beside the active unit. Select an enemy
to compare the outgoing attack and possible retaliation before confirming.
Battle settings contains pan, camera reset, playback, and audio controls.

## Accounts and cloud saves

Use Node.js 24 or later. For a local trial, run the following inside the
extracted game folder.

```powershell
$env:SILVER_SIGNUPS = '1'
node server.js
```

Open **http://127.0.0.1:8000/silver-city/play/**. In **Cloud saves**, create
an account and select **Use this browser’s save** to link the current
campaign. Guest progress stays separate. To bring in an older ZIP save,
import its JSON from the game first.

Campaign checkpoints sync after saves. To move a battle to another device,
choose **Suspend battle** and wait for **Saved to your account** before
closing the tab. On the second device, sign in and select **Continue cloud
save**. Use **Sync now** after a connection interruption. If two devices
have different versions, choose which checkpoint to continue. Loading the
cloud version keeps the previous local checkpoint on that device. The
**Download previous campaign** button exports its campaign as a JSON backup.

The standalone file and static web package still support guest play. The
account service stores data in SQLite under **silver-city-data/** by
default. Set **SILVER_DATA_DIR** to a persistent private directory and back
up the database using SQLite's backup facility. The service binds to
loopback. For hosting, set **SILVER_ORIGIN** to the public HTTPS origin and
route **/silver-city/play/** and its API paths to the Node service through
the site's HTTPS reverse proxy. **SILVER_PORT** defaults to 8000.
**SILVER_SIGNUPS=1** enables registration. This package has no self-service
password reset. The CIN Studios live site has not been updated.

Run `node build.js` to rebuild both editions and `node --test` to verify
the game and account service.

## Web Launch

Publish the contents of **web/** alongside the CIN Studios site's public
files. Add a **Play Silver City** link to **/silver-city/play/** on the
Silver City or CIN Studios page. The game runs directly on that page.
For a local preview, serve **web/** with `python -m http.server 8000 --directory web`
and open `http://localhost:8000/silver-city/play/`.

Web saves are stored for the site's origin in the player's browser. To
move a campaign from the ZIP edition, open it and use **Save backup →
Export save**. On the web game, choose **Import a save**, select the JSON
file, review both saves, and confirm **Replace current save**. An exported
campaign backup captures progress between battles. To return to a battle on
the same site and browser, choose **Suspend battle** before closing the page.

Run `node build.js` to rebuild the web page and **Play-Silver-City.html**
from the same game sources.

**Echoes Below** unlocks after you claim the Lower Pump Gallery expedition.
Open the distress signal briefing in **Expeditions**, or select the side
mission in **Campaign**. Restore the lift at the control room console, open
the shelter with **Interact**, and end both crew activations on the lift.
After the power-up round, the lift has 10 full rounds on Recruit, 9 on Agent,
8 on Veteran, and 7 on Commander. The first clear unlocks the Pump Station
Field Jacket for all recruits in the Armory.

Open **Expeditions** after clearing Episode 1. Send one or two reserve
recruits on one route at a time, then clear campaign missions or Field
Operations to bring them back. Returning recruits can rejoin the squad
before you claim their haul. Claim supplies and Credits in **Expeditions**
before sending the next team. The first claim from Freight Depot Salvage or
Abandoned Outpost opens Hidden Freight Spur. The first Maintenance Tunnels
claim opens Lower Pump Gallery. Claim Hidden Freight Spur's first haul to
unlock the Salvage Spark weapon effect in the Armory. Use **Send same team
again** from the last field report when the whole team is in reserve.

Use **Squad supplies** to review what each deployed recruit carries.
**Save current supply plan** records their targets. **Restock deployed squad**
fills gaps from shared stock, keeps extra carried items, and reports shortages
or full inventories. The plan stays with the save.
Use the battlefield Zoom and Pan controls or center the view on the active
unit. Select a reachable tile to preview its route, then choose **Confirm
move** to move. Grid view shows numbered steps. Foreground walls fade around
obscured active or selected units in 3D.
Choose **Normal** or **Fast** battle playback and optionally enable **Short
enemy turns** above the map. Both are remembered in your browser. Reduced
motion follows your system preference. **Latest exchange** shows damage,
dodges, guard, status effects, and counters even when motion is reduced.
Vey, Cairn, Sable, and Lumen use distinct 3D models in Summons, Field
Command, the Armory, and combat. Vey joins through the campaign.
Use **M** to move, **A** for a basic attack, **I** to interact, and
**E** to end activation. Ending with an unused action asks for confirmation.
Rook, Iven, Nera, and Tarn use upgraded low-poly models in Field Command,
the Armory, and combat. Drag the Armory model to rotate, or use the Rotate
and Zoom buttons. Battle camera angle and Grid view are remembered in your browser.
**Episode 10 · East Freight Exchange** unlocks after Signal Origin. Reach
dispatch via the loading lane or the south service stairs. When a recruit
first enters dispatch, the deadline is set to the end of the entry round
plus seven rounds on Recruit, six on Agent, five on Veteran, or four on Commander.
Use Interact to take the dispatch record and end its carrier’s activation on
west extraction before lockdown. Another recruit can recover a dropped record.
**Episode 9 · Signal Origin** unlocks after The Transfer Station.
Start the trace with Interact at either access panel, then protect the relay.
The first full hold round begins after the activation round. The hold lasts
two rounds on Recruit, three on Agent, four on Veteran, and five on Commander.
The south route has a spare Relay Patch.
**Campaign readiness** lists deployed recruits, their available Tier 2
upgrades and carried healing, and the requirements of the current objective.
Use **Train in Field Operations** from campaign prep or defeat to train and
replenish supplies. The return button restores that episode and difficulty,
including after suspending and reloading a Field Operation.

Choose **Recruit**, **Agent**, **Veteran**, or **Commander** before deploying.
Agent preserves the original campaign balance. Any difficulty advances the
story. Retry and suspend keep a battle’s difficulty. The Archive records
clear difficulties, including prior campaign clears as Agent.

**Field Operations** unlocks after Episode 1. Open it from Field Command
for Supply Run, Relay Watch, or Maintenance Sweep. Recruit and Agent grant one level
per deployed recruit, Veteran grants two, and Commander grants three.
Existing Standard clears carry forward as Agent, including first-clear rewards. Each clear advances the equipped
branch and awards Credits and supplies. The first clear of each difficulty
adds 20 Credits and a Medkit. Reward supplies go into shared stock.
Recruit levels grant one max HP per level above one and one Attack every
three levels, with those stat bonuses capped at level seven.
Operation clears and rewards appear in the After-Action Archive.
**Episode 8 · The Transfer Station** unlocks after Second Signal. Cross the
cargo floor or take the south maintenance corridor. Use Interact to take
the station log, then end the carrier’s activation on extraction. If the
carrier falls, another recruit can recover the log.
**Field Command** shows your assigned recruits with their equipped branches,
outfits, and weapon finishes. Select a recruit to rotate their model, preview
their weapon effect, or open the Armory for that recruit. Continue Campaign opens prep for the next
uncleared episode. Available replay contracts are listed on the mission board.
**Episode 7 · Second Signal** unlocks after Last Light. Restore the station
console to release the caller and open the southwest gate, then end the
caller’s activation on the marked extraction tile. The rescue status shows
when Len joins the turn order and when to end Len’s turn at the exit.
After clearing **Last Light**, read or skip the Lower Section Epilogue.
Replay it from **Archive → Last Light**. It uses the latest successful
departure, or the best recorded clear from an older build.
**Squad radio** adds dialogue during campaign milestones. The Last Light
closing exchange reports who made it aboard. Field Command fills in when
a speaker is unavailable.
Open **Archive** to review up to five recent clears or defeats per operation.
The existing best-clear record remains available when older runs roll off.
New reports travel with exported campaign backups.
Use **Suspend battle** during a campaign mission or Counterpressure. Open
the game from the same path and browser and select **Resume battle**. The
checkpoint stays available until you clear or abandon the battle. Squad
preparation is available again after the suspended operation is resolved.
Exported JSON backups contain campaign progress only.
All campaign briefings now support recon, starting-tile swaps, and opening
initiative. Use **Manage Squad** and **Return to mission briefing** to adjust
your loadout without changing the selected episode.
In either relay briefing, select two squad letters to swap starting tiles.
The opening initiative list reflects equipped loadouts. Formation edits last
for the current session. Retry keeps the formation used at deployment.
**Tactical Recon** appears on the Relay Under Siege and Counterpressure
briefings. Inspect numbered enemies on the map or in the selector, and use
**Manage Squad** to adjust your deployment before returning to the briefing.
Under **Squad**, save up to three presets. Preview and apply a slot to switch
deployment, equipped branches and skills, and support. Return any excess
supplies before deploying an over-capacity recruit.
**Challenge Operations** unlocks after clearing Relay Under Siege. Hold the
Counterpressure relay for three rounds. Clear at full integrity to earn
Relay Crest in the Armory. Challenge records are separate, and carried
supplies are restored after the operation.
Open **Training Grounds** from the main menu to practice counters, cover,
or Burn and Poison with your current loadout. Practice does not award
rewards or spend campaign supplies.

Extract the archive and open **Play-Silver-City.html** in a modern browser.
The build runs offline with no install or server. Use the same browser and
file location to keep your prep settings and campaign progress where local
browser storage is available. Reloading during combat returns you to prep
with your pre-mission supplies. If you extract this build to a new folder,
your old browser save may stay tied to the previous file location.

Use **Rotate left** and **Rotate right** to change the tactical camera.
Select a highlighted floor tile or click a unit model to target it.
**Grid view** switches to a flat, high-contrast version of the same map.
Movement, attacks, Skills, and counterattacks resolve on the battlefield.
The first 3D models are built from simple geometry for this iteration.

## Update an existing copy

Extract the ZIP directly into your existing **Silver-City-3D** folder and
accept the replacement prompt. Open **Play-Silver-City.html** from the
same path in the same browser to continue your saved progress.

## Last Light · Departure Platform

In Episode 6, the boarding lane lights up when the console opens it and
changes again when the squad can board. The signal mast’s light bars track
integrity while the objective panel tracks the hold and crew boarding.
The squad roster shows who is aboard, pending, or incapacitated. On victory,
the transport pulls away in the recap, which shows that run’s boarding
results. Reduced motion shows the final frame.

## Blackout Junction · Power and Gates

The North circuit uses a single conduit and the South circuit uses a double
conduit. Each lights when its breaker comes online. Gates show a barred panel
when offline, an open frame when passable and debris with a cross when
damaged. The objective panel names each state. Once both breakers are online,
the control station lights up, even if a gate has been sabotaged.

## The Missing Crew · Maintenance Annex

Episode 4 marks the north office with an overturned desk and damaged monitor,
and the south workshop with machinery and a tool rack. Search indicators and
the rescue progress panel show which rooms were checked. Crew wear work vests
and hard hats, and a lit arrow marks the extraction tile. The victory recap
shows the crew members who reached extraction.

## Service Line · Freight Lift

Episode 2 features a recessed freight cage, guide rails, and a conduit route
from the south power junction to the landing. Restoring power lights the route
and updates the objective to **Board the freight lift**. Move onto the lift and
use **Interact** to extract. The victory recap shows the cage ascending.
With reduced motion enabled, the recap shows the final position.

## Rescue Art & Onboarding

Episode 1 features a redesigned maintenance vault with armored doors,
emergency lighting and scorched decking. The victory recap shows the vault
doors open. Contextual tips cover movement, forecasts and relay interaction
on the first clear attempt. Use **Hide mission tips** to dismiss them for the
current session. Completed saves replay the mission without the tips.

## Lower Section Environment Art

**Relay Under Siege** has a rebuilt evacuation platform with vented machinery,
conduits, striped cover, and a relay console with one indicator per point of
integrity. The floor guide marks the crew route and lights up in the victory
recap when evacuation is complete. Floor markings are decorative. Grid view
still shows the tactical map and its normal controls.

## Battlefield Effects & Audio

Fire Skills scatter rising embers on impact, and Ice Skills break into frost
shards. Guarded hits and counters have their own sounds. Effects and ambience
levels can be set independently from the hub or battlefield. The game starts
audio after interaction and remembers volume settings in the current browser.

In the Armory, **Play attack** previews your weapon branch and cosmetic effect,
including Violet Flare. Select Rook or Iven and use **Preview Fire** or
**Preview Ice** to see and hear their element.

## Campaign

- **Episode 1 · Lower Section Rescue** unlocks **Episode 2 · Service
  Line**. Prior rescue clears count. Select either unlocked episode from
  mission prep. After the rescue, **Prep for Service Line** takes you
  straight to the new briefing.
- On Service Line, interact with the south power junction to activate
  the lift. Then move a squad member onto the lift tile and interact to
  extract. The crew follows as part of the mission story.
- Clearing Service Line unlocks **Episode 3 · Relay Under Siege**.
  Keep the evacuation relay above zero integrity through the end of
  Round 3. It starts with six integrity. Enemies on or adjacent to
  the relay can spend their action to deal one damage. Watch the
  integrity and rounds-held counters above the map.
- Squad levels, branch progress, and remaining supplies carry forward.
  Retry starts the current episode with its original deployment supplies.

## Squad and combat interface

- Open **Compare branches** for the equipped weapon's values and the
  stat changes if you switch. Range is listed for each weapon.
- Open **Carried supplies** to put the recruit's inventory alongside
  the current shared stock. Take and return supplies from that panel.
- Check **Now** and **Next (scheduled)** on the initiative timeline.
  Selecting an attack target displays the attack and counter forecasts
  together. On the 3D map, damage, dodges, counters, and applied Spirit
  effects have separate labels.

## Episode 4 · The Missing Crew

Clear Relay Under Siege to unlock the annex. Use Interact on the two
marked search sites. After discovery, crew members join initiative from
the next round and can move on their turns. End a crew activation on the
extraction tile to send that crew member to safety. The mission resolves
when both crew members are accounted for. At least one must extract to
win. Crew saved is the first criterion for this episode's best clear.

## After-action reports

The debrief shows rounds, standing recruits, supplies consumed, and
relay integrity when applicable. On victory, review recruit level and
branch gains or open a recruit's loadout directly after a trait unlock.
Best clears rank by relay integrity where applicable, then recruits
standing, fewer rounds, and fewer supplies used. Existing clears are
retained. Finish a replay to establish a record for an older clear.

## Squad expansion

Clear The Missing Crew with either one or two extracted crew members to
unlock **Vey** in reserve. Existing Episode 4 clears qualify. Uncheck a
deployed recruit to free one of four field slots, then select Vey.
Reserves keep their equipment, supplies, and progression.

- **Relay repair:** As Vey, Interact with the damaged relay from its tile
  or an adjacent tile. This spends one action and restores up to two integrity.
- **Assist reposition:** Select an adjacent wounded ally or crew member,
  then choose an open destination one tile from them. This spends Vey's
  action. Crew still extract at the end of their own activation.

## Episode 5 · Blackout Junction

Clear The Missing Crew to unlock the junction. Interact with both
breakers in either order, then with the control station. Each breaker
opens its gate to movement and attacks from either side. The Gate
Saboteur can disable an open, unoccupied gate from an adjacent tile.
Vey can reopen it with Interact. The breakers stay online after
sabotage, and the southern bypass remains available.

## Field kits and branch perks

Each save gets one Relay Patch, Trauma Kit, and Smoke Canister in shared
stock. Repeat clears of Relay Under Siege, The Missing Crew, and Blackout
Junction replenish the matching kit. Pack them like other supplies.
Using a kit spends an action and records its effect in the debrief.

- Relay Patch restores one integrity to a damaged relay. Select the relay
  with Use item from its tile or an adjacent tile.
- Trauma Kit restores up to 12 HP to a wounded crew member.
- Smoke Canister gives the selected ally +25 AVO through the end of their
  next activation.
- Sword improves Guard to +5 Defense. Daggers can move through enemies
  and stop on an open tile. Gun can set Overwatch to fire once when an
  enemy ends a move in range before the watcher next acts.

## First playtest

Start with Lower Section Rescue, or continue in the same browser with
your existing save. The **How to play** panel is available from mission prep.
Use **Grid view** for a flat map or **Reset camera** to restore the default
angle. **Preview Overwatch** shows gold coverage before you commit. Teal
tiles mark valid supply or assist targets.

- In Relay Under Siege, compare a one-use Relay Patch with Vey's two-point
  repair. Watch how often each option takes an action away from defending.
- In The Missing Crew, note whether the Trauma Kit changed your route or
  extraction outcome.
- In Blackout Junction, try the opposite breaker order on your second run.
  Note which gate the saboteur closes and whether you use the south bypass.
- For feedback, record the episode, your squad, and the turn or decision
  that felt unclear. Screenshots of the battlefield and forecast help.

## Episode 6 · Last Light

Clear Blackout Junction to unlock the finale. Interact with the far
departure console to call in the crew. Protect the platform signal for
two full rounds after opening the lane and board at least one crew member.
Crew board by ending their turn on the transport tile. Once both crew are
accounted for and the hold is complete, board each surviving recruit
the same way. The finale ends with a campaign summary, and earlier
episodes stay available for replay.

## Field Command

The game opens at Home. Campaign contains all six episodes, and Squad
opens roster, equipment, and shared stock. Side quests are one-time
bonus contracts for replaying eligible episodes. Meet the stated
condition and clear the episode to receive the bonus automatically.

You start with 120 Credits. Each first clear pays 60 and subsequent
clears pay 20. Existing saves receive first-clear credit on upgrade.
Spend Credits on supplies or summon for 100 Credits. Cairn, Sable,
and Lumen are equally likely. A repeat recruit refunds 35 Credits.
New recruits join reserve. Free a deployment slot in Squad to field one.

## Cosmetics

Open Armory to preview outfits and weapon effects for any recruit.
Try on locked cosmetics without spending tokens, rotate the 3D model,
and choose a preview branch to play its attack. The preview branch
does not change your combat loadout. Save up to two looks per recruit
using unlocked cosmetics, then use Equip look to wear a preset.
Unlock with Style Tokens and equip the same cosmetic on multiple recruits
across weapon branches. Each recruit can equip one outfit and one effect.
Outfits change portraits and armor palettes. Effects color weapons and
basic attack animations.

New saves receive 60 Style Tokens. First clears earn 15, replays earn 5,
and a completed side quest adds 10. Existing clears receive their first
clear tokens on upgrade. Direct purchase prices are proposed at $2.99
per cosmetic. The offline game uses earned unlocks and has no checkout.

### Nightwatch Collection

Use Try full look in Armory to preview Nightwatch and Violet Flare together.
Nightwatch adds a short field coat, an asymmetric shoulder guard, and
silver trim. Violet Flare adds a sweep to Sword, two staggered trails to
Daggers, and a thin tracer to Gun. Unlock either piece with Style Tokens.
The proposed direct price stays at $2.99 per piece.

### Character silhouettes

Rook has a narrow frame, angled scarf, and ember accents. Iven has a wider
stance, pale hair, and an ice collar. Nightwatch adapts to both silhouettes.
Open Armory and choose Compare silhouettes to view both recruits with the
same outfit and Gun at battlefield scale. Reveal names checks your guess.

## Play

1. In prep, choose your field units and off-field support. Change Rook's
   branch to compare Sword durability, Daggers mobility and evasion, and Gun
   range. Expand each recruit's loadout and supplies to edit their kit. Rook
   starts with Skills from all three branches equipped.
2. Deploy. Follow the shared initiative timeline. Select a highlighted
   square to move, then select an action and target. Confirm after reading
   the forecast. Guard works immediately. End the activation to advance.
3. Inspect an enemy to see its current basic attack range. Use Interact next
   to the supply marker to collect or swap a Medkit. The southern route
   bypasses the central passage. Interact on or next to the vault relay to
   free the crew. The rescue fails when every squad member falls.
4. Return to prep after victory to equip Rook's Rescue Bond and try Tier 2
   on each branch that earned a clear. Retry restores the deployment
   snapshot after a failed attempt.

The mission starts with four recruits, three unlocked branches per recruit,
and a choice of two supports. The Medic adds max HP and gains a Guard heal
at level 3. The Quartermaster adds one personal item slot to the assigned
recruit. Recruit identities, mission writing, and balance values are provisional.

## Combat defaults

- Initiative is fixed per round. Unit name breaks Speed ties. Movement is
  four-directional and separate from action spending.
- Basic attacks have a minimum and maximum range. Walls block lines of
  sight. A successful opening hit can provoke one retaliation attempt
  when the defender survives, has range, and can counter. Critical direct
  damage is 1.5×, rounded up.
- Slow applies −4 Speed next round. Root blocks voluntary movement.
  Stun skips an activation, then grants resistance through a normal
  activation. Burn and Poison stack duration and tick at the end of an
  activation, even on a Stun skip. Burn deals 3. Poison deals 15% of
  maximum HP, rounded up. Fire adds Burn +2 when entered as a destination.
- A cooldown of 2 blocks the next two scheduled activations. Interact,
  Guard, item use, and adjacent handoffs each spend one action.
  A recruit normally has five item slots. The stockpile is available in
  prep. A successful rescue retains supplies and applies rewards once.

## Source

- **engine.js** contains mission data, units, weapons, balance values,
  and combat rules.
- **app.js** handles input, interface rendering, and browser saves.
- **scene.js** projects 3D terrain and unit geometry into the Canvas battlefield.
- **shell.html** contains the page and responsive styles.
- With Node.js 18 or newer, run **node build.js** from this folder to rebuild
  the playable HTML. Run **node --test** to verify the combat and scene rules.
