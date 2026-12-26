// A small neural network. `sizes` says how many cells each layer has, from the
// inputs to the outputs. `weights` holds, for each cell after the first layer,
// one weight for every cell before it and then its bias.
import { CAR } from '../sim/car.js';
import { bell } from './random.js';

export const weightCount = (sizes) => sizes.slice(1).reduce((sum, n, i) => sum + n * (sizes[i] + 1), 0);

export const randomBrain = (sizes, random) =>
  ({ sizes, weights: Array.from({ length: weightCount(sizes) }, () => bell(random)) });

export function think({ sizes, weights }, inputs) {
  let layer = inputs, w = 0;
  for (let l = 1; l < sizes.length; l++) {
    const next = [];
    for (let i = 0; i < sizes[l]; i++) {
      let sum = 0;
      for (const value of layer) sum += value * weights[w++];
      next.push(Math.tanh(sum + weights[w++]));
    }
    layer = next;
  }
  return layer;
}

/** Lets a brain drive. It sees each distance as a share of the range, and the speed as a share of the top speed. */
export function brainDriver(brain, range) {
  return ({ readings, speed }) => {
    // The root spreads out the short distances, where the danger is.
    const inputs = readings.map((r) => Math.sqrt(r.distance / range));
    inputs.push(speed / CAR.topSpeed);
    const [throttle, steer] = think(brain, inputs);
    return { throttle, steer };
  };
}
