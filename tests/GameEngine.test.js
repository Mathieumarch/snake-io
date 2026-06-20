/**
 * @module tests/GameEngine
 * @description Tests unitaires du GameEngine (mécanique Snake.io).
 *   On teste via getState() / getLocalPlayer() — jamais les propriétés privées.
 */

import { GameEngine } from '../client/engine/GameEngine.js';
import {
  PLAYER_INITIAL_RADIUS,
  SEGMENT_SPACING,
  INITIAL_SEGMENTS,
} from '../shared/constants.js';

// ── Helpers ────────────────────────────────────────────────────────────────

function makeSegments(x, y, count = 1) {
  const segs = [];
  for (let i = 0; i < count; i++) {
    segs.push({ x: x - i * SEGMENT_SPACING, y });
  }
  return segs;
}

function makePlayer(id, x, y, radius = PLAYER_INITIAL_RADIUS, score = 0) {
  return {
    id,
    name: id,
    segments: makeSegments(x, y, INITIAL_SEGMENTS),
    radius,
    score,
    color: '#fff',
  };
}

function makeSnapshot(players, food = [], thorns = []) {
  return { tick: 1, players, food, thorns };
}

function makeFood(id, x, y) {
  return { id, position: { x, y }, color: '#f00' };
}

function makeThorn(id, x, y, radius) {
  return { id, position: { x, y }, radius };
}

// ── Tests ──────────────────────────────────────────────────────────────────

