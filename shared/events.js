/**
 * @module shared/events
 * @description Noms d'événements WebSocket utilisés comme protocole client ↔ serveur.
 *   Importer uniquement depuis ce fichier — jamais écrire une string d'événement en dur.
 */

// Client → Serveur
export const CLIENT_JOIN    = 'client:join';     // payload: { name: string }
export const CLIENT_INPUT   = 'client:input';    // payload: PlayerInput
export const CLIENT_LEAVE   = 'client:leave';    // payload: vide

// Serveur → Client
export const SERVER_JOINED  = 'server:joined';   // payload: { playerId: string, worldSnapshot: WorldSnapshot }
export const SERVER_TICK    = 'server:tick';     // payload: WorldSnapshot
export const SERVER_DEAD    = 'server:dead';     // payload: { killedBy: string }
export const SERVER_ERROR   = 'server:error';    // payload: { message: string }
