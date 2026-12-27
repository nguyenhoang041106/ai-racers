// Keeps the trained cars of each track in the browser's storage.
import { packCars, readCars } from './cars.js';

const keyOf = (id) => `ai-racers.cars.${id}`;

/** Whether two designs make the same track, whatever they are called. */
export const sameShape = (a, b) => JSON.stringify([a.width, a.points]) === JSON.stringify([b.width, b.points]);

/** @param storage such as localStorage, or null if the browser gives none */
export function createGarage(storage) {
  let lasting = Boolean(storage);
  return {
    /** Whether the cars outlast the page. A full storage may have room again later. */
    get lasting() { return lasting; },
    /** The cars kept for this track, or null. Those of an earlier shape of it do not count. */
    load(track) {
      if (!storage) return null;
      let value = null;
      try { value = storage.getItem(keyOf(track.id)); } catch { lasting = false; }
      try { value = JSON.parse(value); } catch { return null; }
      return value && sameShape(value, track) ? readCars(value) : null;
    },
    keep(track, training) {
      if (!storage) return;
      const { id, width, points } = track;
      try {
        storage.setItem(keyOf(id), JSON.stringify({ version: 1, width, points, ...packCars(training) }));
        lasting = true;
      } catch { lasting = false; }
    },
    remove(id) {
      try { storage?.removeItem(keyOf(id)); } catch { lasting = false; }
    },
  };
}
