> Current UI: PR #8 (`69bb449`) is integrated with the existing experiences. Landing → demo profile → Home → New Project/photo library → My Memories → destination. The final local video is `../research/everwhere/demo-final-60s/Everwhere-Demo-60s.mp4` (60s). User submission deadline: November 28, 3:57 p.m. Toronto.

# Everwhere — current demo runbook

## Status — November 28, 2026

**The user confirmed a native VoiceOS turn worked.** The complete spoken import, walk and recollection journey remains a rehearsal gate. Stay on the prepared guest demo profile; signing in or out changes the active account and requires re-pairing VoiceOS.

PR #8 (`69bb449`) is integrated on `codex/generation-sprint`. Integration lead checks: **215 tests, typecheck and production build passed**. Real configured MCP/browser navigation, Le Shack entrance/interior, turn/forward/stop receipts, folder import/linking, source inspection and authored stop/heading reopening were verified. These are not proof of current microphone-to-action routing. Deployment and submission remain unverified. See [acceptance matrix](ACCEPTANCE.md).

## Product and scope

Everwhere connects photos and recollections to places you can revisit. The primary path is **Step Inside → simple local demo profile → Home → My Memories → New Project → import from one connected Mont-Tremblant folder → explore → remember**. New Project creates a memory inside the same paired workspace. There is no community flow.

The gallery includes fourteen sample destinations such as Mont-Tremblant, Banff, Kyoto and AMPM. The checked workspace also contained an added demo memory, making 15 visible cards. Main navigation is Home, My Memories and Shared Memories. An opened memory includes Explore, Journal, Film and Studio tools. Returning to the gallery does not automatically open a panorama.

The main route is **Village terrace → Le Shack entrance → Inside Le Shack**, with return links. Le Shack's published virtual tour supplies the real interior. W/S follow available panorama connections, A/D turn, and dragging looks around. Panorama-position transitions are accepted; this is not a continuous generated world. Supported API options hide navigation arrows; **Google and photographer attribution remain visible**.

## Run locally

Use the prepared browser profile, existing cookie and same data directory. Do not clear them or start another empty database during rehearsal.

```sh
cd "/Users/tejasskaushik/Documents/ChatGPT/Terminal Hacks Hackathon/repo"
npm run build
EVERWHERE_DATA="$PWD/.data/terminal-hacks-demo" \
EVERWHERE_IMPORT_DIR="$PWD/.data/demo-import/Mont-Tremblant" \
EVERWHERE_IMPORT_PROJECT=9d512541-45ce-4adf-8fcf-10f85ab65265 \
PORT=4173 npm start
```

These folder/project values are for the prepared Mac only. If setting up another machine, connect one explicit folder/project as described in the [README](../README.md); do not guess the path or broaden access. Open `http://127.0.0.1:4173` and begin with Step Inside. The profile is a local demo name, not Google authentication.

The restricted Maps browser key is in ignored `apps/web/.env.local`. Keep private data, keys and pairing tokens out of Git, screenshots and submissions. A different machine needs its own configured key/referrers, data, folder authorization and pairing.

## Rehearse the actual journey

1. **Start and choose.** Step Inside, enter the demo name, browse My Memories, then choose New Project. Use a distinct title such as “Back to Mont-Tremblant” and place “Mont-Tremblant pedestrian village.” Keep the resulting Capture panel visible.
2. **Import by speech.** Ask native VoiceOS: “Use the three photos in my connected Mont-Tremblant folder for this memory.” Confirm the selected files and destination once. The intended adapter path is `create_memory`/selected event → `list_local_media` → `import_local_media` with explicit event ID and `linkToMemory:true` after consent. Without linking, sources remain in the review inbox. Show actual counts; a duplicate retry is not a new upload. A response alone is not execution: verify the imported/linked result in the page.
3. **Explore by speech.** Ask “Take me to Le Shack entrance,” then a small turn, forward and stop. Verify the intended tab visibly responds and receipts match the commands. “Le Shack” alone can be ambiguous; choose the offered entrance or interior explicitly. Open Inside Le Shack, then return outside. Do not promise unrestricted paths when coverage has no connection.
4. **Inspect and remember.** Open the source evidence/credits. Ask VoiceOS to add a clearly disclosed demo recollection, for example “For this demo, remember: hot chocolate after skiing.” Review the actual proposed text, confirm it, and show the saved line in Remember. If demonstrating a correction, preview a small title correction, review old/new values, then confirm. Location/GPS corrections can intentionally invalidate derived scenes.
5. **Save and reopen.** Exit the viewer, reload, reopen the same memory and show retained photos/recollection. Authored stop and heading persistence was checked; an arbitrary intermediate Google panorama is not promised to persist. Retain an uncut proof take as well as the edited presentation.

