# Progress

| Batch | Contents | State |
| --- | --- | --- |
| 1 | A car driven with the arrow keys on a fixed track, walls, five distance sensors with a live readout | done |
| 2 | Cars that learn: a pack of small brains, scored by progress along the track, generation after generation | done |
| 3 | Track editor: draw, save, load and choose tracks | not started |
| 4 | Race against the best car; save and load trained brains | not started |
| 5 | Tuning controls, guide, fresh review and fixes | not started |

## State after batch 2

- Version 0.2.0. 138 tests pass. Of 27 deliberate mistakes put into the new code, 26 make a test fail; the last one removes a rounding margin in the wall grid that made no difference in any test.
- Learning, measured on the first track with 20 different random starts:
  - The best car of generation 1 came 20 to 145 m far, half of them 90 m or less. A lap is 520 m.
  - All 20 reached two laps without a crash: the quickest in generation 3, half by generation 6, the slowest in generation 18.
  - After 30 generations the best time for two laps from a standing start was 57 to 71 s, in the middle 61 s.
- At normal speed the first clean run takes about 3 minutes in the middle case and 12 in the slowest. At the fastest setting it is a matter of seconds.
- 60 cars cost about 8 ms for one second of driving on the build machine.

## Not done or not known

- The page was tested in jsdom, which runs it and draws the canvas but does not lay it out. It has not been opened in a real browser yet, so the look of the side panel is unchecked. By estimate it is taller than a small laptop screen and scrolls.
- The brains have learnt this one track. How well they drive another one is unknown until there is a second track.
- Trained brains are lost when the page is closed. Saving comes with batch 4.
- A car that slides is not modelled: too much speed makes it run wide, never spin. Cars do not touch each other.
- There is no lap timer in "You drive".
- Keyboard only for driving, no touch control.

## Good to know for batch 3

- `buildTrack({ points, width })` accepts any closed list of points, but does not check it: a bend tighter than half the width folds the inner wall over itself, and two stretches may cross. The editor has to check that.
- `followProgress` searches only a few points around the last place, so stretches that lie close together do not disturb it.
- `main.js` builds one track at the start. Changing it means a new training, a new `mine` racer and painting the backdrop again.
- `firstTrack.ground` sets the size of the visible ground.
- `createTraining(track, { brains })` starts from given brains; this can carry trained brains over to a new track.
- The page forbids all connections with a Content-Security-Policy.
