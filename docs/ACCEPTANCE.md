# Release acceptance matrix

## Current status — November 28, 2026

**Not end-to-end complete. The current native VoiceOS microphone test has not yet been attempted.** Earlier successful turns and direct MCP/browser checks do not pass this current speech gate.

Shared implementation checkpoint: **`077e2ce` (pushed)**. The chosen journey is **Step Inside → simple demo profile → My Memories → New Project → connected-folder photo import → Mont-Tremblant / Le Shack → reviewed recollection → save and reopen**. Camera capture is optional, not the primary input path. See [run and rehearsal instructions](DEMO.md).

| Gate | Current evidence and remaining work |
|---|---|
| Local checks | **PASS:** integration lead verified **211 tests**, typecheck and production build. Local checks do not establish deployment or native speech. |
| Website and gallery | **PASS:** actual Chrome entered the gallery without opening Street View. Fourteen sample destinations plus an added demo memory yielded 15 cards in the checked workspace. Profile is local demo setup, not account authentication. |
| Connected-folder import | **PASS through API/MCP and browser:** one authorized local folder, explicit destination and consent, actual import/attachment receipts. Latest checked retry reused 3 duplicate sources and linked 3 photos; it did not upload 3 new files. |
| Photographic exploration | **PASS through actual MCP/browser:** Le Shack entrance, turn, forward and stop produced visible results and matching receipts; real Le Shack interior loaded. Keyboard movement and authored stop/heading save/reopen were checked. Arbitrary intermediate Google panorama positions are not promised to persist. |
| Native spoken execution | **NOT YET TESTED on the current build:** actual microphone → tool execution → browser action remains a rehearsal gate. |
| Reviewed recollection/correction | **PASS in isolated API/MCP tests:** previews do not write, confirmation persists attributed text/corrections, stale/replayed requests are handled. A fresh temporary-database restart retained the correction, recollection and Remember view. **Current browser recollection form also passed:** a real upload/review, entrance/interior, recollection confirmation and reload were recorded with mouse/keyboard. Native spoken preview/confirmation remains unverified. |
| Source inspection and responsive UI | **PASS in prior browser evidence:** linked source/credits opened; 320px/390px controls and provider attribution remained available. Original bytes/private access and source preservation passed isolated tests. |
| Camera | **OPTIONAL / PARTIAL:** real 640×480 preview and receipt previously worked; synthetic lifecycle tests passed. Physical photo capture through native speech is not established and is not required for the chosen folder-first demo. |
| AMPM club film | **READY locally:** approximately **147 seconds**, 1920×1080, generated concept film with audio. Actual player started paused, played and sought beyond 80 seconds; range delivery returned 206. Full decode/audio headroom checks passed. Subjective audio audition remains open; architecture varies across generated shots. It is separate from real exterior Street View. |
| 60-second product demonstration | **CURRENT MANUAL-CONTROL CUT READY:** `../research/everwhere/demo-current-film/everwhere-current-60s.mp4` is exactly 60s, 1080p/30fps with narration and captions, current real UI and a separately labeled Higgsfield concept. Full decode and sampled frames passed. The stronger native VoiceOS take and subjective audio audition remain open. |
| Complete rehearsal | **OPEN:** perform the full spoken folder-import, exploration and reviewed-write journey, then reload/reopen and retain an uncut proof take. A passing subset is not end-to-end completion. |
| Handoff / release | **Pushed checkpoint exists:** `077e2ce`. No deployed environment or external submission was verified. Do not infer merge/submission from local tests or a push. |

## Source and capability boundaries

Google Maps JavaScript Street View uses supported controls to hide navigation arrows. **Google and photographer attribution stays visible.** Movement between panorama positions is accepted; this is not continuous 3D reconstruction or reconstruction of a past event from a photo. Reviewed photos and recollections attach to the memory; they do not regenerate Google's imagery. Public reference imagery does not prove the user's trip or its date.

Adding photos preserves the current route and recollection bindings in the tested flow. Withdrawing evidence actually used by a route, or correcting relevant location data, can invalidate derived assets. Do not bypass that behavior. The AMPM film depicts a fictional club, not filmed evidence of the real venue interior; provenance remains available outside the picture.

## Pairing and evidence

The current MCP inventory is **24 actions**, manifest **v0.5.1**. **Current pairing expiry is not verified here; the previously published afternoon expiry must not be reused.** Check actual pairing status and authoritative configuration. File/environment precedence and recovery are documented in [DEMO.md](DEMO.md).

Evidence: [final local checks](FINAL-DEMO-CHECK.md). Additional prepared-Mac artifacts live outside this repository under `../research/everwhere/`: `RECOLLECTION-READINESS.md`, `integration-qa/summary.json`, and `gallery-qa/summary.json`. Historical evidence does not establish current native speech or deployment.
