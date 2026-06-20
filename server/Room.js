/**
 * @module server/Room
 * @description Responsabilité unique : état autoritaire d'une salle de jeu (mécanique Snake.io).
 *
 *   Ce module NE gère PAS les connexions WebSocket.
 *   Ce module NE contient PAS la boucle de tick (voir GameLoop).
 *   Il stocke et mute l'état du monde : joueurs (serpents), nourriture, épines, scores.
 *
 *   API publique :
 *     addPlayer(id, name)    → PlayerState
 *     removePlayer(id)
 *     applyInput(id, input)
 *     step()                 → WorldSnapshot
 *     getSnapshot()          → WorldSnapshot (lecture seule, sans avancer le tick)
 *     getPlayerCount()       → number
 *     isFull()               → boolean
 *     flushKills()           → { victim, killer }[]
 */

import {
  WORLD_WIDTH, WORLD_HEIGHT,
  PLAYER_INITIAL_RADIUS, PLAYER_BASE_SPEED,
  SEGMENT_SPACING, INITIAL_SEGMENTS,
  FOOD_COUNT, FOOD_RADIUS,
  THORN_COUNT, THORN_RADIUS,
  TICK_RATE_MS, FIXED_STEP_MS,
  MAX_PLAYERS_PER_ROOM,
} from '../shared/constants.js';

/** @typedef {import('../shared/types.js').PlayerState}   PlayerState */
/** @typedef {import('../shared/types.js').FoodState}     FoodState */
/** @typedef {import('../shared/types.js').ThornState}    ThornState */
/** @typedef {import('../shared/types.js').WorldSnapshot} WorldSnapshot */
/** @typedef {import('../shared/types.js').PlayerInput}   PlayerInput */
/** @typedef {import('../shared/types.js').Vec2}          Vec2 */

// ── Constantes ────────────────────────────────────────────────────────────────

const PLAYER_COLORS = [
  '#4cc9f0', '#7209b7', '#f72585', '#4361ee',
  '#3a0ca3', '#480ca8', '#b5179e', '#06d6a0',
];

const FOOD_COLORS = ['#f72585', '#4cc9f0', '#7209b7', '#06d6a0', '#fb8500'];

const SPEED_SCALE = TICK_RATE_MS / FIXED_STEP_MS; // ≈ 3 — px physiques par tick serveur

// Nombre de segments de tête ignorés pour la collision avec son propre corps
const SELF_COLLISION_SKIP = 5;

// Nombre max de pellets de nourriture issues d'un mort (évite le flood)
const MAX_DEATH_FOOD = 30;

// ── Identifiants ──────────────────────────────────────────────────────────────

let _uid = 0;
const nextId = () => String(++_uid);

// ── Utilitaires ───────────────────────────────────────────────────────────────

const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const circlesOverlap = (p1, r1, p2, r2) => {
  const dx = p1.x - p2.x;
  const dy = p1.y - p2.y;
  return dx * dx + dy * dy < (r1 + r2) * (r1 + r2);
};

// ── Classe principale ──────────────────────────────────────────────────────────

export class Room {
  constructor() {
    /** @type {Map<string, PlayerState>} */
    this._players = new Map();

    /** @type {Map<string, Vec2>} Direction normalisée par joueur */
    this._inputs = new Map();

    /** @type {FoodState[]} */
    this._food = [];

    /** @type {ThornState[]} */
    this._thorns = [];

    /** @type {{ victim: string, killer: string }[]} */
    this._kills = [];

    /** @type {number} */
    this._tick = 0;

    this._colorIdx = 0;
    this._initWorld();
  }

  // ── API publique ───────────────────────────────────────────────────────────

  /**
   * @param {string} id
   * @param {string} name
   * @returns {PlayerState}
   */
  addPlayer(id, name) {
    const color = PLAYER_COLORS[this._colorIdx++ % PLAYER_COLORS.length];
    const spawnX = rand(200, WORLD_WIDTH - 200);
    const spawnY = rand(200, WORLD_HEIGHT - 200);

    const segments = [];
    for (let i = 0; i < INITIAL_SEGMENTS; i++) {
      segments.push({ x: spawnX - i * SEGMENT_SPACING, y: spawnY });
    }

    const player = { id, name, segments, radius: PLAYER_INITIAL_RADIUS, score: 0, color };
    this._players.set(id, player);
    this._inputs.set(id, { x: 1, y: 0 }); // direction initiale : droite
    return player;
  }

  /** @param {string} id */
  removePlayer(id) {
    this._players.delete(id);
    this._inputs.delete(id);
  }

  /**
   * @param {string}      id
   * @param {PlayerInput} input
   */
  applyInput(id, input) {
    if (!this._inputs.has(id)) return;
    const { x, y } = input.direction;
    const len = Math.hypot(x, y);
    if (len > 0) {
      this._inputs.set(id, { x: x / len, y: y / len });
    }
  }

  /**
   * Avance la simulation d'un tick et retourne le snapshot résultant.
   * @returns {WorldSnapshot}
   */
  step() {
    this._tick++;
    this._movePlayers();
    this._resolveFood();
    this._resolveBodyCollisions();
    this._resolveThorns();
    return this.getSnapshot();
  }

