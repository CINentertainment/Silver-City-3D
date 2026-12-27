# Enhancement 100 — Surface Realism and Material Response

**Silver City 3D 0.87.0 review candidate. Approved pair generation 99 remains active: Studio 1.46.0 (099), game 0.86.0 (098).**

## What changes

- Nine existing original weighted looks receive original UV-space material relief for woven fabric (broad garment folds, twill and thread), leather (pebble and shallow creases), and metal (directional brushing, fine abrasion, roughness variation).
- Three bounded derived texture banks at 128/256/512 px preserve the source bank and all skin, hair and metallic-mask bytes. Periodic waves keep the pattern attached to the geometry during motion and rotation. Existing normal detail is combined with the new periodic height derivatives; roughness changes by material. This is procedural artistic surface variation, not photographed fabric, physically simulated cloth, or full per-fragment PBR.
- The existing CPU and optional GPU rasterizer share the derived color atlas and vertex-shaded mapped surface. The lighting path now distinguishes woven sheen, leather grazing reflection, and alloy strip reflection and correctly identifies the original roster skin/hair slots in Enhanced field rendering.
- The established dedicated Portrait, Performance fallback, protected emissive inks, unsupported/custom characters, original source packets, anatomy, skeleton, mesh topology, weapon sockets, saves and game rules remain intact. No new download; the exact optional 088 detail pack remains 2,837,590 bytes.
- Derived banks are cached by original bank identity, and garment-specific primitive caches are isolated from the prior portrait model. Added maximum 9,175,040 bytes for a derived 512px bank when the optional pack is active, plus the edition's standard derived bank (573,440 or 2,293,760 bytes), transient generation buffers, and per-vertex material cache. Real-device frame-rate/memory measurement is still required.

## Playtest

Export an important save, open the candidate separately, enter Armory → Full figure, rotate and zoom on the fabric torso, forearm steel, gloves and boots. Review all nine looks with and without the exact optional 088 detail pack. Play Walk/Ready/Brace and compare Enhanced field rendering and Performance. Verify that no texture slides on motion, the character colors remain recognizable, and the portrait and mechanics remain the same. Review the matching before/after native renders at the same viewpoint.

## Release control

No Enhancement 100 public source upload, approved-pair advancement, main change or production hosting deployment. The approved 099 private source and generation 99 stay preserved. Explicit owner approval and authorization are needed to publish this exact review source. Proposed Enhancement 101: Studio integration of approved 100 and launch-safe visual acceptance controls. The restricted live navigation was accepted by the owner; no independent authenticated browser visual check is claimed here.

## Recorded review evidence

- Existing game regression 541/541 plus three new surface tests; approved Studio 387 Python and 175 JavaScript tests passed (1,106 combined). Studio's launch-readiness test used a disposable version-only expectation for the sibling candidate; approved Studio source remains byte-identical.
- Native Canvas comparisons verified all nine high-detail looks changed as intended. Both editions' sampled Performance fields and dedicated Portrait were pixel-identical to 098. Walk, Ready and Brace produced distinct animation frames; no-pack fallback and reduced motion passed.
- Native software GLES3 verified two moving full-figure packets, 20,946 and 20,915 visible triangles, through the existing shader, shared 512px atlas and depth raster. This is not a physical-browser or hardware FPS benchmark.
- Deterministic output: standalone 3,979,787 bytes; browser document 2,125,125 bytes; local integrated HTTP page 2,125,412 bytes with exact CSP/script integrity, 37 readiness probes and zero blockers.
