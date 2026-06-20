/**
 * @module client/ui/organisms/MainMenu
 * @description Organisme MainMenu — écran d'accueil avec saisie du pseudo.
 *   Délègue l'action de rejoindre au callback onJoin. Zéro logique de jeu.
 */

import { createButton } from '../atoms/Button.js';

/**
 * @param {object} options
 * @param {(name: string) => void} options.onJoin       Appelé avec le pseudo saisi.
 * @param {string}                 [options.defaultName] Pré-remplit l'input (ex. après une mort).
 * @returns {HTMLDivElement}
 */
export function createMainMenu({ onJoin, defaultName = '' } = {}) {
  const el = document.createElement('div');
  el.className = 'main-menu';

  const title = document.createElement('h1');
  title.className = 'main-menu__title';
  title.textContent = 'snake.io';

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'main-menu__input';
  input.placeholder = 'Ton pseudo';
  input.maxLength = 20;
  input.autocomplete = 'off';
  input.value = defaultName;

  const hint = document.createElement('p');
  hint.className = 'main-menu__hint';
  hint.textContent = 'Appuie sur Entrée ou clique sur Jouer';

  const handleJoin = () => {
    const name = input.value.trim();
    if (name && onJoin) onJoin(name);
  };

  const btn = createButton({ label: 'Jouer', variant: 'primary', onClick: handleJoin });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleJoin();
  });

  el.append(title, input, btn, hint);
  return el;
}
