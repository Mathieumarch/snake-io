/**
 * @module client/ui/atoms/ProgressBar
 * @description Atome ProgressBar — barre de progression (vie, énergie).
 *   La propriété CSS --progress est une valeur dynamique (%), pas un token de design.
 */

/**
 * @param {object} options
 * @param {number} [options.value=100]    Valeur courante.
 * @param {number} [options.max=100]      Valeur maximale.
 * @param {'default'|'success'|'danger'} [options.variant='success']
 * @returns {HTMLDivElement & { setProgress: (value: number, max?: number) => void }}
 */
export function createProgressBar({ value = 100, max = 100, variant = 'success' } = {}) {
  const track = document.createElement('div');
  track.className = 'progress-bar';

  const fill = document.createElement('div');
  fill.className = `progress-bar__fill progress-bar__fill--${variant}`;
  track.appendChild(fill);

  /** @param {number} v @param {number} [m] */
  const setProgress = (v, m = max) => {
    const pct = Math.min(100, Math.max(0, (v / m) * 100));
    fill.style.setProperty('--progress', `${pct}%`);
  };

  setProgress(value, max);
  track.setProgress = setProgress;

  return track;
}
