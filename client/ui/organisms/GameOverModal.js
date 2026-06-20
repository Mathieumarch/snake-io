/**
 * @module client/ui/organisms/GameOverModal
 * @description Organisme GameOverModal — écran de mort avec stats et bouton Rejouer.
 *   Expose setStats() et setKiller() pour injecter les données de fin de partie.
 */

import { createButton } from '../atoms/Button.js';

/**
 * @typedef {{
 *   setKiller: (name: string) => void,
 *   setStats:  (score: number, rank: number) => void,
 * }} GameOverControls
 */

/**
 * @param {object} options
 * @param {() => void} options.onRespawn   Appelé au clic sur Rejouer.
 * @returns {HTMLDivElement & GameOverControls}
 */
export function createGameOverModal({ onRespawn } = {}) {
  const el = document.createElement('div');
  el.className = 'game-over-modal';

  const titleEl = document.createElement('h2');
  titleEl.className = 'game-over-modal__title';
  titleEl.textContent = 'Tu es mort.';

  const subtitleEl = document.createElement('p');
  subtitleEl.className = 'game-over-modal__subtitle';

  const stats = document.createElement('div');
  stats.className = 'game-over-modal__stats';

  const scoreRow = _makeStat(stats, 'Score final', '—');
  const rankRow  = _makeStat(stats, 'Rang atteint', '—');

  const btn = createButton({ label: 'Rejouer', variant: 'primary', onClick: onRespawn });

  el.append(titleEl, subtitleEl, stats, btn);

  el.setKiller = (name) => {
    subtitleEl.textContent = name ? `Éliminé par ${name}` : '';
  };

  el.setStats = (score, rank) => {
    scoreRow.textContent = String(score);
    rankRow.textContent  = `#${rank}`;
  };

  return el;
}

/**
 * @param {HTMLElement} parent
 * @param {string} label
 * @param {string} initialValue
 * @returns {HTMLSpanElement}
 */
function _makeStat(parent, label, initialValue) {
  const row = document.createElement('div');
  row.className = 'game-over-modal__stat';

  const labelEl = document.createElement('span');
  labelEl.className = 'game-over-modal__stat-label';
  labelEl.textContent = label;

  const valueEl = document.createElement('span');
  valueEl.className = 'game-over-modal__stat-value';
  valueEl.textContent = initialValue;

  row.append(labelEl, valueEl);
  parent.appendChild(row);
  return valueEl;
}
