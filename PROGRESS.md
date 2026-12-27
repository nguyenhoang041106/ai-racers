# Progress

| Batch | Contents | State |
| --- | --- | --- |
| 1 | A car driven with the arrow keys on a fixed track, walls, five distance sensors with a live readout | done |
| 2 | Cars that learn: a pack of small brains, scored by progress along the track, generation after generation | done |
| 3 | Track editor: draw, change, save, load and choose tracks | done |
| 4 | Race against the best car; save and load trained brains | done |
| 5 | Tuning controls, guide, fresh review and fixes | not started |

## State after batch 4

- Version 0.4.0. TESTS tests pass. 55 deliberate mistakes were put into the new code: the tests notice 54, and the last one changed nothing that can happen.
- Races on the first track, 20 trainings, the best car after 10, 20 and 30 generations: of the 57 cars that had done two clean laps 56 also finished the three laps of a race, one hit the wall in the third.
- For comparison a simulated player with on/off keys and a quarter of a second of reaction time, who holds a steady 50 km/h, needs 102.8 s for the three laps. That player beats 16 of 20 best cars after 10 generations, 3 of 20 after 20, and none after 30 (86 to 99 s). A person who brakes for the bends can go faster; how fast has not been measured.
- Kept cars drive exactly the same run as before. One track with its cars takes about 70 KB of the browser's storage, packing takes about 1 ms.
- Learning on drawn tracks (batch 3): 29 of 30 trainings on six tracks had a car doing two clean laps within 20 generations, half of them by generation 6. 9 m is the narrowest the editor allows, because on 8 m 2 of 10 trainings stayed stuck.
- Learning on the first track, with 20 random starts (batch 2): two clean laps in generation 3 at the earliest, half by generation 6, the slowest in generation 18.

## Not done or not known

- The page was tested in jsdom, which runs it and draws the canvas but does not lay it out. It has not been opened in a real browser yet. So the look of the side panel, drawing with a real mouse or finger, the browser's own windows for saving and opening a file, and whether each browser keeps the storage of a page opened from disk are unchecked.
- On a small laptop screen the charts and the sensors need scrolling.
- Smoothing cuts sharp corners: up to about 11 m on the sharpest drawings tried.
- A track cannot cross itself; there are no bridges.
- How well brains from one track drive another has not been measured, and the page has no way to take cars to another track. Only changing a track takes its cars along.
- Two windows of the page share the storage. If both train on the same track, the one that keeps its cars last wins.
- A car that slides is not modelled: too much speed makes it run wide, never spin. Cars do not touch each other.
- There is no lap timer in "You drive", only in a race, and no list of best times.
- Keyboard only for driving, no touch control.

## Good to know for batch 5

- The numbers to tune are `TRAINING` in `training.js`, `EVOLUTION` in `evolve.js` and `CONTEST` in `contest.js`. They are constants read at many places; controls need them handed in.
- Kept cars are only accepted with the brain size of `TRAINING.sizes` (`cars.js`). A tunable size, or other laps or limits, needs a new version of that format, since the scores would no longer compare.
- `tests/helpers-player.js` drives a whole race on the page with keys.
- The page forbids all connections with a Content-Security-Policy.
