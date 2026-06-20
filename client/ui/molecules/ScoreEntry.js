/**
 * @module client/ui/molecules/ScoreEntry
 * @description Molécule ScoreEntry — ligne de classement : rang, nom, score.
 */

/**
 * @param {object} options
 * @param {number} options.rank
 * @param {string} options.name
 * @param {number} options.score
 * @param {boolean} [options.isSelf=false]
 * @returns {HTMLLIElement}
 */
export function createScoreEntry({ rank, name, score, isSelf = false } = {}) {
  const el = document.createElement('li');
  el.className = `score-entry${isSelf ? ' score-entry--self' : ''}`;

  const rankEl = document.createElement('span');
  rankEl.className = 'score-entry__rank';
  rankEl.textContent = String(rank);

  const nameEl = document.createElement('span');
  nameEl.className = 'score-entry__name';
  nameEl.textContent = name;

  const scoreEl = document.createElement('span');
  scoreEl.className = 'score-entry__score';
  scoreEl.textContent = String(score);

  el.append(rankEl, nameEl, scoreEl);
  return el;
}
