import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { INITIAL_FIELDS, INITIAL_APIARIES, INITIAL_SATURN_TREATMENTS } from '../../js/data.js';
import { analyzeSpatialCoverage } from '../../js/map.js';
import {
  filterExchangeLots,
  buildFarmContactCard,
  generateQrMatrix,
  renderQrSvg,
  buildMigrationPassport,
} from '../../modules/passport-exchange/passport.mjs';

const reports = analyzeSpatialCoverage(INITIAL_FIELDS, INITIAL_APIARIES, INITIAL_SATURN_TREATMENTS, {
  directionDeg: 135,
  speedMs: 3.2,
}).fieldReports;

describe('passport-exchange (Юсупов А.А., ФТ-10/11/12)', () => {
  test('TC-PAS-01: фильтрация биржи по культуре и статусу ЕГРН', () => {
    const res = filterExchangeLots(reports, { cropId: 'sunflower', onlyVerified: true });
    assert.deepEqual(res.map((r) => r.field.id), ['fld-1']);
  });

  test('TC-PAS-02: регрессия BUG-02 — фильтр onlyDeficit использует deficitHives', () => {
    const res = filterExchangeLots(reports, { onlyDeficit: true });
    assert.equal(res.length, 6);
  });

  test('TC-PAS-03: регрессия BUG-02 — фильтр onlySafe исключает fld-3 (SAT-57-412) и fld-6', () => {
    const res = filterExchangeLots(reports, { onlySafe: true });
    assert.deepEqual(res.map((r) => r.field.id), ['fld-1', 'fld-2', 'fld-4', 'fld-5']);
  });

  test('TC-PAS-04: карточка контактов для неподтверждённого поля предупреждает и блокирует пасеку', () => {
    const card = buildFarmContactCard(INITIAL_FIELDS[5], reports[5]);
    assert.equal(card.canPlaceApiary, false);
    assert.equal(card.telHref, 'tel:+79051446122');
    assert.ok(card.placementWarning.length > 0);
  });

  test('TC-PAS-05: регрессия BUG-02 — карточка fld-3 отображает активный риск ФГИС «Сатурн»', () => {
    const card = buildFarmContactCard(INITIAL_FIELDS[2], reports[2]);
    assert.equal(card.saturnRisksCount, 1);
  });

  test('TC-PAS-06: детерминированный QR 21x21 и паспорт с предупреждением для fld-3', () => {
    const m1 = generateQrMatrix('APK-2026-TEST');
    const m2 = generateQrMatrix('APK-2026-TEST');
    assert.equal(m1.length, 21);
    assert.deepEqual(m1, m2);
    assert.ok(renderQrSvg('APK-2026-TEST').startsWith('<svg'));

    const safePassport = buildMigrationPassport({ field: INITIAL_FIELDS[0], apiary: INITIAL_APIARIES[0], fieldReport: reports[0] });
    assert.equal(safePassport.status, 'approved');
    assert.equal(safePassport.saturnProtocol.status, 'safe');

    const riskPassport = buildMigrationPassport({ field: INITIAL_FIELDS[2], apiary: INITIAL_APIARIES[2], fieldReport: reports[2] });
    assert.equal(riskPassport.status, 'needs_review');
    assert.deepEqual(riskPassport.saturnProtocol.conflicts, ['SAT-57-412']);
  });

  test('TC-PAS-07: блокировка выпуска паспорта без ЕГРН и без ветпаспорта', () => {
    assert.throws(() =>
      buildMigrationPassport({ field: INITIAL_FIELDS[5], apiary: INITIAL_APIARIES[4], fieldReport: reports[5] })
    );
    assert.throws(() =>
      buildMigrationPassport({
        field: INITIAL_FIELDS[0],
        apiary: { ...INITIAL_APIARIES[0], vetPassport: '' },
        fieldReport: reports[0],
      })
    );
  });
});
