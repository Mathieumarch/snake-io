/**
 * @module client/renderer/Renderer
 * @description Responsabilité unique : rendu de l'état du jeu sur un élément <canvas>.
 *
 *   Ce module NE contient aucune logique physique (pas de collision, pas de vitesse).
 *   Ce module NE fait aucun appel réseau.
 *   Ce module NE touche PAS le DOM hors du canvas passé en construction.
 *
 *   API publique :
 *     resize()                        — adapte le canvas à la fenêtre (mount + resize)
 *     render(state, localPlayerId)    — dessine une frame complète
 *     triggerDeathFlash()             — flash rouge à l'écran (appeler sur onDead)
 */

import { COLOR, FONT } from '../styles/tokens.js';
import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  FOOD_RADIUS,
  PLAYER_INITIAL_RADIUS,
  INITIAL_SEGMENTS,
} from '@shared/constants.js';

/** @typedef {import('@shared/types.js').GameState}   GameState */
/** @typedef {import('@shared/types.js').PlayerState} PlayerState */
/** @typedef {import('@shared/types.js').ThornState}  ThornState */
/** @typedef {import('@shared/types.js').FoodState}   FoodState */

// ── Constantes de rendu (visuelles, non partagées avec le serveur) ─────────

const GRID_CELL          = 100;  // px monde entre deux lignes de grille
const CAMERA_LERP        = 0.1;  // facteur de lissage de la caméra par frame
const CAMERA_SNAP_DIST   = 300;  // snap instantané si écart > N px (respawn, 1re frame)
const ZOOM_MIN           = 0.25; // zoom minimal atteint par le plus grand joueur
const ZOOM_MAX           = 1.2;  // zoom maximal pour le joueur au rayon minimum
const THORN_SPIKES       = 8;    // nombre de pointes d'une épine (×2 sommets)
const DEATH_FLASH_FRAMES = 30;   // durée du flash de mort (frames à 60 fps ≈ 0.5 s)

// Utilisées pour le rendu de texte — valeurs de rendu, pas des tokens de design
const TEXT_OUTLINE = 'rgba(0, 0, 0, 0.85)';
const GRADIENT_TRANSPARENT = 'rgba(0, 0, 0, 0)';

/** @param {number} v @returns {number} */
const snapToGrid = (v) => Math.floor(v / GRID_CELL) * GRID_CELL;

// ── Classe ─────────────────────────────────────────────────────────────────

export class Renderer {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    /** @type {HTMLCanvasElement} */
    this._canvas = canvas;

    /** @type {CanvasRenderingContext2D} */
    this._ctx = canvas.getContext('2d');

    /** @type {{ x: number, y: number, zoom: number }} */
    this._camera = { x: 0, y: 0, zoom: 1 };

