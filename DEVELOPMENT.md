# Development

```bash
npm install
npx playwright install chromium
npm run dev              # builds the audio worklet, then next dev on :3000
npm run check            # everything CI runs
npm run soak:dsp -- 8    # 8-hour numerical soak of the noise generators
node scripts/soak/overnight.mjs 8   # 8-hour browser soak against `next start -p 3100`
```

## Principles

- **No autoplay.** Sound, motion and video start only from a user action.
- **Click-free audio.** Every transition (start, stop, loop handover, seek, track change)
  is a scheduled fade on the audio clock. Never a hard cut.
- **Honest copy.** No claim that sound treats or cures a condition. Research appears only
  after a record is reviewed and marked `approved` in `data/evidence`.
- **Accessible first.** WCAG 2.2 AA, keyboard, screen reader, reduced motion and
  low-stimulation mode are part of done, not follow-up.
- **Private by default.** Personal data stays in IndexedDB on the device. No analytics on
  what people listen to.

## Where things live

| Path | Purpose |
|---|---|
| `src/audio/engine.ts` | Web Audio graph: source → envelope → sleep fade → volume → safety limiter |
| `src/audio/recorded.ts` | Two-voice crossfading playback for recordings and playlists, seek/next/previous |
| `src/domain/mixer.ts` | Custom mixes: share-link format, saved mixes, blend sessions |
| `src/audio/playbackMachine.ts` | Playback state machine |
| `src/audio/dsp/` | Noise generators and analysis, shared by the worklet and tests |
| `src/domain/` | Zod schemas, registry loader, publication and duration rules |
| `src/design/tokens.ts` | Design tokens; contrast is unit-tested in both themes |
| `data/` | Registries, validated by `npm run validate:data` |
| `/lab` | Engineering test signals (noindex) |

## Adding a recording

1. Check the licence (public domain, CC0 or CC BY) and record it in `audio/registry/provenance.json`.
2. Master to −24 LUFS / −3 dBFS peak with `scripts/media/master-music.py`.
3. Run `scripts/independent-qa/joins.py <file> <crossfadeSec>` and `click-diagnostic.py`;
   both must pass.
4. Add the environment to `data/wellness/environments.json` and its spec to `data/acoustic/specs.json`.
5. `npm run validate:data && npm test`.

The raw downloads, masters and QA renders are large and live outside the repository;
`audio/incoming`, `audio/masters` and `audio/qa` are git-ignored.

## Deploying

The site runs on Cloudflare Workers through the OpenNext adapter. `cloudflare/worker.ts`
wraps the generated worker so audio and video answer byte-range requests with a 206,
which Safari needs for playback and seeking.

- `npm run preview:cf` builds and runs the Workers version locally.
- `npm run deploy` builds and publishes (requires `npx wrangler login` once).
- Pushes to `main` deploy automatically after CI passes, once the repository has
  `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets set.
