/**
 * @module client/engine/GameEngine
 * @description Responsabilité unique : physique côté client et état local du jeu (mécanique Snake.io).
 *
 *   Ce module NE connaît PAS le canvas, NE connaît PAS le WebSocket, NE touche PAS le DOM.
 *   Il reçoit des snapshots serveur, applique la réconciliation et la prédiction locale,
 *   et expose l'état courant en lecture.
 *
 *   API publique :
 *     start() / stop()           — boucle RAF interne (utilisation standalone)
 *     onUpdate(cb)               — callback appelé après chaque pas physique
 *     init(playerId)             — démarre une partie pour le joueur local
 *     applySnapshot(snapshot)    — intègre l'état autoritaire du serveur
 *     setInputDirection(vec2)    — met à jour la direction de déplacement
 *     tick(deltaMs)              — prédit un pas côté client (appelé par main.js)
 *     getState() / getLocalPlayer()
 *     reset()
 */

import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  PLAYER_BASE_SPEED,
  PLAYER_INITIAL_RADIUS,
  FOOD_RADIUS,
  SEGMENT_SPACING,
  FIXED_STEP_MS,
} from '@shared/constants.js';

/** @typedef {import('@shared/types.js').GameState}   GameState */
/** @typedef {import('@shared/types.js').PlayerState} PlayerState */
/** @typedef {import('@shared/types.js').Vec2}        Vec2 */

// ── Fonctions utilitaires pures ───────────────────────────────────────────────

/** @param {number} v @param {number} lo @param {number} hi @returns {number} */
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * @param {Vec2} p1 @param {number} r1 @param {Vec2} p2 @param {number} r2
 * @returns {boolean}
 */
const aabbOverlap = (p1, r1, p2, r2) =>
  p1.x - r1 < p2.x + r2 &&
  p1.x + r1 > p2.x - r2 &&
  p1.y - r1 < p2.y + r2 &&
  p1.y + r1 > p2.y - r2;

/**
 * @param {Vec2} p1 @param {number} r1 @param {Vec2} p2 @param {number} r2
 * @returns {boolean}
 */
const circlesOverlap = (p1, r1, p2, r2) => {
  const dx = p1.x - p2.x;
  const dy = p1.y - p2.y;
  const sumR = r1 + r2;
  return dx * dx + dy * dy < sumR * sumR;
};

// ── Classe principale ──────────────────────────────────────────────────────────

export class GameEngine {
  constructor() {
    /** @type {GameState|null} */
    this._state = null;

    /** @type {string|null} */
    this._localPlayerId = null;

    /** @type {Vec2} Direction normalisée du joueur local */
    this._inputDirection = { x: 0, y: 0 };

    /** @type {((state: GameState) => void)|null} */
    this._onUpdateCallback = null;

    /** @type {number|null} */
    this._rafId = null;

    this._accumulator = 0;
    this._lastTimestamp = 0;
  }

  // ── API publique ───────────────────────────────────────────────────────────

  /** @param {string} playerId */
  init(playerId) {
    this._localPlayerId = playerId;
    this._inputDirection = { x: 0, y: 0 };
  }

  /**
   * Intègre un snapshot autoritaire du serveur (deep-clone pour isolation).
   * @param {GameState} snapshot
   */
  applySnapshot(snapshot) {
    this._state = {
      tick: snapshot.tick,
      players: snapshot.players.map(p => ({
        ...p,
        segments: p.segments.map(s => ({ ...s })),
      })),
      food:    snapshot.food.map(f => ({ ...f, position: { ...f.position } })),
      thorns:  snapshot.thorns
        ? snapshot.thorns.map(t => ({ ...t, position: { ...t.position } }))
        : [],
    };
  }

  /**
   * Met à jour la direction du joueur local. Normalise le vecteur entrant.
   * @param {Vec2} direction
   */
  setInputDirection(direction) {
    const len = Math.hypot(direction.x, direction.y);
    this._inputDirection = len > 0
      ? { x: direction.x / len, y: direction.y / len }
      : { x: 0, y: 0 };
  }

  /**
   * @param {number} deltaMs
   */
  tick(deltaMs) {
    this.update(deltaMs);
  }

