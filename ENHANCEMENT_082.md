# Enhancement 082 — Graphics Modernization Phase V: Original textured roster

**Silver City 3D 0.77.0 review candidate · paired with published CIN Studios 1.38.0.** Publish only after owner approval. Gameplay engine, save key/schema, campaign content, cloud service, audio and server logic are unchanged. Export a save backup before trying a candidate.

## What changed

The four original starter characters now have the rigged, textured models from Enhancement 081 in the actual tactical scene and Armory. Runtime copies preserve all original triangles, vertex inventory, skin weights (float conversion only), rig hierarchy, and animation outputs; the offline compact format quantizes positions (≤0.451 mm component error), normals (octahedral ≤3°), and UVs (≤0.001954). The original GLBs remain intact and are packaged independently; this is not a claim of exact GLB byte rendering.

| Character | Default weapon | Tactical triangles | Close-up triangles |
| --- | --- | ---: | ---: |
| Rook | Sword | 9,248 | 28,240 |
| Iven | Lance | 8,680 | 26,080 |
| Nera | Gun | 9,652 | 28,104 |
| Tarn | Hammer | 7,484 | 23,484 |

Character models use automatic distance-dependent LOD (close-up at projected size ≥150 or in Armory, tactical otherwise in Enhanced mode). The mode retains the prior procedural renderer for Performance, unavailable/malformed data, nonstarter characters, enemies, civilians, boss variants, alternate branches, changed spirits, higher tiers, gear, custom appearance and cosmetics, so no customization is silently erased. Static actors use the existing bounded raster cache; active rigged animation reduces raster supersampling, retains mesh detail and returns to full static detail when the pose settles. Models are decoded lazily by character and LOD; the shared texture bank is decoded once. The standalone and web editions contain all assets and require no downloads.

Five actual skin animation clips per character: walk cycle, branch-specific attack, idle breathing, ready turn, brace. Existing battle movement, attacks and deflections drive clips. For eligible default variants the Armory shows walk, idle, ready and brace preview buttons in addition to existing weapon/spirit actions; reduced-motion preference renders a still pose instead of automatically animating. These animations are presentation only.

The original source textures (1024px base-color, 512px normal and metallic-roughness) remain in the approved Studio production pack. Gameplay uses a shared 256×256 runtime copy of each original tile, with UV base-color sampling per pixel, tangent-space normal response and metallic/roughness response at vertices, interpolated through the depth-buffered CPU rasterizer. Lighting is approximate, not a full GPU/PBR renderer. This is stylized human-form art, not photorealism; facial expression and hairstyle/clothing topology still need further artist refinement.

## Rebuild

Use the verified Enhancement 081 source GLBs and original texture-map folder from the review archive. The build-time tool requires Python, NumPy and Pillow; no new game runtime dependencies. Run:
```
python build-character-roster.py /path/to/models /path/to/texture-maps
node build.js
```
The builder checks each original GLB SHA-256 against independent locked 081 values and confirms embedded map bytes. Quantized geometry and textures are zlib-compressed, safely printable base85-encoded, bounded and checked at decode using Adler-32 and CRC32. Both HTML editions fit the existing Studio 2 MiB document audit. The old 080 pilot source and assets remain for historical qualification, but no longer ship in the standalone inline payload.

## Qualification and limitations

See the review ZIP's evidence for actual paired test outcomes, geometry error measurements, native game CPU captures, and final HTTP readiness. All 8 meshes are rendered through actual scene entry points; the four starter identities and five animation clips are exercised. Source geometry comparison independently verifies original indices, animation keys/outputs, skin weights and tolerances. Mixed or invalid data cannot mutate a save; malformed individual packets fall back instead of blocking other characters. Existing campaign rules remain unchanged.

Visual comparison shows matched camera views from the previous approved 080 scene and actual candidate 082 scene. This is real software-canvas output, not concept art, not a browser/GPU screenshot. The user-device/browser frame rate, Windows install and long-duration browser performance remain unverified. Large first loads are more expensive than cached views; Performance remains available. Owner should playtest on the intended device before approving wider release.

**Proposed next enhancement 083 (Studio):** production art review and material/animation quality gates for more natural facial expressions, hair silhouettes, clothing and additional character variants; retain the game candidate until user approval. Continue graphics modernization in the next game enhancement with improved environments, character refinement, and performance qualification.
