# Progress

| Batch | Contents | State |
| --- | --- | --- |
| 1 | A car driven with the arrow keys on a fixed track, walls, five distance sensors with a live readout | done |
| 2 | Cars that learn: a pack of small brains, scored by progress along the track, generation after generation | done |
| 3 | Track editor: draw, change, save, load and choose tracks | done |
| 4 | Race against the best car; save and load trained brains | not started |
| 5 | Tuning controls, guide, fresh review and fixes | not started |

## State after batch 3

- Version 0.3.0. 229 tests pass. Each of 45 deliberate mistakes put into the new code makes a test fail.
- Learning on drawn tracks, measured on six tracks from computer-made drawings (370 to 420 m a lap, 9 to 12 m wide; two of them are one drawing in both directions) with 5 random starts each: 29 of 30 trainings had a car doing two laps without a crash within 20 generations, half of them by generation 6. The one that did not was on the 9 m wide track.
- On an 8 m wide track 2 of 10 trainings stayed stuck at the first hard bend for 20 generations, so 9 m is the narrowest the editor allows.
- Learning on the first track, with 20 random starts (batch 2): two clean laps in generation 3 at the earliest, half by generation 6, the slowest in generation 18; after 30 generations 57 to 71 s for the two laps.
- 60 cars cost about 8 ms for one second of driving on the build machine, checking a track about 1 ms.

## Not done or not known

- The page was tested in jsdom, which runs it and draws the canvas but does not lay it out. It has not been opened in a real browser yet. So the look of the side panel, drawing with a real mouse or finger, and the browser's own windows for saving and opening a file are unchecked.
- The panel has become longer. On a small laptop screen the charts and the sensors need scrolling.
- Smoothing cuts sharp corners: up to about 11 m on the sharpest drawings tried.
- A track cannot cross itself; there are no bridges.
- Trained brains are lost when the page is closed. Saving comes with batch 4.
- How well brains from one track drive another has not been measured.
- Two windows of the page share the saved tracks, but the list in one shows what the other saved only after the next save or a reload.
- A car that slides is not modelled: too much speed makes it run wide, never spin. Cars do not touch each other.
- There is no lap timer in "You drive".
- Keyboard only for driving, no touch control.

## Good to know for batch 4

- `trainings` in `main.js` holds `{ track, training }` for each track id; `training.best.brain` is the best brain of a track.
- `library.js` shows how the storage is used: read again before each change, looked over by `readDesign`, and `lasting` turns false when the browser refuses. Saved brains need the same care, and a brain belongs to a track id and to the shape the track had.
- `createTraining(track, { brains })` starts from given brains; a list shorter than the pack makes a smaller first generation.
- `followProgress` gives laps and metres for any car, so it can decide a race and time laps for the human as well.
- `drawPack` and `drawCar(ctx, car, colour)` can show a second car.
- The page forbids all connections with a Content-Security-Policy.
