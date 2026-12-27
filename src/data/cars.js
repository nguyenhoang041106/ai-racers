// Trained cars as they are kept: { setup, generation, history, best, brains }. That is
// all a training needs to go on. What comes from a file or from the browser's
// storage may hold anything, so it is looked over.
import { weightCount } from '../learn/brain.js';
import { readSetup, sizesOf } from '../learn/setup.js';
import { fromFile, readDesign } from './design.js';
import { thin } from './thin.js';

const KIND = 'ai-racers cars';
const MOST_RUNS = 200;   // of the history, enough for the charts
const MOST_CARS = 1000;
const HEAVIEST = 1e6;    // far beyond what training brings about

const short = (v) => Math.round(v * 100) / 100;

/** Turns a training into plain data. */
export function packCars({ setup, generation, history, best, cars }) {
  return {
    setup,
    generation,
    brains: cars.map((c) => c.brain.weights),
    best: best && { generation: best.generation, metres: best.metres, time: best.time, score: best.score, finished: best.finished, weights: best.brain.weights },
    history: thin(history, MOST_RUNS).map((h) => ({ generation: h.generation, metres: short(h.metres), time: short(h.time), finished: h.finished })),
  };
}

const isCount = (v) => Number.isInteger(v) && v >= 1;
const isAmount = (v) => Number.isFinite(v) && v >= 0;
const isRun = (h) => h && isCount(h.generation) && isAmount(h.metres) && isAmount(h.time);
const isBrain = (w, sizes) => Array.isArray(w) && w.length === weightCount(sizes) && w.every((v) => Number.isFinite(v) && Math.abs(v) <= HEAVIEST);
const runOf = ({ generation, metres, time, finished }) => ({ generation, metres, time, finished: finished === true });

/** @returns what createTraining takes as `from`, or null if these are no cars */
export function readCars(value) {
  const { generation, brains, best, history } = value ?? {};
  const setup = readSetup(value?.setup);
  if (!setup || !isCount(generation)) return null;
  const sizes = sizesOf(setup), brainOf = (weights) => ({ sizes, weights: [...weights] });
  if (!Array.isArray(brains) || !brains.length || brains.length > MOST_CARS || !brains.every((w) => isBrain(w, sizes))) return null;
  if (!Array.isArray(history) || !history.every(isRun)) return null;
  if (history.some((h, i) => h.generation >= (history[i + 1]?.generation ?? generation))) return null; // in order, all of them over
  if (!best !== !history.length) return null;
  if (best && !(isRun(best) && isAmount(best.score) && isBrain(best.weights, sizes))) return null;
  return {
    setup,
    generation,
    brains: brains.map(brainOf),
    best: best ? { ...runOf(best), score: best.score, brain: brainOf(best.weights) } : null,
    history: history.map(runOf),
  };
}

/** The cars with the track they were trained on. */
export const carsToFile = ({ name, width, points }, training) =>
  `${JSON.stringify({ kind: KIND, version: 1, track: { name, width, points }, ...packCars(training) })}\n`;

/** @returns { design, cars } from a file with cars, or with a track alone: then cars is null */
export function openFile(text) {
  let value = null;
  try { value = JSON.parse(text); } catch { /* told by fromFile */ }
  const design = value?.kind === KIND ? readDesign(value.track) : null;
  if (!design) return { design: fromFile(text), cars: null };
  const cars = readCars(value);
  if (!cars) throw new Error('The cars in this file are damaged.');
  return { design, cars };
}
