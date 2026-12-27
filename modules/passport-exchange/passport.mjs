/**
 * Модуль биржи заявок, карточки контактов и Паспорта-договора кочёвки с SVG QR-кодом.
 * Автор: Юсупов Айдар Альбертович (@AidarYusupov)
 * Трассировка: ФТ-10, ФТ-11, ФТ-12 -> UC-10, UC-11, UC-12 -> SD-03
 */

import crypto from 'node:crypto';
import { CROPS_DB } from '../../js/data.js';

function getFieldDeficit(rep) {
  return Number(rep?.deficitHives ?? rep?.deficit) || 0;
}

function getSaturnAlerts(rep) {
  if (Array.isArray(rep?.saturnAlerts)) return rep.saturnAlerts;
  if (Array.isArray(rep?.risks)) return rep.risks;
  return [];
}

/**
 * Фильтрация заявок биржи контрактов (UC-10).
 */
export function filterExchangeLots(fieldReports = [], filters = {}) {
  const { cropId = 'all', onlyDeficit = false, onlySafe = false, onlyVerified = false } = filters;

  return fieldReports.filter((rep) => {
    const field = rep?.field || rep;
    if (!field) return false;

    if (cropId && cropId !== 'all' && field.cropId !== cropId) return false;
    if (onlyDeficit && !(getFieldDeficit(rep) > 0)) return false;
    if (onlySafe) {
      const hasRisk = Boolean(rep.saturnRisk) || getSaturnAlerts(rep).length > 0;
      if (hasRisk || field.pesticideSilenceConfirmed === false) return false;
    }
    if (onlyVerified && field.verificationStatus !== 'verified') return false;
    return true;
  });
}

/**
 * Формирует карточку контактов владельца поля для связи с агрономом (UC-11).
 */
export function buildFarmContactCard(field, fieldReport = null) {
  if (!field || !field.id) {
    throw new Error('Не указаны данные поля для карточки контактов.');
  }
  const crop = CROPS_DB[field.cropId] || null;
  const rawPhone = String(field.phone || '').trim();
  const digits = rawPhone.replace(/[^\d+]/g, '');
  const telHref = digits ? `tel:${digits}` : '';
  const isVerified = field.verificationStatus === 'verified';
  const risks = getSaturnAlerts(fieldReport);

  return {
    fieldId: field.id,
    fieldName: field.name,
    farm: field.farm,
    agronomist: field.agronomist,
    phone: rawPhone,
    telHref,
    cadastral: field.cadastral,
    cropName: crop?.shortName || field.cropId,
    areaHa: field.areaHa,
    nightAccessRoad: field.nightAccessRoad || 'Подъезд уточняется у агронома',
    verificationStatus: field.verificationStatus || 'unverified',
    canPlaceApiary: isVerified,
    placementWarning: isVerified
      ? ''
      : 'Участок не подтверждён по ЕГРН: размещение пасеки заблокировано до проверки документа.',
    saturnRisksCount: risks.length,
    coveragePct: fieldReport ? Math.min(100, Number(fieldReport.coveragePct) || 0) : null,
  };
}

function drawFinderPattern(matrix, r0, c0) {
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const border = r === 0 || r === 6 || c === 0 || c === 6;
      const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      matrix[r0 + r][c0 + c] = border || core ? 1 : 0;
    }
  }
}

/**
 * Детерминированная матрица 21x21 для визуального QR-кода Паспорта-договора.
 */
export function generateQrMatrix(payloadText) {
  const size = 21;
  const matrix = Array.from({ length: size }, () => Array(size).fill(0));

  drawFinderPattern(matrix, 0, 0);
  drawFinderPattern(matrix, 0, size - 7);
  drawFinderPattern(matrix, size - 7, 0);

  // Синхрополосы
  for (let i = 8; i < size - 8; i++) {
    matrix[6][i] = i % 2 === 0 ? 1 : 0;
    matrix[i][6] = i % 2 === 0 ? 1 : 0;
  }

  const digest = crypto.createHash('sha256').update(String(payloadText || 'apicontract')).digest();
  let bitIdx = 0;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      const inTiming = r === 6 || c === 6;
      if (inTopLeft || inTopRight || inBottomLeft || inTiming) continue;

      const byte = digest[Math.floor(bitIdx / 8) % digest.length];
      const bit = (byte >> (bitIdx % 8)) & 1;
      matrix[r][c] = bit;
      bitIdx++;
    }
  }
  return matrix;
}

