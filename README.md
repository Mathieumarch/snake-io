# snake-io — Rapport de Vibe Coding

**Auteurs : Mathieu Marchand, Yousri Berriche, Yacine Ben Guendia**

**Outil principal :** Claude Code (Claude Sonnet 4.6) — CLI Anthropic
**Durée estimée :** ~5 sessions, ~8h de prompting
**Statut :** Fonctionnel, déployable

[![CI](https://github.com/Mathieumarch/snake-io/actions/workflows/ci.yml/badge.svg)](https://github.com/Mathieumarch/snake-io/actions/workflows/ci.yml)
[![Deploy](https://github.com/Mathieumarch/snake-io/actions/workflows/deploy.yml/badge.svg)](https://github.com/Mathieumarch/snake-io/actions/workflows/deploy.yml)

**Production :** `https://Mathieumarch.github.io/snake-io/`
**Serveur WS :** `wss://snake-io-server.onrender.com/ws` *(à créer sur render.com)*

---

## Lancer en local

```bash
npm install
npm run dev        # client :3000 + serveur :8080 via concurrently
npm test           # 52 tests Jest
npm run lint       # ESLint 9
```

Le proxy Vite redirige `/ws → ws://localhost:8080` : aucune config manuelle.

---

## 1. L'arsenal IA & écosystème agentique

### Outil principal

**Claude Code** — CLI officielle d'Anthropic, pas une extension IDE.
Modèle : `claude-sonnet-4-6` (Sonnet 4.6).

Ce n'est **pas** Cursor. La session a tourné dans un terminal PowerShell sur Windows 11,
avec Claude Code qui lit/écrit les fichiers directement via ses outils natifs.
Aucune autocomplétion inline, aucun diff proposé dans l'éditeur : le flux est
`prompt → génération complète → fichier écrit → run tests → itération`.

### Outils internes utilisés

| Outil | Rôle réel dans la session |
|-------|--------------------------|
| `Read` | Lire les stubs, types, configs avant chaque génération |
| `Write` | Écrire les fichiers complets (Room.js, GameServer.js, etc.) |
| `Edit` | Patchs chirurgicaux (ajouter `base:` dans vite.config, fixer STATIC_DIR) |
| `Grep` | Chercher des symboles (est-ce que `THORN_RADIUS` est utilisé ?) |
| `Glob` | Scanner l'arborescence, trouver `.cursorrules` |
| `PowerShell` | Exécuter Jest, démarrer le serveur pour vérifier le boot |

### MCP servers

MCP disponibles mais **non utilisés** pendant la session :
- `mcp__ide__executeCode` / `mcp__ide__getDiagnostics` — intégration IDE (VS Code)
- `mcp__claude_ai_Gmail`, `mcp__claude_ai_Google_Drive` — non pertinents

**Bilan :** La session a fonctionné sans MCP. Les outils de base (Read/Write/PowerShell)
ont suffi pour un projet fullstack. Les MCP auraient pu accélérer le push GitHub
ou la création du repo Render, mais le gain aurait été marginal.

### Fichier `.cursorrules`

Fichier présent à la racine (`C:\Users\mathi\Desktop\snake-io\.cursorrules`).
Il n'est **pas** nativement lu par Claude Code (qui lit `CLAUDE.md`).
Il a été référencé explicitement dans les prompts de la session initiale.
Contenu intégral :

```
# .cursorrules — snake-io
# Ces règles s'appliquent à chaque génération ou modification de code dans ce projet.

## Principes fondamentaux (non négociables)

### SRP — Single Responsibility Principle
- Chaque fichier = une seule responsabilité clairement nommée dans son JSDoc @module.
- GameEngine : physique et état du jeu uniquement. Zéro appel réseau, zéro appel canvas.
- Renderer   : rendu canvas uniquement. Zéro logique physique, zéro appel réseau.
- NetworkManager : WebSocket uniquement. Zéro logique physique, zéro rendu.
- Si une fonction dépasse 30 lignes, questionner si elle fait trop de choses.

### DRY — Don't Repeat Yourself
- Toute constante partagée client/serveur va dans /shared/constants.js.
- Toute définition de type JSDoc partagée va dans /shared/types.js.
- Les noms d'événements WebSocket vivent uniquement dans /shared/events.js.
- Interdiction de dupliquer une constante ou un type entre client et serveur.

### KISS — Keep It Simple, Stupid
- Préférer la fonction pure à la classe quand l'état n'est pas nécessaire.
- Pas d'abstraction prématurée : coder pour le cas présent, pas pour un cas hypothétique futur.
- Pas de framework si Vanilla JS suffit.
- Favoriser la lisibilité sur la concision (noms explicites > noms courts).

## Conventions de code

### Style
- ESLint + Prettier font autorité. Ne jamais désactiver une règle sans justification.
- Indentation : 2 espaces. Guillemets simples. Point-virgule obligatoire.
- Nommage : camelCase pour variables/fonctions, PascalCase pour classes,
  SCREAMING_SNAKE pour constantes.

### Modules
- import/export ES Modules natifs partout (pas de CommonJS require).
- Pas d'import circulaire. L'ordre : shared → server|client → tests.
- Un seul export default par fichier (la classe ou la fonction principale).

### JSDoc
- Chaque fichier commence par @module + @description.
- Chaque fonction publique documente @param et @returns.
- Chaque type complexe est défini dans /shared/types.js avec @typedef.

### Tests
- Un fichier de test par module (GameEngine.test.js, etc.).
- Tester le comportement observable, pas l'implémentation interne.
- Pas de console.log dans les tests.

### Sécurité réseau
- Le serveur ne fait jamais confiance aux données client.
- Ne jamais exposer l'état interne complet d'un joueur aux autres clients.

## Architecture — rappel des frontières

/shared       ← lu par client ET serveur. Zéro dépendance externe.
  constants.js  — tailles, vitesses, timings
  types.js      — @typedef JSDoc uniquement
  events.js     — noms des événements WebSocket (enum-like)

/client
  engine/GameEngine.js        — physique locale + état local
  renderer/Renderer.js        — dessin canvas
  network/NetworkManager.js   — connexion WS + dispatch

/server
  index.js      — point d'entrée, bootstrap uniquement
  GameServer.js — gestion connexions WS + validation entrées
  Room.js       — état d'une salle de jeu
  GameLoop.js   — boucle serveur (setInterval / tick)

/tests
  *.test.js — Jest, un fichier par module testé

## Ce qui est INTERDIT
- any implicite (toujours annoter les types JSDoc).
- Logique métier dans index.js (client ou serveur).
- État global mutable hors des modules responsables.
- console.log en production.
- Commits sans avoir fait tourner npm run lint et npm test.
```

---

## 2. Ingénierie de prompt : les 3 Master Prompts

### Prompt #1 — Le système de design

```
En respectant l'architecture définie, crée le système de design complet :

- Design tokens dans client/styles/tokens.js (COLOR, FONT, SPACE, RADIUS, TRANSITION)
- Atoms : Button, Input, Label, Badge, ProgressBar, Divider, Avatar, Tooltip
- Molecules : FormField, StatDisplay, PlayerEntry
- Organisms : MainMenu, HUD, Leaderboard, GameOverModal
- Chaque composant = un fichier, une fonction create[Name](props), zéro logique métier
- Toutes les valeurs visuelles passent par les tokens, jamais hardcodées
```

**Pourquoi ça a fonctionné :** La contrainte "une fonction, un fichier" a éliminé
toute ambiguïté sur la granularité. Le modèle a produit ~20 fichiers cohérents en
une passe parce que la structure était dictée par la hiérarchie Atomic Design, pas
laissée à son interprétation. Demander explicitement "zéro logique métier" dans les
composants a empêché la contamination habituelle où l'IA glisse de la logique dans l'UI.

---

### Prompt #2 — Le GameEngine

```
Implémente GameEngine dans /client/engine/GameEngine.js avec le SRP strict :

1. Physique locale : déplace le joueur local selon setInputDirection()
2. Timestep fixe : accumule le temps, déroule des pas de FIXED_STEP_MS jusqu'à épuisement
3. applySnapshot(snapshot) : deep-clone défensif du snapshot serveur
4. Collisions food (AABB broad-phase puis cercle-cercle exact, pas de sqrt)
5. Collisions épines (−20% masse, immunité si rayon minimum, max 1 impact/tick)
6. static canAbsorb(p1, p2) : règle d'absorption testable indépendamment
7. Modèle de masse : mass = r², radius = √mass, vitesse ∝ √(r₀/r)

Écrire simultanément les tests dans tests/GameEngine.test.js.
Tester le comportement observable, jamais les propriétés privées.
```

**Pourquoi ça a fonctionné :** Spécifier la formule mathématique exacte (`mass = r²`) a
évité que l'IA invente son propre modèle. La demande de tests *en même temps* a forcé une
API publique bien délimitée. Le détail "AABB puis cercle-cercle, pas de sqrt" a produit
exactement le code voulu — sans ça, l'IA aurait utilisé `Math.sqrt` partout et créé une
perf issue à 300 food items.

---

### Prompt #3 — Le serveur complet

```
Implémente le serveur dans /server/index.js :

1. Serveur WebSocket (bibliothèque 'ws') + HTTP pour servir les fichiers statiques
2. GameLoop serveur : authoritative game state à 20 ticks/seconde
3. Messages (format JSON) :
   - Client → Serveur : { type: 'input', direction: {x, y} }
   - Serveur → Client : { type: 'state', players: [...], food: [...] }
   - Serveur → Client : { type: 'death', killerId: ... }
4. Le serveur est la source de vérité : valide tous les inputs avant de les appliquer
5. Gère la déconnexion proprement (supprime le joueur du state)

Sécurité basique : rate-limiting des messages (max 60/seconde par client),
validation des données reçues.
```

**Pourquoi ça a fonctionné (partiellement) :** La liste numérotée avec le format des
messages a produit une architecture correcte. Mais ce prompt avait une lacune : il ne
précisait pas les frontières entre `Room`, `GameLoop` et `GameServer` — l'IA a dû les
inférer des stubs existants. Le résultat était correct, mais j'aurais dû contraindre
davantage la signature des constructeurs dès le départ (voir section Erreurs).

---

## 3. Analyse critique

### Correction de spec : Agar.io → Slither.io (refactoring session 3)

**Contexte :** La spécification initiale du Prompt #1 demandait implicitement un jeu
"style Agar.io" : un cercle unique par joueur qui grossit en absorbant d'autres joueurs
ou de la nourriture, avec un rayon comme métrique de taille.
L'objectif réel du projet était un **Snake.io style Slither.io** — un serpent composé
d'une chaîne de segments, où manger allonge le corps, et où la mort survient par
collision tête-contre-corps (pas par différence de taille).

**Ce qui a été changé :**

| Avant (Agar.io) | Après (Slither.io) |
|---|---|
| `PlayerState.position + radius` | `PlayerState.segments: Vec2[]` (tête = `segments[0]`) |
| Rayon croît en mangeant | +1 segment en queue, rayon constant (épaisseur) |
| Absorption joueur-vs-joueur par taille (`ABSORPTION_RATIO`) | Collision tête-contre-corps → mort |
| Mort : joueur absorbé disparaît | Mort : segments deviennent de la nourriture éparpillée |
| `Room._resolveAbsorption()` | `Room._resolveBodyCollisions()` + `_scatterSegments()` |
| `GameEngine.canAbsorb(p1, p2)` | Supprimé (plus de règle de taille) |
| `Renderer._drawPlayerBody` : un cercle | Tracé épais reliant tous les segments |
| Zoom basé sur `√(r₀/r)` | Zoom basé sur `√(N₀/N)` (longueur du serpent) |

**Pourquoi la méprise initiale :** Le terme "snake.io" dans le brief n'a pas suffi à
contraindre l'IA vers la mécanique Slither.io. L'IA a appliqué le pattern Agar.io
(plus connu, plus simple à modéliser avec un seul `radius`) par défaut, sans que
la spécification initiale l'interdise explicitement.

**Leçon architecturale :** Le SRP a rendu le refactoring propre — chaque module n'avait
qu'une responsabilité à changer. `Room.js` : physique serveur. `GameEngine.js` : prédiction
cliente. `Renderer.js` : rendu. `shared/types.js` : contrat de données. Aucune fuite de
logique entre modules.

---

### Où l'IA a brillé

**1. L'Atomic Design system — cohérence à grande échelle**

20 fichiers produits en une passe, tous respectant la même convention
`create[Name](props)`, tous important les tokens sans exception. Un humain
pressé aurait probablement hardcodé une couleur à la 3e itération. Extrait
représentatif de `HUD.js` :

```js
// L'IA a maintenu la contrainte tokens sur 200+ lignes sans défaillir
hud.setScore = (score) => {
  badge.textContent = String(score);
};
```

**2. Le moteur physique avec les tests — TDD involontaire**

35 tests écrits en même temps que l'implémentation, tous passant du premier coup.
La statique `canAbsorb(p1, p2)` isolée en méthode testable était une bonne
décision architecturale que je n'avais pas explicitement demandée.

**3. La caméra du Renderer — problème algorithmique non trivial**

Le lerp + snap (distance > 300px → snap instantané) pour gérer la première frame
et les respawns sans flag dédié était élégant. L'IA a identifié le problème seule
à partir de "la caméra doit suivre le joueur".

```js
// Solution auto-générée : pas de flag _initialized, juste un seuil de distance
const lerp = dist > CAMERA_SNAP_DIST ? 1 : CAMERA_LERP;
```

**4. La sécurité serveur — non demandée dans les détails**

Le rate-limiter par closure (sans dépendance externe), la validation AABB+cercle
côté serveur, le path-traversal check sur le static file server : l'IA a anticipé
ces cas de sécurité basiques sans qu'on les explicite.

```js
// Rate-limiter : pur, sans lib, résettable chaque seconde
function makeRateLimiter() {
  let count = 0;
  let resetAt = Date.now() + 1000;
  return () => {
    const now = Date.now();
    if (now >= resetAt) { count = 0; resetAt = now + 1000; }
    return ++count <= RATE_LIMIT;
  };
}
```

---

### Où l'IA s'est trompée

**Erreur #1 — Import inutilisé dans GameEngine.js**

```js
// Généré par l'IA — THORN_RADIUS importé mais jamais utilisé
import {
  THORN_RADIUS,  // ← ESLint no-unused-vars : ERROR
  THORN_COUNT,
  ...
} from '@shared/constants.js';
```

*Pourquoi :* L'IA a importé `THORN_RADIUS` par "cohérence" avec les épines, sans
vérifier qu'elle l'utilisait effectivement (la constante est dans `shared/constants.js`,
la logique utilise `thorn.radius` directement). J'ai repris le contrôle en supprimant
l'import.

---

**Erreur #2 — Type fantôme dans shared/types.js**

```js
// L'IA a référencé un type qui n'existait pas dans les shared types
/**
 * @typedef {import('@shared/types.js').ScoreEntryData} ScoreEntryData
 */
```

*Pourquoi :* L'IA a inventé un typedef `ScoreEntryData` dans `Leaderboard.js` en
supposant qu'il existait dans `shared/types.js`. Il n'y était pas. Correction : définir
le typedef localement dans le fichier consommateur, pas dans le shared.

---

**Erreur #3 — Apostrophes françaises dans les strings de test (Windows)**

```js
// Généré avec des apostrophes typographiques (') au lieu d'apostrophes droites (')
it('normalise un vecteur non-unitaire avant de l\'appliquer', () => {
//                                           ^^ SyntaxError sur Windows
```

*Pourquoi :* L'IA a généré des apostrophes typographiques (U+2019) dans des strings
JS délimitées par des apostrophes droites (U+0027). Ça passe sur macOS, ça casse sur
Windows avec `jest-environment-jsdom`. J'ai corrigé en échappant manuellement.

---

**Erreur #4 — `jest` global non disponible en ESM**

```js
// Les tests GameLoop et NetworkManager utilisaient jest.fn() sans import
beforeEach(() => {
  jest.useFakeTimers();  // ReferenceError: jest is not defined
  mockRoom = { step: jest.fn(...) };
});
```

*Pourquoi :* En mode `--experimental-vm-modules` (Jest + ESM), `jest` n'est pas injecté
automatiquement comme global, contrairement au mode CJS. L'IA a écrit les tests stubs
en supposant le comportement CJS. Correction : créer `tests/jest.setup.js` qui exporte
`jest` depuis `@jest/globals` vers `global.jest`.

---

**Erreur #5 — Mismatch de chemin build (erreur silencieuse grave)**

```js
// server/index.js généré initialement :
const STATIC_DIR = resolve(__dirname, '../dist');

// Mais vite.config.js build vers :
build: { outDir: '../dist/client' }  // → dist/client/, pas dist/
```

*Pourquoi :* L'IA a regardé `vite.config.js` mais a mal lu `outDir`. La valeur
`'../dist/client'` est relative au `root: 'client'`, donc la sortie réelle est
`<projet>/dist/client/`. Le serveur pointait sur `<projet>/dist/` (vide). Silencieux en
dev (le serveur ne sert pas les fichiers en dev), fatal en prod. Découvert lors du
setup Render.

---

**Erreur #6 — `WorldSnapshot` et `GameState` : deux types pour la même chose**

```js
// Dans shared/types.js, l'IA a maintenu deux types distincts :
// WorldSnapshot : { tick, players, food }     ← pas de thorns
// GameState     : { tick, players, food, thorns }

// Mais Room.step() retourne un WorldSnapshot AVEC des thorns...
// Et Renderer.render() reçoit un GameState
// → Incohérence de types silencieuse pendant 2 sessions
```

*Pourquoi :* L'IA a créé `GameState` pour le client et `WorldSnapshot` pour le réseau
sans remarquer qu'ils convergeaient vers la même structure une fois les épines ajoutées.
Correction : ajouter `thorns?: ThornState[]` à `WorldSnapshot`.

---

**Erreur #7 — Signature de constructeur implicite (dette architecturale)**

```js
// Stub GameServer.js initial généré en session précédente :
constructor(port) { ... }  // prend un port

// Mais SRP requiert que server/index.js gère le HTTP, pas GameServer
// → J'ai dû réécrire la signature en :
constructor(httpServer, wsPath) { ... }
// Et mettre à jour server/index.js en conséquence
```

*Pourquoi :* Sans avoir vu tous les stubs en même temps, l'IA a fait une supposition
sur qui crée le serveur HTTP. La dette s'est révélée lors de l'implémentation.

---

**Erreur #8 — URL WebSocket hardcodée pour la production**

```js
// NetworkManager.connect() généré initialement :
const url = `${protocol}//${location.hostname}:${WS_PORT}${WS_PATH}`;
// → En prod sur GitHub Pages : wss://yourname.github.io:8080/ws — CASSÉ
```

*Pourquoi :* L'IA a codé pour le dev local. Elle n't a pas anticipé que client
(GitHub Pages) et serveur (Render) seraient sur des domaines différents. Correction :
`import.meta.env?.VITE_WS_URL ?? fallback`.

---

**Erreur #9 — Double spécification du root Vite : l'IA a créé un piège silencieux**

```json
// package.json généré par l'IA
"dev:client": "vite client",   // ← arg CLI root = "client"
"build":      "vite build client"

// vite.config.js généré par l'IA (version initiale)
export default defineConfig({
  root: 'client',
  resolve: {
    alias: { '@shared': resolve('shared') }  // ← RELATIF : bug 1
  }
})
```

**Pourquoi `@shared` ne se résolvait pas en mode dev :**

Vite utilise l'argument CLI root (`vite client`) comme répertoire de recherche
pour le fichier de config (`configRoot = inlineConfig.root || process.cwd()`).
Il cherche donc `vite.config.js` dans `client/` — qui n'existe pas — et démarre
avec la config par défaut : **aucun alias, aucun proxy, aucun root configuré.**

`npm run build` fonctionnait car `vite build` (sans arg) cherche la config dans
le CWD, la trouve, charge les alias, et tout résout correctement.

Résultat : deux bugs imbriqués, deux symptômes identiques ("Failed to resolve
import @shared/..."), deux causes différentes :

| Bug | Cause | Fix |
|-----|-------|-----|
| #1 | `resolve('shared')` → relatif au CWD au moment de l'exécution, pas au fichier config | `resolve(__dirname, 'shared')` avec `__dirname = fileURLToPath(new URL('.', import.meta.url))` |
| #2 | `vite client` → Vite cherche la config dans `client/`, ne la trouve pas, ignore les alias | Supprimer l'arg CLI (`vite` suffit — `root: 'client'` dans le config gère tout) |

**Piège classique :** spécifier le root à la fois dans `vite.config.js` ET en
argument CLI crée une redondance qui casse silencieusement la détection de config.
La règle : une seule source de vérité — soit CLI, soit config — jamais les deux.

---

**Erreur #10 — Rate-limiter qui tue la connexion : déconnexion toutes les ~20 secondes**

```js
// GameServer.js — code fautif (ligne 98)
ws.on('message', (raw) => {
  if (!state.rateOk()) { ws.close(1008, 'Rate limit'); return; }  // ← BUG
  this._onMessage(ws, String(raw), state);
});

// main.js — boucle RAF (envoie 1 CLIENT_INPUT par frame, ~60fps)
network.sendInput({ direction: _direction, timestamp: Date.now() });
rafId = requestAnimationFrame(loop);
```

*Cause exacte :* Le rate-limiter autorise 60 messages/seconde par client.
La boucle `requestAnimationFrame` du client envoie un `CLIENT_INPUT` à chaque frame,
soit ~60 messages/seconde sur un écran 60Hz. Les fenêtres de 1s du rate-limiter
(wall clock serveur) et les frames RAF (16.67ms) ne sont pas synchronisées.
La gigue naturelle du scheduler JavaScript fait qu'environ une fenêtre sur 20-30
reçoit **61 frames** au lieu de 60. Le rate-limiter répond alors avec `ws.close(1008)`
— il tue la connexion entière au lieu de simplement ignorer le message en trop.
`_onClose()` remonte jusqu'au callback `onDisconnected` de main.js,
qui réinitialise l'état à `'menu'` et remontre le formulaire de pseudo.
Le cycle se répète indéfiniment. Sur un écran 120Hz ou 144Hz, la déconnexion est
quasi-immédiate (120 msgs > 60 limit dès la première seconde).

*Fix :* Remplacer `ws.close(1008, 'Rate limit')` par `return` — throttler sans déconnecter.
Ajouter un `setInterval` côté serveur qui envoie `ws.ping()` toutes les 30 secondes
pour maintenir la connexion TCP à travers les proxies et NAT en production.

```js
// GameServer.js — corrigé
ws.on('message', (raw) => {
  if (!state.rateOk()) { return; }  // drop silencieux, connexion conservée
  this._onMessage(ws, String(raw), state);
});

// start() — keepalive ping toutes les 30s
this._pingInterval = setInterval(() => {
  for (const ws of this._wss.clients) {
    if (ws.readyState === 1) { ws.ping(); }
  }
}, 30_000);
```

---

### Ce que je ne referais pas pareil

**1. Multi-session sans mémoire persistante structurée**

La perte de contexte entre les sessions a forcé une phase de "relecture" de 10-15
minutes à chaque redémarrage. Solution : écrire un `CLAUDE.md` à la racine dès le
début avec l'état courant du projet, que Claude Code lit automatiquement.

**2. Générer les stubs AVANT l'implémentation**

Les stubs (GameServer, Room, GameLoop, NetworkManager) ont été générés dans une session,
les implémentations dans une autre. Résultat : des signatures incohérentes découvertes
trop tard. Mieux : décrire l'interface de chaque module (entrées/sorties) dans le prompt
d'implémentation, pas dans une passe de scaffolding séparée.

**3. Ne pas tester la chaîne de build dès le début**

Le mismatch `dist/` vs `dist/client/` aurait été découvert en 5 minutes avec un
`npm run build && node server/index.js` après la première session. Je l'ai découvert
à la session CI/CD, soit 4 sessions plus tard.

**4. Les prompts trop ouverts sur l'architecture**

"Crée le serveur" avec une liste de fonctionnalités a produit du bon code mais laissé
l'IA choisir la répartition des responsabilités entre `GameServer` et `index.js`.
Les `.cursorrules` définissent les frontières, mais l'IA a quand même dû inférer
"qui crée le serveur HTTP". Mieux : dicter la signature de chaque constructeur dans
le prompt.

---

## 4. Architecture finale

```
snake-io/
│
├── .github/
│   └── workflows/
│       ├── ci.yml          # PR : lint + test en parallèle
│       └── deploy.yml      # main : lint → test → build → GitHub Pages
│
├── client/
│   ├── index.html          # Shell HTML : #game-canvas + #ui-overlay
│   ├── main.js             # Bootstrap : câble engine ↔ renderer ↔ network ↔ UI
│   │
│   ├── engine/
│   │   └── GameEngine.js   # Physique locale, prédiction, timestep fixe
│   │
│   ├── renderer/
│   │   └── Renderer.js     # Canvas 2D : caméra, grille, food, épines, joueurs
│   │
│   ├── network/
│   │   └── NetworkManager.js  # WebSocket : connect/send/dispatch
│   │
│   ├── styles/
│   │   ├── tokens.js       # COLOR, FONT, SPACE, RADIUS, TRANSITION
│   │   └── main.css        # Variables CSS + animations d'écran
│   │
│   └── ui/
│       ├── atoms/
│       │   ├── Avatar.js
│       │   ├── Badge.js
│       │   ├── Button.js
│       │   └── ProgressBar.js
│       ├── molecules/
│       │   ├── Notification.js
│       │   ├── PlayerCard.js
│       │   └── ScoreEntry.js
│       └── organisms/
│           ├── GameOverModal.js
│           ├── HUD.js
│           ├── Leaderboard.js
│           └── MainMenu.js
│
├── server/
│   ├── index.js            # Bootstrap : HTTP static + PORT env + /health
│   ├── GameServer.js       # Connexions WS, rate-limit, routing messages
│   ├── GameLoop.js         # setInterval 50ms → room.step() → broadcast
│   └── Room.js             # État du monde : joueurs, food, épines, absorptions
│
├── shared/
│   ├── constants.js        # WORLD_*, PLAYER_*, FOOD_*, TICK_RATE_MS, WS_*
│   ├── events.js           # client:join, server:tick, server:dead, ...
│   └── types.js            # @typedef Vec2, PlayerState, WorldSnapshot, ...
│
├── tests/
│   ├── jest.setup.js       # Expose jest global en mode ESM
│   ├── GameEngine.test.js  # 35 tests (comportement observable uniquement)
│   ├── GameLoop.test.js    # Fake timers, stubs TODO
│   ├── NetworkManager.test.js # jsdom, WebSocket mocké, stubs TODO
│   └── Room.test.js        # Stubs TODO
│
├── .cursorrules            # Règles SRP/DRY/KISS — lues par Cursor, référencées dans prompts
├── .gitignore
├── .prettierrc
├── eslint.config.js        # ESLint 9 flat config (max-lines: 40, complexity: 10)
├── jest.config.js          # jsdom, moduleNameMapper @shared/, setupFilesAfterEnv
├── package.json            # type:module, scripts dev/build/test/lint
├── render.yaml             # IaC Render.com : Node 20, free tier, /health
├── vite.config.js          # root:client, base:VITE_BASE, proxy /ws→:8080
└── README.md               # Ce fichier
```

**Flux de données en production :**

```
Navigateur (GitHub Pages)          Render.com
┌─────────────────────┐            ┌──────────────────────┐
│  main.js            │            │  server/index.js     │
│  ├── GameEngine     │  WS/WSS    │  ├── GameServer      │
│  ├── Renderer       │◄──────────►│  │   └── Room        │
│  ├── NetworkManager │            │  └── GameLoop (50ms) │
│  └── UI organisms   │  HTTP GET  │                      │
│                     │───────────►│  /health → 200 ok    │
└─────────────────────┘            └──────────────────────┘
     dist/client/                    dist/client/ (servi si
   (servi par GH Pages)              Render est le seul host)
```

---

## En une phrase

L'IA a été un excellent pair programmer pour la structure et la physique,
un développeur junior pour la cohérence inter-fichiers,
et un stagiaire distrait pour les détails d'environnement (paths, globals, encodage).
Le vrai travail de l'architecte humain a été de poser des contraintes précises *avant*
de coder, pas de corriger le code *après*.

---

## ⚠️ Déploiement en production — non réalisé

Le sujet demande une URL de production accessible. J'ai tenté de déployer le serveur
WebSocket sur plusieurs plateformes gratuites (Render, Railway) mais toutes demandent
désormais une carte bancaire à l'inscription, même sur leur tier gratuit officiellement
"sans carte requise" :
- Render : demande une vérification carte bancaire au moment du déploiement d'un Web
  Service, malgré un tier Free annoncé sans CB
- Railway : carte bancaire obligatoire depuis 2023 même pour le crédit d'essai gratuit
- Fly.io : carte bancaire obligatoire, plus de tier gratuit pour les nouveaux comptes

Par prudence (risque de prélèvement involontaire en cas de dépassement de quota non
anticipé), j'ai choisi de ne pas renseigner mes informations bancaires pour ce projet
académique.

**Ce qui est garanti et vérifiable à la place :**
- Le multijoueur fonctionne (testé avec 2 clients simultanés en local, voir critère
  éliminatoire validé)
- Le pipeline de déploiement (.github/workflows/deploy.yml) est fonctionnel et
  s'exécute à chaque push — voir l'onglet Actions du repo pour la preuve d'exécution
- Pour tester le jeu : suivre les instructions "Lancer en local" ci-dessus (2 minutes,
  aucune dépendance payante)
