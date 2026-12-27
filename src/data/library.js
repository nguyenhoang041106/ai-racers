// The tracks to choose from: the one that comes with the page and the user's
// own, which are kept in the browser's storage.
import { firstTrack } from './first-track.js';
import { readDesign, tidyName } from './design.js';

const TRACKS = 'ai-racers.tracks', CHOSEN = 'ai-racers.track';
const FIRST = { id: 'first', own: false, ...firstTrack };

/** @param storage such as localStorage, or null if the browser gives none */
export function createLibrary(storage) {
  let own = [], chosen = FIRST.id, lasting = Boolean(storage);

  const unsaved = new Set(); // the ids of tracks that found no room in the storage yet

  // Read again before each change: another window may have saved in the meantime.
  function read() {
    if (!storage) return;
    let stored = [];
    try {
      const { tracks } = JSON.parse(storage.getItem(TRACKS)) ?? {};
      stored = (Array.isArray(tracks) ? tracks : []).flatMap((t) => {
        const design = readDesign(t);
        return design && typeof t.id === 'string' ? [{ id: t.id, own: true, ...design }] : [];
      });
    } catch { /* nothing there that could be used */ }
    const waiting = own.filter((t) => unsaved.has(t.id));
    own = stored.map((t) => waiting.find((w) => w.id === t.id) ?? t);
    own.push(...waiting.filter((w) => !own.includes(w)));
  }
  function write() {
    try {
      storage?.setItem(TRACKS, JSON.stringify({ version: 1, tracks: own.map(({ id, name, width, points }) => ({ id, name, width, points })) }));
      lasting = Boolean(storage);
      if (lasting) unsaved.clear();
    } catch { lasting = false; }
  }
  function keepChosen() {
    try { storage?.setItem(CHOSEN, chosen); } catch { lasting = false; }
  }
  const list = () => [FIRST, ...own];

  function unique(name, id) {
    const taken = new Set(list().filter((t) => t.id !== id).map((t) => t.name));
    let free = name;
    for (let n = 2; taken.has(free); n++) free = `${name} (${n})`;
    return free;
  }

  read();
  try { chosen = storage?.getItem(CHOSEN) ?? chosen; } catch { lasting = false; }

  return {
    list,
    /** Whether the tracks outlast the page. */
    get lasting() { return lasting; },
    chosen: () => list().find((t) => t.id === chosen) ?? FIRST,
    choose(id) { chosen = id; keepChosen(); },
    /** Saves a new track, or a new form of the one with this id. */
    save(design, id) {
      read();
      const at = own.findIndex((t) => t.id === id);
      const track = { id: at < 0 ? newId(own) : id, own: true, ...design };
      track.name = unique(tidyName(design.name), track.id);
      if (at < 0) own.push(track); else own[at] = track;
      unsaved.add(track.id);
      write();
      return track;
    },
    remove(id) {
      read();
      own = own.filter((t) => t.id !== id);
      write();
    },
    /** Tries once more to keep what found no room. */
    retry() {
      if (lasting || !storage) return;
      read();
      write();
      if (lasting) keepChosen();
    },
    freeName() {
      const taken = new Set(list().map((t) => t.name));
      let n = 1;
      while (taken.has(`My track ${n}`)) n++;
      return `My track ${n}`;
    },
  };
}

function newId(own) {
  const taken = new Set(own.map((t) => t.id));
  let n = Date.now();
  while (taken.has(`t${n}`)) n++;
  return `t${n}`;
}
