# Ink toys

Two pen drawings turned into 3D toys you can play with in the browser.

![The panda behind the citadel](app/preview.jpg)

- **Citadel**: a music box on a lake. The twelve drawn beads are the twelve steps of the beat and the six jagged pieces are chords. Hold the black core to make it erupt.
- **Panda**: grab him, stretch him, toss him. Each skin is a different time of day.
- **Together**: he sits behind the citadel, lit by whatever it plays. Press Show.

Beats save themselves, and the panel in the top right copies a link that opens with your exact beat. Opening someone's link keeps your own beat in that panel, under Back to my own beat.

Keys: `space` plays (tosses on the panda), `1` `2` `3` switch tabs, arrows turn and tilt, `h` hides the buttons, `m` sound. The buttons have their own letters, shown when you hover: `r` remix, `e` erupt, `x` smash, `s` split, `w` show, `c` camera, `t` toss, `p` paper.

## Running it

Open `index.html`. The whole toy is inside that one file. `app/` and `sw.js` only add the link picture, the app icon and offline use.

## Changing it

Edit the files in `src/`, then run `python3 build.py` to rebuild `index.html`.

| File | What it is |
|---|---|
| `src/app.js` | scenes, sound, controls |
| `src/citadel-data.js`, `src/panda-data.js` | outlines and meshes traced from the drawings |
| `src/page.html` | markup and styles |
| `src/icons/` | Lucide icons (ISC) |
| `build.py` | puts it all into `index.html` |
| `.github/check/` | a browser check that plays with every toy; it runs on GitHub for `claude/` branches only |
| `vendor/` | three.js r147 (MIT), Figtree font (OFL) |
