# Gallery / profile / folder-import — native Claude review

28 November 2026 · read-only review of the uncommitted working tree on `codex/generation-sprint`. No application files were edited.

- Reviewer: Claude Code, model Opus 5.5 (`claude-opus-5-5`). The folder-security pass ran as a native `ecc:security-reviewer` subagent; its model comes from that agent's definition, which I did not check.
- Files read: `apps/web/src/{main.tsx, views.tsx, memories.tsx, navigation-intent.ts, panorama.tsx, capture.tsx}`, `apps/api/{server.mjs, service.mjs, demo-library.mjs, store.mjs}`, `packages/contracts/mcp-tools.json`, `apps/web/public/destinations/catalog.json`, and `tests/navigation-intent.test.mjs`.
- Not done: I did not run the tests or the app, and I did not test VoiceOS live. Everything below comes from reading the code.

## Findings (most severe first)

### 1. Required: two memories titled "Winter in Mont-Tremblant", and voice picks the sample

- **Where:** `catalog.json:4`, `demo-library.mjs:76-104`, `service.mjs:808-812`, `server.mjs:175`.
- **Cause:** the seed adds a sample called **Winter in Mont-Tremblant**. The film creates a New Project with the same title.
  - `resolveEvent` returns the first exact title match, which is the seeded sample.
  - A partial query like "Mont-Tremblant" returns `409 EVENT_AMBIGUOUS`.
  - `import_local_media` without `eventId` falls back to `session.eventId`.
  - `destinationFor` attaches a Tremblant Street View route to both memories.
- **What goes wrong:** after any `select_event` (including the gallery hint "Take me back to Mont-Tremblant"), the imports, links and the Le Shack route all land on the sample card. The new card keeps showing "Add your first photo".
- **Fix (smallest):** remove the Tremblant entry from the seed catalog, or give it a different title. Also have VoiceOS always pass the `eventId` returned by `create_memory` to `import_local_media` and `preview_capture_link`.

### 2. Required: the browser's own anchor saves look like fresh VoiceOS navigation, so a closed viewer can reopen

- **Where:** `service.mjs:400`, `views.tsx:111,122-130,187-195`, `panorama.tsx:241`, `navigation-intent.ts:13`.
- **Cause:** `updateSession` creates a new `anchorNavigationId` for any `anchorId` input. That includes the browser's own `/session` saves from:
  - `Panorama.onNodeChange`, which fires on route and door links such as the Le Shack interior;
  - the waypoint buttons (`views.tsx:157,215,249`).

  `observeNavigation` treats every new ID as a fresh request. The old guard against our own acknowledgement was dropped: `requestedTourAnchors` is still written (`views.tsx:190-192`) but never read.
- **What goes wrong:** the user clicks the doorway, then presses Exit or Escape before the save round-trip finishes. The refreshed snapshot carries a new ID, and the effect at `views.tsx:122` calls `setSpatial` again. The viewer reopens.
- **Fix (smallest):** at the top of the navigation effect, add
  `if (requestedTourAnchors.current.delete(navigationRequest.anchorId)) { consumeNavigation(navigationRequest.id); return; }`
  Alternatively, create the ID only in `navigateAnchor` on the server. That is cleaner, but it changes how the trail waypoints enter the album.
- **Test to add:** "a browser-requested anchor acknowledgement does not open the viewer." The current tests cover only the pure function, so they cannot catch this.

### 3. Required for the film: a voice-initiated import does not attach photos to the memory, and the import tray never shows it

- **Where:** `server.mjs:169-202`, `capture.tsx:257-350`, `service.mjs:525-541`.
- **Cause:**
  - `importLocalFiles` validates `eventId`, echoes it back, and stores nothing linking it to the files. The files become pending inbox observations.
  - `LocalFolderPanel` shows thumbnails, checkmarks and the "Add N photos" button only from the response to its own request (local `result`). A voice import never updates it.
  - The inbox's default target is `candidates[0]`. The selected memory adds only +0.25, so a filename word match against the sample outranks it.
  - Through voice, linking takes one `preview_capture_link` plus one `confirm_change` per photo. These must run strictly one after another, because every commit bumps the revision. Previewing all three and then confirming fails from the second photo with `REVISION_CONFLICT`. The tool description also asks for user confirmation on each photo, which does not fit the 15–24 s beat.
