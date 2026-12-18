# Acoustic Healing

I wanted a sleep sound that just worked: no ad at 2 a.m., no volume jump between tracks,
no loop seam you start waiting for. I couldn't find one, so I built it.

Acoustic Healing is a free library of real rain, water, forest and fire recordings, quiet
classical music and original scores, all mastered to the same gentle level and made to
play smoothly through the night.

Listen at **[acoustic-healing.acoustic-healing.workers.dev](https://acoustic-healing.acoustic-healing.workers.dev)**.

## What you can do

- Play any of 47 sounds for 5 minutes, 2 hours or all night, with no audible loop.
- Layer up to four sounds into your own mix, save it, and share it with a link.
- Let the sound fade down over 20, 30 or 45 minutes as you fall asleep.
- Skip, seek and rewind any music, including from your lock screen.
- Follow a gentle breathing guide over a living scene, like a moonlit meadow.
- Read what research says about sound and sleep, stress, tinnitus and more, plainly and
  without promises.

There are no ads and no account, and your listening history never leaves your device.

## Running it locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run check      # lint, types, tests, audio QA, build and browser tests
```

Built with Next.js, React, TypeScript and the Web Audio API. See
[DEVELOPMENT.md](DEVELOPMENT.md) for how the audio engine, data and tests fit together.

## Credits

Recordings are public domain, CC0 or CC BY, and every one is credited on the site's
credits page. The original scores and tones were composed for this project.

Acoustic Healing is for relaxation and general wellness. It isn't a medical treatment.

— Chandra Prakash Choudhary
