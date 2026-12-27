/**
 * Модуль пространственного анализа опыления, агрометео (ΔT) и двусторонней экономики.
 * Автор: Зима Константин Валентинович
 * Трассировка: ФТ-07, ФТ-08, ФТ-09 -> UC-07, UC-08, UC-09 -> SD-02
 */

import { CROPS_DB, PESTICIDE_CLASSES } from '../../js/data.js';
import {
  calculateDualEconomics,
  calculateDeltaT,
  evaluateMeteoConditions,
  formatWindDirection,
} from '../../js/calculator.js';
import {
  datesOverlap,
  haversineKm,
  isPointInWindPlume,
  getPlumeLengthKm,
  analyzeSpatialCoverage,
} from '../../js/map.js';

export {
  CROPS_DB,
  PESTICIDE_CLASSES,
  calculateDualEconomics,
  calculateDeltaT,
  evaluateMeteoConditions,
  formatWindDirection,
  datesOverlap,
  haversineKm,
  isPointInWindPlume,
  getPlumeLengthKm,
  analyzeSpatialCoverage,
};

/**
 * Проверенный запуск пространственного анализа кластера и метеооценки (UC-07, UC-08).
 */
export function runClusterAnalytics(fields, apiaries, treatments, meteo = {}) {
  if (!Array.isArray(fields) || fields.length === 0) {
    throw new Error('Список полей не может быть пустым.');
  }
  if (!Array.isArray(apiaries)) {
    throw new Error('Список пасек должен быть массивом.');
  }
  if (!Array.isArray(treatments)) {
    throw new Error('Список обработок СЗР должен быть массивом.');
  }

  const tempC = Number(meteo.tempC ?? 22.4);
  const humidityPct = Number(meteo.humidityPct ?? 54);
  const windSpeedMs = Number(meteo.windSpeedMs ?? 3.2);
  const windDirDeg = Number(meteo.windDirDeg ?? 135);

  if (!Number.isFinite(tempC) || tempC < -45 || tempC > 60) {
    throw new Error(`Некорректная температура воздуха: ${meteo.tempC} °C.`);
  }
  if (!Number.isFinite(humidityPct) || humidityPct < 0 || humidityPct > 100) {
    throw new Error(`Некорректная влажность воздуха: ${meteo.humidityPct} %.`);
  }
  if (!Number.isFinite(windSpeedMs) || windSpeedMs < 0 || windSpeedMs > 50) {
    throw new Error(`Некорректная скорость ветра: ${meteo.windSpeedMs} м/с.`);
  }

  const windState = {
    directionDeg: ((windDirDeg % 360) + 360) % 360,
    speedMs: windSpeedMs,
  };

  const meteoStatus = evaluateMeteoConditions(tempC, humidityPct, windSpeedMs, windState.directionDeg);
  const analysis = analyzeSpatialCoverage(fields, apiaries, treatments, windState);
  const fieldReports = Array.isArray(analysis?.fieldReports) ? analysis.fieldReports : [];

  const fieldsAtRisk = fieldReports.filter(
    (r) =>
      Boolean(r.saturnRisk) ||
      (Array.isArray(r.saturnAlerts) && r.saturnAlerts.length > 0) ||
      (Array.isArray(r.risks) && r.risks.length > 0)
  ).length;
  const fieldsWithDeficit = fieldReports.filter(
    (r) => (Number(r.deficitHives ?? r.deficit) || 0) > 0
  ).length;
  const avgCoveragePct = fieldReports.length
    ? Math.round(fieldReports.reduce((acc, r) => acc + Math.min(100, Number(r.coveragePct) || 0), 0) / fieldReports.length)
    : 0;

  return {
    fieldReports,
    apiaryReports: analysis?.apiaryReports || [],
    windState,
    meteoStatus,
    summary: {
      totalFields: fields.length,
      totalApiaries: apiaries.length,
      totalTreatments: treatments.length,
      fieldsWithDeficit,
      fieldsAtRisk,
      avgCoveragePct,
      plumeLengthKm: Number(getPlumeLengthKm(windSpeedMs).toFixed(2)),
    },
  };
}

/**
 * Проверенный двусторонний расчёт экономики опыления (UC-09).
 */
export function evaluateFieldEconomics(params = {}) {
  const { cropId, areaHa, hives, baseYieldTonsHa, cropPriceRubTon, feePerHiveRub, honeyPriceRubKg } = params;
  if (!cropId || !CROPS_DB[cropId]) {
    throw new Error(`Неизвестная культура: "${cropId}".`);
  }
  const numArea = Number(areaHa);
  const numHives = Number(hives);
  if (!Number.isFinite(numArea) || numArea <= 0) {
    throw new Error('Площадь поля должна быть положительным числом.');
  }
  if (!Number.isFinite(numHives) || numHives < 0) {
    throw new Error('Количество пчелосемей не может быть отрицательным.');
  }

  return calculateDualEconomics({
    cropId,
    areaHa: numArea,
    hives: numHives,
    baseYieldTonsHa,
    cropPriceRubTon,
    feePerHiveRub,
    honeyPriceRubKg,
  });
}
