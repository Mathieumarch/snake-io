/**
 * @module shared/types
 * @description Définitions de types JSDoc partagées entre client et serveur.
 *   Ce fichier ne contient que des @typedef — aucune logique, aucun export de valeur.
 */

/**
 * Position dans l'espace de jeu.
 * @typedef {Object} Vec2
 * @property {number} x
 * @property {number} y
 */

/**
 * État d'un joueur (serpent) tel que transmis sur le réseau.
 * @typedef {Object} PlayerState
 * @property {string}  id       - Identifiant unique (UUID)
 * @property {string}  name     - Pseudonyme affiché
 * @property {Vec2[]}  segments - Positions de tous les segments ; segments[0] = tête
 * @property {number}  radius   - Rayon de chaque segment (épaisseur visuelle du serpent)
 * @property {number}  score
 * @property {string}  color    - Couleur CSS hex
 */

/**
 * État d'une unité de nourriture.
 * @typedef {Object} FoodState
 * @property {string} id
 * @property {Vec2}   position
 * @property {string} color
 */

/**
 * Snapshot de l'état du monde envoyé aux clients à chaque tick.
 * @typedef {Object} WorldSnapshot
 * @property {number}        tick       - Numéro de tick serveur
 * @property {PlayerState[]} players
 * @property {FoodState[]}   food
 * @property {ThornState[]}  [thorns]   - Épines statiques (incluses si le serveur les envoie)
 */

/**
 * Entrée joueur envoyée par le client au serveur.
 * @typedef {Object} PlayerInput
 * @property {Vec2}   direction  - Vecteur normalisé de déplacement
 * @property {number} timestamp  - Timestamp client en ms
 */

/**
 * Épine (malus) : obstacle statique qui réduit la masse d'un joueur au contact.
 * @typedef {Object} ThornState
 * @property {string} id
 * @property {Vec2}   position
 * @property {number} radius
 */

/**
 * État complet du monde, incluant les épines.
 * Utilisé par GameEngine (client) et GameLoop (serveur).
 * @typedef {Object} GameState
 * @property {number}        tick
 * @property {PlayerState[]} players
 * @property {FoodState[]}   food
 * @property {ThornState[]}  thorns
 */

/**
 * Message WebSocket générique.
 * @typedef {Object} WsMessage
 * @property {string} type    - Nom de l'événement (voir shared/events.js)
 * @property {*}      payload - Données liées à l'événement
 */
