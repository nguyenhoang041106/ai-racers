// A race of two cars on one track: you against the best trained car. They
// cannot touch each other. Whoever finishes first wins; whoever hits the wall
// loses, unless the other one did so before.
import { CAR } from './car.js';
import { createRacer, stepRacer } from './race.js';
import { followProgress, startProgress } from './progress.js';

export const CONTEST = {
  laps: 3,
  countdown: 3, // seconds in which both cars stand still
};
const BESIDE = CAR.width + 0.4; // metres from the middle of one car to the other at the start

const entrant = (track, driver, sensors) => ({
  racer: createRacer(track, driver, sensors),
  progress: startProgress(),
  metres: 0,        // where it is now, below 0 behind the start
  laps: [],         // seconds for each lap that is done
  state: 'driving', // then finished or crashed
  time: 0,
});

/** @param sensors those of the best car, the usual ones if left out */
export function createContest(track, you, best, { sensors, laps = CONTEST.laps, countdown = CONTEST.countdown } = {}) {
  const goal = laps * track.length, { start } = track;
  // You stand to the right of the best car, which starts just as it trained.
  const beside = { ...start, x: start.x - BESIDE * Math.sin(start.heading), y: start.y + BESIDE * Math.cos(start.heading) };
  let steps = 0, held = null;

  function drive(car, dt) {
    if (car.state !== 'driving') return;
    stepRacer(car.racer, track, dt);
    car.time = contest.time;
    car.metres = Math.min(goal, followProgress(car.progress, track, car.racer.car).distance);
    if (car.metres >= (car.laps.length + 1) * track.length) car.laps.push(car.time - car.laps.reduce((a, b) => a + b, 0));
    if (car.racer.car.crashed) car.state = 'crashed';
    else if (car.metres === goal) car.state = 'finished';
  }

  const contest = {
    laps,
    wait: countdown,
    time: 0,
    you: entrant({ ...track, start: beside }, you),
    best: entrant(track, best, sensors),
    winner: null, // then 'you', 'best' or 'draw'
    step(dt) {
      held ??= Math.round(countdown / dt);
      if (held > 0) {
        held--;
        contest.wait = held * dt;
        return;
      }
      contest.time = ++steps * dt;
      drive(contest.you, dt);
      drive(contest.best, dt);
      if (contest.winner) return;
      const won = (car, other) => car.state === 'finished' || other.state === 'crashed';
      const mine = won(contest.you, contest.best), theirs = won(contest.best, contest.you);
      if (mine !== theirs) contest.winner = mine ? 'you' : 'best';
      else if (contest.you.state !== 'driving') contest.winner = 'draw';
    },
    /** How many metres you are ahead, negative when you are behind. */
    lead: () => contest.you.metres - contest.best.metres,
  };
  return contest;
}

/** The result in words, or nothing while the race is open. */
export function tellResult({ winner, laps, you, best }) {
  const seconds = (t) => `${t.toFixed(1)} s`, metres = (car) => `${Math.max(0, Math.floor(car.metres))} m`;
  const both = you.state === 'finished' && best.state === 'finished';
  if (!winner) return '';
  if (winner === 'draw') return 'A draw.';
  if (winner === 'best') {
    if (you.state === 'crashed' && best.state === 'driving') return `You hit the wall after ${metres(you)}, so the best car wins.`;
    if (best.state !== 'finished') return `You hit the wall first, after ${metres(you)}, so the best car wins.`;
    return `The best car wins: ${laps} laps in ${seconds(best.time)}.${both ? ` You came ${seconds(you.time - best.time)} later.` : ''}${you.state === 'crashed' ? ` You hit the wall after ${metres(you)}.` : ''}`;
  }
  if (best.state === 'crashed' && you.state !== 'finished') return `You win: the best car hit the wall after ${metres(best)}.`;
  if (best.state === 'crashed' && best.time < you.time) return `You win: the best car hit the wall after ${metres(best)}. Your ${laps} laps took ${seconds(you.time)}.`;
  return `You win: ${laps} laps in ${seconds(you.time)}.${both ? ` The best car came ${seconds(best.time - you.time)} later.` : ''}`;
}
