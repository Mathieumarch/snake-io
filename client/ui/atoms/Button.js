/**
 * @module client/ui/atoms/Button
 * @description Atome Button — bouton générique réutilisable.
 *   Aucune logique métier : variante visuelle et callback uniquement.
 */

/**
 * @param {object} options
 * @param {string} options.label
 * @param {'primary'|'secondary'|'danger'} [options.variant='primary']
 * @param {'button'|'submit'} [options.type='button']
 * @param {boolean} [options.disabled=false]
 * @param {() => void} [options.onClick]
 * @returns {HTMLButtonElement}
 */
export function createButton({ label, variant = 'primary', type = 'button', disabled = false, onClick } = {}) {
  const el = document.createElement('button');
  el.type = type;
  el.className = `btn btn--${variant}`;
  el.textContent = label;
  el.disabled = disabled;
  if (onClick) el.addEventListener('click', onClick);
  return el;
}
