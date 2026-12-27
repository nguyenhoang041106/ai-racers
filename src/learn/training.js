// Lets a whole pack of brains drive, scores each run and breeds the next
// generation from the best. Nothing here knows about the page: call step()
// as often as wanted.
import { createRacer, stepRacer } from '../sim/race.js';
import { startProgress, followProgress } from '../sim/progress.js';
import { brainDriver } from './brain.js';
import { firstGeneration, nextGeneration } from './evolve.js';
import { randomFrom } from './random.js';
import { needsNewBrains, sensorsOf, sizesOf, USUAL } from './setup.js';

export const TRAINING = {
  laps: 2,          // a run is over when the car has driven this far: the second lap begins at speed
  patience: 3,      // seconds in which a car has to come
  advance: 5,       // this many metres further, or it is taken out
  limit: 120,       // seconds, for whoever just crawls round
};

/**
 * @param brains the first generation; random ones if left out
 * @param setup what the user can tune, see setup.js
 * @param from { setup, generation, history, best, brains } to go on with an earlier training
 * @returns the training. `cars` are those of the present generation, `history`
 * has the best run of each generation that is over, `best` the best of all,
 * with its brain.
 */
export function createTraining(track, { setup = USUAL, brains, from, seed = 1 } = {}) {
  const random = randomFrom(seed), goal = TRAINING.laps * track.length;
  const sensors = sensorsOf(from?.setup ?? setup);
  let steps = 0;

  const line = (list) => list.map((brain, i) => ({
    brain,
    racer: createRacer(track, brainDriver(brain, sensors.range), sensors),
    progress: startProgress(track),
    metres: 0,        // the furthest it has come
    state: 'driving', // then crashed, stuck, late or finished
    time: 0,
    score: 0,
    champion: training.history.length > 0 && i === 0,
    mark: 0,          // metres at the last look whether it still gets on
  }));

  function drive(car, dt) {
    stepRacer(car.racer, track, dt);
    car.time = steps * dt;
    car.metres = Math.min(goal, Math.max(car.metres, followProgress(car.progress, track, car.racer.car).distance));
    if (car.racer.car.crashed) car.state = 'crashed';
    else if (car.metres === goal) car.state = 'finished';
    else if (car.time >= TRAINING.limit) car.state = 'late';
    else if (steps % Math.round(TRAINING.patience / dt) === 0) {
      if (car.metres < car.mark + TRAINING.advance) car.state = 'stuck';
      car.mark = car.metres;
    }
    // One point a metre. Whoever finishes gets a point more for each second to spare.
    car.score = car.metres + (car.state === 'finished' ? TRAINING.limit - car.time : 0);
  }

  function breed() {
    const { cars, history, generation } = training;
    const { brain, metres, time, score, state } = cars.reduce((a, b) => (b.score > a.score ? b : a));
    const run = { generation, metres, time, score, finished: state === 'finished' };
    history.push(run);
    if (!training.best || score > training.best.score) training.best = { ...run, brain };
    training.generation++;
    steps = 0;
    training.cars = line(nextGeneration(cars, random, training.setup));
  }

  const training = {
    setup: { ...(from?.setup ?? setup) },
    generation: from?.generation ?? 1,
    history: [...(from?.history ?? [])],
    best: from?.best ?? null,
    cars: [],
    /** One step for every car still driving. After the last one is out, the next generation stands ready. */
    step(dt) {
      steps++;
      for (const car of training.cars) if (car.state === 'driving') drive(car, dt);
      if (!training.driving()) breed();
    },
    /** Changes part of the setup from the next generation on. */
    tune(part) {
      const next = { ...training.setup, ...part };
      if (needsNewBrains(training.setup, next)) throw new Error('This needs new brains.');
      training.setup = next;
    },
    driving: () => training.cars.reduce((n, c) => n + (c.state === 'driving'), 0),
    /** Last generation's best while it is driving, then whoever is furthest ahead. */
    leader() {
      const [first] = training.cars;
      if (first.champion && first.state === 'driving') return first;
      return training.cars.reduce((a, b) => (b.state === 'driving' && (!a || b.metres > a.metres) ? b : a), null);
    },
  };
  training.cars = line(from?.brains ?? brains ?? firstGeneration(sizesOf(training.setup), training.setup.count, random));
  return training;
}
