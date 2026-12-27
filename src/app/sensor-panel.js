// What the blue car sees, as a list with a bar for each sensor.
import { nearness } from './draw.js';
import { $ } from './page.js';

/** Where a sensor looks, in words. Angles to the right are positive. */
export function sensorName(angle) {
  const degrees = Math.round((Math.abs(angle) * 180) / Math.PI), side = angle < 0 ? 'left' : 'right';
  if (degrees === 0) return 'Ahead';
  if (degrees === 45) return `Half ${side}`;
  return degrees === 90 ? side[0].toUpperCase() + side.slice(1) : `${degrees}° ${side}`;
}

export function createSensorPanel() {
  let rows = [];
  return function show({ readings, sensors }) {
    if (rows.length !== readings.length) {
      rows = readings.map(({ angle }) => {
        const row = document.createElement('li');
        row.innerHTML = `<span>${sensorName(angle)}</span><span class="distance"></span><span class="bar"><i></i></span>`;
        return row;
      });
      $('sensors').replaceChildren(...rows);
    }
    readings.forEach((r, i) => {
      const [, distance, bar] = rows[i].children, share = r.distance / sensors.range;
      distance.textContent = r.hit ? `${r.distance.toFixed(1)} m` : `${r.distance} m or more`;
      bar.firstChild.style.transform = `scaleX(${share})`;
      bar.firstChild.style.background = nearness(share);
    });
  };
}
