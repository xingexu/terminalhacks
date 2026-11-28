# Everwhere

Revisit a memory through its photos, your description, and a photographic view of the place.

The main demo follows **Mont-Tremblant and Le Shack**, with a photographic gallery of fourteen sample destinations including Banff, Kyoto and Toronto AMPM. Add a permitted photo, review its attachment to a memory, describe the location, and open a matching reviewed Street View stop. Use the keyboard or the paired VoiceOS app to explore. Photos and recollections remain attached to the memory; they do not regenerate Google's imagery.

## Run

Requires Node.js24+, FFmpeg and ffprobe. For a fresh checkout, from this repository:

```sh
npm ci
test -f apps/web/.env.local || cp apps/web/.env.example apps/web/.env.local
# Set VITE_GOOGLE_MAPS_API_KEY in the private .env.local file.
npm run build
EVERWHERE_DATA="$PWD/.data" PORT=4173 npm start
```

Open http://127.0.0.1:4173. Enable Maps JavaScript API and restrict the browser key to the intended HTTP referrer and API. Never commit .env.local, the private data directory, or pairing tokens. A browser key is necessarily delivered to the browser; restrictions are essential.

A new browser session seeds a private sample gallery. Step Inside opens a simple local demo profile, then **My Memories**. Returning visits open the gallery; they do not automatically enter a panorama. The demo profile is not account authentication.

To connect a folder once, open the app, copy the current project ID from **VoiceOS**, then restart the server with the same data directory and browser profile:

```sh
EVERWHERE_DATA="$PWD/.data" \
EVERWHERE_IMPORT_DIR="/absolute/path/to/Mont-Tremblant" \
EVERWHERE_IMPORT_PROJECT="the-project-id-from-VoiceOS" \
PORT=4173 npm start
```

For the prepared Mac demo, use `.data/terminal-hacks-demo` as the data directory. Do not switch browser profiles or clear its cookie. Folder authorization and VoiceOS pairing are scoped to that project; a different project must be connected separately. Files stay local. The optional `.credits.json` sidecar maps filenames to source attribution; public samples retain their credits.

## Demo flow

1. **Step Inside → profile → My Memories.** Browse the sample gallery. Choose **New Project** to create a new memory inside the same paired workspace.
2. **Name and locate the memory:** use a distinct name such as “Back to Mont-Tremblant” and place “Mont-Tremblant pedestrian village.” An ambiguous or unknown location does not silently open a different place.
3. **Ask VoiceOS to add photos:** “Use the three photos in my connected Mont-Tremblant folder for this memory.” Confirm the selected files and destination once. `create_memory` returns the event ID; pass it explicitly to `import_local_media` with `linkToMemory:true`. The result reports actual uploaded, duplicate and attached counts. Without that option, uploads remain in the review inbox. Embedded GPS requires explicit opt-in.
4. **Revisit:** explicitly open the place or ask “Take me to Le Shack entrance.” W/S move between connected panorama positions, A/D turn, and dragging looks around. VoiceOS can turn, follow available paths, stop, and navigate named destinations. Ambiguous destinations return choices.
5. **Remember:** save a reviewed recollection, return to the gallery and reopen the memory. Source photos and recollections persist. Arbitrary intermediate Google panorama positions are not retained; authored stops and headings are.

The Tremblant route is Village terrace → Le Shack entrance → Inside Le Shack, with return links. Other cards use curated starting positions with live Google connections where available. Imagery season and dates are supplied by Google; they do not establish a personal trip's date. Supported controls hide navigation arrows; Google and photographer attribution remain visible. Public sample covers have source credits in `apps/web/public/destinations/CREDITS.md`; the AMPM portrait is a fictional adult, not a documented attendee.

The main navigation is **Explore, Remember, Watch and Create**, with **New Project** and **VoiceOS**. Project settings are under the project switcher. The guided tour is optional and pauses for real dialogs.

## VoiceOS setup

```sh
npm run voiceos:manifest
node apps/mcp/index.mjs
```

Use an absolute Node path and absolute adapter path in the native integration. Configuration may use EVERWHERE_API, EVERWHERE_PROJECT and EVERWHERE_PAIRING_TOKEN, or a private `~/.config/everwhere/voiceos.json` containing `api`, `project`, `token` (file0600, directory0700). Any environment configuration takes precedence. The local file is re-read on each call. Tokens expire after two hours; replace them in the browser and update the same private configuration. Restart VoiceOS after tool-schema changes.

## Verify

```sh
npm test
npm run typecheck
npm run build
```

See [acceptance status](docs/ACCEPTANCE.md) for exactly what was verified. Native speech, physical camera capture, local execution, deployment and submission are separate checks. This repository contains the app, not the separately produced companion film or video-generation production files.

## Club film

The AMPM sample includes **Watch club walkthrough** alongside its separate exterior place view. This plays a 2:27,1080p Higgsfield concept film with audio. It depicts a fictional club and adults, not the real venue interior. Provenance is available under About this film and in `apps/web/public/assets/ampm-club/metadata.json`.

## Account options

The demo profile works locally without OAuth. PR #8 also adds password accounts and optional Google sign-in. Google sign-in requires `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and an exact registered `GOOGLE_REDIRECT_URI` in the server environment; it has not been configured for this demo.
