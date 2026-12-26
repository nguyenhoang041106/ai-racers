# Progress

| Batch | Contents | State |
| --- | --- | --- |
| 1 | A car driven with the arrow keys on a fixed track, walls, five distance sensors with a live readout | done |
| 2 | Cars that learn: a pack of small brains, scored by progress along the track, generation after generation | not started |
| 3 | Track editor: draw, save, load and choose tracks | not started |
| 4 | Race against the best car; save and load trained brains | not started |
| 5 | Tuning controls, guide, fresh review and fixes | not started |

## State after batch 1

- Version 0.1.0. 82 tests pass. They cover the ray and wall geometry, the car, the track, hitting walls, the sensors, the keyboard and the built page.
- A simple steering rule that sees only the five sensor readings and the speed drives a whole lap without touching a wall. So the readings are enough for a brain to work with.
- A simulated player with on/off keys and a reaction time of 0.1 to 0.2 s gets round at about 50 km/h in 34 s, and crashes at 64 km/h without braking.
- 100 cars cost about 90 ms for one second of driving on the build machine, one step being 1/60 s.

## Not done or not known

- The page was tested in jsdom, which runs it and draws the canvas but does not lay it out. It has not been opened in a real browser yet, so the look of the side panel is unchecked.
- A car that slides is not modelled: too much speed makes it run wide, never spin.
- There is no lap timer. Progress along the track comes with batch 2, which needs it for scoring.
- Keyboard only, no touch control.

## Good to know for batch 2

- The y axis points down, so a growing heading and a positive steer both go right.
- `createRacer(track, driver)` and `stepRacer(racer, track, dt)` run any number of cars side by side; cars do not touch each other.
- `sense` and `hitsWall` go through every wall. If many cars at high speed get too slow, sort the walls into a grid first.
- The page forbids all connections with a Content-Security-Policy. Web workers would need `worker-src blob:` added there.