describe('GameEngine', () => {
  let engine;

  beforeEach(() => {
    engine = new GameEngine();
  });

  // ── init() ───────────────────────────────────────────────────────────────

  describe('init()', () => {
    it('getState() retourne null avant tout applySnapshot', () => {
      engine.init('p1');
      expect(engine.getState()).toBeNull();
    });

    it('getLocalPlayer() retourne null avant tout applySnapshot', () => {
      engine.init('p1');
      expect(engine.getLocalPlayer()).toBeNull();
    });

    it('getLocalPlayer() retourne le joueur correspondant apres applySnapshot', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot([makePlayer('p1', 100, 100)]));
      const local = engine.getLocalPlayer();
      expect(local).not.toBeNull();
      expect(local.id).toBe('p1');
    });
  });

  // ── applySnapshot() ───────────────────────────────────────────────────────

  describe('applySnapshot()', () => {
    it('met a jour le state avec les segments du snapshot', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot([makePlayer('p1', 200, 300)]));
      const state = engine.getState();
      expect(state).not.toBeNull();
      expect(state.players).toHaveLength(1);
      expect(state.players[0].segments[0]).toEqual({ x: 200, y: 300 });
    });

    it('deep-clone le snapshot : muter la source ne modifie pas le state', () => {
      const original = makePlayer('p1', 100, 100);
      engine.init('p1');
      engine.applySnapshot(makeSnapshot([original]));
      original.segments[0].x = 9999;
      expect(engine.getState().players[0].segments[0].x).toBe(100);
    });

    it('initialise thorns a [] si le snapshot n\'en contient pas', () => {
      engine.init('p1');
      const snap = { tick: 1, players: [makePlayer('p1', 0, 0)], food: [] };
      engine.applySnapshot(snap);
      expect(engine.getState().thorns).toEqual([]);
    });

    it('conserve les thorns du snapshot', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot([], [], [makeThorn('t1', 50, 50, 15)]));
      expect(engine.getState().thorns).toHaveLength(1);
    });
  });

  // ── setInputDirection() ───────────────────────────────────────────────────

  describe('setInputDirection()', () => {
    it('normalise un vecteur non-unitaire avant de l\'appliquer', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot([makePlayer('p1', 1000, 1000)]));
      engine.setInputDirection({ x: 3, y: 4 }); // longueur 5
      engine.tick(16.67);
      const head = engine.getLocalPlayer().segments[0];
      const dist = Math.hypot(head.x - 1000, head.y - 1000);
      expect(dist).toBeLessThan(10);
    });

    it('accepte un vecteur zero sans erreur', () => {
      engine.setInputDirection({ x: 0, y: 0 });
    });

    it('ne deplace pas le serpent quand la direction est zero', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot([makePlayer('p1', 100, 100)]));
      engine.setInputDirection({ x: 0, y: 0 });
      engine.tick(16.67);
      const head = engine.getLocalPlayer().segments[0];
      expect(head.x).toBe(100);
      expect(head.y).toBe(100);
    });
  });

  // ── tick() ───────────────────────────────────────────────────────────────

  describe('tick()', () => {
    it('deplace la tete du serpent selon la direction d\'entree', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot([makePlayer('p1', 500, 500)]));
      engine.setInputDirection({ x: 1, y: 0 });
      engine.tick(16.67);
      const head = engine.getLocalPlayer().segments[0];
      expect(head.x).toBeGreaterThan(500);
      expect(head.y).toBe(500);
    });

    it('ne modifie pas les autres joueurs (prediction locale uniquement)', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot([
        makePlayer('p1', 500, 500),
        makePlayer('p2', 200, 200),
      ]));
      engine.setInputDirection({ x: 1, y: 0 });
      engine.tick(16.67);
      const p2 = engine.getState().players.find(p => p.id === 'p2');
      // La tete de p2 est a (200, 200) — non modifiee par la prediction locale de p1
      expect(p2.segments[0].x).toBe(200);
      expect(p2.segments[0].y).toBe(200);
    });

    it('clamp la tete dans les limites du monde', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot([makePlayer('p1', 10, 10)]));
      engine.setInputDirection({ x: -1, y: -1 });
      for (let i = 0; i < 200; i++) engine.tick(16.67);
      const head = engine.getLocalPlayer().segments[0];
      expect(head.x).toBeGreaterThanOrEqual(PLAYER_INITIAL_RADIUS);
      expect(head.y).toBeGreaterThanOrEqual(PLAYER_INITIAL_RADIUS);
    });

    it('les segments suivent la tete avec l\'espacement SEGMENT_SPACING', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot([makePlayer('p1', 500, 500)]));
      engine.setInputDirection({ x: 1, y: 0 });
      // Apres plusieurs ticks, les segments doivent etre espaces
      for (let i = 0; i < 30; i++) engine.tick(16.67);
      const segs = engine.getLocalPlayer().segments;
      for (let i = 1; i < segs.length; i++) {
        const dx   = segs[i - 1].x - segs[i].x;
        const dy   = segs[i - 1].y - segs[i].y;
        const dist = Math.hypot(dx, dy);
        expect(dist).toBeLessThanOrEqual(SEGMENT_SPACING + 1);
      }
    });
  });

  // ── reset() ───────────────────────────────────────────────────────────────

  describe('reset()', () => {
    it('remet getState() a null', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot([makePlayer('p1', 100, 100)]));
      engine.reset();
      expect(engine.getState()).toBeNull();
    });

    it('remet getLocalPlayer() a null', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot([makePlayer('p1', 100, 100)]));
      engine.reset();
      expect(engine.getLocalPlayer()).toBeNull();
    });

    it('permet un nouvel init() apres reset', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot([makePlayer('p1', 100, 100)]));
      engine.reset();
      engine.init('p2');
      engine.applySnapshot(makeSnapshot([makePlayer('p2', 200, 200)]));
      expect(engine.getLocalPlayer().id).toBe('p2');
    });
  });

  // ── Collision nourriture ──────────────────────────────────────────────────

  describe('Collision detection — Tete vs Nourriture', () => {
    it('consomme la food lorsque la tete chevauche la food', () => {
      engine.init('p1');
      // tete a (100,100) r=10, food a (105,100) r=6 : dist=5 < 16 -> overlap
      engine.applySnapshot(makeSnapshot(
        [makePlayer('p1', 100, 100)],
        [makeFood('f1', 105, 100)],
      ));
      engine.tick(16.67);
      expect(engine.getState().food).toHaveLength(0);
    });

    it('ne consomme pas la food sans chevauchement', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot(
        [makePlayer('p1', 100, 100)],
        [makeFood('f1', 300, 300)],
      ));
      engine.tick(16.67);
      expect(engine.getState().food).toHaveLength(1);
    });

    it('ajoute un segment en queue lorsqu\'une food est consommee', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot(
        [makePlayer('p1', 100, 100)],
        [makeFood('f1', 105, 100)],
      ));
      const before = engine.getLocalPlayer().segments.length;
      engine.tick(16.67);
      expect(engine.getLocalPlayer().segments.length).toBe(before + 1);
    });

    it('peut consommer plusieurs foods en un seul tick et ajoute autant de segments', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot(
        [makePlayer('p1', 100, 100)],
        [makeFood('f1', 103, 100), makeFood('f2', 100, 104), makeFood('f3', 300, 300)],
      ));
      const before = engine.getLocalPlayer().segments.length;
      engine.tick(16.67);
      const state = engine.getState();
      expect(state.food).toHaveLength(1);
      expect(state.food[0].id).toBe('f3');
      expect(engine.getLocalPlayer().segments.length).toBe(before + 2);
    });

    it('le joueur local ne consomme pas la food proche d\'un autre joueur', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot(
        [makePlayer('p1', 500, 500), makePlayer('p2', 100, 100)],
        [makeFood('f1', 105, 100)],
      ));
      engine.tick(16.67);
      expect(engine.getState().food).toHaveLength(1);
    });
  });

  // ── Score ─────────────────────────────────────────────────────────────────

  describe('Score calculation', () => {
    it('augmente le score de 1 par food consommee', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot(
        [makePlayer('p1', 100, 100, PLAYER_INITIAL_RADIUS, 0)],
        [makeFood('f1', 105, 100)],
      ));
      engine.tick(16.67);
      expect(engine.getLocalPlayer().score).toBe(1);
    });

    it('cumule le score sur plusieurs foods dans un meme tick', () => {
      engine.init('p1');
      engine.applySnapshot(makeSnapshot(
        [makePlayer('p1', 100, 100, PLAYER_INITIAL_RADIUS, 0)],
        [makeFood('f1', 103, 100), makeFood('f2', 100, 104)],
      ));
      engine.tick(16.67);
      expect(engine.getLocalPlayer().score).toBe(2);
    });
  });
});