- **What goes wrong:** "Use three photos from my Mont-Tremblant folder for this memory" uploads the files, but the memory card stays empty until about six more voice calls succeed. The tray animation described in the plan never plays.
- **Fix (smallest):**
  1. Have VoiceOS ask one batch question, then run the per-photo preview/confirm calls in sequence against the returned `eventId`.
  2. Derive the panel's import state from the inbox and the snapshot, not from the local request result.

  A server-side batch link is cleaner but is new code.
- **Also:**
  - The folder import's `startCapture` call does not pass `keepLocation` (`server.mjs:178`), so GPS is stripped. That conflicts with the plan's "use … GPS".
  - The browser import is a single request, so its thumbnails arrive all at once rather than one by one.

### 4. Required: loose place patterns attach an auto-approved Google route for the wrong place

- **Where:** `demo-library.mjs:18-26,65-66`, `server.mjs:316`.
- **Cause:**
  - `/gion/` also matches "region", "legion" and "religion".
  - `/am\/?pm/` also matches "campmeeting" and "lampmaker".
  - `/emerald lake/` matches every Emerald Lake.
  - `ensureMemoryTour` runs on every snapshot. Once the memory has a linked image, it creates a world with `approved: true` and no review.
- **What goes wrong:** a user memory placed in "Niagara Region" gets an "Explore the place" badge and opens Hanamikoji Street in Kyoto. This is the same class of failure as the plan's rule "must not silently load Tremblant".
- **Fix (smallest):** add word boundaries (`/\bgion\b/`, `/\bam ?\/? ?pm\b/`), or limit auto-routing for user memories to the Tremblant match.

### 5. Setup risk before recording: the folder authorization, the seed and VoiceOS pairing are all tied to one browser's project

- **Where:** `server.mjs:118-125,287-296`, `store.mjs:52`.
- **Cause:**
  - The folder is allowed only for `EVERWHERE_IMPORT_PROJECT`.
  - `/v1/bootstrap` seeds a new "My Memories" project only for a new cookie. Existing browsers will never get the Japan or AMPM cards.
  - Getting a fresh identity creates a new project ID, which silently disconnects the folder (`403 LOCAL_LIBRARY_NOT_CONNECTED`).
  - VoiceOS pairing is per project and expires after 2 hours.
- **Order to follow:**
  1. Open the recording browser with a fresh profile.
  2. Read the project ID.
  3. Set `EVERWHERE_IMPORT_PROJECT` and restart the server.
  4. Pair VoiceOS less than 2 hours before recording.
- **Also:** the Projects dialog's create form (`main.tsx:611`) still makes a separate backend project, with no folder and no pairing. Keep it out of the take.

## Checked and working as required

- **Restored anchor stays closed:** a restored anchor never auto-opens. The first snapshot after load or a project switch only sets the baseline (`navigation-intent.ts:13`, `main.tsx:355,434-439`). Step Inside, then profile, then gallery shows the gallery, because `openedEvent` starts as `null`.
- **Voice navigation from other views:** a fresh VoiceOS `navigate_anchor` from another view opens the viewer. The server sets `view: 'explore'` (`service.mjs:133`), the App keeps the request until Explore mounts and consumes it, and clicking the Explore tab clears any pending request (`main.tsx:512`).
- **Selecting a memory does not open its viewer:** `createEvent` and an `eventId` change both clear `anchorNavigationId` (`service.mjs:279,401-402`). Neither New Project nor a gallery click turns into a voice-style open.
- **New Project stays in the same project:** it creates a memory in the same paired project and explicitly selects it (`main.tsx:656-660`, `server.mjs:647-651`).
- **Folder import guards:** input must be IDs only, under a key allowlist, with consent required (`server.mjs:171-174`). Access is limited to the configured project (`server.mjs:123`). Decoder and path errors are scrubbed (`server.mjs:186-188`). Duplicates are detected by hash, and imports reuse the manual-upload pipeline (`server.mjs:134-167`).
- **AMPM card:** the imagined AMPM cover is labelled "Imagined sample" in the gallery (`memories.tsx:67`). The detail hero shows an "Imagined demo" badge.