    /** Compte à rebours du flash de mort (frames restantes). */
    this._deathFlashTimer = 0;
  }

  // ── API publique ───────────────────────────────────────────────────────────

  /** Adapte la résolution du canvas à la taille de la fenêtre. */
  resize() {
    this._canvas.width  = window.innerWidth;
    this._canvas.height = window.innerHeight;
  }

  /**
   * Dessine une frame complète à partir d'un GameState.
   * @param {GameState}   state
   * @param {string|null} localPlayerId
   */
  render(state, localPlayerId) {
    const local = state.players.find(p => p.id === localPlayerId) ?? null;
    if (local) {
      this._updateCamera(local);
    }

    const ctx = this._ctx;
    const { width, height } = this._canvas;
    ctx.fillStyle = COLOR.background;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(this._camera.zoom, this._camera.zoom);
    ctx.translate(-this._camera.x, -this._camera.y);

    this._drawBackground(ctx);
    this._drawFood(ctx, state.food);
    this._drawThorns(ctx, state.thorns ?? []);
    this._drawPlayers(ctx, state.players, localPlayerId);

    ctx.restore();

    if (this._deathFlashTimer > 0) {
      this._drawDeathFlash(ctx);
      this._deathFlashTimer -= 1;
    }
  }

  /**
   * Déclenche un flash rouge plein écran (effet de mort côté canvas).
   * À appeler depuis main.js sur network.onDead.
   */
  triggerDeathFlash() {
    this._deathFlashTimer = DEATH_FLASH_FRAMES;
  }

  // ── Caméra ─────────────────────────────────────────────────────────────────

  /**
   * Lisse la caméra vers le joueur local.
   * Snap instantané si la distance dépasse CAMERA_SNAP_DIST (1re frame, respawn).
   * Zoom = √(PLAYER_INITIAL_RADIUS / radius) pour agrandir la vue avec la taille.
   * @param {PlayerState} localPlayer
   */
  _updateCamera(localPlayer) {
    const head = localPlayer.segments[0];
    const tx   = head.x;
    const ty   = head.y;
    // Zoom out as the snake grows longer
    const snakeLen = localPlayer.segments.length;
    const tz = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX,
      Math.sqrt(INITIAL_SEGMENTS / snakeLen),
    ));
    const dist = Math.hypot(tx - this._camera.x, ty - this._camera.y);
    const lerp = dist > CAMERA_SNAP_DIST ? 1 : CAMERA_LERP;

    this._camera.x    += (tx - this._camera.x)    * lerp;
    this._camera.y    += (ty - this._camera.y)    * lerp;
    this._camera.zoom += (tz - this._camera.zoom) * CAMERA_LERP;
  }

  // ── Fond et grille ─────────────────────────────────────────────────────────

  /**
   * Remplit les limites du monde et trace la grille de jeu.
   * Seules les lignes visibles dans la fenêtre sont dessinées.
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawBackground(ctx) {
    ctx.fillStyle = COLOR.background;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    const { x, y, zoom } = this._camera;
    const halfW = this._canvas.width  / (2 * zoom);
    const halfH = this._canvas.height / (2 * zoom);

    ctx.strokeStyle = COLOR.grid;
    ctx.lineWidth   = 1 / zoom;
    ctx.beginPath();

    for (let gx = snapToGrid(x - halfW); gx <= x + halfW; gx += GRID_CELL) {
      ctx.moveTo(gx, Math.max(0,            y - halfH));
      ctx.lineTo(gx, Math.min(WORLD_HEIGHT, y + halfH));
    }
    for (let gy = snapToGrid(y - halfH); gy <= y + halfH; gy += GRID_CELL) {
      ctx.moveTo(Math.max(0,           x - halfW), gy);
      ctx.lineTo(Math.min(WORLD_WIDTH, x + halfW), gy);
    }
    ctx.stroke();
  }

  // ── Nourriture ─────────────────────────────────────────────────────────────

  /**
   * Dessine la nourriture en deux passes : halo semi-transparent puis noyau plein.
   * @param {CanvasRenderingContext2D} ctx
   * @param {FoodState[]} food
   */
  _drawFood(ctx, food) {
    ctx.globalAlpha = 0.28;
    for (const f of food) {
      ctx.beginPath();
      ctx.arc(f.position.x, f.position.y, FOOD_RADIUS * 2.2, 0, Math.PI * 2);
      ctx.fillStyle = f.color || COLOR.food;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of food) {
      ctx.beginPath();
      ctx.arc(f.position.x, f.position.y, FOOD_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = f.color || COLOR.food;
      ctx.fill();
    }
  }

  // ── Épines ─────────────────────────────────────────────────────────────────

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {ThornState[]} thorns
   */
  _drawThorns(ctx, thorns) {
    for (const thorn of thorns) {
      this._drawOneThorn(ctx, thorn);
    }
  }

  /**
   * Dessine une épine sous forme d'étoile à THORN_SPIKES branches.
   * @param {CanvasRenderingContext2D} ctx
   * @param {ThornState} thorn
   */
  _drawOneThorn(ctx, thorn) {
    const { x, y } = thorn.position;
    const r     = thorn.radius;
    const inner = r * 0.42;

    ctx.beginPath();
    for (let i = 0; i < THORN_SPIKES * 2; i++) {
      const angle = (i * Math.PI) / THORN_SPIKES - Math.PI / 2;
      const dist  = i % 2 === 0 ? r : inner;
      const px    = x + Math.cos(angle) * dist;
      const py    = y + Math.sin(angle) * dist;
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.closePath();

    ctx.globalAlpha = 0.92;
    ctx.fillStyle   = COLOR.danger;
    ctx.fill();
    ctx.strokeStyle = COLOR.uiMuted;
    ctx.lineWidth   = 1 / this._camera.zoom;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // ── Joueurs ─────────────────────────────────────────────────────────────────

  /**
   * Trie les joueurs par rayon croissant (plus petits derrière) et les dessine.
   * Le joueur local reçoit un anneau lumineux en dernier (au-dessus de tout).
   * @param {CanvasRenderingContext2D} ctx
   * @param {PlayerState[]} players
   * @param {string|null}   localPlayerId
   */
  _drawPlayers(ctx, players, localPlayerId) {
    // Shorter snakes drawn first (longer snakes appear on top)
    const sorted = [...players].sort((a, b) => a.segments.length - b.segments.length);
    for (const player of sorted) {
      this._drawPlayerBody(ctx, player, player.id === localPlayerId);
    }
    const local = players.find(p => p.id === localPlayerId);
    if (local) {
      this._drawLocalRing(ctx, local);
    }
  }

  /**
   * Dessine le serpent : corps épais en tracé continu, puis surbrillance sur la tête.
   * @param {CanvasRenderingContext2D} ctx
   * @param {PlayerState} player
   * @param {boolean}     isSelf
   */
  _drawPlayerBody(ctx, player, isSelf) {
    const { segments, radius: r, color } = player;
    if (!segments || segments.length === 0) return;

    ctx.shadowColor = isSelf ? COLOR.playerSelf : color;
    ctx.shadowBlur  = r * 0.5;

    // Corps : tracé épais reliant tous les segments
    ctx.beginPath();
    ctx.moveTo(segments[0].x, segments[0].y);
    for (let i = 1; i < segments.length; i++) {
      ctx.lineTo(segments[i].x, segments[i].y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth   = r * 2;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';
    ctx.stroke();

    // Surbrillance radiale sur la tête
    const head = segments[0];
    const grad = ctx.createRadialGradient(head.x - r * 0.3, head.y - r * 0.3, 0, head.x, head.y, r);
    grad.addColorStop(0, COLOR.glassMuted);
    grad.addColorStop(1, GRADIENT_TRANSPARENT);

    ctx.beginPath();
    ctx.arc(head.x, head.y, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.shadowBlur = 0;
    this._drawPlayerName(ctx, player.name, head.x, head.y, r);
  }

  /**
   * Anneau de sélection autour du joueur local (dessiné en dernier pour rester au-dessus).
   * @param {CanvasRenderingContext2D} ctx
   * @param {PlayerState} player
   */
  _drawLocalRing(ctx, player) {
    const head = player.segments[0];
    const gap  = 3 / this._camera.zoom;

    ctx.beginPath();
    ctx.arc(head.x, head.y, player.radius + gap, 0, Math.PI * 2);
    ctx.strokeStyle = COLOR.playerSelf;
    ctx.lineWidth   = 2 / this._camera.zoom;
    ctx.shadowColor = COLOR.playerSelf;
    ctx.shadowBlur  = 12 / this._camera.zoom;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  /**
   * Label centré au-dessus du cercle joueur. Taille proportionnelle au rayon, plafonnée.
   * @param {CanvasRenderingContext2D} ctx
   * @param {string} name
   * @param {number} x
   * @param {number} y
   * @param {number} radius
   */
  _drawPlayerName(ctx, name, x, y, radius) {
    const fontSize = Math.max(10, Math.min(radius * 0.38, 22));
    ctx.font         = `${FONT.weightBold} ${fontSize}px ${FONT.family}`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    const nameY      = y - radius - fontSize * 0.7;
    ctx.lineWidth    = 3;
    ctx.strokeStyle  = TEXT_OUTLINE;
    ctx.strokeText(name, x, nameY);
    ctx.fillStyle    = COLOR.ui;
    ctx.fillText(name, x, nameY);
  }

  // ── Effet de mort ──────────────────────────────────────────────────────────

  /**
   * Superpose un voile rouge en fondu sur tout l'écran (espace écran, hors caméra).
   * @param {CanvasRenderingContext2D} ctx
   */
  _drawDeathFlash(ctx) {
    const { width, height } = this._canvas;
    ctx.save();
    ctx.globalAlpha = (this._deathFlashTimer / DEATH_FLASH_FRAMES) * 0.55;
    ctx.fillStyle   = COLOR.danger;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}
