# Enhancement 084 — Graphics Modernization Phase VI: Advanced character integration

**Silver City 3D 0.78.0 review candidate · paired with published CIN Studios 1.39.0.** The approved game remains 0.77.0 until the owner approves 084 and the paired release channel advances.

## Actual game changes

- All eighteen reviewed Enhancement 083 GLBs (nine tactical/close-up pairs) enter the desktop offline game in compact, quantized form. Eight character identities: Rook (Sword), Iven (Lance), Nera (Gun), Tarn (Hammer), Vey (Gun), Cairn (Hammer), Lumen (Gun), Sable (Sword). Vey and Sable require their indicated **alternate** branches. The ninth pair is Rook Field Coat & Crop (Sword).
- The Armory supports preview and free unlock/equip/save/reset of Rook's field look using the existing cosmetic catalog, with Rook-only validation and no changes to stats, mission rewards, progression, save keys, or save structure. Other branches/tiers/gear/cosmetics use the established procedural fallback. This remains a single tailored look, not a freeform character editor.
- Each model has 22 skeletal joints and seven real clips: walk, branch attack, idle, ready, brace, focus, resolve. The two new facial previews are accessible in Armory. Selected active allies and bracing use a focus overlay; attacks use a resolve overlay while retaining the body/weapon matrices. The preview supports reduced-motion still poses. Unsupported appearances/enemies/civilians/bosses and Performance mode retain the previous procedural renderer.
- Refined warm key and cool fill, restrained skin highlights vs metal, added soft contact shadows and bilinear base-color sampling for static desktop close-ups. Normal and metal/roughness response still uses the existing CPU material approximation. This is not a GPU or ray-traced renderer. No gameplay rebalance or new content missions.
- Static actor cache, lazy model loading, 22-joint hierarchy validation, bounded decompression and smaller moving raster target remain in place. The desktop uses 256px runtime material copies and full two-tier geometry; browser uses the same nine exact tactical packets, 128px runtime material copies, all seven clips and variant selection. It deliberately uses tactical geometry for browser portraits to meet the approved Studio's existing 2 MiB document bound, without modifying Studio 083. All content is offline self-contained; no runtime model downloads or external libraries. Original 2K/1K production maps remain in the full art pack.

## Reproduction

Use the verified 083 original pack. The build-time tool checks the exact production-manifest.json hash, each source GLB hash and exact embedded map bytes against files in the original map folder.

    python build-character-roster.py /path/to/models /path/to/texture-maps
    node build.js

Python, NumPy and Pillow are build-only dependencies. The two generated data files differentiate desktop and browser budgets. Original GLBs are not edited. Geometry is quantized as in the previous runtime. The review archive includes reproduction inputs.

## Qualification and known limitations

- Game regression: 498/498. Targeted character/legacy rig tests: 18/18 (included in the game total), including all 18 inventories, all 7 clips for nine looks, facial and body-matrix separation, head clearance sample, Rook-only outfit persistence, fallback, reduced motion, browser budget and exact tactical packet parity.
- Paired Studio regression: Python 354/354 (only candidate-game version expectation adjusted in a disposable test copy); JavaScript 169/169. All 326 published Studio files remain unchanged.
- Actual local HTTP launch audit: 36 probes, zero blockers. Integrated browser page 2,004,128 bytes with exact inline-script hashes and CSP; no public deployment.
- Native game CPU renders show all nine desktop close-ups, selected focus, resolve, tactical battle and compact browser. One local benchmark: desktop cold battle 1,135 ms vs baseline 1,055 ms; cached 17 ms both. Browser cold 955 ms/cached 91 ms in that run. These are single native Canvas render samples on this environment, not live-device frame-rate promises. Cold Armory renders remain relatively expensive. Desktop is about 3.43 MB; Studio browser about 2.00 MB. Save backups, real device playtest and owner visual acceptance remain recommended.
- Visual quality remains stylized rather than photorealistic; hairline, skin shading, beard and natural joint/garment topology still have visible limitations. Realistic full environment materials and true GPU rendering are future work. Browser's close-up detail is lower than desktop.

No actual owner save, public deployment, main branch or installed workstation changed. Publish only after approval.
