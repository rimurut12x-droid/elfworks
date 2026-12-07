# Elfworks demo video

Remotion project for the ~1 minute demo.

```bash
node record.mjs          # records the live site with Playwright into /tmp/elf-rec/out (copy screen.webm to public/, marks.json to src/)
node make-voice.mjs      # narration (macOS "Samantha" voice) -> public/vo + src/words.ts
node make-music.mjs 64 public/music.wav   # original synthesized music bed
npx remotion render src/index.ts Elfworks out/elfworks-demo.mp4
```

The live workshop was closed when this was recorded, so `record.mjs` answers `/api/gifts/<id>` from `seed.json` (a real Agent Runner gift) and replays that run's real steps on the tracking page.
