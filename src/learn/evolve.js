// From one generation of brains to the next: the best stay, their children
// take over most of the pack, and a few newcomers bring in fresh ideas.
import { bell } from './random.js';
import { randomBrain } from './brain.js';

export const EVOLUTION = {
  keep: 4,          // the best brains that go on unchanged
  parents: 0.2,     // the share of the pack that may have children
  newcomers: 3,     // brains made from nothing
};

export const firstGeneration = (sizes, count, random) =>
  Array.from({ length: count }, () => randomBrain(sizes, random));

function child(mother, father, random, { change, strength }) {
  const weights = mother.weights.map((w, i) => {
    const inherited = random() < 0.5 ? w : father.weights[i];
    return random() < change ? inherited + strength * bell(random) : inherited;
  });
  return { sizes: mother.sizes, weights };
}

/**
 * @param scored the last generation as { brain, score }, a higher score being better
 * @param setup how many brains to breed, and how much the children change
 */
export function nextGeneration(scored, random, setup) {
  const ranked = [...scored].sort((a, b) => b.score - a.score).map((s) => s.brain);
  const parents = ranked.slice(0, Math.max(2, Math.ceil(ranked.length * EVOLUTION.parents)));
  // Two draws and the better of them: good parents have more children.
  const pick = () => parents[Math.floor(Math.min(random(), random()) * parents.length)];
  const next = ranked.slice(0, EVOLUTION.keep);
  while (next.length < setup.count - EVOLUTION.newcomers) next.push(child(pick(), pick(), random, setup));
  while (next.length < setup.count) next.push(randomBrain(ranked[0].sizes, random));
  return next;
}
