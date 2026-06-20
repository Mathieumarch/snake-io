/**
 * @module tests/Room
 * @description Tests unitaires du module Room (mécanique Snake.io, serveur).
 *   Pas de WebSocket, pas de boucle : on appelle step() directement.
 */

import { Room } from '../server/Room.js';
import {
  FOOD_COUNT,
  MAX_PLAYERS_PER_ROOM,
  PLAYER_INITIAL_RADIUS,
  INITIAL_SEGMENTS,
  FOOD_RADIUS,
} from '../shared/constants.js';

describe('Room', () => {
  let room;

  beforeEach(() => {
    room = new Room();
  });

  // ── addPlayer() ───────────────────────────────────────────────────────────

  describe('addPlayer()', () => {
    it('retourne un PlayerState avec INITIAL_SEGMENTS segments et le radius initial', () => {
      const player = room.addPlayer('p1', 'Alice');
      expect(player.segments).toHaveLength(INITIAL_SEGMENTS);
      expect(player.radius).toBe(PLAYER_INITIAL_RADIUS);
      expect(player.score).toBe(0);
    });

    it('les segments sont alignes horizontalement au spawn', () => {
      const player = room.addPlayer('p1', 'Alice');
      const y0 = player.segments[0].y;
      for (const seg of player.segments) {
        expect(seg.y).toBeCloseTo(y0, 5);
      }
    });

    it('incremente getPlayerCount()', () => {
      room.addPlayer('p1', 'Alice');
      expect(room.getPlayerCount()).toBe(1);
      room.addPlayer('p2', 'Bob');
      expect(room.getPlayerCount()).toBe(2);
    });
  });

  // ── removePlayer() ────────────────────────────────────────────────────────

  describe('removePlayer()', () => {
    it('decremente getPlayerCount()', () => {
      room.addPlayer('p1', 'Alice');
      room.removePlayer('p1');
      expect(room.getPlayerCount()).toBe(0);
    });

    it('ne plante pas si le joueur n\'existe pas', () => {
      expect(() => room.removePlayer('nonexistent')).not.toThrow();
    });
  });

  // ── isFull() ──────────────────────────────────────────────────────────────

  describe('isFull()', () => {
    it('retourne false tant que la limite n\'est pas atteinte', () => {
      room.addPlayer('p1', 'Alice');
      expect(room.isFull()).toBe(false);
    });

    it('retourne true quand MAX_PLAYERS_PER_ROOM est atteint', () => {
      for (let i = 0; i < MAX_PLAYERS_PER_ROOM; i++) {
        room.addPlayer(String(i), `Player${i}`);
      }
      expect(room.isFull()).toBe(true);
    });
  });

  // ── step() ────────────────────────────────────────────────────────────────

  describe('step()', () => {
    it('retourne un WorldSnapshot avec le bon numero de tick', () => {
      const snap = room.step();
      expect(snap.tick).toBe(1);
      room.step();
      expect(room.getSnapshot().tick).toBe(2);
    });

    it('le snapshot contient les joueurs avec leurs segments', () => {
      room.addPlayer('p1', 'Alice');
      const snap = room.step();
      expect(snap.players).toHaveLength(1);
      expect(snap.players[0].segments).toHaveLength(INITIAL_SEGMENTS);
    });

    it('la tete mange la food sur collision et ajoute un segment', () => {
      const player = room.addPlayer('p1', 'Alice');
      const head   = player.segments[0];
      // Placer une food pile sur la tete
      room._food = [{ id: 'f1', position: { x: head.x, y: head.y }, color: '#fff' }];
      // Stopper le mouvement pour que la tete ne bouge pas hors de la food
      room._inputs.set('p1', { x: 0, y: 0 });
      // On force quand même direction=0 mais _movePlayers avancera selon dir stockee
      // (La food est sur la tete : collision detectable même apres un petit mouvement)
      const before = player.segments.length;
      room.step();
      // Le nombre de segments doit avoir augmente (food absorbee)
      expect(player.segments.length).toBeGreaterThan(before);
    });

    it('manger une food incremente le score du joueur', () => {
      const player = room.addPlayer('p1', 'Alice');
      const head   = player.segments[0];
      room._food   = [{ id: 'f1', position: { x: head.x, y: head.y }, color: '#fff' }];
      room._inputs.set('p1', { x: 0, y: 0 });
      room.step();
      expect(player.score).toBeGreaterThan(0);
    });

    it('la nourriture consommee est retiree de la liste', () => {
      const player = room.addPlayer('p1', 'Alice');
      const head   = player.segments[0];
      room._food   = [{ id: 'f1', position: { x: head.x, y: head.y }, color: '#fff' }];
      room._inputs.set('p1', { x: 0, y: 0 });
      room.step();
      const ids = room._food.map(f => f.id);
      expect(ids).not.toContain('f1');
    });

    it('les serpents morts sont retires de la room et convertis en nourriture', () => {
      const p1 = room.addPlayer('p1', 'Snake1');
      const p2 = room.addPlayer('p2', 'Snake2');

      // Placer la tete de p1 directement sur un segment du corps de p2
      const targetSeg = p2.segments[1];
      p1.segments[0].x = targetSeg.x;
      p1.segments[0].y = targetSeg.y;

      // Figer les deux serpents (pas de mouvement)
      room._inputs.set('p1', { x: 0, y: 0 });
      room._inputs.set('p2', { x: 0, y: 0 });

      const foodBefore = room._food.length;
      room.step();

      // p1 doit etre mort
      expect(room.getPlayerCount()).toBe(1);
      expect(room.getSnapshot().players[0].id).toBe('p2');
      // Les segments de p1 deviennent de la nourriture
      expect(room._food.length).toBeGreaterThan(foodBefore);
    });

    it('flushKills() retourne les eliminations et vide la file', () => {
      const p1 = room.addPlayer('p1', 'Snake1');
      const p2 = room.addPlayer('p2', 'Snake2');

      const target = p2.segments[1];
      p1.segments[0].x = target.x;
      p1.segments[0].y = target.y;
      room._inputs.set('p1', { x: 0, y: 0 });
      room._inputs.set('p2', { x: 0, y: 0 });

      room.step();
      const kills = room.flushKills();
      expect(kills.length).toBeGreaterThan(0);
      expect(kills[0].victim).toBe('p1');

      // Deuxieme appel : vide
      expect(room.flushKills()).toHaveLength(0);
    });
  });

  // ── getSnapshot() ─────────────────────────────────────────────────────────

  describe('getSnapshot()', () => {
    it('retourne un snapshot sans avancer le tick', () => {
      const tick1 = room.getSnapshot().tick;
      const tick2 = room.getSnapshot().tick;
      expect(tick1).toBe(tick2);
    });

    it('le snapshot contient la nourriture et les epines initiales', () => {
      const snap = room.getSnapshot();
      expect(snap.food.length).toBe(FOOD_COUNT);
      expect(snap.thorns.length).toBeGreaterThan(0);
    });

    it('les segments dans le snapshot sont des copies (isolation)', () => {
      const player = room.addPlayer('p1', 'Alice');
      const snap   = room.getSnapshot();
      snap.players[0].segments[0].x = 9999;
      // L'etat interne ne doit pas avoir change
      expect(player.segments[0].x).not.toBe(9999);
    });
  });
});
