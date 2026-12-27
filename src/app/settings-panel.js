// The sliders that tune the training.
import { needsNewBrains, SETTINGS, USUAL } from '../learn/setup.js';
import { $ } from './page.js';

const percent = (v) => `${Math.round(v * 100)}%`;
const TOLD = {
  count: ['Cars in a generation', String],
  change: ['Share of a brain that changes', percent],
  strength: ['Strength of a change', (v) => v.toFixed(1)],
  sensors: ['Sensors', String],
  range: ['Range of the sensors', (v) => `${v} m`],
  cells: ['Cells in the brain', String],
};

/**
 * @param on.tune gets { key: value } when a slider moves, on.startOver nothing
 * @returns show(wanted, present): the setup on the sliders and the one of the cars
 */
export function createSettingsPanel(on) {
  const sliders = Object.entries(SETTINGS).map(([key, { low, high, step, built }]) => {
    const row = document.createElement('div');
    row.innerHTML = `<label for="set-${key}">${TOLD[key][0]}</label> <output id="set-${key}-value"></output>
      <input id="set-${key}" type="range" min="${low}" max="${high}" step="${step}">`;
    $(built ? 'settings-new' : 'settings-now').append(row);
    const [slider] = row.getElementsByTagName('input'), [output] = row.getElementsByTagName('output');
    slider.addEventListener('input', () => on.tune({ [key]: Number(slider.value) }));
    return { key, slider, output };
  });
  $('use-settings').addEventListener('click', on.startOver);
  $('usual-settings').addEventListener('click', () => on.tune(USUAL));

  return function show(wanted, present) {
    for (const { key, slider, output } of sliders) {
      const told = TOLD[key][1](wanted[key]);
      slider.value = wanted[key];
      slider.setAttribute('aria-valuetext', told);
      output.textContent = told;
    }
    $('use-settings').hidden = !needsNewBrains(wanted, present);
    $('usual-settings').disabled = sliders.every(({ key }) => wanted[key] === USUAL[key]);
  };
}
