# Enhancement 098 — Full-body Anatomy and Fitted Armor

**Silver City 3D 0.86.0 review candidate. Paired with approved Studio 1.45.0 (097); generation 97 remains active.**

## Playtest

Export an important save, then open the candidate separately. Select Armory → Full figure. Inspect the nine original roster looks, including Rook Field Coat, with and without the existing optional exact 088 detail pack. Rotate and preview Walk, Ready and Brace, then compare a field encounter in Enhanced and Performance modes. Dedicated Portrait uses the unchanged 096 sculpture. The full-figure Armory now also uses the existing bounded 096 sculpt/groom so the head and body look consistent. Gear, customized variants, enemies and civil characters retain prior fallback behavior.

## Actual implementation

- Nine identity-specific shape profiles refine ribcage, waist/hip, shoulder-pad crown, upper arms, forearms, thighs and calves on the original weighted bind-space geometry. Limb deformation follows each actual skeleton segment; protected foot, glove and weapon-grip vertices are unchanged. Modest head scaling is blended above the neck. Surface normals are recomputed numerically; torso and armor layers are deformed together.
- Enhanced field meshes preserve the exact original topology, UVs, weights, rig and clips, and introduce no triangles or asset downloads. The full-figure Armory additionally reuses the already-bounded 096 portrait groom in its independent derived model; it remains within the existing 43,000-triangle / 39,000-vertex portrait budget. WeakMap caches key derived models by immutable source object; the optional loader retains its existing two-source-model cap.
- This is runtime artistic refinement of the existing original stylized meshes—not a new topology, photoreal scan, cloth simulation, new animation skeleton or gameplay mechanics. The unchanged source pack continues to be exactly 2,837,590 bytes. No save fields, engine rules, Performance mode, external asset, or source-pack changes.

## Qualification and deployment

The review includes source manifest, original baseline, test logs, actual native Canvas renders and native software GLES3 shader verification, and deterministic builds. Studio 097 source remains unchanged; compatibility with the sibling 098 candidate is exercised using a disposable test fixture with the expected candidate game version. The approved Studio fallback remains pinned to 0.85.0 until a subsequent Studio enhancement stages the approved game.

No 098 public GitHub upload, release-channel advance, main-branch change or production deployment has been performed. Explicit public-source authorization is required before publishing. Proposed Enhancement 099: exact approved 098 integration into CIN Studios plus private character wardrobe / material review tooling.

### Recorded technical evidence

- Exact derived geometry checks: nine looks in each supported standard LOD and the high-detail pack; source hashes, topology, UVs, weights, original 22-joint rig and seven clips, protected grip/feet/weapon, unit normals, bounded displacement and existing loader cap verified.
- Dedicated Portrait and Performance field pixel-identical to 096 in native Canvas comparisons (four sampled field phases in each edition). Enhanced field differs as intended; full-figure comparisons, walk/brace/ready animation frames, no-pack fallback and reduced motion tested.
- Native software GLES3 renders two textured full-figure walk packets using the original 512px bank: 20,946 and 20,915 visible triangles. Exact shaders compile/link/depth-test; not a physical browser or hardware FPS benchmark.
- Candidate standalone 3,975,680 bytes; browser source 2,121,018 bytes; actual HTTP integrated document 2,121,305 bytes. 37 readiness probes, zero blockers. Full game and Studio regression counts: 541 + 380 + 172 = 1,093 tests (three focused body tests included).