Camera capture remains optional. A real camera preview and synthetic lifecycle tests passed previously, but physical-photo capture through native speech is unverified. It is not the primary demo input.

## What still needs proof

- Current actual microphone input must execute import/navigation and visibly update the intended page.
- Spoken recollection/correction preview and confirmation must save the intended text, followed by Remember/reload evidence. Isolated API/MCP tests passed, including persistence after app restart. A fresh browser recording also passed the current upload/review, entrance/interior, recollection confirmation and reload flow using mouse/keyboard.
- Complete native timed rehearsal remains pending. A current 60-second manual-control cut is ready below; native execution cannot be replaced by MCP injection or hidden manual actions in a sequence presented as voice-controlled.

## Films

**AMPM:** its separate Watch club walkthrough action plays a locally ready **147-second, 1080p** Higgsfield concept film with audio. Real playback and seeking beyond 80 seconds passed; no autoplay or burned-in title overlay. About this film and asset metadata preserve provenance. It depicts a fictional club and adults, not footage filmed inside AMPM. Its real exterior Street View remains a separate action. Full decode/audio headroom passed; subjective audio audition remains open.

**Final 60-second product video:** `../research/everwhere/demo-final-60s/Everwhere-Demo-60s.mp4`, also delivered to `~/Downloads/Everwhere-Demo-60s.mp4`. Exactly 60.000 seconds, 1920×1080, 30fps, H.264/AAC; ElevenLabs narration and captions. It shows the PR8 UI, actual three-photo MCP import, gallery and Le Shack, plus one 10-second AI skiing concept. Closing credits identify the edited VoiceOS notch/replies and generated ski sequence; it is not a recording of native VoiceOS speech. Browser playback, 19 seek points, ending, captions, full decode and continuous audio passed. Local transcription verified the revised narration and exact closing line; Mont-Tremblant recognition differed, so its pronunciation merits human audition. Subjective human audio audition remains open. The older `demo-current-film` and `companion-film` cuts are superseded.

The Home waveform button uses **browser dictation**. Native VoiceOS uses the Mac shortcut and the paired MCP integration. Do not describe the browser microphone button as a native VoiceOS action.

## Recovery

No available connection: turn or choose a listed destination; a blocked movement is not success. No Google coverage/network/key: show the real error, retry or return. Wrong browser tab: return to the intended scene and confirm viewer ownership. Source withdrawal/dependency invalidation must not be bypassed.

### Pairing and native actions

Inventory: **25 MCP actions**, manifest **v0.6.0**. The current token's expiry is **not verified in this runbook**. Check actual pairing status; do not assume the old recorded expiry is current.

1. If pairing needs renewal, use the prepared project's **Connect VoiceOS → Pairing settings → Replace/Create pairing token**. Keep the token private.
2. Update the configuration actually used by native MCP. With no explicit environment group, this is `~/.config/everwhere/voiceos.json`; preserve matching `api` and `project`, replace `token`, and retain file mode `600` and a private parent directory.
3. If any of `EVERWHERE_API`, `EVERWHERE_PROJECT` or `EVERWHERE_PAIRING_TOKEN` is configured in the native process, the complete environment group takes precedence over the file. Update that authoritative setup rather than only the fallback file.
4. File configuration is read on every call. Reload native VoiceOS after adapter/tool-schema changes and confirm refreshed actions if offered. A context lookup proves connectivity only; verify actual action execution and a visible browser result as well.

## Source and submission boundaries

Photos and recollections attach to a memory; they do not regenerate Google's panoramas or prove a historical scene. Public samples do not establish a personal trip/date. Preserve source credits and unknown dates. Source inspection distinguishes originals, public references and generated samples. The fictional AMPM cover is not a documented attendee.

The previously recorded rules describe a working web app, five-minute live demonstration and 4 p.m. build cutoff; numerical judging weights are unknown. The user reports organizer permission for the existing repository/advance work. Check current organizer instructions before submission. A pushed commit and localhost tests do not establish deployment, merge or submission.
