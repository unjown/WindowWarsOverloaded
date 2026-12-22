# Operation Ship · LARPATHON

The edit uses Unveo's project brief, script parser, offline Kokoro voice and caption alignment with a custom Chrome capture and FFmpeg timeline for pointer-lock gameplay. The video is 88 seconds at 30 fps. All shots come from the game's production build. The closing background is a darkened, blurred crop from the approach to System Core.

## Edit

- `brief.json` is the validated Unveo brief. `storyboard.txt` contains seconds, heading and narration per scene. Slashes delimit subtitle phrases. `script.md` and `captions.srt` are generated.
- `picture.py` maps each shot to a take, output frame count and optional source range. The flattened clean picture is in `unveo-out/.work/picture.mp4`. The captured JPEG sequences are under `takes/` in that same working directory. They stay out of Git.
- `narrate.py` generates lossless voice clips and word timings in `unveo-out/.work/speech/`. `finish.py` applies the title graphics, subtitle cues, sound design, original synthesized score and final encode. The local project retains the ASS track and mix.
- The Kenney effects are CC0. See `public/CREDITS.md`. Narration uses Kokoro af_heart locally. No third-party music.

## Reproduce on Windows

Use the repository root, installed Unveo with its standard offline model setup, Chrome and the Playwright Core path used by the existing FPS checks. Set PLAYWRIGHT_CORE for another location. For a new checkout, create `unveo-out/.work/takes` and keep the whole work folder ignored. Copy the brief into the work folder. For the existing edit, skip capture and reuse the takes. Start with an empty takes folder for a different recording.

```powershell
$py = "$HOME/.unveo/venv/Scripts/python.exe"
npm.cmd run build
node docs/demo/edit/capture.cjs
node docs/demo/edit/capture.cjs --practice
node docs/demo/edit/capture.cjs --inserts
& $py docs/demo/edit/narrate.py
& $py docs/demo/edit/picture.py
& $py docs/demo/edit/finish.py
node docs/demo/edit/check.cjs
```

The recorder targets the production bundle index-BWYEsfNH.js. The local Chrome route loads dist files in place of network requests. Its in-memory test bridge exposes the original game loop to the scripted controls and depends on that bundle's symbol names. It uses a seeded run, normal movement, aiming, weapon cooldowns, damage, interactions and scoring. Non-recorded sections advance at the game's fixed step. Captured actions are cut and retimed for narration. No changes to source or published game files are needed.
