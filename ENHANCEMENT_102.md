# Enhancement 102 — Guest Checkpoint Protection and Recovery
**Silver City 3D 0.88.0 · review candidate · approved pair generation 101 remains authoritative**

## Review decision

With Early Access approaching, prioritize guest persistence reliability before the next graphics expansion. This candidate does not change the 100 surface materials, original body/portrait geometry, animation, rules, missions, account save protocol, local save key, or external detail pack.

## What changes

- A new or successfully loaded guest checkpoint shows a truthful local status. An unreadable or structurally unplayable core is preserved verbatim; play may continue in memory but autosaves cannot replace it.
- Reads and writes that fail show a persistent actionable warning in the command room, other hub views, active battle and results. No false success is shown by the hosted guest cloud panel.
- Before ordinary guest checkpoint writes, compare the exact previously observed value with the current value. A changed or removed checkpoint pauses automatic saving in that session; export the campaign and reopen. This is best-effort detection, not an atomic cross-tab lock.
- A known failed write may retry when storage becomes available and the observed value still matches. If initial storage read failed, reload is required to avoid overwriting a previously unseen checkpoint.
- Export the current campaign from the warning and download the original unreadable raw checkpoint separately. Raw data is a recovery artifact, not a valid version-1 backup. A validated import must be previewed and explicitly confirmed to replace an unchanged unreadable original. Cancel, rejection or a competing write preserves the original. A corrupt checkpoint's optional records are not reconstructed.
- Warning controls have readable text, keyboard focus styling, wrapping and a minimum 44px height. The version-1 campaign export intentionally does not include an active battle; battle autosave format is unchanged.
- Compatible account cloud checkpoint envelopes, legacy migration and existing optional-record repair behavior remain separate.

## Owner review

1. Export a real campaign from the approved build first, then open the standalone candidate in a disposable browser profile (or serve the included browser edition in a disposable local environment).
2. Start Episode 1, move, reload and resume. Verify normal checkpoint status. Test an existing legacy campaign backup.
3. In a disposable browser profile only, block browser storage or set a malformed test checkpoint. Verify the warning remains during play, downloading a campaign or raw checkpoint works, preview/cancel does not overwrite, and explicit valid import restores.
4. In two tabs using the same origin, save from one and then try to save from the older one. Verify the older tab pauses and can export its campaign; reopen to continue from the current checkpoint.
5. Restore settings. Check mobile wrapping, keyboard focus, screen-reader status and real-browser file download. Compare Enhanced and Performance artwork to 100.

## Acceptance boundary

The package includes the exact candidate tree manifest and automated evidence from both editions and the approved 101 Studio integration. Browser API scenarios use deterministic VM stubs executing actual compiled scripts; the local HTTP smoke uses a disposable Studio server. Physical browser/device, accessibility assistive technology and multi-tab timing acceptance remain pending. No public branch, approved-pair change, production deployment or registration/launch setting change is authorized by creating this candidate.

Production launch and hosted-readiness remain independent of approval. The user must explicitly authorize public source publication before advancing to generation 102.
