# AI racers

Cars that teach themselves to drive a track, in one browser page that works offline. The project is being built in five batches; after the first one you can drive the car yourself and see what its sensors measure.

## Try it

Open `ai-racers.html` by double-clicking. Nothing is installed and the page never uses the network.

| Key | What it does |
| --- | --- |
| Up arrow | Throttle |
| Down arrow | Brake, then reverse |
| Left and right arrows | Steer |
| R | Back to the start |

The coloured lines are the five distance sensors. They look left, half left, ahead, half right and right, up to 60 m. The panel shows the same distances in metres, measured from the middle of the car. Touching a wall ends the drive.

## How it is put together

- `src/sim/` is the simulation, without anything of the page: the car (`car.js`), the track and its walls (`track.js`), hitting a wall (`collision.js`), the sensors (`sensors.js`) and one step for one car (`race.js`).
- `src/drivers/` holds the drivers. A driver is a function that gets `{ readings, speed }` and returns `{ throttle, steer }`. The keyboard is one; a trained brain will be another.
- `src/data/first-track.js` is the track: points to drive through and a width.
- `src/app/` is the page.

## For developers

Needs Node.js 22 or newer.

    npm install
    npm test
    npm run build

`npm run build` writes `ai-racers.html`.