## Lower-risk notes

- Voice `select_event` while a memory's detail view is open drops back to the gallery instead of showing the other memory (`views.tsx:118-119`).
- A VoiceOS navigation that arrives while the profile form is showing is held, and opens after Continue. That counts as a fresh command, which seems acceptable.
- First bootstrap ingests 14 images one after another inside the request, so the first load is slow.

## Folder-security subagent

The `ecc:security-reviewer` subagent found no path-traversal, symlink or cross-project escape. Inputs are 64-character hex IDs checked against a fresh scan, and the scan skips hidden files, directories, symlinks, special files and files over 48 MB. Files are opened with `O_NOFOLLOW`, with device, inode, size and modification time compared before and after the read. Content is sniffed rather than trusted by extension. Its report was cut off before its answer on test coverage, so that answer is not included.

I checked each item it raised against the code before keeping it:

- **Required (same as finding 3):** the import never binds to its memory. The `eventId` is only checked and echoed back (`server.mjs:175-176,200`). If someone switches the selected memory between import and review, the photos follow the new selection unless every later call passes the `eventId` again. Binding the memory inside the same `update` would also close the gap where the check and the write are not atomic (`server.mjs:175-178`).
- **Optional:** `preview_capture_link` builds its preview against the latest revision (`server.mjs:703,707`), so a voice turn can never get a revision conflict at preview time. The confirm step still checks the revision, so the risk is low.
- **FYI, by design:** voice `import_local_media` forces consent (`server.mjs:646`). Anyone holding a pairing token can copy up to 12 files from the folder into the review inbox, but nothing is committed until a review.
- **Optional:**
  - Every import creates a new capture session that is never pruned (`server.mjs:178`), so the per-session duplicate check is unused and duplicates are caught by hash alone.
  - A hardlink to a file outside the folder passes the checks (`local-library.mjs:60`), but only someone who can already write to the folder can plant one.
  - A file swapped for a FIFO between the scan and the read can block a worker thread (`local-library.mjs:60`).
  - A folder with more than 2,000 entries, counting non-media files, is rejected (`local-library.mjs:41`).
- **Dropped:** the "duplicate stuck as pending" case cannot happen. Discarding or revoking a capture also marks its media revoked (`service.mjs:573-575`), and confirming a link clears `pending` (`service.mjs:470-473`).

## Re-review after fixes

Checked against the working tree: `server.mjs`, `service.mjs`, `tests/local-library.test.mjs`, `views.tsx` and `navigation-intent.ts`. I ran `node --test tests/local-library.test.mjs tests/navigation-intent.test.mjs`: 16 of 16 pass. I did not run the full suite or the app.

| # | Finding | Status |
| --- | --- | --- |
| 1 | Duplicate "Winter in Mont-Tremblant" title | **Fails safely now.** Duplicate exact titles return `409 EVENT_AMBIGUOUS` with candidates (`service.mjs:817-822`), and the test covers it. The seeded sample still shares the film's title; that is with the destination worker. |
| 2 | The browser's own anchor save reopened the viewer | **Fixed.** `saveBrowserAnchor` records the anchor and `consumeBrowserAcknowledgement` drops its echo (`views.tsx:122-127,147-152`, `navigation-intent.ts:8-10`). Two new tests cover it. |
| 3 | The import did not attach photos to its memory | **Fixed, with one gap below.** `linkToMemory: true` uploads, previews and commits each file in sequence, each in its own store update (`server.mjs:190-203`). The intended memory is stored on the capture session, and the inbox ranks it first (`service.mjs:532-544`). `localImport` in the snapshot leaves out revoked items (`service.mjs:265-266`). `keepLocation` stays false unless explicitly set. Tests cover the batch, retry, revocation and a changed selection. |
| 4 | Loose place patterns | **Pending** (destination worker). |
| 5 | Setup order before recording | **Unchanged.** Follow the order in finding 5. |
| Subagent | Import not atomic | **Fixed:** the memory is re-checked inside the session update (`server.mjs:179-181`). The other optional items are unchanged. |

### New: Required, small (resolved in the final pass below)

