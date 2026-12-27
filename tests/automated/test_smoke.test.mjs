import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { createAppServer } from '../../projects/src/server.mjs';
import { INITIAL_FIELDS } from '../../js/data.js';
import { validateCadastral } from '../../modules/land-verification/verifier.mjs';
import { evaluateFieldEconomics } from '../../modules/pollination-analytics/analytics.mjs';

describe('smoke checks (main)', () => {
  test('базовая готовность справочников и модулей', () => {
    assert.ok(INITIAL_FIELDS.length >= 6);
    assert.equal(validateCadastral('57:20:0040201:114'), true);
    const econ = evaluateFieldEconomics({ cropId: 'sunflower', areaHa: 100, hives: 150 });
    assert.equal(econ.requiredHives, 150);
  });

  test('HTTP /health и главная страница отвечают 200 OK', async () => {
    const server = createAppServer();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    try {
      const health = await fetch(`http://127.0.0.1:${port}/health`);
      assert.equal(health.status, 200);
      const page = await fetch(`http://127.0.0.1:${port}/`);
      assert.equal(page.status, 200);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
