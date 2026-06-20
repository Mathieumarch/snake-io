/**
 * @module shared/constants
 * @description Constantes partagées entre client et serveur.
 *   Toute valeur numérique ou de configuration utilisée des deux côtés
 *   doit être définie ici — jamais dupliquée.
 */

// --- Monde ---
export const WORLD_WIDTH = 4000;
export const WORLD_HEIGHT = 4000;

// --- Joueur (serpent) ---
export const PLAYER_INITIAL_RADIUS = 10;  // épaisseur (rayon) de chaque segment
export const PLAYER_MAX_RADIUS = 300;     // conservé pour compatibilité ascendante
export const PLAYER_BASE_SPEED = 3;
export const SEGMENT_SPACING = 12;        // distance entre centres de segments consécutifs
export const INITIAL_SEGMENTS = 5;        // nombre de segments au spawn

// --- Nourriture ---
export const FOOD_COUNT = 300;
export const FOOD_RADIUS = 6;
export const FOOD_MASS = 1;               // conservé pour compatibilité ascendante

// --- Épines (malus) ---
export const THORN_COUNT = 20;
export const THORN_RADIUS = 15;

// --- Règles d'absorption .io (conservé pour compatibilité ascendante) ---
export const ABSORPTION_RATIO = 1.1;

// --- Boucle physique client (60 fps cible) ---
export const FIXED_STEP_MS = 1000 / 60;

// --- Serveur ---
export const TICK_RATE_MS = 50;          // intervalle de la boucle serveur (20 tick/s)
export const MAX_PLAYERS_PER_ROOM = 50;

// --- Réseau ---
export const WS_PORT = 8080;
export const WS_PATH = '/ws';
