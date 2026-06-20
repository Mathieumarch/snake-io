/**
 * @module client/ui/molecules/PlayerCard
 * @description Molécule PlayerCard — avatar + nom + badge de score d'un joueur.
 */

import { createAvatar } from '../atoms/Avatar.js';
import { createBadge } from '../atoms/Badge.js';

/**
 * @param {object} options
 * @param {string} options.name
 * @param {number} options.score
 * @param {boolean} [options.isSelf=false]
 * @returns {HTMLDivElement}
 */
export function createPlayerCard({ name, score, isSelf = false } = {}) {
  const el = document.createElement('div');
  el.className = `player-card${isSelf ? ' player-card--self' : ''}`;

  const initial = name.charAt(0).toUpperCase() || '?';
  const avatar = createAvatar({ value: initial, color: isSelf ? 'self' : 'other', size: 'sm' });

  const info = document.createElement('div');
  info.className = 'player-card__info';

  const nameEl = document.createElement('span');
  nameEl.className = 'player-card__name';
  nameEl.textContent = name;

  const badge = createBadge({ label: String(score), variant: isSelf ? 'success' : 'default' });

  info.append(nameEl, badge);
  el.append(avatar, info);
  return el;
}
