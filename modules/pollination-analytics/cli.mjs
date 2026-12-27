import assert from 'node:assert/strict';
import { INITIAL_FIELDS, INITIAL_APIARIES, INITIAL_SATURN_TREATMENTS } from '../../js/data.js';
import {
  runClusterAnalytics,
  evaluateFieldEconomics,
  datesOverlap,
  haversineKm,
} from './analytics.mjs';

const args = process.argv.slice(2);
const cluster = runClusterAnalytics(INITIAL_FIELDS, INITIAL_APIARIES, INITIAL_SATURN_TREATMENTS, {
  tempC: 22.4,
  humidityPct: 54,
  windSpeedMs: 4.2,
  windDirDeg: 135,
});

if (args.includes('--check')) {
  console.log('=== [pollination-analytics] Проверка сценариев UC-07 / UC-08 / UC-09 ===');

  assert.equal(cluster.summary.totalFields, INITIAL_FIELDS.length);
  assert.equal(cluster.meteoStatus.sprayLevel, 'danger');
  console.log(`[PASS] Пространственный анализ выполнен: среднее покрытие ${cluster.summary.avgCoveragePct}%, ветер > 4 м/с -> danger.`);

  // Проверка календарного разделения: ноябрьская обработка (2026-11-24) не пересекается с летним подсолнечником
  assert.equal(datesOverlap('2026-07-10', '2026-08-02', '2026-11-24', '2026-11-24'), false);
  assert.equal(datesOverlap('2026-06-15', '2026-07-12', '2026-06-20', '2026-06-24'), true);
  console.log('[PASS] Календарное пересечение дат исключает ложную тревогу для ноябрьской обработки.');

  // Расстояние гаверсинуса ~ 0 для совпадающей точки
  assert.ok(haversineKm(52.9, 37.3, 52.9, 37.3) < 0.0001);

  // Двусторонний калькулятор: нормальный случай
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
  assert.ok(econ.roiPct > 100);
  console.log(`[PASS] Экономика подсолнечника 100 га / 150 семей: ROI=${econ.roiPct}%, доход пасеки=${econ.beekeeperTotalIncomeRub} руб.`);

  // Негативные и граничные кейсы
  assert.throws(() => evaluateFieldEconomics({ cropId: 'unknown', areaHa: 50, hives: 10 }));
  assert.throws(() => evaluateFieldEconomics({ cropId: 'sunflower', areaHa: -5, hives: 10 }));
  assert.throws(() =>
    runClusterAnalytics(INITIAL_FIELDS, INITIAL_APIARIES, INITIAL_SATURN_TREATMENTS, { humidityPct: 140 })
  );
  const zeroFee = evaluateFieldEconomics({
    cropId: 'buckwheat',
    areaHa: 40,
    hives: 50,
    feePerHiveRub: 0,
  });
  assert.equal(zeroFee.roiPct, 0);
  console.log('[PASS] Отработаны граничный случай fee=0 (ROI=0%) и отказы по неверным входам.');
  console.log('Итог:', cluster.summary);
} else {
  console.log('Использование: node modules/pollination-analytics/cli.mjs --check');
  console.log('Сводка кластера:', cluster.summary);
}
