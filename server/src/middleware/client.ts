/**
 * Serves the built web client (TECH_SPEC 6.2; decisions D-222, D-223): the files of `staticDir` as they
 * are, and `index.html` for every other non-`/api` GET (or HEAD) whose path has no file extension, so
 * that client routes such as `/compare` or `/lists/<id>` load the single-page app (the SPA fallback).
 *
 * - Only when `staticDir` holds an `index.html` (TECH_SPEC 6.2); otherwise nothing is served.
 * - `/api` is never touched: unknown API paths stay the JSON 404 (D-108).
 * - A missing file with an extension (`/assets/missing.js`) is a 404, not `index.html`: a browser
 *   asking for a script must not get a page.
 * - Hashed build files under `/assets/` may be cached for a year; `index.html` is revalidated on each
 *   load (`no-cache`), so a new build is picked up at once.
 */
import fs from 'node:fs';
import path from 'node:path';
import express, { Router } from 'express';

const isApiPath = (p: string) => p === '/api' || p.startsWith('/api/');

/** The router serving the client, or null when `staticDir` has no `index.html`. */
export function clientRouter(staticDir: string): Router | null {
  const indexFile = path.join(staticDir, 'index.html');
  if (!fs.existsSync(indexFile)) return null;
  const router = Router();
  router.use((req, _res, next) => (isApiPath(req.path) ? next('router') : next()));
  router.use(
    express.static(staticDir, {
      index: false, // '/' goes to the fallback below, with its no-cache header
      setHeaders(res, file) {
        if (file.startsWith(path.join(staticDir, 'assets') + path.sep)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      },
    }),
  );
  router.use((req, res, next) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || path.extname(req.path) !== '') {
      next();
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexFile);
  });
  return router;
}