- `linkToMemory: true` still falls back to `state.session.eventId` when `eventId` is omitted (`server.mjs:176`). The tool description says to always pass it, but neither the schema nor the server enforces that.
- Because this path commits without a separate preview, a stale selection silently receives the photos. For example, a gallery click in another tab, or an earlier `select_event`, leaves the session on another memory, and the batch links there.
- **Fix:** add `check(input.linkToMemory !== true || typeof input.eventId === 'string', 400, 'EVENT_REQUIRED', …)` and one test.

### New: Optional

- If a file uploads but its link fails, it is listed both in `items` (`linked: false`) and in `failures`. The receipt then reads "1 uploaded; 1 failed" for the same file (`server.mjs:188-209`). A failure code such as `LINK_FAILED` would make that clear.
- After a revocation, the receipt's `items` are filtered, but `uploadedCount`, `linkedCount` and `message` are not. The UI should count from `items`.
- Suppose a browser anchor save is never seen as its own snapshot, for example because a voice navigation landed in the same refresh. Its anchor then stays in `requestedTourAnchors`, and a later voice request to that same anchor is swallowed once. Clearing the set whenever any request is observed would avoid this.
- **FYI, by design:** with `linkToMemory`, memory links are committed on the VoiceOS client's single confirmation (the manifest `confirmation` flag) rather than through a server preview token.

## Final pass

**Verdict:** no blocking issues for the recording. I ran the full suite with `npm test`: 208 of 208 pass. `npm run typecheck` printed no errors. I did not run the app, test VoiceOS live, or review latest `main`. The real MCP batch result (0 uploaded / 3 duplicates / 3 linked) was reported by root; I did not reproduce it.

| Item | Status |
| --- | --- |
| `linkToMemory` without `eventId` | **Fixed.** The `EVENT_REQUIRED` check now runs before any folder read or upload (`server.mjs:176-177`), and a regression test asserts the inbox is not changed. |
| Finding 4, loose place patterns | **Fixed** (`demo-library.mjs:13-35`). Patterns only match whole words, hyphens are folded into spaces, and an explicit `placeLabel` takes priority over the title. AMPM now requires Toronto, and Yoho only matches Takakkaw Falls. Routes for a location that no longer matches are revoked (`demo-library.mjs:48-68`). No-op reconciliation writes are skipped (`store.mjs:94`), so calling it on every snapshot causes no SSE refresh loop. |
| Finding 1, duplicate title | **Fails safely** (409 with candidates). The seeded sample still has the same title, so the demo must use explicit memory IDs, which the contract now requires for linking. |
| Finding 5, setup | **Resolved for this demo.** Root confirms the existing personal workspace is already seeded with all 14 cards, with the same authorized folder and project. Still pair VoiceOS less than 2 hours before recording. |

### Remaining notes (not blocking the take)

- **Resolved: adding a photo no longer deletes a memory's route.**
  - Earlier, any newly linked photo revoked the route and deleted its places. Recollections saved at a stop such as Le Shack lost their place, and an open viewer closed mid-visit.
  - **Fix, read in `demo-library.mjs:48-75`:** a route is now stale only when it has no evidence, the destination changes, or it loses one of its own source photos (lines 52-55). Adding photos keeps the same route, place and recollection IDs.
  - On a real invalidation, recollections tied to a removed stop have that link cleared rather than left dangling (lines 58, 65-67). The selected stop, the registered viewer and the movement state are cleared as before.
  - The route created first during a batch link remains the one in use, so the earlier one- and two-photo churn is gone.
  - Not rerun: I read the code but did not rerun the suite. Root reports 208 earlier tests plus 6 destination tests passing.
- **Setup:** because `placeLabel` now takes priority, the new Tremblant memory's place must name Mont-Tremblant or be left blank. A place such as "Pedestrian village" alone gets no route, and "Take me back there" will find no reviewed stop.
- **FYI:** each snapshot GET now opens a short write transaction for route reconciliation.

## UI merge review: `7a05fb3` (against `c93780f`), `98b1af2`, and the uncommitted AMPM film

**Verdict:** pass. Nothing blocks the gallery, VoiceOS or folder journey. The AMPM film label is an accepted presentation choice; see below.