/**
 * Генерирует компактный векторный SVG QR-код для печати Паспорта-договора.
 */
export function renderQrSvg(payloadText, cellSize = 4) {
  const matrix = generateQrMatrix(payloadText);
  const quiet = 2;
  const dim = (matrix.length + quiet * 2) * cellSize;
  const rects = [];

  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix.length; c++) {
      if (matrix[r][c] === 1) {
        const x = (c + quiet) * cellSize;
        const y = (r + quiet) * cellSize;
        rects.push(`<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}"/>`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${dim}" height="${dim}" role="img" aria-label="QR-код паспорта-договора"><rect width="${dim}" height="${dim}" fill="#ffffff"/><g fill="#132a1e">${rects.join('')}</g></svg>`;
}

/**
 * Формирует Паспорт-договор кочёвки (UC-12) с проверкой ЕГРН и протоколом ФГИС «Сатурн».
 */
export function buildMigrationPassport({ field, apiary, fieldReport = null, arrivalWindow = '22:00–04:00' }) {
  if (!field || !field.id) {
    throw new Error('Не выбрано поле для формирования Паспорта-договора.');
  }
  if (!apiary || !apiary.id) {
    throw new Error('Не выбрана пасека для формирования Паспорта-договора.');
  }
  if (field.verificationStatus !== 'verified') {
    throw new Error(
      `Выпуск Паспорта-договора заблокирован: участок "${field.name}" не подтверждён по ЕГРН (статус: ${field.verificationStatus}).`
    );
  }
  if (!apiary.vetPassport || !String(apiary.vetPassport).trim()) {
    throw new Error('Не указан номер ветеринарного паспорта пасеки.');
  }
  if (!Number.isFinite(Number(apiary.lat)) || !Number.isFinite(Number(apiary.lon))) {
    throw new Error('Отсутствуют корректные GPS-координаты точки разгрузки пасеки.');
  }

  const risks = getSaturnAlerts(fieldReport);
  const hasSaturnConflict = Boolean(fieldReport?.saturnRisk) || risks.length > 0;
  const saturnProtocol = hasSaturnConflict
    ? {
        status: 'warning',
        label: 'Требуется согласование переноса обработки СЗР',
        conflicts: risks.map((r) => r?.treatment?.saturnNumber || r?.saturnNumber || r?.label || 'Объявление СЗР'),
      }
    : {
        status: 'safe',
        label: 'Активных пересечений с буферами 7 км ФГИС «Сатурн» в период цветения не выявлено',
        conflicts: [],
      };

  const rawKey = `${field.cadastral}|${apiary.vetPassport}|${field.bloomStart}|${field.bloomEnd}`;
  const shortHash = crypto.createHash('sha256').update(rawKey).digest('hex').slice(0, 8).toUpperCase();
  const passportNumber = `APK-2026-${shortHash}`;
  const qrPayload = `${passportNumber}|${field.cadastral}|${apiary.vetPassport}|${apiary.lat},${apiary.lon}`;
  const qrSvg = renderQrSvg(qrPayload);

  return {
    passportNumber,
    status: hasSaturnConflict ? 'needs_review' : 'approved',
    field: {
      id: field.id,
      name: field.name,
      farm: field.farm,
      cadastral: field.cadastral,
      bloomPeriod: `${field.bloomStart} — ${field.bloomEnd}`,
      nightAccessRoad: field.nightAccessRoad || '',
    },
    apiary: {
      id: apiary.id,
      name: apiary.name,
      beekeeper: apiary.beekeeper,
      vetPassport: apiary.vetPassport,
      hivesCount: apiary.hivesCount,
      gps: `${Number(apiary.lat).toFixed(5)}, ${Number(apiary.lon).toFixed(5)}`,
    },
    arrivalWindow,
    saturnProtocol,
    qrPayload,
    qrSvg,
  };
}
