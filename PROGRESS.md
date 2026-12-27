# Progress

| Batch | Contents | State |
| --- | --- | --- |
| 1 | A car driven with the arrow keys on a fixed track, walls, five distance sensors with a live readout | done |
| 2 | Cars that learn: a pack of small brains, scored by progress along the track, generation after generation | done |
| 3 | Track editor: draw, change, save, load and choose tracks | done |
| 4 | Race against the best car; save and load trained brains | done |
| 5 | Tuning controls, guide, fresh review and fixes | done |

## State after batch 5, the last one

- Version 1.0.0. 346 tests pass. 66 deliberate mistakes were put into the code of batch 5: the tests notice 65, and the last one changed nothing that can happen.
- Found and put right in the review:
  - The arrow keys were taken from the browser even while cars learned or a track was drawn, so they did not scroll the panel.
  - After the browser's storage had been full once, new tracks were never kept again, even with room. Now the page tries again every few seconds.
  - Every generation kept a whole brain in memory for as long as the page was open. Now only the best one does.
- Learning with other settings, first track, 12 trainings of 30 generations each. "Learnt" means that a car did two clean laps, "generation" is the middle one for that, "time" the middle best time for the two laps:

| Setting | Learnt | Generation | Time |
| --- | --- | --- | --- |
| all usual | 12 of 12 | 7 | 61.2 s |
| 20 cars | 10 of 12 | 20 | 75.2 s |
| 30 cars | 9 of 12 | 15 | 66.8 s |
| 120 cars | 12 of 12 | 6 | 57.9 s |
| 5% changes | 11 of 12 | 8 | 61.2 s |
| 50% changes | 12 of 12 | 10 | 59.7 s |
| strength 0.1 | 8 of 12 | 18 | 69.4 s |
| strength 1.0 | 12 of 12 | 9 | 60.2 s |
| 5% changes, strength 0.1 | 9 of 12 | 10 | 66.4 s |
| 50% changes, strength 1.0 | 12 of 12 | 10 | 64.2 s |
| 3 sensors | 3 of 12 | none by 30 | 89.0 s |
| 7 sensors | 12 of 12 | 7 | 58.3 s |
| 9 sensors | 12 of 12 | 7 | 56.0 s |
| range 20 m | 12 of 12 | 6 | 60.9 s |
| range 30 m | 12 of 12 | 6 | 59.5 s |
| range 100 m | 12 of 12 | 9 | 64.7 s |
| 2 cells | 11 of 12 | 9 | 69.3 s |
| 3 cells | 12 of 12 | 8 | 66.6 s |
| 12 cells | 11 of 12 | 7 | 60.3 s |

With 12 trainings each, small differences in this table mean nothing. Other settings were not measured on drawn tracks.

## Measured in earlier batches

- Races on the first track, 20 trainings, the best car after 10, 20 and 30 generations: of the 57 cars that had done two clean laps 56 also finished the three laps of a race, one hit the wall in the third.
- For comparison a simulated player with on/off keys and a quarter of a second of reaction time, who holds a steady 50 km/h, needs 102.8 s for the three laps. That player beats 16 of 20 best cars after 10 generations, 3 of 20 after 20, and none after 30 (86 to 99 s). A person who brakes for the bends can go faster; how fast has not been measured.
- Kept cars drive exactly the same run as before. One track with its cars takes about 70 KB of the browser's storage, packing takes about 1 ms.
- Learning on drawn tracks (batch 3): 29 of 30 trainings on six tracks had a car doing two clean laps within 20 generations, half of them by generation 6. 9 m is the narrowest the editor allows, because on 8 m 2 of 10 trainings stayed stuck.
- Learning on the first track, with 20 random starts (batch 2): two clean laps in generation 3 at the earliest, half by generation 6, the slowest in generation 18.

## Not done or not known

- The page was tested in jsdom, which runs it and draws the canvas but does not lay it out. It has not been opened in a real browser yet. So the look of the side panel, drawing with a real mouse or finger, the browser's own windows for saving and opening a file, and whether each browser keeps the storage of a page opened from disk are unchecked.
- On a small laptop screen the settings, the charts and the sensors need scrolling.
- Smoothing cuts sharp corners: up to about 11 m on the sharpest drawings tried.
- A track cannot cross itself; there are no bridges.
- How well brains from one track drive another has not been measured, and the page has no way to take cars to another track. Only changing a track takes its cars along.
- Two windows of the page share the storage. If both train on the same track, the one that keeps its cars last wins.
- A car that slides is not modelled: too much speed makes it run wide, never spin. Cars do not touch each other.
- There is no lap timer in "You drive", only in a race, and no list of best times.
- Keyboard only for driving, no touch control.
- The number of laps, the time limit and the rules of a race are not on the page. Scores of kept cars would no longer compare after a change of the first two.