**Checks I ran** on the current working tree, which includes the four uncommitted AMPM files: `npm test` passed 209 of 209, and `npx tsc --noEmit` exited 0. `98b1af2` matches the preservation fix I reviewed earlier (`demo-library.mjs:48-75`) and adds its test.

### AMPM film label: accepted presentation choice (not an open requirement)

- **Earlier finding:** the film's AI-generated provenance was visible only inside a collapsed "About this film" section, under a title naming the venue.
- **User decision:** the user explicitly asked for no "Imagined" title or overlay on the film and will disclose its AI-generated nature in the presentation.
  - Root changed the title and ARIA label to a neutral "Club walkthrough" that does not name the venue or claim it is real footage.
  - Provenance stays in "About this film" and in the source metadata, which keeps the Imagined caption and story.
- I have recorded this as accepted scope, not as an unfulfilled requirement. The one remaining dependency is that the spoken disclosure actually happens when the film is shown. I have not seen the renamed copy myself.

### Requested areas: checked and passing

- **Profile → gallery:**
  - "Step inside" on the landing page sets the `everwhere-entered` session flag, then opens `/app`. A bare `/app` without the flag redirects to `/`; deep links under `/p/:id/:view` are unaffected.
  - The profile gate then shows the gallery, because `openedEvent` starts as `null`.
  - The tour no longer opens on first entry; it opens only with `?tour=1` or the help button. The landing footer's `?tour=1` link was removed.
- **No automatic panorama:**
  - Tour steps call `go = openView`. For `explore`, that returns to the gallery and clears any pending navigation, so it never opens a viewer.
  - With the film available, an AMPM card click opens its memory detail rather than Street View.
- **Tour cleanup:**
  - The tour closes (`setTour(null)`) on a fresh VoiceOS navigation, and it is hidden while any dialog is open.
  - On unmount it removes its key, scroll and resize listeners and restores focus.
  - Its targets match the nav order: `nth-child(2)` is Remember and `nth-child(4)` is Create.
- **Modal and VoiceOS races:**
  - A fresh navigation closes the capture, voice, source and club-film dialogs and the tour. It keeps the memory form and the confirmation open, which avoids discarding user input.
  - Panorama handles Escape and stops propagation inside its portal, so the tour's window listener should not also close. This is inferred from the code, not exercised.
- **Fixed controls:**
  - Stacking order is consistent: the tour backdrop (z 8) sits above the sticky menu bar (z 4) and the toast (z 5), and below Panorama (z 120). The highlight around menu-bar controls stays visible.
  - The reduced-motion rule now covers `.app-frame` itself, and the landing dissolve is skipped under reduced motion.
- **AMPM film availability:** a HEAD check requires `video/mp4` and a non-zero length, so a missing or still-rendering asset hides the action. The play button is hidden under the originals-only lens.

### Optional and FYI

- `.app-frame` animates `transform` and `filter` for 1.1 s. During that time, fixed descendants (the tour backdrop and spotlight, the toast) are positioned relative to the frame, so a `?tour=1` spotlight can be slightly offset for about the first second. It corrects itself.
- The tour's `measure` re-arms a 200 ms timer for as long as a step with a target is shown, including underneath an open Panorama. It is cheap but never stops while that step is shown.
- **Film timing:** the landing dissolve takes about 2.5 s and the app entrance 1.1 s, which together eat most of the 03–06 s beat. Plan the edit around that.
- `/app` opened in a new tab bounces to the landing page, because the session flag is per tab.
- `help` is still a `Dialog` kind and has a title, but nothing renders it, so `show('help')` would open an empty modal. No caller remains.
- The film availability is checked once per load. An asset that finishes rendering later appears only after a reload.

### Closing status

- **Pending-anchor coalescing (Optional item from the re-review):** root reports it is fixed, with 2 regression tests, and the full suite at 211 of 211. I did not re-read that change or rerun the suite after my 209-of-209 run.
- **No open Required or blocking findings remain in this review.**

### Not verified

- Visual layout at 390 px or on desktop, real-browser playback and Range support for the MP4, the content of the video and whether it carries an on-screen AI label, a production build or deploy, live VoiceOS, and Street View and interior route arrival. Root owns the final playback and route checks.
