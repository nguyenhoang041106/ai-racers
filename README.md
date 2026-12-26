# AI racers

Cars that teach themselves to drive a track, in one browser page that works offline. The project is being built in five batches; after the second one the cars learn, and you can drive a car yourself.

## Try it

Open `ai-racers.html` by double-clicking. Nothing is installed and the page never uses the network.

### Cars learn

Sixty cars start together, each steered by its own small brain with random contents. Most hit a wall at once. When the last one is out, the next generation starts: the best brains stay, their slightly changed children take most of the other places, and a few new random ones join. After some generations a car gets round, and from then on they become faster.

| Control | What it does |
| --- | --- |
| Pause, Train | Stops the cars and lets them go on |
| 1x, 5x, Fastest | How fast the time runs; Fastest is whatever the computer can do |
| Show only the best car | Hides the others |
| Start over | New random brains; what was learnt is lost |

The blue car is the best of the last generation, or the one furthest ahead once that one is out. Its five sensor lines are drawn and shown in the panel. Point at a chart to read the value of one generation.

A run is over when the car touches a wall, has gone less than 5 m further in 3 seconds, has driven 2 laps, or after 120 seconds. Training stops while the browser tab is hidden, and is lost when the page is closed.

### You drive

| Key | What it does |
| --- | --- |
| Up arrow | Throttle |
| Down arrow | Brake, then reverse |
| Left and right arrows | Steer |
| R | Back to the start |

The coloured lines are the five distance sensors. They look left, half left, ahead, half right and right, up to 60 m, measured from the middle of the car. Touching a wall ends the drive. The training waits meanwhile.

## How it is put together

- `src/sim/` is the simulation, without anything of the page: the car (`car.js`), the track and its walls (`track.js`), a grid to find the walls nearby quickly (`walls.js`), hitting a wall (`collision.js`), the sensors (`sensors.js`), one step for one car (`race.js`) and how far a car has come (`progress.js`).
- `src/drivers/` holds the drivers. A driver is a function that gets `{ readings, speed }` and returns `{ throttle, steer }`. The keyboard is one, a brain is another.
- `src/learn/` is the learning: the brain, a network with 6 inputs, 6 cells in the middle and 2 outputs (`brain.js`), breeding the next generation (`evolve.js`), and driving and scoring a whole generation (`training.js`). The numbers to experiment with are `TRAINING` and `EVOLUTION`.
- `src/data/first-track.js` is the track: points to drive through and a width.
- `src/app/` is the page.

## For developers

Needs Node.js 22 or newer.

    npm install
    npm test
    npm run build

`npm run build` writes `ai-racers.html`.
