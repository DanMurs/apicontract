import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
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
import {
  filterExchangeLots,
  buildMigrationPassport,
} from '../../modules/passport-exchange/passport.mjs';
import { createAppServer } from '../../projects/src/server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const validXml = fs.readFileSync(path.resolve(__dirname, '../manual/test-data/sample_egrn_valid.xml'), 'utf8');

describe('integration (командный E2E и HTTP-сервер)', () => {
  test('TC-E2E-01: сквозной сценарий от неподтверждённого участка до Паспорта-договора', () => {
    const verification = new LandVerificationService(INITIAL_FIELDS, INITIAL_LAND_DOCUMENTS);
    assert.equal(verification.canPlaceApiaryOnField('fld-6').allowed, false);

    const sub = verification.submitDocument({
      fieldId: 'fld-6',
      cadastralNumber: '57:20:0060209:308',
      fileName: 'sample_egrn_valid.xml',
      contentBuffer: Buffer.from(validXml, 'utf8'),
    });
    assert.equal(verification.canPlaceApiaryOnField('fld-6').allowed, false);

    verification.moderateDocument({
      docId: sub.doc.id,
      actorRole: 'moderator',
      decision: 'approve',
      comment: 'E2E approval',
    });
    assert.equal(verification.canPlaceApiaryOnField('fld-6').allowed, true);

    const updatedFields = INITIAL_FIELDS.map((f) => verification.getField(f.id));
    const analytics = runClusterAnalytics(updatedFields, INITIAL_APIARIES, INITIAL_SATURN_TREATMENTS, {
      tempC: 22.4,
      humidityPct: 54,
      windSpeedMs: 3.0,
      windDirDeg: 135,
    });
    const verifiedLots = filterExchangeLots(analytics.fieldReports, { onlyVerified: true });
    assert.equal(verifiedLots.length, 5);

    const fld6Report = analytics.fieldReports.find((r) => r.field.id === 'fld-6');
    const passport = buildMigrationPassport({
      field: fld6Report.field,
      apiary: INITIAL_APIARIES[4],
      fieldReport: fld6Report,
    });
    assert.ok(passport.passportNumber.startsWith('APK-2026-'));
    assert.ok(passport.qrSvg.includes('<svg'));
  });

  test('HTTP-сервер: /health, /api/status, /index.html и 404 на неизвестный путь', async () => {
    const server = createAppServer();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;

    try {
      const h = await fetch(`${base}/health`);
      assert.equal(h.status, 200);
      const hJson = await h.json();
      assert.equal(hJson.status, 'ok');

      const s = await fetch(`${base}/api/status`);
      assert.equal(s.status, 200);
      const sJson = await s.json();
      assert.equal(sJson.analytics.totalFields, 6);
      assert.equal(sJson.analytics.fieldsAtRisk, 1);
      assert.equal(sJson.exchange.safeLots, 4);

      const idx = await fetch(`${base}/index.html`);
      assert.equal(idx.status, 200);
      const html = await idx.text();
      assert.ok(html.includes('АпиКонтракт'));

      const missing = await fetch(`${base}/nonexistent-route`);
      assert.equal(missing.status, 404);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
