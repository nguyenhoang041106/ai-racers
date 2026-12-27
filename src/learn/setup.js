// What can be tuned about a training. With the usual values cars learn reliably.
// Towards some of the limits, above all with three sensors, they often do not
// (measured in PROGRESS.md).
import { sensorAngles } from '../sim/sensors.js';

export const SETTINGS = {
  count: { low: 20, high: 120, step: 10, usual: 60 },          // cars in a generation
  change: { low: 0.05, high: 0.5, step: 0.05, usual: 0.2 },    // the chance of each weight of a child to change
  strength: { low: 0.1, high: 1, step: 0.1, usual: 0.4 },      // how far it then moves, as a standard deviation
  // These three belong to the brains, so other values need new brains.
  sensors: { low: 3, high: 9, step: 2, usual: 5, built: true }, // odd, so that one looks straight ahead
  range: { low: 20, high: 100, step: 10, usual: 60, built: true }, // metres
  cells: { low: 2, high: 12, step: 1, usual: 6, built: true },  // in the middle of the brain
};
const KEYS = Object.keys(SETTINGS);
const WHOLE = ['count', 'sensors', 'cells'];

export const USUAL = Object.fromEntries(KEYS.map((key) => [key, SETTINGS[key].usual]));

/** Whether brains made for one setup are of no use in the other. */
export const needsNewBrains = (a, b) => KEYS.some((key) => SETTINGS[key].built && a[key] !== b[key]);

/** The layers of a brain: the sensors and the speed in, throttle and steering out. */
export const sizesOf = ({ sensors, cells }) => [sensors + 1, cells, 2];

export const sensorsOf = ({ sensors, range }) => ({ angles: sensorAngles(sensors, Math.PI), range });

const fits = (key, value) => Number.isFinite(value) && value >= SETTINGS[key].low && value <= SETTINGS[key].high
  && (!WHOLE.includes(key) || Number.isInteger(value)) && (key !== 'sensors' || value % 2 === 1);

/** A clean copy of a setup from a file or the storage, or null if it is none. Nothing means the usual one. */
export function readSetup(value) {
  if (value === undefined) return { ...USUAL };
  if (!value || !KEYS.every((key) => fits(key, value[key]))) return null;
  return Object.fromEntries(KEYS.map((key) => [key, value[key]]));
}
