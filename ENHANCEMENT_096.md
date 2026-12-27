# Enhancement 096 — Individualized Portrait Sculpture and Directional Hair

**Silver City 3D 0.85.0 review candidate. Paired with approved Studio 1.44.0 (095). Generation 95 is the approved pair.**

## Playtest
Open the candidate desktop HTML separately after exporting any important save. In Armory select an eligible original recruit, then Portrait. For the largest underlying detail load the existing exact 088 high-detail roster (or Load hosted pack on a compatible host). Compare the nine portraits, rotate, Blink, Cinematic, Focus and Resolve. Standard versions also use the new bounded portrait mesh. Unsupported/custom variants and ordinary full-figure/field meshes retain prior behavior.

## Actual implementation
- Nine identity-specific bind-space shape profiles modify jaw, cheek, chin, nose and mouth on the original weighted skin geometry. Lip contours are enlarged subtly, surface normals transformed numerically across the smooth deformation. Skin tint remains tied to original complexion; the beard characters use a localized stubble shading gradient instead of intersecting beard polygons.
- Original hair cap, lock and beard geometry is replaced **in portraits only** with a deterministic continuous sculpted scalp surface, directional ridges and color, individualized hairline/sweep/crop/crest, tapered long tress meshes and interwoven braid geometry. Hair is head-weighted on the original rig; it is not strand-by-strand hair simulation. Small original weighted brow surfaces remain. No external assets.
- Generated portrait geometry is derived lazily from verified source model objects with a WeakMap cache, a maximum 43,000 triangles and 39,000 vertices per derived model, lower groom subdivisions for tactical-source portraits. Existing detail cache remains limited to two source models. No new texture bank, network request, asset file, save field, game mechanic, or change to original standard or 512px packets. Game field rendering and normal armory rendering still use source meshes.
- These are original stylized game character sculptures. The updated hair is a more continuous geometric groom rather than individually simulated strands; portrait eye and lip resolution, familiar stylized uniforms, body proportions, skin and hair realism still need future production polish. No photorealism, motion capture, or physical browser FPS claim.

## Qualification
See review package for exact previous publication, source manifest, full regression results, actual native Canvas and software GLES3 rendering, before/after comparisons and deterministic rebuild. Studio 095 source preserved; compatibility exercised with the sibling candidate game and a disposable expected-version test fixture. The approved Studio fallback remains 0.84.0 until a later Studio enhancement stages the newly approved game.

### Recorded qualification

- 538 game Node + 376 Studio Python + 172 Studio Node = 1,086 passing tests. Three new sculpture tests cover standard, browser, and 512px detail meshes; exact bind-space source hashes, generated geometry limits and rig sharing.
- Actual native Canvas field pixels are identical to 094 across four sampled motion phases in both desktop and web (Performance and Enhanced). Nine detail portraits rendered; six distinct blink and eight distinct cinematic frames. Reduced motion schedules no animation.
- Exact open/closed portrait GPU packets (20,987 and 20,994 visible triangles) rendered using the existing GLES3 shaders on Mesa llvmpipe. This is software verification, not a physical browser or hardware FPS benchmark.
- Exact candidate desktop 3,970,928 bytes, web 2,116,266 bytes, actual HTTP integrated 2,116,553 bytes; 37 readiness probes, zero blockers. Optional 2,837,590-byte detail pack is unchanged.

No 096 GitHub upload, main-branch update, or production deployment has been performed. Explicit approval and public-source authorization required before publishing to Silver-City-3D. Proposed 097: exact approved 096 integration into CIN Studios, and private character portrait/art comparison review.
