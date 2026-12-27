# Enhancement 087 — WebGL2 Rendering Foundation

**Silver City 3D 0.80.0 · original CIN graphics · review candidate**

## What changed

Introduces an opt-in WebGL2 depth-raster backend for the existing original textured character and environment mesh sprites, with unchanged camera projection, animation, material shading, floor picking, gameplay, saves, and world composition. The Enhanced renderer remains the proven CPU default; select **WebGL2 (experimental)** under 3D graphics in battle or Preview renderer in the Armory. The preference is persistent, stored separately from game progress. Performance mode remains unchanged (armory previews retain Enhanced fidelity).

- Exact original character and static mesh data, texture maps and lighting values are preserved. Geometry skinning, projection, approximate material lighting, procedural surfaces, world composition and tactical UI remain CPU/Canvas2D.
- WebGL2 uses a packed vertex buffer, depth test, interpolated vertex colors, shared original UVs, material atlas and explicit wrapped nearest/bilinear sampling matching the existing mesh renderer. Larger model-space depth wins, including order-independent overlapping triangles; equal-depth later triangles may overwrite. Textured sprites and any untextured emissive triangles in those meshes use the same depth buffer.
- Existing 2D sprite caches remain bounded; GPU and software cache keys are separated. One reusable context, two bounded atlas textures, maximum 60,000 triangles/mesh, 2,048px per edge, 1.8 million sprite pixels. Unsupported or larger meshes, procedural grain, missing WebGL2, shader errors, draw errors and context loss safely fall back to the previous software path. No new network or runtime dependencies.
- The GPU path is deliberately not a scene-wide redesign or a new character model release. The next step can extend geometry processing/lighting to the GPU and improve original art after browser hardware acceptance and document-budget redesign.

## Verification

- 509 game tests including WebGL2 contract, failure fallback, generated edition, and persistent Armory/battle option checks.
- Studio 1.40.0: all 359 Python and 172 Node tests; the launch readiness version expectation was adapted in a disposable test copy only. Actual integrated local HTTP response passed all 36 readiness probes and zero blockers, exact script content/CSP hashes; 2,082,979 bytes of the 2 MiB document limit.
- Exact GLSL ES 3 shaders compiled, linked, depth-tested and textured via Mesa EGL/OpenGL ES 3.2 llvmpipe (software driver). An independent depth-order fixture verified the higher input Z wins despite later lower-Z geometry. Desktop and web actual game triangle/UV/atlas packets were captured and 14 sprites per edition rendered. The native outputs were composited into the actual scene using the same sprite-copy contract after independently comparing every geometry buffer and atlas byte. This is not an actual browser render or a hardware benchmark.
- Native vs exact CPU reference images: mean absolute RGB-channel deltas below 0.004 on a 0–255 scale, fewer than 0.003% of pixels with channel differences greater than 16. In the no-WebGL Canvas harness, fallback output was pixel-identical to Enhanced. All four native/CPU composites were checked.
- Actual Chromium could not launch: executable absent. Hardware browser compatibility and frame pacing are not verified. No claims of improved FPS or full GPU scene rendering. The opt-in mode can be reviewed on an actual WebGL2-capable browser; see acceptance checklist.
- Both standalone documents fit constraints: desktop 3,937,354 bytes, browser 2,082,692 bytes. Browser budget is close to exhausted. Deterministic generated HTML verified.

## Release status

Approved channel generation 86: CIN Studios 1.40.0, Silver City 3D 0.79.0, exact reviewed source trees published on enhancement branches. 087 is an unpublished local game candidate requiring owner approval and explicit publishing authorization. Its parent is the published 086 game commit `89a8af408ff1a2118509d8a4c6414313635272f9`. Public game repository publication requires explicit authorization. No main branch or hosting changes, no installation on the owner's machine. Candidate branch: `enhance/087-webgl2-foundation-20261226`.

## Owner acceptance

Export a save backup first. Open review HTML separately in a browser with WebGL2. Open Armory, select WebGL2 (experimental), compare Rook at Full Figure, Armor and Portrait. Preview Walk and attack. Enter a battle and toggle Enhanced, WebGL2 (experimental) and Performance; verify motion, highlights and camera control. Verify progress and save restoration. Try a browser with graphics acceleration disabled; software fallback should preserve appearance. Test actual frame pacing before treating the backend as a default; no guaranteed speedup is claimed.
