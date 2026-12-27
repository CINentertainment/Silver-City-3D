# Enhancement 104 — Command Hub and First Deployment

**Candidate:** Silver City 3D 0.89.0
**Approved game baseline:** 102 commit `c670dfff7974ba630d40b0219fa82735e6907158`, tree `e95476a2e9802fda178c00198483eb4cc23714fd`.
**Paired Studio:** approved 103 (1.48.0), commit `89fd4e49c63d90843a9e14e75dfb28d5cad3f13c`.
**Approved channel:** generation 103 remains authoritative. 104 is only a review candidate.

## Why this update

With Early Access approaching, simplify a first-time player's route from the command room to a playable mission. The existing hub offered 27 parallel destinations; the campaign picker placed numerous locked and optional missions ahead of the selected operation. This enhancement changes presentation and navigation only. Keep the original 100 character/animation/material update, 102 guest persistence protections, the gameplay engine, mission content, cloud protocol and checkpoint formats unchanged.

## What changes

- Six everyday destinations remain directly visible: Home, Campaign, Squad, Tactical Academy, Armory and Save backup. All 21 remaining destinations stay available exactly once under four native, keyboard-operable disclosures: Missions & objectives, Equipment & training, Base & recruits, Records & replay.
- The active destination has a pressed-state indicator, and a grouped active destination is identified in its summary even when the group is collapsed. Direct links reveal the newly selected advanced group. Expanded disclosures and summary focus are preserved across UI renders; a deliberately collapsed group stays closed on a same-screen rerender. UI-only state is not persisted in the campaign.
- New guest campaigns show a clear Start Campaign action in both editions, with a short first-mission hint and optional Academy practice. Existing campaigns retain Continue/Replay behavior.
- The selected mission briefing and its original readiness/deployment controls precede a collapsible Mission selection & unlocks panel. All locked/available mission buttons, optional circuit panels, original unlock checks, difficulty choices and tactical recon remain. Start/Continue places focus on the briefing heading without auto-deploying. Normal save and suspended battle behavior is unchanged.
- Flexible grouped layout, conventional wrapping, 44px navigation button/summary minimum height, visible focus and text-based active indication; no new scripts, fonts, assets, tracking or downloads.

## Review steps

1. Preserve important progress using the existing backup feature. Open the standalone candidate in a disposable browser profile; inspect the six primary destinations and expand each group. Check 320–390px mobile, tablet, and desktop widths for legible text and no page-level horizontal overflow.
2. Check keyboard Tab/Enter/Space, native disclosure open and close, current page indicator, direct advanced links and focus after Start Campaign. Review selected mission, readiness, Deploy squad and Mission selection & unlocks. Choose a difficulty and switch unlocked missions. Do not use actual player data for destructive storage tests.
3. Play Lower Section Rescue, confirm a move, reload/resume and verify the unchanged 102 guest warning and backup recovery. Inspect the existing Enhanced/Performance graphics, including optional detail pack and Armory.
4. In the existing Studio route with a disposable trusted 104 mount, verify the game version and source fingerprint. Studio 103's exact bundled pin remains approved 102 (0.88.0); the 104 mount is correctly labeled different source and its detail pack exact. The candidate is not represented as an approved bundle.

## Qualification and boundaries

Both generated editions are deterministic and within the existing document budgets (desktop 3,989,357 bytes, browser 2,134,767 bytes). In isolated hosted-mode Studio 103 with an explicit 104 game mount, the HTTP page is 2,135,186 decoded bytes and 1,051,533 gzip wire bytes; source/script CSP, exact original 2,837,590-byte detail pack, guest cloud HTTP 503, private API denial and 37 readiness probes/zero blockers are verified. Managed candidate-pair smoke passed. The 10 navigation DOM-contract scenarios and 16 guest-save VM scenarios also ran against actual integrated HTTP scripts and exact desktop HTML. Full regression logs accompany the review.

The test harness simulates browser DOM/storage, not visual layout, real input devices, actual downloads, or screen readers. Chromium's executable is absent in this environment, so physical-browser visual/accessibility acceptance is still pending. The 103 Studio source and all 102 game assets, rules, persistence protocol and optional packet remain unchanged. No 104 public branch, channel advancement, main-branch modification, hosting deployment or production launch change was performed. Explicit public-source approval is required before publication.
