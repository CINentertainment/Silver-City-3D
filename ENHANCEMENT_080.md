# Enhancement 080 — Human-Form Graphics IV: original rigged character pilot

**Candidate:** Silver City 3D 0.76.0 · **Paired approved Studio:** 1.37.0 (Enhancement 079). 079 is published and update generation 79 is live; 080 requires separately recorded owner approval before publication or channel advancement.

## What changed

Rook's standard tier-one Sword uniform is the first actual baked, portable skeletal character model in Silver City. The original CIN sculpt is exported in a neutral stance, without view-dependent triangle culling, using two independently optimized meshes with indexed vertices, smooth normals, four-slot normalized skin weights, material primitives, 17 hierarchical joints, inverse bind matrices, and three original animation clips (Walk cycle, Sword wind-up and strike, Brace). Rook's identity and facial silhouette are deliberately preserved; the pilot's tailored uniform uses muted purple material, layered chest edging, fitted seams, pocket/zipper construction and rigid armor attachments. This is a stylized human-form asset, not a photorealistic replacement or finished roster.

| Asset | Vertices | Triangles | Joints | Clips | Materials |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Tactical | 7,284 | 9,248 | 17 | 3 | 28 |
| Close-up | 21,114 | 26,400 | 17 | 3 | 53 |

The exact GLB bytes are embedded losslessly as base64 CIN-LZ1 packets in both HTML editions. The strict bounded synchronous decoder reconstructs the original GLB without external fetch, dependencies, asynchronous loading or WebGL. The existing Canvas per-actor depth rasterizer uses the skinned and projected positions/normals, existing shadow/lighting, body anchors, camera, effects and world pick geometry. Walk samples follow the existing route gait phase/envelope; the Sword clip follows the existing weapon presentation scalar and Brace follows the existing reaction crouch. Cloth vertices are smoothly blended; foot, glove, weapon and armor attachments use rigid joint weights. The attack blade's sampled clearance is checked against head position. The existing gameplay engine is entirely unchanged.

The baked mesh is used only in Enhanced for default ally Rook (Sword, tier one, Fire, no custom appearance/equipped gear/cosmetics, not boss). Performance, other characters, other branches/promotions, gear/outfits/effects, and malformed/missing model bytes use the established procedural renderer. These boundaries intentionally avoid regressing already-supported variants. The current GLBs use geometry and material-color factors (no embedded texture maps or photorealistic PBR); the existing close-up rasterizer still applies model-space surface grain. The next production pass should develop original texture maps, more detailed authored facial/hair geometry and expand the rigged roster and wardrobe binding.

## Reproduce and review

1. Export a save backup from the approved game; keep that build separate. Open `Play-Silver-City.html` (candidate) in your regular browser; verify **0.76.0**. For review, do not overwrite the approved installation.
2. Open Armory, choose Rook's default Sword branch, tier one, default uniform and no equipped items. Inspect four camera angles, zoom, attack playback, and movement during combat. Compare with Performance or a visibly different custom loadout; those fall back by design. Check the original colors, face, hands, weapon and pose continuity and device frame rate. Verify all other recruits and saves still behave normally.
3. The review archive includes the two original `.glb` files; import them as Character assets in Studio 1.37.0's private 3D Assets workbench, record CIN rights/provenance, inspect clips, and approve only if satisfied. Their exact stored bytes may then be downloaded as verified handoffs. The qualification did those steps only in a disposable synthetic project; no real Studio project was changed.
4. Developers can run `node build-rook-model.js <optional-glb-output-directory>` to rebake the original models and `node build.js` to regenerate both HTML editions. `node --test *.test.js` runs gameplay and visual-runtime assertions. No model creator or external download is required.

## Asset identity and size

- Tactical GLB: 330,024 bytes; SHA-256 `a5f9180178659824597fed609380f19b85053709d97837a1f99ac9c485fd00e0`.
- Close-up GLB: 903,116 bytes; SHA-256 `03c064c45936b01fe5038867407a42fcad5a5ca83495a7ba637b7f22faa526c2`.
- Both generated HTML editions are below Studio 1.37.0's 2 MiB document-probe bound. The model byte and hash receipts, exact tree inventory, paired Studio test, rendering and qualification evidence accompany the candidate. Runtime does not install or modify Studio assets; the reviewed LODs are release-pinned in game source.

## Visual assurance and limitations

Native game Canvas renders were captured at four angles, tactical board, moving route and Armory attack. Native CPU draw counters confirm the actual baked runtime was used in both LODs. A local Chromium executable was unavailable, so this is native raster evidence using the same Canvas implementation interface rather than an interactive browser/device test. Actual browser responsiveness, broader skin deformation, art fidelity, hardware frame rate, and eventual full-roster modernization still need human playtest. Independent Studio browser/GPU preview remains unverified. The pilot is a production-pipeline change and an incremental visual improvement, not an AAA-level full graphics overhaul.
