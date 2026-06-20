/**
 * @module client/ui/atoms/Badge
 * @description Atome Badge — étiquette colorée de petite taille.
 */

/**
 * @param {object} options
 * @param {string} options.label
 * @param {'default'|'success'|'danger'} [options.variant='default']
 * @returns {HTMLSpanElement}
 */
export function createBadge({ label, variant = 'default' } = {}) {
  const el = document.createElement('span');
  el.className = `badge badge--${variant}`;
  el.textContent = label;
  return el;
}
