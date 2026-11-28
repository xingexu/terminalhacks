# Final local demo check — 28 November 2026

- Team main UI merged at7a05fb3; route-preservation fix98b1af2. Local simple profile → My Memories → New Project preserves the paired workspace.
- Root full suite:211 tests passed,0 failed. Typecheck and production build passed.
- Actual Chrome: Step Inside returned to15 existing memory cards without opening Street View. AMPM opened separate film/place choices. The real147.033s1920×1080 film started paused, played, sought beyond80s and continued without error. Asset range request returned206. Fullscreen was exercised in the isolated browser fixture; native Chrome fullscreen was not conclusively verified.
- Actual configured MCP to the existing browser: selected Back to Mont-Tremblant; Le Shack entrance loaded real imagery;30-degree turn and forward returned completed receipts; stop returned stopped. Inside Le Shack then loaded its real interior. Gallery restored afterward.
- Earlier live local-folder retry:0 new uploads,3 duplicates reused,3 photos linked to the intended memory. Native import UI reflects actual receipts.
- Independent native Claude Code review: no open blocking implementation findings. User explicitly requested no generated-film title overlay; neutral Club walkthrough title retained, provenance remains in About this film and metadata.
- Club film: five generated shots,147s,72MiB web file. Full decode and audio headroom checks passed. Sampled frames show camera motion; architecture varies between shots. Audio has not been subjectively auditioned.

## Remaining rehearsal boundaries

Update at 15:49 Toronto: final native-voice film verified as documented in [DEMO.md](DEMO.md). The recorded Le Shack request/result is now verified, while the complete spoken import/movement/recollection sequence remains open. MCP execution is not a substitute for this speech check. No deployed environment was verified. The later preliminary submission was confirmed by the form receipt; see the runbook. The project uses curated photographic Street View positions, not reconstruction of the past from an uploaded photograph.
