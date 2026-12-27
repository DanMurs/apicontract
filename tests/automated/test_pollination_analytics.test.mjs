import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { INITIAL_FIELDS, INITIAL_APIARIES, INITIAL_SATURN_TREATMENTS } from '../../js/data.js';
import {
  runClusterAnalytics,
  evaluateFieldEconomics,
  datesOverlap,
  calculateDeltaT,
  evaluateMeteoConditions,
  haversineKm,
} from '../../modules/pollination-analytics/analytics.mjs';

describe('pollination-analytics (Зима К.В., ФТ-07/08/09)', () => {
  test('TC-ANL-01: регрессия BUG-01 — сводка корректно считает дефициты и риски СЗР', () => {
    const res = runClusterAnalytics(INITIAL_FIELDS, INITIAL_APIARIES, INITIAL_SATURN_TREATMENTS, {
      tempC: 22.4,
      humidityPct: 54,
      windSpeedMs: 3.2,
      windDirDeg: 135,
    });
    assert.equal(res.summary.totalFields, 6);
    assert.equal(res.summary.fieldsWithDeficit, 6);
    assert.equal(res.summary.fieldsAtRisk, 1);
    assert.ok(res.summary.avgCoveragePct > 0 && res.summary.avgCoveragePct <= 100);
  });

  test('TC-ANL-02: ноябрьская обработка ФГИС «Сатурн» не пересекается с летним подсолнечником', () => {
    assert.equal(datesOverlap('2026-07-10', '2026-08-02', '2026-11-24', '2026-11-24'), false);
    assert.equal(datesOverlap('2026-06-15', '2026-07-12', '2026-06-20', '2026-06-24'), true);
  });

  test('TC-ANL-03: граничные пороги ветра 4.0 м/с и 4.1 м/с', () => {
    const ok = evaluateMeteoConditions(22, 54, 4.0, 135);
    const danger = evaluateMeteoConditions(22, 54, 4.1, 135);
    assert.notEqual(ok.sprayLevel, 'danger');
    assert.equal(danger.sprayLevel, 'danger');
  });

  test('TC-ANL-04: при температуре ниже 12 °C лёт пчёл минимальный', () => {
    const cold = evaluateMeteoConditions(8.0, 88, 1.2, 90);
    assert.equal(cold.flightLevel, 'danger');
  });

  test('TC-ANL-05: отклонение некорректных метеопараметров', () => {
    assert.throws(() => runClusterAnalytics(INITIAL_FIELDS, INITIAL_APIARIES, INITIAL_SATURN_TREATMENTS, { humidityPct: 140 }));
    assert.throws(() => runClusterAnalytics(INITIAL_FIELDS, INITIAL_APIARIES, INITIAL_SATURN_TREATMENTS, { tempC: 99 }));
    assert.throws(() => runClusterAnalytics([], INITIAL_APIARIES, INITIAL_SATURN_TREATMENTS, {}));
  });

  test('TC-ANL-06: двусторонний расчёт экономики подсолнечника и граничный fee=0', () => {
    const econ = evaluateFieldEconomics({
      cropId: 'sunflower',
      areaHa: 100,
      hives: 150,
      baseYieldTonsHa: 2.4,
      cropPriceRubTon: 32000,
      feePerHiveRub: 2500,
      honeyPriceRubKg: 240,
    });
    assert.equal(econ.requiredHives, 150);
    assert.equal(econ.saturationPct, 100);
    assert.equal(econ.roiPct, 473);
    assert.equal(econ.beekeeperTotalIncomeRub, 828600);

    const zeroFee = evaluateFieldEconomics({ cropId: 'sunflower', areaHa: 100, hives: 150, feePerHiveRub: 0 });
    assert.equal(zeroFee.roiPct, 0);
    assert.equal(Number.isFinite(zeroFee.roiPct), true);
  });

  test('TC-ANL-07: перегрузка медосбора при избытке семей', () => {
    const over = evaluateFieldEconomics({ cropId: 'sunflower', areaHa: 10, hives: 500 });
    assert.equal(over.isForageOvercrowded, true);
    assert.ok(over.honeyPerHiveKg < 16);
  });

  test('Геометрия и ΔT (формула Сталла): корректность диапазонов', () => {
    assert.ok(haversineKm(52.878, 37.395, 52.878, 37.395) < 1e-6);
    assert.ok(haversineKm(52.0, 37.0, 53.0, 37.0) > 100 && haversineKm(52.0, 37.0, 53.0, 37.0) < 115);
    const dt = calculateDeltaT(22, 54);
    assert.ok(dt > 4 && dt < 9);
  });
});
