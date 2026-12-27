# Enhancement 106 — Resilient Optional Graphics Loading

**Candidate:** Silver City 3D 0.90.0  
**Approved game baseline:** 104, commit 1ee018b4bed4d20a01162057a2344697f2dc0bc4, tree c026f4b7d508322a1cf94ed91243918db870874d.  
**Paired Studio:** approved 105, version 1.49.0, commit 0f861729b77656f95677da674f11adaa16c0709d.  
**Approved channel:** generation 105. This is a review-only candidate.

## Scope

Optional Armory detail loading must not strand a player on an unreliable network or local file. A single 45-second browser timer covers HTTP headers, streamed chunks, local file reads and SHA-256 verification. A canceled, superseded or timed-out operation resolves promptly without waiting for a stalled read or cancellation promise. Fetch uses an AbortController when available, and reader cancellation is best effort. Epoch checks prevent late completion from activating stale data. Browser timer throttling can delay delivery in background tabs.

While loading, the status is exposed as a live region and duplicate hosted requests are disabled; Cancel loading aborts the pending replacement without discarding a previously verified detail roster. Use standard roster still explicitly removes the optional pack. Local file selection can supersede an in-progress request. Failure and retry leave the standard roster available. The packet remains optional, fixed-origin, bounded and SHA-256 checked; no initial auto-download, new asset, saved preference, cloud protocol or gameplay change.

## Integrity

- Desktop HTML: 3,991,237 bytes; SHA-256 56607e8384cd4027138e0256d5c3386984797eb2f30e1354d18757b4efb2f2f7.
- Web HTML: 2,136,647 bytes; SHA-256 32d18f14bb8d690ecdce591c3454d08a5ba92145b08019bcbefc135a23630603.
- Original 088 detail pack: 2,837,590 bytes; SHA-256 4018c453ce7acec4a53ec4e08ea0fa2db5e9dab4568c12374fefcf8d2af15799.
- All previous animation, meshes, textures, lighting, gameplay engine, save format, guest safety and 104 navigation preserved. Both HTML editions are rebuilt deterministically from the reviewed source.

## Qualification

The 22 focused existing/new tests cover exact original models, invalid packs, bounded stream, 45-second deadline on headers/file/digest, explicit cancellation of stalled streams, late completions, retry, UI state and no checkpoint writes. Actual isolated hosted-mode delivery, CSP, compressed page transport, hash-verified packet decoding and nine 512px detail models passed; 37 local readiness probes had zero blockers. Studio 105 correctly distinguishes the candidate mounted game from its exact bundled 104 pin. Managed candidate-pair smoke passed. Full regression counts and original logs accompany the review.

Physical-browser rendering, actual throttled networking/input devices, assistive technology and live DigitalOcean hosting were not qualified in this environment. No public candidate branch, channel advancement, main changes, deployment or public launch flag change performed. Separate explicit public-source approval is required. Given the imminent release, prioritize hosted qualification before additional feature changes.
