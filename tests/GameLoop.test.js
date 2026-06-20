/**
 * @module tests/GameLoop
 * @description Tests unitaires du module GameLoop (serveur).
 *   On utilise les fake timers de Jest pour contrôler setInterval.
 */

import { GameLoop } from '../server/GameLoop.js';
import { TICK_RATE_MS } from '../shared/constants.js';

describe('GameLoop', () => {
  let loop;
  let mockRoom;
  let onTick;

  beforeEach(() => {
    jest.useFakeTimers();
    mockRoom = { step: jest.fn(() => ({ tick: 1, players: [], food: [] })) };
    onTick = jest.fn();
    loop = new GameLoop(mockRoom, onTick);
  });

  afterEach(() => {
    loop.stop();
    jest.useRealTimers();
  });

  describe('start()', () => {
    it('appelle onTick après chaque TICK_RATE_MS', () => {
      // TODO
    });

    it('isRunning() retourne true', () => {
      // TODO
    });
  });

  describe('stop()', () => {
    it('arrête les appels à onTick', () => {
      // TODO
    });

    it('isRunning() retourne false', () => {
      // TODO
    });
  });
});
