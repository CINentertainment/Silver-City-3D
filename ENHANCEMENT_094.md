# Enhancement 094 — Facial Realism and Cinematic Character Graphics

**Silver City 3D 0.84.0 review candidate. Paired with exact approved CIN Studios 1.43.0 (093, `8790aef806b9bf589a99fb1770b74d35e3dafb55`). Generation 93 remains the approved release until explicit owner authorization.**

## Review in Armory

1. Export an important save, then open the candidate desktop HTML separately. The hosted browser candidate is included in the review ZIP.
2. Select an eligible original recruit. For the largest texture and mesh detail, choose Load hosted pack or select the existing exact `detail-roster-088.json` from the game review package.
3. Select **Portrait** for a larger head-and-shoulders framing. **Blink** performs a short eyelid closure and reopening; **Cinematic** plays a finite 4.2-second sequence with two blinks, subtle binocular gaze, head/chest movement and the authored focus/resolve expression layers.
4. Focus and Resolve in portrait use the facial-only expression layers. Full figure, Armor, Walk, Ready, Brace and weapon/spirit previews retain their previous behavior. Rotate as usual. Reduced-motion mode shows a static pose; the existing renderer selection and fallback behavior remain.
5. Compare the included actual native game render comparison and inspect each original character in a physical browser/device before production acceptance.

## Rendering implementation

- The original 22-joint rigs, nine identities, 18 standard meshes and nine optional 512px close-up models remain byte-identical to 092, with all previously approved uniforms and textures. Runtime-only eyelid ribbons, eye-white, iris, pupil and catchlight deformation is localized to each original eye socket; no model or animation file was replaced.
- Phase-driven, bounded eye blink envelopes compress the existing eyelid/eye geometry toward the crease and retract the inner visible eye surfaces. Additive quaternion gaze and head/chest motion reuse the original skeletal transform path. Existing authored focus and resolve clips blend facial joints only; base root, legs, arms and weapon transforms are retained. This is an original deterministic rig performance, not facial motion capture, a full morph-target authoring system or photorealistic face scanning.
- Portrait framing includes a material-correct skin and hair lighting response, subtle landmark-relative dermal tones that multiply the original complexion, and a cropped raster target bounded to the visible viewport. Texture maps and CPU/GPU packet format are unchanged. Cinematic shading and geometry are isolated from tactical field rendering; unsupported character variants retain the procedural preview.
- No permanent timers, no networking dependency, no new asset download, no save or gameplay changes. Existing detail pack hash, canonical game source data, engine and gameplay mechanics untouched. Standard web remains fully playable without the optional pack.
- Desktop candidate remains within 4 MiB; hosted web candidate remains below the existing game-only 3 MiB minus 4 KiB source limit. Studio 093 still contains its pinned approved 0.83.0 integrated fallback until deliberately refreshed by the approved release workflow; the 0.84.0 rehearsal uses the sibling candidate source.

## Qualification and limitations

See exact test logs, publication receipt for the approved parent, manifest, native renderer evidence and qualification summary in the review ZIP. No new physical browser/hardware render or FPS measurement is claimed. The native Canvas and Mesa software render tests are separate from live browser acceptance. Original stylized character mesh geometry remains; portrait detail and natural facial micro-motion improve the current art but do not make it photorealistic. No 094 GitHub upload or production deployment is performed by preparing this candidate.

Suggested 095 follow-up: integrate exact approved 0.84.0 into CIN Studios and extend its animation review tools with portrait/cinematic shot review controls. Preserve the owner approval and private/public repository boundaries.

### Recorded results

- 535 game JavaScript, 372 Studio Python, 172 Studio JavaScript tests passed (1,079 total). Studio regression runs against exact 093 source, with only the expected candidate game version changed in a disposable test fixture.
- 37 loopback hosted readiness probes, zero blockers; integrated document 2,107,524 bytes, exact approved detail pack 2,837,590 bytes, exact scripts and CSP.
- Native Canvas renders: Performance and Enhanced field pixel-identical to 092 at four sampled motion phases in both editions; all nine original close-up identities rendered with the detail pack; six distinct blink frames and eight distinct cinematic frames. Reduced-motion schedules no animation; standard roster fallback rendered. Actual open/closed frame 512px GPU packets compiled, linked and rendered using exact GLES3 shaders on Mesa llvmpipe, not browser hardware.
- 3,961,899-byte desktop HTML and 2,107,237-byte web source. Deterministic rebuild reproduced both exact SHA-256 values.
- Known remaining visual gap: the original stylized sculpt, especially hair silhouettes and beard/polygon edges, remains visible at high portrait zoom. More individualized facial sculpting and realistic hair/skin asset authoring are future art passes.
