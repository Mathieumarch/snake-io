/**
 * @module client/network/NetworkManager
 * @description Responsabilité unique : gestion de la connexion WebSocket.
 *
 *   Ce module NE contient aucune logique physique.
 *   Ce module NE dessine rien.
 *   Il ouvre/ferme la connexion WS, sérialise/désérialise les messages,
 *   et expose des callbacks pour que main.js câble les autres modules.
 */

import { WS_PORT, WS_PATH } from '@shared/constants.js';
import * as Events          from '@shared/events.js';

/** @typedef {import('@shared/types.js').WorldSnapshot} WorldSnapshot */
/** @typedef {import('@shared/types.js').PlayerInput}   PlayerInput */

export class NetworkManager {
  constructor() {
    /** @type {WebSocket|null} */
    this._socket = null;

    /** @type {boolean} */
    this._connected = false;

    /** @type {string} Nom du joueur local, conservé pour le message JOIN. */
    this._name = '';

    // ── Callbacks câblés par main.js ──────────────────────────────────────────

    /** @type {((playerId: string, snapshot: WorldSnapshot) => void)|null} */
    this.onJoined = null;

    /** @type {((snapshot: WorldSnapshot) => void)|null} */
    this.onSnapshot = null;

    /** @type {((killedBy: string) => void)|null} */
    this.onDead = null;

    /** @type {((message: string) => void)|null} */
    this.onError = null;

    /** @type {(() => void)|null} */
    this.onDisconnected = null;
  }

  // ── API publique ───────────────────────────────────────────────────────────

  /**
   * Ouvre la connexion WebSocket et envoie un message JOIN à l'ouverture.
   * @param {string} playerName
   */
  connect(playerName) {
    this._name = playerName;
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = import.meta.env?.VITE_WS_URL
      ?? `${protocol}//${location.hostname}:${WS_PORT}${WS_PATH}`;
    this._socket = new WebSocket(url);
    this._socket.addEventListener('open',    ()  => this._onOpen());
    this._socket.addEventListener('message', (e) => this._onMessage(e));
    this._socket.addEventListener('close',   ()  => this._onClose());
    this._socket.addEventListener('error',   ()  => this._socket?.close());
  }

  /**
   * Envoie l'entrée du joueur au serveur.
   * @param {PlayerInput} input
   */
  sendInput(input) {
    this._send(Events.CLIENT_INPUT, input);
  }

  /** Ferme proprement la connexion WebSocket. */
  disconnect() {
    if (!this._socket) { return; }
    this._send(Events.CLIENT_LEAVE, null);
    this._socket.close(1000, 'Bye');
    this._socket = null;
    this._connected = false;
  }

  /** @returns {boolean} */
  isConnected() {
    return this._connected;
  }

  // ── Gestion des messages entrants ──────────────────────────────────────────

  _onOpen() {
    this._connected = true;
    this._send(Events.CLIENT_JOIN, { name: this._name });
  }

  /** @param {MessageEvent} event */
  _onMessage(event) {
    let msg;
    try { msg = JSON.parse(event.data); } catch { return; }
    if (!msg || typeof msg.type !== 'string') { return; }
    this._dispatch(msg.type, msg.payload);
  }

  /**
   * @param {string} type
   * @param {*}      payload
   */
  _dispatch(type, payload) {
    if (type === Events.SERVER_JOINED) {
      this.onJoined?.(payload.playerId, payload.worldSnapshot);
    } else if (type === Events.SERVER_TICK) {
      this.onSnapshot?.(payload);
    } else if (type === Events.SERVER_DEAD) {
      this.onDead?.(payload?.killedBy ?? '');
    } else if (type === Events.SERVER_ERROR) {
      this.onError?.(payload?.message ?? '');
    }
  }

  _onClose() {
    this._socket = null;
    this._connected = false;
    this.onDisconnected?.();
  }

  /**
   * Sérialise et envoie un message WS au format { type, payload }.
   * @param {string} type
   * @param {*}      payload
   */
  _send(type, payload) {
    if (!this._socket || this._socket.readyState !== WebSocket.OPEN) { return; }
    this._socket.send(JSON.stringify({ type, payload }));
  }
}
