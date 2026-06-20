/**
 * @module client/ui/molecules/Notification
 * @description Molécule Notification — message toast éphémère.
 *   À insérer dans un conteneur géré par l'appelant. Se supprime seule après `duration` ms.
 */

/**
 * @param {object} options
 * @param {string} options.message
 * @param {'default'|'success'|'danger'} [options.variant='default']
 * @param {number} [options.duration=3000]   Durée d'affichage en ms. 0 = permanent.
 * @returns {HTMLDivElement}
 */
export function createNotification({ message, variant = 'default', duration = 3000 } = {}) {
  const el = document.createElement('div');
  el.className = `notification notification--${variant}`;
  el.textContent = message;

  if (duration > 0) {
    setTimeout(() => el.classList.add('notification--hiding'), duration - 200);
    setTimeout(() => el.remove(), duration);
  }

  return el;
}
