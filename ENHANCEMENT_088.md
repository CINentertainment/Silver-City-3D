# Enhancement 088 — Advanced Character Realism and Modular Detail Roster

**Silver City 3D 0.81.0 · original CIN art · review candidate**

## Scope

Nine original close-up sculpts (eight roster identities and Rook's Field Coat variant) derived from the prior approved original CIN procedural sculpture. Refined head/neck proportions, eye openings, iris size, brows, lips, shoulder armor, and hair silhouette; denser facial surface and subtler material variation in skin, hair, cloth, leather and metal. Original colors, identities, weapon roles, 22-joint skin rig and seven animation clips retained, with subtle idle motion refinements. The new close-ups are intentionally **stylized**, not photorealistic or motion-captured. This is an incremental original-art upgrade, not an entirely new character design.

Across nine close-up models, source triangles increase from 261,134 to 280,574; Rook's new close-up contains 33,506 triangles versus the prior desktop 31,346 and web tactical 11,906. Five material banks contain 512 × 512 runtime surface channels, twice the previous desktop linear texture dimensions and four times the previous browser dimensions. Original production GLBs and generated texture source maps are included in the review archive.

## Modular delivery and use

The game HTML includes only the exact pack hash, data reader and controls. All original embedded desktop and browser roster assets, environment assets and gameplay logic remain unchanged. The separate immutable `detail-roster-088.json` pack (2,837,590 bytes) is optional and contains the nine refined close-up meshes plus five individual compressed map packets. Use a WebCrypto-capable environment: SHA-256 verification must succeed before parsing; corrupt, wrong-size, or untrusted packages are rejected without changing the current valid roster. No eval/scripts/imports, gameplay data, or saved-game changes. Lazy decoding holds at most two detailed models and one map bank; low-detail battle views, unsupported gear/looks, and Performance mode keep their existing paths. Failure of any detailed model falls back to the original desktop close-up or web tactical renderer. Pack epoch and cache keys prevent stale imports or imagery after clear.

1. Open the standalone candidate HTML separately.
2. Open Armory, find High-detail roster, then select the exact `detail-roster-088.json` file. Wait for “High-detail roster active for close-ups.”
3. Choose Armor or Portrait, rotate, preview animations, compare original and enhanced artwork. **Use standard roster** clears the pack. Re-select after reloading; no asset pack is written to save storage.
4. On the existing game Node server or a suitable static host, **Load hosted pack** requests only the fixed same-origin asset URL with bounded streaming. The Node server exposes only the exact digest-verified public pack, not a general filesystem route. On the current Studio 1.40.0 integrated site the asset route is not yet present. Manual file selection works there in a secure browser; a future Studio enhancement must expose the same fixed asset route for hosted download. No external service, deployment or public hosting change has been made.

## Validation

- 516/516 game tests including the new immutable pack, tamper/size/unavailable digest and stale-operation rejection, streamed hosted download budget, GPU atlas, high-detail selection, all nine seven-clip rigs, sampled weapon/head clearance and fixed-path Node server delivery.
- 359 Studio Python tests and 172 Studio Node tests against the unchanged 1.40.0 source; only the expected game version in a disposable test copy was adapted. Actual integrated local HTTP response passed all 36 launch readiness probes with no blockers; exact scripts/CSP verified. The integrated document remains under the 2 MiB cap (2,088,902 bytes).
- Native renders: all nine new close-ups in the actual Armory, desktop/browser before-and-after at identical camera/zoom. Clearing the optional pack in the browser produced pixel-identical default output. Native GLES 3.2 Mesa llvmpipe (software driver) compiled the existing shader, rendered the real 512 atlas and 16,992 visible Rook triangles, composed its output through the existing scene; mean absolute RGB-channel difference versus CPU reference 0.0028 on a 0–255 scale. No actual WebGL browser/hardware speed or compatibility claims. Chromium executable remains unavailable in the execution environment.
- Byte-verified parent game artwork, rules, save architecture and Studio source preserved; deterministic generation and pack reconstruction evidenced.

## Release gate

Approved-pair channel generation 87 — Studio 1.40.0 and Silver City 0.80.0 — remains active. Parent game commit `6a738902e8e36a500038e27810b84fed481ea607`; proposed review branch `enhance/088-detail-roster-20261226`. Public repo upload and channel advancement require owner approval and explicit authorization of this exact reviewed 088 candidate. Neither main branch nor the installed user workstation is changed. The graphics pack is separate from the 3D game HTML and the owner must review it using the provided file.

## Limits and next step

The new sculpts retain a recognizable stylized original aesthetic. A truly photorealistic human art pipeline needs new higher-quality sculpting, hair, clothing geometry, lighting and real GPU browser acceptance. The remaining core HTML headroom is small; move additional models and maps to versioned, bounded assets rather than increasing embedded payload. Prioritize the fixed Studio asset-serving route and controlled real-device testing before enabling hosted delivery by default.
