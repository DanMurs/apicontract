/**
 * Лёгкий HTTP-сервер «АпиКонтракт» без внешних зависимостей (для локального запуска, тестов и Docker).
 * Раздаёт статическое веб-приложение из корня репозитория (совместимо с GitHub Pages)
 * и предоставляет диагностические эндпоинты GET /health и GET /api/status.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  INITIAL_FIELDS,
  INITIAL_APIARIES,
  INITIAL_SATURN_TREATMENTS,
  INITIAL_LAND_DOCUMENTS,
} from '../../js/data.js';
import { LandVerificationService } from '../../modules/land-verification/verifier.mjs';
import { runClusterAnalytics } from '../../modules/pollination-analytics/analytics.mjs';
import { filterExchangeLots } from '../../modules/passport-exchange/passport.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

const ALLOWED_STATIC_PREFIXES = ['/css/', '/js/'];
const ALLOWED_STATIC_FILES = new Set(['/', '/index.html']);

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

export function createAppServer() {
  return http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = decodeURIComponent(reqUrl.pathname);

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, 405, { error: 'Method Not Allowed' });
      return;
    }

    if (pathname === '/health') {
      sendJson(res, 200, {
        status: 'ok',
        app: 'apicontract',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    if (pathname === '/api/status') {
      try {
        const verification = new LandVerificationService(INITIAL_FIELDS, INITIAL_LAND_DOCUMENTS);
        const analytics = runClusterAnalytics(INITIAL_FIELDS, INITIAL_APIARIES, INITIAL_SATURN_TREATMENTS, {
          tempC: 22.4,
          humidityPct: 54,
          windSpeedMs: 3.2,
          windDirDeg: 135,
        });
        const verifiedLots = filterExchangeLots(analytics.fieldReports, { onlyVerified: true });
        const safeLots = filterExchangeLots(analytics.fieldReports, { onlySafe: true });

        sendJson(res, 200, {
          status: 'ok',
          verification: verification.getSummary(),
          analytics: analytics.summary,
          exchange: {
            totalLots: analytics.fieldReports.length,
            verifiedLots: verifiedLots.length,
            safeLots: safeLots.length,
          },
        });
      } catch (err) {
        sendJson(res, 500, { status: 'error', message: err.message });
      }
      return;
    }

    const isRootFile = ALLOWED_STATIC_FILES.has(pathname);
    const isAllowedAsset = ALLOWED_STATIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
    if (!isRootFile && !isAllowedAsset) {
      sendJson(res, 404, { error: 'Not Found', path: pathname });
      return;
    }

    const relativeTarget = pathname === '/' ? 'index.html' : pathname.slice(1);
    const resolved = path.resolve(ROOT_DIR, relativeTarget);
    if (!resolved.startsWith(ROOT_DIR + path.sep)) {
      sendJson(res, 403, { error: 'Forbidden' });
      return;
    }

    fs.readFile(resolved, (err, data) => {
      if (err) {
        sendJson(res, 404, { error: 'Not Found', path: pathname });
        return;
      }
      const ext = path.extname(resolved).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      });
      if (req.method === 'HEAD') {
        res.end();
      } else {
        res.end(data);
      }
    });
  });
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const host = process.env.HOST || '0.0.0.0';
  const port = Number(process.env.PORT || 8000);
  const server = createAppServer();
  server.listen(port, host, () => {
    console.log(`АпиКонтракт запущен: http://${host}:${port} (health: /health, status: /api/status)`);
  });
}
