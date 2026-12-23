# Ink toys

Two pen drawings turned into 3D toys you can play with in the browser.

![The panda behind the citadel](preview.jpg)

- **Citadel**: a music box on a lake. The twelve drawn beads are the twelve steps of the beat and the six jagged pieces are chords. Hold the black core to make it erupt.
- **Panda**: grab him, stretch him, toss him. Each skin is a different time of day.
- **Together**: he sits behind the citadel, lit by whatever it plays. Press Show.

## Running it

Open `index.html`. Everything is inside that one file, so any static host works.

## Changing it

Edit `src/app.js`, then run `python3 build.py` to rebuild `index.html`.

| File | What it is |
|---|---|
| `src/app.js` | scenes, sound, controls |
| `src/citadel-data.js`, `src/panda-data.js` | outlines and meshes traced from the drawings |
| `build.py` | page markup, styles and the build |
| `vendor/` | three.js r147 (MIT) |
