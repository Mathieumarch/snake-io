/**
 * @module client/ui/atoms/Avatar
 * @description Atome Avatar — cercle coloré représentant un joueur.
 *   Affiche une initiale ou une valeur numérique (ex. score).
 */

/**
 * @param {object} options
 * @param {string|number} options.value   Texte affiché au centre (initiale ou score).
 * @param {'self'|'other'} [options.color='other']
 * @param {'sm'|'md'|'lg'} [options.size='md']
 * @returns {HTMLDivElement}
 */
export function createAvatar({ value, color = 'other', size = 'md' } = {}) {
  const el = document.createElement('div');
  el.className = `avatar avatar--${size} avatar--${color}`;
  el.textContent = String(value);
  return el;
}
