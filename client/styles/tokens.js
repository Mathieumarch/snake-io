/**
 * @module client/styles/tokens
 * @description Design tokens — source unique de vérité pour toutes les valeurs visuelles.
 *   Utiliser ces tokens dans le CSS (via variables CSS) ET dans le Renderer (canvas).
 *   Ne jamais écrire une couleur ou un espacement en dur dans un autre fichier.
 */

// --- Palette de base ---
export const COLOR = {
  background:   '#0d0d1a',
  grid:         '#1a1a2e',
  food:         '#f72585',
  playerSelf:   '#4cc9f0',
  playerOther:  '#7209b7',
  ui:           '#ffffff',
  uiMuted:      '#8d8d9e',
  danger:       '#ef233c',
  success:      '#06d6a0',
  overlay:      'rgba(13, 13, 26, 0.85)',
  overlayDark:  'rgba(13, 13, 26, 0.95)',
  glass:        'rgba(255, 255, 255, 0.06)',
  glassSelf:    'rgba(76, 201, 240, 0.10)',
  glassMuted:   'rgba(255, 255, 255, 0.12)',
};

// --- Typographie ---
export const FONT = {
  family:   "'Segoe UI', system-ui, sans-serif",
  sizeXs:   '11px',
  sizeSm:   '13px',
  sizeMd:   '16px',
  sizeLg:   '24px',
  sizeXl:   '40px',
  weightNormal: 400,
  weightBold:   700,
};

// --- Espacement (multiple de 4) ---
export const SPACE = {
  xxs: '2px',
  xs:  '4px',
  sm:  '8px',
  md:  '16px',
  lg:  '24px',
  xl:  '40px',
  xxl: '64px',
};

// --- Rayon de bordure ---
export const RADIUS = {
  sm:   '4px',
  md:   '8px',
  lg:   '12px',
  pill: '9999px',
};

// --- Transitions ---
export const TRANSITION = {
  fast:   '100ms ease',
  normal: '200ms ease',
  slow:   '400ms ease',
};