  /** @returns {GameState|null} */
  getState() { return this._state; }

  /** @returns {PlayerState|null} */
  getLocalPlayer() {
    if (!this._state || !this._localPlayerId) return null;
    return this._state.players.find(p => p.id === this._localPlayerId) ?? null;
  }

  reset() {
    this._state = null;
    this._localPlayerId = null;
    this._inputDirection = { x: 0, y: 0 };
    this._accumulator = 0;
    this._lastTimestamp = 0;
  }

  /** @param {(state: GameState) => void} callback */
  onUpdate(callback) {
    this._onUpdateCallback = callback;
  }

  start() {
    this._lastTimestamp = 0;
    this._accumulator = 0;
    this._rafId = requestAnimationFrame(ts => this.gameLoop(ts));
  }

  stop() {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    this._accumulator = 0;
  }

  // ── Boucle RAF ─────────────────────────────────────────────────────────────

  /** @param {number} timestamp */
  gameLoop(timestamp) {
    if (this._lastTimestamp === 0) {
      this._lastTimestamp = timestamp;
      this._rafId = requestAnimationFrame(ts => this.gameLoop(ts));
      return;
    }
    const elapsed = Math.min(timestamp - this._lastTimestamp, 200);
    this._lastTimestamp = timestamp;
    this._accumulator += elapsed;
    while (this._accumulator >= FIXED_STEP_MS) {
      this.update(FIXED_STEP_MS);
      this._accumulator -= FIXED_STEP_MS;
    }
    if (this._onUpdateCallback && this._state) {
      this._onUpdateCallback(this._state);
    }
    this._rafId = requestAnimationFrame(ts => this.gameLoop(ts));
  }

  // ── Physique ───────────────────────────────────────────────────────────────

  /**
   * Un pas physique : déplace le serpent local, résout la consommation de nourriture.
   * N'agit que sur le joueur local — les autres sont autoritaires (serveur).
   * @param {number} deltaMs
   */
  update(deltaMs) {
    if (!this._state) return;
    const local = this.getLocalPlayer();
    if (!local) return;
    this._moveLocalPlayer(local, deltaMs);
    this._resolvePlayerFood(local);
  }

  /**
   * Déplace la tête du serpent dans la direction d'entrée puis propage aux segments.
   * @param {PlayerState} player
   * @param {number}      deltaMs
   */
  _moveLocalPlayer(player, deltaMs) {
    const { x, y } = this._inputDirection;
    if (x === 0 && y === 0) return;

    const speed = PLAYER_BASE_SPEED;
    const step  = speed * (deltaMs / FIXED_STEP_MS);

    const head = player.segments[0];
    head.x = clamp(head.x + x * step, player.radius, WORLD_WIDTH  - player.radius);
    head.y = clamp(head.y + y * step, player.radius, WORLD_HEIGHT - player.radius);

    for (let i = 1; i < player.segments.length; i++) {
      const prev = player.segments[i - 1];
      const curr = player.segments[i];
      const dx   = prev.x - curr.x;
      const dy   = prev.y - curr.y;
      const dist = Math.hypot(dx, dy);
      if (dist > SEGMENT_SPACING) {
        const ratio = (dist - SEGMENT_SPACING) / dist;
        curr.x += dx * ratio;
        curr.y += dy * ratio;
      }
    }
  }

  /**
   * Détecte et consomme la nourriture en contact avec la tête.
   * Ajoute un segment en queue pour chaque pellet mangé.
   * @param {PlayerState} player
   */
  _resolvePlayerFood(player) {
    const head = player.segments[0];
    const consumed = this._state.food.filter(f =>
      aabbOverlap(head, player.radius, f.position, FOOD_RADIUS) &&
      circlesOverlap(head, player.radius, f.position, FOOD_RADIUS),
    );
    if (consumed.length === 0) return;
    for (const food of consumed) {
      player.score += 1;
      const tail = player.segments[player.segments.length - 1];
      player.segments.push({ x: tail.x, y: tail.y });
    }
    const ids = new Set(consumed.map(f => f.id));
    this._state.food = this._state.food.filter(f => !ids.has(f.id));
  }
}
