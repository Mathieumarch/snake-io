/**
 * @module server/index
 * @description Point d'entrée serveur. Bootstrap uniquement :
 *   crée le serveur HTTP (fichiers statiques + fallback SPA),
 *   instancie GameServer pour les WebSockets et démarre l'écoute.
 *   Zéro logique métier ici.
 */

import http                                   from 'node:http';
import { createReadStream, existsSync }        from 'node:fs';
import { join, extname, resolve }              from 'node:path';
import { fileURLToPath }                       from 'node:url';
import { GameServer }                          from './GameServer.js';
import { WS_PORT, WS_PATH }                   from '../shared/constants.js';

// ── Chemins ───────────────────────────────────────────────────────────────────

const __dirname  = fileURLToPath(new URL('.', import.meta.url));
const STATIC_DIR = resolve(__dirname, '../dist/client');

// ── MIME ──────────────────────────────────────────────────────────────────────

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript',
  '.css':  'text/css',
  '.ico':  'image/x-icon',
  '.png':  'image/png',
  '.svg':  'image/svg+xml',
};

// ── Serveur de fichiers statiques ─────────────────────────────────────────────

/**
 * @param {string}                           filePath
 * @param {import('http').ServerResponse}    res
 */
function serveFile(filePath, res) {
  const type = MIME[extname(filePath)] ?? 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type });
  createReadStream(filePath).pipe(res);
}

/** @param {import('http').ServerResponse} res */
function serveFallback(res) {
  const indexPath = join(STATIC_DIR, 'index.html');
  if (existsSync(indexPath)) {
    res.writeHead(200, { 'Content-Type': MIME['.html'] });
    createReadStream(indexPath).pipe(res);
  } else {
    res.writeHead(503);
    res.end('Server not built — run: npm run build');
  }
}

/**
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse}  res
 */
function handleRequest(req, res) {
  if (req.url === '/health') { res.writeHead(200); res.end('ok'); return; }
  const url      = new URL(req.url ?? '/', 'http://localhost');
  const pathname = decodeURIComponent(url.pathname);
  const target   = pathname === '/' ? 'index.html' : pathname;
  const filePath = join(STATIC_DIR, target);
  if (!filePath.startsWith(STATIC_DIR)) { res.writeHead(403); res.end(); return; }
  if (existsSync(filePath)) { serveFile(filePath, res); } else { serveFallback(res); }
}

// ── Bootstrap ─────────────────────────────────────────────────────────────────

const httpServer = http.createServer(handleRequest);
const game       = new GameServer(httpServer, WS_PATH);

game.start();
const PORT = Number(process.env.PORT) || WS_PORT;
httpServer.listen(PORT, () => {
  console.warn(`[snake-io] listening on :${PORT}`);
});
