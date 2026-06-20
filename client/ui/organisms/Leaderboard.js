/**
 * @module client/ui/organisms/Leaderboard
 * @description Organisme Leaderboard — panneau de classement en temps réel.
 *   Affiche jusqu'à N entrées via ScoreEntry. Aucune logique de jeu.
 */

import { createScoreEntry } from '../molecules/ScoreEntry.js';

/**
 * @typedef {Object} ScoreEntryData
 * @property {number}  rank
 * @property {string}  name
 * @property {number}  score
 * @property {boolean} [isSelf]
 */

/**
 * @returns {HTMLElement & { setEntries: (entries: ScoreEntryData[]) => void }}
 */
export function createLeaderboard() {
  const el = document.createElement('aside');
  el.className = 'leaderboard';

  const title = document.createElement('h3');
  title.className = 'leaderboard__title';
  title.textContent = 'Classement';

  const list = document.createElement('ol');
  list.className = 'leaderboard__list';

  el.append(title, list);

  /**
   * @param {ScoreEntryData[]} entries
   */
  el.setEntries = (entries) => {
    list.innerHTML = '';
    entries.forEach(entry => list.appendChild(createScoreEntry(entry)));
  };

  return el;
}
