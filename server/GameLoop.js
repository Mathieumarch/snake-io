/**
 * @module server/GameLoop
 * @description Responsabilité unique : boucle de tick serveur à taux fixe.
 *
 *   Ce module NE connaît PAS les WebSockets.
 *   Ce module NE connaît PAS l'état du jeu directement.
 *   Il appelle `room.step()` à intervalle régulier et passe le snapshot
 *   à un callback fourni par GameServer (inversion de dépendance).
 */

import { TICK_RATE_MS } from '../shared/constants.js';

/** @typedef {import('../shared/types.js').WorldSnapshot} WorldSnapshot */
/** @typedef {(snapshot: WorldSnapshot) => void} TickCallback */

export class GameLoop {
  /**
   * @param {import('./Room.js').Room} room
   * @param {TickCallback} onTick - Appelé après chaque step avec le snapshot
   */
  constructor(room, onTick) {
    /** @type {import('./Room.js').Room} */
    this._room = room;

    /** @type {TickCallback} */
    this._onTick = onTick;

    /** @type {ReturnType<typeof setInterval>|null} */
    this._interval = null;
  }

  // ── API publique ───────────────────────────────────────────────────────────

  /** Démarre la boucle (no-op si déjà en cours). */
  start() {
    if (this._interval !== null) { return; }
    this._interval = setInterval(() => {
      const snap = this._room.step();
      this._onTick(snap);
    }, TICK_RATE_MS);
  }

  /** Arrête la boucle (no-op si pas en cours). */
  stop() {
    if (this._interval === null) { return; }
    clearInterval(this._interval);
    this._interval = null;
  }

  /** @returns {boolean} */
  isRunning() {
    return this._interval !== null;
  }
}
