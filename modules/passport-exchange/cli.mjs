import assert from 'node:assert/strict';
import { INITIAL_FIELDS, INITIAL_APIARIES, INITIAL_SATURN_TREATMENTS } from '../../js/data.js';
import { analyzeSpatialCoverage } from '../../js/map.js';
import {
  filterExchangeLots,
  buildFarmContactCard,
  generateQrMatrix,
  buildMigrationPassport,
} from './passport.mjs';

const args = process.argv.slice(2);
const analysis = analyzeSpatialCoverage(INITIAL_FIELDS, INITIAL_APIARIES, INITIAL_SATURN_TREATMENTS, {
  directionDeg: 135,
  speedMs: 3.0,
});
const reports = analysis.fieldReports;

if (args.includes('--check')) {
  console.log('=== [passport-exchange] Проверка сценариев UC-10 / UC-11 / UC-12 ===');

  // 1. Фильтрация биржи
  const onlyVerified = filterExchangeLots(reports, { onlyVerified: true });
  assert.equal(onlyVerified.length, 4);
  const onlySunflower = filterExchangeLots(reports, { cropId: 'sunflower' });
  assert.equal(onlySunflower.length, 1);
  console.log(`[PASS] Фильтры биржи работают: подтверждено ${onlyVerified.length}, подсолнечник ${onlySunflower.length}.`);

  // 2. Карточка контактов для подтверждённого и неподтверждённого поля
  const verifiedCard = buildFarmContactCard(INITIAL_FIELDS[0], reports[0]);
  assert.equal(verifiedCard.canPlaceApiary, true);
  assert.ok(verifiedCard.telHref.startsWith('tel:+7'));
  const unverifiedCard = buildFarmContactCard(INITIAL_FIELDS[5], reports[5]);
  assert.equal(unverifiedCard.canPlaceApiary, false);
  assert.ok(unverifiedCard.placementWarning.length > 0);
  console.log('[PASS] Карточки контактов корректно формируют tel: и блокировку ЕГРН.');

  // 3. QR-матрица детерминирована 21x21
  const m1 = generateQrMatrix('APK-TEST-1');
  const m2 = generateQrMatrix('APK-TEST-1');
  assert.equal(m1.length, 21);
  assert.deepEqual(m1, m2);

  // 4. Паспорт для подтверждённого поля
  const passport = buildMigrationPassport({
    field: INITIAL_FIELDS[0],
    apiary: INITIAL_APIARIES[0],
    fieldReport: reports[0],
  });
  assert.ok(passport.passportNumber.startsWith('APK-2026-'));
  assert.ok(passport.qrSvg.startsWith('<svg'));
  console.log(`[PASS] Выпущен Паспорт-договор ${passport.passportNumber} со статусом "${passport.status}".`);

  // 5. Негативный: блокировка выпуска паспорта на неподтверждённом участке
  assert.throws(() =>
    buildMigrationPassport({
      field: INITIAL_FIELDS[5],
      apiary: INITIAL_APIARIES[4],
      fieldReport: reports[5],
    })
  );
  // 6. Негативный: нет ветпаспорта
  assert.throws(() =>
    buildMigrationPassport({
      field: INITIAL_FIELDS[0],
      apiary: { ...INITIAL_APIARIES[0], vetPassport: '' },
      fieldReport: reports[0],
    })
  );
  console.log('[PASS] Заблокирован выпуск паспорта без ЕГРН и без ветпаспорта пасеки.');
} else {
  console.log('Использование: node modules/passport-exchange/cli.mjs --check');
  console.log(`Доступно заявок на бирже: ${reports.length}`);
}
