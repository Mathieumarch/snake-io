/**
 * @module client/ui/organisms/HUD
 * @description Organisme HUD — affichage tête haute (score, rang, vie).
 *   Positionné en haut à gauche. Responsive dès 375px via CSS.
 *   Expose setScore / setRank / setHealth pour mise à jour sans recréation.
 */

import { createProgressBar } from '../atoms/ProgressBar.js';

/**
 * @typedef {{
 *   setScore:  (value: number) => void,
 *   setRank:   (value: number|string) => void,
 *   setHealth: (value: number, max: number) => void,
 * }} HUDControls
 */

/**
 * @returns {HTMLElement & HUDControls}
 */
export function createHUD() {
  const el = document.createElement('div');
  el.className = 'hud';

  const scoreValue = _makeStat(el, 'Score');
  const rankValue  = _makeStat(el, 'Rang');

  const healthSection = document.createElement('div');
  healthSection.className = 'hud__health';
  const healthLabel = document.createElement('span');
  healthLabel.className = 'hud__label';
  healthLabel.textContent = 'Vie';
  const bar = createProgressBar({ value: 100, max: 100, variant: 'success' });
  healthSection.append(healthLabel, bar);
  el.appendChild(healthSection);

  el.setScore = (value) => { scoreValue.textContent = String(value); };
  el.setRank  = (value) => { rankValue.textContent  = String(value); };
  el.setHealth = (value, max) => {
    bar.setProgress(value, max);
    const variant = value / max < 0.3 ? 'danger' : 'success';
    bar.querySelector('.progress-bar__fill').className = `progress-bar__fill progress-bar__fill--${variant}`;
  };

  return el;
}

/**
 * @param {HTMLElement} parent
 * @param {string} label
 * @returns {HTMLSpanElement}  Référence à la valeur pour mise à jour ultérieure.
 */
function _makeStat(parent, label) {
  const row = document.createElement('div');
  row.className = 'hud__stat';

  const labelEl = document.createElement('span');
  labelEl.className = 'hud__label';
  labelEl.textContent = label;

  const valueEl = document.createElement('span');
  valueEl.className = 'hud__value';
  valueEl.textContent = '—';

  row.append(labelEl, valueEl);
  parent.appendChild(row);
  return valueEl;
}
