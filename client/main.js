/**
 * @module client/main
 * @description Bootstrap uniquement — câble UI ↔ engine ↔ network.
 *   Zéro logique métier : tout est délégué aux modules spécialisés.
 */

import { GameEngine }      from './engine/GameEngine.js';
import { Renderer }        from './renderer/Renderer.js';
import { NetworkManager }  from './network/NetworkManager.js';
import { createMainMenu }  from './ui/organisms/MainMenu.js';
import { createHUD }       from './ui/organisms/HUD.js';
import { createLeaderboard }   from './ui/organisms/Leaderboard.js';
import { createGameOverModal } from './ui/organisms/GameOverModal.js';
import { PLAYER_INITIAL_RADIUS, PLAYER_MAX_RADIUS } from '@shared/constants.js';

/** @typedef {import('@shared/types.js').WorldSnapshot} WorldSnapshot */

// ── DOM ────────────────────────────────────────────────────────────────────

const canvas  = /** @type {HTMLCanvasElement} */ (document.getElementById('game-canvas'));
const overlay = /** @type {HTMLElement} */       (document.getElementById('ui-overlay'));

// ── Modules ────────────────────────────────────────────────────────────────

const engine  = new GameEngine();
const renderer = new Renderer(canvas);
const network  = new NetworkManager();

// ── UI organisms (instances persistantes, remontées à chaque partie) ───────

const hud          = createHUD();
const leaderboard  = createLeaderboard();
const gameOverModal = createGameOverModal({ onRespawn: handleRespawn });

// ── État ───────────────────────────────────────────────────────────────────

/** @type {'menu'|'connecting'|'playing'|'dead'} */
let gameState = 'menu';

/** Pseudo conservé pour pré-remplir le MainMenu après une mort. */
let playerName = '';

/** @type {number|null} */
let rafId = null;

let lastFrameTime = 0;

/** Timestamp du dernier refresh du leaderboard (throttle à 1 s). */
let lastLeaderboardTime = 0;

/** Direction normalisée courante, mise à jour par mousemove. */
let _direction = { x: 0, y: 0 };

// ── Bootstrap ──────────────────────────────────────────────────────────────

renderer.resize();
window.addEventListener('resize', () => renderer.resize());

window.addEventListener('mousemove', (e) => {
  if (gameState !== 'playing') { return; }
  const rect = canvas.getBoundingClientRect();
  const dx = e.clientX - (rect.left + rect.width / 2);
  const dy = e.clientY - (rect.top  + rect.height / 2);
  const len = Math.hypot(dx, dy);
  if (len > 0) { _direction = { x: dx / len, y: dy / len }; }
});

// ── Network callbacks ──────────────────────────────────────────────────────

/**
 * @param {string}         playerId
 * @param {WorldSnapshot}  snapshot
 */
network.onJoined = (playerId, snapshot) => {
  engine.init(playerId);
  engine.applySnapshot(snapshot);
  gameState = 'playing';
  showGameUI();
  startLoop();
};

/** @param {WorldSnapshot} snapshot */
network.onSnapshot = (snapshot) => {
  engine.applySnapshot(snapshot);
  refreshHUD();
  const now = performance.now();
  if (now - lastLeaderboardTime >= 1000) {
    lastLeaderboardTime = now;
    refreshLeaderboard();
  }
};

/** @param {string} killedBy */
network.onDead = (killedBy) => {
  if (gameState !== 'playing') return;
  gameState = 'dead';
  renderer.triggerDeathFlash();
  const local = engine.getLocalPlayer();
  gameOverModal.setKiller(killedBy);
  gameOverModal.setStats(local?.score ?? 0, computeRank(engine.getState(), local?.id));
  showGameOver();
};

network.onDisconnected = () => {
  if (gameState !== 'playing') return;
  stopLoop();
  gameState = 'menu';
  mountMainMenu();
};

// ── RAF loop ───────────────────────────────────────────────────────────────

function startLoop() {
  lastFrameTime = performance.now();
  rafId = requestAnimationFrame(loop);
}

function stopLoop() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

/** @param {number} now */
function loop(now) {
  const delta = now - lastFrameTime;
  lastFrameTime = now;
  engine.setInputDirection(_direction);
  engine.tick(delta);
  network.sendInput({ direction: _direction, timestamp: Date.now() });
  const state = engine.getState();
  if (state) { renderer.render(state, engine.getLocalPlayer()?.id ?? null); }
  rafId = requestAnimationFrame(loop);
}

// ── Screen management ──────────────────────────────────────────────────────

/**
 * @param {string} [defaultName]
 */
function mountMainMenu(defaultName = '') {
  overlay.innerHTML = '';
  canvas.classList.remove('canvas--visible');
  const menu = createMainMenu({ onJoin: handleJoin, defaultName });
  menu.classList.add('screen-enter');
  overlay.appendChild(menu);
}

function showGameUI() {
  overlay.innerHTML = '';
  // Re-ajouter .screen-enter force le rejeu de l'animation lors d'une remontée DOM.
  hud.classList.remove('screen-enter');
  leaderboard.classList.remove('screen-enter');
  void hud.offsetWidth; // reflow pour relancer l'animation
  hud.classList.add('screen-enter');
  leaderboard.classList.add('screen-enter');
  overlay.append(hud, leaderboard);
  canvas.classList.add('canvas--visible');
}

function showGameOver() {
  stopLoop();
  gameOverModal.className = 'game-over-modal screen-enter';
  overlay.appendChild(gameOverModal);
}

// ── Action handlers ────────────────────────────────────────────────────────

/** @param {string} name */
function handleJoin(name) {
  playerName = name;
  gameState = 'connecting';
  network.connect(name);
}

function handleRespawn() {
  gameOverModal.classList.replace('screen-enter', 'screen-exit');
  gameOverModal.addEventListener('animationend', () => {
    gameOverModal.remove();
    engine.reset();
    network.disconnect();
    gameState = 'menu';
    mountMainMenu(playerName);
  }, { once: true });
}

// ── HUD & Leaderboard ──────────────────────────────────────────────────────

function refreshHUD() {
  const local = engine.getLocalPlayer();
  if (!local) return;
  hud.setScore(local.score);
  hud.setRank(`#${computeRank(engine.getState(), local.id)}`);
  const range = PLAYER_MAX_RADIUS - PLAYER_INITIAL_RADIUS;
  const progress = Math.max(0, (local.radius - PLAYER_INITIAL_RADIUS) / range) * 100;
  hud.setHealth(progress, 100);
}

function refreshLeaderboard() {
  const state = engine.getState();
  if (!state) return;
  const localId = engine.getLocalPlayer()?.id;
  const sorted = [...state.players].sort((a, b) => b.score - a.score).slice(0, 10);
  leaderboard.setEntries(
    sorted.map((p, i) => ({ rank: i + 1, name: p.name, score: p.score, isSelf: p.id === localId })),
  );
}

/**
 * @param {WorldSnapshot|null} state
 * @param {string|null|undefined} localId
 * @returns {number|string}
 */
function computeRank(state, localId) {
  if (!state || !localId) return '—';
  const sorted = [...state.players].sort((a, b) => b.score - a.score);
  const idx = sorted.findIndex(p => p.id === localId);
  return idx >= 0 ? idx + 1 : '—';
}

// ── Initial render ─────────────────────────────────────────────────────────

mountMainMenu();
