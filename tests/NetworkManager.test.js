/**
 * @module tests/NetworkManager
 * @description Tests unitaires du module NetworkManager (client).
 *   WebSocket mocké via jsdom — on vérifie le protocole de messages, pas la socket réelle.
 */

import { NetworkManager } from '../client/network/NetworkManager.js';
import * as Events from '../shared/events.js';

describe('NetworkManager', () => {
  let nm;
  let mockSocket;

  beforeEach(() => {
    // Remplacer le constructeur global WebSocket par un mock
    mockSocket = {
      send: jest.fn(),
      close: jest.fn(),
      readyState: WebSocket.OPEN,
    };
    global.WebSocket = jest.fn(() => mockSocket);

    nm = new NetworkManager();
  });

  describe('connect()', () => {
    it('ouvre une WebSocket et envoie CLIENT_JOIN', () => {
      // TODO
    });
  });

  describe('sendInput()', () => {
    it('envoie CLIENT_INPUT sérialisé', () => {
      // TODO
    });

    it('ne fait rien si la socket est fermée', () => {
      // TODO
    });
  });

  describe('disconnect()', () => {
    it('envoie CLIENT_LEAVE puis ferme la socket', () => {
      // TODO
    });
  });

  describe('_onMessage()', () => {
    it('appelle onSnapshot à la réception de SERVER_TICK', () => {
      // TODO
    });

    it('appelle onDead à la réception de SERVER_DEAD', () => {
      // TODO
    });
  });
});
