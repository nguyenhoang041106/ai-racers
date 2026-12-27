# AI racers

Cars that teach themselves to drive a track, in one browser page that works offline. The cars learn while you watch; you can tune how they learn, draw your own tracks, drive a car yourself and race the best one. Tracks and trained cars are kept.

![The first generation piles up at the start; by the twelfth a third of the cars are still driving round the track](docs/learning-picture.png)

*Drawn by the page's own code in a test, without the side panel.*

## Try it

Open `ai-racers.html` by double-clicking. Nothing is installed and the page never uses the network. **How it works** at the top of the panel opens a short guide inside the page.

### Cars learn

Sixty cars start together, each steered by its own small brain with random contents. Most hit a wall at once. When the last one is out, the next generation starts: the best brains stay, their slightly changed children take most of the other places, and a few new random ones join. After some generations a car gets round, and from then on they become faster.

| Control | What it does |
| --- | --- |
| Pause, Train | Stops the cars and lets them go on |
| 1x, 5x, Fastest | How fast the time runs; Fastest is whatever the computer can do |
| Show only the best car | Hides the others |
| Start over | New random brains; what this pack has learnt is lost |
| Save cars to file | Hands the whole pack, with its track, to another browser or computer |

The blue car is the best of the last generation, or the one furthest ahead once that one is out. Its sensor lines are drawn and shown in the panel. Point at a chart to read the value of one generation.

A run is over when the car touches a wall, has gone less than 5 m further in 3 seconds, has driven 2 laps, or after 120 seconds. Training stops while the browser tab is hidden.

The cars are kept in this browser, every few seconds and when the page is closed. Next time they go on in the same generation, from its start. If the page says that the browser does not keep them, save them to a file.

### Settings

Folded away under the speed buttons. Each track keeps its own settings with its cars; a new track begins with those on show.

| Setting | Limits | Usual | When it counts |
| --- | --- | --- | --- |
| Cars in a generation | 20 to 120 | 60 | from the next generation on |
| Share of a brain that changes | 5% to 50% | 20% | from the next generation on |
| Strength of a change | 0.1 to 1.0 | 0.4 | from the next generation on |
| Sensors | 3 to 9, odd numbers | 5 | only with new cars |
| Range of the sensors | 20 to 100 m | 60 m | only with new cars |
| Cells in the brain | 2 to 12 | 6 | only with new cars |

A brain is built for its sensors and cells, so the last three wait until you press **Start over with these**, which asks first because the present cars are lost. **Back to the usual settings** resets all six.

The usual values learn reliably. With three sensors most trainings never get round, and with few cars or very weak changes some do not; PROGRESS.md has the measurements. More cars learn in fewer generations, but each generation takes longer.

### You drive

| Key | What it does |
| --- | --- |
| Up arrow | Throttle |
| Down arrow | Brake, then reverse |
| Left and right arrows | Steer |
| R | Back to the start |

The coloured lines are the distance sensors, the same as those of the cars that learn: with the usual settings five, looking left, half left, ahead, half right and right, up to 60 m, measured from the middle of the car. Touching a wall ends the drive. The training waits meanwhile.

### Race

You drive the blue car against the amber one, the best car trained on the chosen track. Both wait for the countdown, then drive three laps. The keys are the same as in "You drive"; R starts the race again.

![The two cars at the start, and later in a bend](docs/race-picture.png)

- Whoever finishes first wins. Hitting the wall loses the race, unless the other car did so before.
- The cars cannot touch each other. You start beside the other car, level with it.
- The panel shows the lap, how many metres you are ahead or behind, and the time of each lap.
- If no car has been trained on the track yet, let the cars learn there first. Training waits during a race. A car from an early generation is easy to beat, a later one is hard: let them learn for longer when it gets too easy.

### Tracks

The list at the top of the panel chooses the track, for the cars that learn as well as for you. The first track comes with the page and stays as it is. Every track keeps its own training, so you can look at another one and come back.

| Button | What it does |
| --- | --- |
| Draw new | Opens the editor with empty ground |
| Change | Opens the chosen track in the editor; of the first track you get a copy |
| Save to file | Hands the track to another browser or computer |
| Open file | Opens a track, or cars with their track. If that track is there already, its cars are replaced after a question |

![Drawing a loop, the finished track with its points, a place marked as impossible to drive, and cars learning on the track](docs/editor-picture.png)

To draw a track, hold the mouse button down and draw one loop. It is smoothed, closed and turned into a track. The cars start where you started and go the way you drew. Then:

- Drag a point to move it. Click the track between two points to add one. Remove point or the Delete key takes the chosen one out.
- Start here moves the start to the chosen point. Turn the direction round makes the cars go the other way.
- Undo or Ctrl+Z takes back one change. Draw again clears the ground.
- A red ring marks a place that cannot be driven, and the panel says why: a bend that is too tight for the width, a track that touches itself or runs off the ground, or a lap under 120 m. Save waits until that is put right.

Tracks and cars are kept in this browser, on this computer. Clearing the browser's data deletes them, so save what you care about to a file. Deleting a track deletes its cars. When you change a track that cars have trained on, the training begins again at generation 1, with the brains they had.

## How it is put together

- `src/sim/` is the simulation, without anything of the page: the car (`car.js`), the track and its walls (`track.js`), what makes a track impossible to drive (`check-track.js`), a grid to find the walls nearby quickly (`walls.js`), hitting a wall (`collision.js`), the sensors (`sensors.js`), one step for one car (`race.js`), the rules of a race against the best car (`contest.js`) and how far a car has come (`progress.js`).
- `src/drivers/` holds the drivers. A driver is a function that gets `{ readings, speed }` and returns `{ throttle, steer }`. The keyboard is one, a brain is another.
- `src/learn/` is the learning: the brain, a small network with the sensors and the speed as inputs, one layer in the middle and 2 outputs (`brain.js`), breeding the next generation (`evolve.js`), driving and scoring a whole generation (`training.js`), and what can be tuned, with its limits (`setup.js`). `TRAINING` and `EVOLUTION` hold the numbers that are not on the page.
- `src/editor/` is drawing and changing a track, without anything of the page: a line drawn by hand becomes the points of a track (`stroke.js`), and the acts of the editor with undo (`editor.js`).
- `src/data/` holds the tracks: the one that comes with the page, which is points to drive through and a width (`first-track.js`), the list with the user's own in the browser's storage (`library.js`), and reading a track from a file or the storage (`design.js`). Trained cars become plain data and are looked over when they come back in `cars.js`; `garage.js` keeps them for each track in the storage.
- `src/app/` is the page: `main.js` holds it together, the other files are its parts.

## For developers

Needs Node.js 22.22.2 or newer in version 22, 24.15 or newer in version 24, or 26 and later; the test tools ask for these.

    npm install
    npm test
    npm run build

`npm run build` writes `ai-racers.html`.