  /**
   * @returns {WorldSnapshot}
   */
  getSnapshot() {
    return {
      tick:    this._tick,
      players: [...this._players.values()].map(p => ({
        ...p,
        segments: p.segments.map(s => ({ ...s })),
      })),
      food:    this._food.map(f => ({ ...f, position: { ...f.position } })),
      thorns:  this._thorns.map(t => ({ ...t, position: { ...t.position } })),
    };
  }

  /** @returns {number} */
  getPlayerCount() { return this._players.size; }

  /** @returns {boolean} */
  isFull() { return this._players.size >= MAX_PLAYERS_PER_ROOM; }

  /**
   * @returns {{ victim: string, killer: string }[]}
   */
  flushKills() {
    const kills = this._kills;
    this._kills = [];
    return kills;
  }

  // ── Initialisation ────────────────────────────────────────────────────────

  _initWorld() {
    for (let i = 0; i < FOOD_COUNT; i++) this._food.push(this._makeFood());
    for (let i = 0; i < THORN_COUNT; i++) this._thorns.push(this._makeThorn());
  }

  /** @returns {FoodState} */
  _makeFood() {
    return {
      id:       nextId(),
      position: { x: rand(0, WORLD_WIDTH), y: rand(0, WORLD_HEIGHT) },
      color:    FOOD_COLORS[Math.floor(Math.random() * FOOD_COLORS.length)],
    };
  }

  /** @returns {ThornState} */
  _makeThorn() {
    return {
      id:       nextId(),
      position: { x: rand(THORN_RADIUS, WORLD_WIDTH - THORN_RADIUS), y: rand(THORN_RADIUS, WORLD_HEIGHT - THORN_RADIUS) },
      radius:   THORN_RADIUS,
    };
  }

  // ── Physique ──────────────────────────────────────────────────────────────

  _movePlayers() {
    for (const [id, player] of this._players) {
      const dir = this._inputs.get(id) ?? { x: 1, y: 0 };
      const head = player.segments[0];

      head.x = clamp(head.x + dir.x * PLAYER_BASE_SPEED * SPEED_SCALE, 0, WORLD_WIDTH);
      head.y = clamp(head.y + dir.y * PLAYER_BASE_SPEED * SPEED_SCALE, 0, WORLD_HEIGHT);

      for (let i = 1; i < player.segments.length; i++) {
        const prev = player.segments[i - 1];
        const curr = player.segments[i];
        const dx = prev.x - curr.x;
        const dy = prev.y - curr.y;
        const dist = Math.hypot(dx, dy);
        if (dist > SEGMENT_SPACING) {
          const ratio = (dist - SEGMENT_SPACING) / dist;
          curr.x += dx * ratio;
          curr.y += dy * ratio;
        }
      }
    }
  }

  _resolveFood() {
    const consumed = new Set();
    for (const player of this._players.values()) {
      const head = player.segments[0];
      for (const food of this._food) {
        if (consumed.has(food.id)) continue;
        if (!circlesOverlap(head, player.radius, food.position, FOOD_RADIUS)) continue;
        player.score += 1;
        const tail = player.segments[player.segments.length - 1];
        player.segments.push({ x: tail.x, y: tail.y });
        consumed.add(food.id);
      }
    }
    if (consumed.size === 0) return;
    this._food = this._food.filter(f => !consumed.has(f.id));
    this._spawnFood();
  }

  _spawnFood() {
    while (this._food.length < FOOD_COUNT) this._food.push(this._makeFood());
  }

  _resolveBodyCollisions() {
    const dead = new Set();
    const players = [...this._players.values()];

    for (const player of players) {
      if (dead.has(player.id)) continue;
      const head = player.segments[0];

      for (const other of players) {
        if (dead.has(other.id)) continue;
        const startIdx = player.id === other.id ? SELF_COLLISION_SKIP : 0;
        for (let i = startIdx; i < other.segments.length; i++) {
          if (circlesOverlap(head, player.radius, other.segments[i], other.radius)) {
            dead.add(player.id);
            this._scatterSegments(player, other.id === player.id ? null : other.id);
            break;
          }
        }
        if (dead.has(player.id)) break;
      }
    }

    for (const id of dead) {
      this._players.delete(id);
      this._inputs.delete(id);
    }
  }

  _resolveThorns() {
    const dead = [];
    for (const player of this._players.values()) {
      const head = player.segments[0];
      for (const thorn of this._thorns) {
        if (circlesOverlap(head, player.radius, thorn.position, thorn.radius)) {
          dead.push(player);
          break;
        }
      }
    }
    for (const player of dead) {
      if (!this._players.has(player.id)) continue; // déjà mort ce tick
      this._scatterSegments(player, null);
      this._players.delete(player.id);
      this._inputs.delete(player.id);
    }
  }

  /**
   * Convertit les segments d'un serpent mort en nourriture éparpillée.
   * @param {PlayerState} player
   * @param {string|null} killerId
   */
  _scatterSegments(player, killerId) {
    const spawnCount = Math.min(player.segments.length, MAX_DEATH_FOOD);
    for (let i = 0; i < spawnCount; i++) {
      const seg = player.segments[i];
      this._food.push({
        id:       nextId(),
        position: { x: seg.x + rand(-6, 6), y: seg.y + rand(-6, 6) },
        color:    player.color,
      });
    }
    this._kills.push({ victim: player.id, killer: killerId ?? player.id });
  }
}
