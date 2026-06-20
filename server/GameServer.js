/**
 * @module server/GameServer
 * @description Responsabilité unique : gestion des connexions WebSocket entrantes
 *   et validation des messages clients.
 *
 *   Ce module NE contient PAS d'état de jeu (pas de positions, pas de scores).
 *   Ce module NE contient PAS la boucle de jeu.
 *   Il route les messages validés vers la Room et la GameLoop.
 */

import { WebSocketServer } from 'ws';
import { Room }            from './Room.js';
import { GameLoop }        from './GameLoop.js';
import * as Events         from '../shared/events.js';

/** @typedef {import('ws').WebSocket} WS */
/** @typedef {import('../shared/types.js').WsMessage}     WsMessage */
/** @typedef {import('../shared/types.js').WorldSnapshot} WorldSnapshot */
/** @typedef {{ playerId: string|null, rateOk: () => boolean }} ClientState */

// ── Helpers (module-level, non-exportés) ─────────────────────────────────────

const RATE_LIMIT = 60; // messages par seconde max par client

function makeRateLimiter() {
  let count   = 0;
  let resetAt = Date.now() + 1000;
  return () => {
    const now = Date.now();
    if (now >= resetAt) { count = 0; resetAt = now + 1000; }
    return ++count <= RATE_LIMIT;
  };
}

/** @param {*} raw @returns {string|null} */
function validateName(raw) {
  if (typeof raw !== 'string') { return null; }
  const name = raw.trim().substring(0, 20);
  return name.length > 0 ? name : null;
}

/** @param {*} payload @returns {boolean} */
function isValidInput(payload) {
  if (!payload || typeof payload !== 'object') { return false; }
  const { direction } = payload;
  if (!direction || typeof direction !== 'object') { return false; }
  return Number.isFinite(direction.x) && Number.isFinite(direction.y);
}

// ── Classe principale ─────────────────────────────────────────────────────────

export class GameServer {
  /**
   * @param {import('http').Server} httpServer
   * @param {string}                wsPath
   */
  constructor(httpServer, wsPath) {
    /** @type {import('http').Server} */
    this._httpServer = httpServer;

    /** @type {string} */
    this._wsPath = wsPath;

    /** @type {Room} */
    this._room = new Room();

    /** @type {Map<string, WS>} playerId → socket */
    this._clients = new Map();

    /** @type {WebSocketServer|null} */
    this._wss = null;

    /** @type {GameLoop|null} */
    this._loop = null;

    /** @type {ReturnType<typeof setInterval>|null} */
    this._pingInterval = null;
  }

  // ── API publique ───────────────────────────────────────────────────────────

  start() {
    this._wss = new WebSocketServer({ server: this._httpServer, path: this._wsPath });
    this._wss.on('connection', (ws) => this._onConnection(ws));
    this._loop = new GameLoop(this._room, (snap) => this._onTick(snap));
    this._loop.start();
    this._pingInterval = setInterval(() => {
      for (const ws of this._wss.clients) {
        if (ws.readyState === 1) { ws.ping(); }
      }
    }, 30_000);
  }

  stop() {
    clearInterval(this._pingInterval);
    this._pingInterval = null;
    this._loop?.stop();
    this._wss?.close();
  }

  // ── Gestion des connexions ─────────────────────────────────────────────────

  /** @param {WS} ws */
  _onConnection(ws) {
    /** @type {ClientState} */
    const state = { playerId: null, rateOk: makeRateLimiter() };
    ws.on('message', (raw) => {
      if (!state.rateOk()) { return; }
      this._onMessage(ws, String(raw), state);
    });
    ws.on('close', () => this._onDisconnect(state));
  }

  /**
   * @param {WS}          ws
   * @param {string}      raw
   * @param {ClientState} state
   */
  _onMessage(ws, raw, state) {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!this._isValidMessage(msg)) { return; }
    this._route(ws, msg, state);
  }

  /**
   * @param {WS}          ws
   * @param {WsMessage}   msg
   * @param {ClientState} state
   */
  _route(ws, msg, state) {
    if (msg.type === Events.CLIENT_JOIN) {
      this._handleJoin(ws, msg.payload?.name, state);
    } else if (msg.type === Events.CLIENT_INPUT && state.playerId !== null) {
      if (isValidInput(msg.payload)) { this._room.applyInput(state.playerId, msg.payload); }
    } else if (msg.type === Events.CLIENT_LEAVE && state.playerId !== null) {
      this._onDisconnect(state);
      ws.close(1000, 'Client left');
    }
  }

  /**
   * @param {WS}          ws
   * @param {*}           rawName
   * @param {ClientState} state
   */
  _handleJoin(ws, rawName, state) {
    if (state.playerId !== null) { return; }
    if (this._room.isFull()) { ws.close(1013, 'Room full'); return; }
    const name = validateName(rawName);
    if (!name) { ws.close(1008, 'Invalid name'); return; }
    const id = `p${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    state.playerId = id;
    this._clients.set(id, ws);
    this._room.addPlayer(id, name);
    this._send(ws, Events.SERVER_JOINED, { playerId: id, worldSnapshot: this._room.getSnapshot() });
  }

  /** @param {ClientState} state */
  _onDisconnect(state) {
    if (state.playerId === null) { return; }
    const id = state.playerId;
    state.playerId = null;
    this._clients.delete(id);
    this._room.removePlayer(id);
  }

  // ── Tick ───────────────────────────────────────────────────────────────────

  /** @param {WorldSnapshot} snapshot */
  _onTick(snapshot) {
    this._broadcast(Events.SERVER_TICK, snapshot);
    for (const { victim, killer } of this._room.flushKills()) {
      this._notifyDeath(victim, killer, snapshot.players);
    }
  }

  /**
   * @param {string}   victimId
   * @param {string}   killerId
   * @param {import('../shared/types.js').PlayerState[]} players
   */
  _notifyDeath(victimId, killerId, players) {
    const ws = this._clients.get(victimId);
    this._clients.delete(victimId);
    this._room.removePlayer(victimId);
    if (!ws) { return; }
    const killer = players.find(p => p.id === killerId);
    this._send(ws, Events.SERVER_DEAD, { killedBy: killer?.name ?? '' });
  }

  // ── Validation & transport ─────────────────────────────────────────────────

  /** @param {*} data @returns {data is WsMessage} */
  _isValidMessage(data) {
    return data !== null && typeof data === 'object' && typeof data.type === 'string';
  }

  /**
   * @param {WS}    ws
   * @param {string} type
   * @param {*}      payload
   */
  _send(ws, type, payload) {
    if (ws.readyState !== 1) { return; }
    ws.send(JSON.stringify({ type, payload }));
  }

  /**
   * @param {string} type
   * @param {*}      payload
   */
  _broadcast(type, payload) {
    const msg = JSON.stringify({ type, payload });
    for (const ws of this._clients.values()) {
      if (ws.readyState === 1) { ws.send(msg); }
    }
  }
}
