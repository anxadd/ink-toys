# Ink toys

Three pen drawings turned into 3D toys you can play with in the browser.

![The panda behind the citadel](app/preview.jpg)

- **Citadel**: a music box on a lake. The twelve drawn beads are the twelve steps of the beat and the six jagged pieces are chords. Hold the black core to make it erupt.
- **Panda**: grab him, stretch him, toss him. Each skin is a different time of day.
- **Together**: he sits behind the citadel, lit by whatever it plays. Press Show.
- **Bunny**: she lies on a dusk meadow beside a tiny house and three trees. Stroke her and a music-box lullaby plays, one note per stroke. The last note puts her to sleep and night comes in with it. Tap her to wake her, tap the house for its light, tap the trees, press Hop.

Beats save themselves, and the panel in the top right copies a link that opens with your exact beat. Opening someone's link keeps your own beat in that panel, under Back to my own beat.

Keys: `space` plays (tosses on the panda, hops on the bunny), `1` `2` `3` `4` switch tabs, arrows turn and tilt, `h` hides the buttons, `m` sound. The buttons have their own letters, shown when you hover: `r` remix, `e` erupt, `x` smash, `s` split, `w` show, `c` camera, `t` toss, `p` paper, `l` lullaby.

## Running it

Open `index.html`. The whole toy is inside that one file. `app/` and `sw.js` only add the link picture, the app icon and offline use.

## Changing it

Edit the files in `src/`, then run `python3 build.py` to rebuild `index.html`.

| File | What it is |
|---|---|
| `src/app.js` | scenes, sound, controls |
| `src/citadel-data.js`, `src/panda-data.js` | outlines and meshes traced from the drawings |
| `src/bunny-data.js` | the bunny drawing: a map of its twelve pieces and its ink at three times the photo's size. Her 3D shape is puffed up from the map when the page opens |
| `src/page.html` | markup and styles |
| `src/icons/` | Lucide icons (ISC) |
| `build.py` | puts it all into `index.html` |
| `.github/check/` | a browser check that plays with every toy (`bunny.mjs` for the bunny); it runs on GitHub for `claude/` branches only |
| `vendor/` | three.js r147 (MIT), Figtree font (OFL) |
