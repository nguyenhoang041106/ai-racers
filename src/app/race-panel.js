// What the page says about a race: the lap, who is ahead, the times.
import { CONTEST, tellResult } from '../sim/contest.js';
import { $, write } from './page.js';

const GO = 0.8; // seconds for which "Go" stays

const row = (name) => {
  const tr = $('race-times').tBodies[0].insertRow(), th = document.createElement('th');
  th.scope = 'row';
  th.textContent = name;
  tr.append(th);
  return [tr.insertCell(), tr.insertCell()];
};
const seconds = (t) => (t === undefined ? '' : t.toFixed(1));
const total = ({ state, time }) => ({ driving: '', crashed: 'Wall', finished: seconds(time) })[state];

function lead(contest) {
  const metres = Math.round(contest.lead());
  return metres ? `${Math.abs(metres)} m ${metres > 0 ? 'ahead' : 'behind'}` : 'Level';
}

/** What stands over the track. No race means there is nobody to race against. */
export function raceMessage(contest) {
  if (!contest) return 'There is no trained car for this track yet. Let the cars learn first.';
  if (contest.wait > 0) return String(Math.ceil(contest.wait));
  if (contest.time < GO) return 'Go';
  return contest.you.state === 'driving' ? '' : `${tellResult(contest)} Press R to race again.`;
}

export function createRacePanel() {
  const laps = Array.from({ length: CONTEST.laps }, (_, i) => row(`Lap ${i + 1}`)), all = row('All');
  const fill = ([you, best], a, b) => { you.textContent = a; best.textContent = b; };

  return function show(contest) {
    $('race-now').hidden = !contest;
    if (!contest) return;
    const { you, best } = contest;
    write('race-lap', `${Math.min(contest.laps, you.laps.length + 1)} of ${contest.laps}`);
    write('race-state', tellResult(contest) || (contest.time ? lead(contest) : 'Get ready'));
    laps.forEach((cells, i) => fill(cells, seconds(you.laps[i]), seconds(best.laps[i])));
    fill(all, total(you), total(best));
  };
}
