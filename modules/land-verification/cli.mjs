import assert from 'node:assert/strict';
import { INITIAL_FIELDS, INITIAL_LAND_DOCUMENTS } from '../../js/data.js';
import {
  LandVerificationService,
  MAX_DOC_SIZE_BYTES,
  validateCadastral,
  parseEgrnXml,
  FIELD_STATUS,
} from './verifier.mjs';

const args = process.argv.slice(2);
const svc = new LandVerificationService(INITIAL_FIELDS, INITIAL_LAND_DOCUMENTS);

if (args.includes('--check')) {
  console.log('=== [land-verification] Проверка сценариев UC-03 / UC-04 ===');

  // 1. Позитивный сценарий: загрузка валидной XML-выписки ЕГРН для неподтверждённого fld-6
  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
    <extract_about_property_land>
      <cad_number>57:20:0060209:308</cad_number>
      <area>750000</area>
      <org_name>КФХ «Полесье»</org_name>
    </extract_about_property_land>`;
  const beforeGate = svc.canPlaceApiaryOnField('fld-6');
  assert.equal(beforeGate.allowed, false);
  const sub = svc.submitDocument({
    fieldId: 'fld-6',
    ownerEmail: 'agro@apicontract.ru',
    cadastralNumber: '57:20:0060209:308',
    fileName: 'egrn_308.xml',
    contentBuffer: Buffer.from(sampleXml, 'utf8'),
  });
  assert.equal(sub.fieldStatus, FIELD_STATUS.PENDING);
  assert.equal(sub.doc.cadastralMatches, true);
  assert.equal(sub.doc.parsedAreaHa, 75);
  assert.equal(svc.canPlaceApiaryOnField('fld-6').allowed, false);
  console.log(`[PASS] XML ЕГРН разобран, SHA-256=${sub.doc.fileHashSha256.slice(0, 12)}..., статус=pending, пасека всё ещё заблокирована.`);

  // 2. Модератор одобряет заявку -> допуск открыт
  const approved = svc.moderateDocument({
    docId: sub.doc.id,
    actorRole: 'moderator',
    decision: 'approve',
    comment: 'Кадастровый номер и площадь совпадают',
  });
  assert.equal(approved.fieldStatus, FIELD_STATUS.VERIFIED);
  assert.equal(svc.canPlaceApiaryOnField('fld-6').allowed, true);
  console.log('[PASS] Модератор одобрил fld-6 -> verified, установка пасеки разрешена.');

  // 3. Негативный: невалидный кадастр
  assert.equal(validateCadastral('57:20:abc:1'), false);
  assert.throws(() => parseEgrnXml('<broken>', '57:20:0060209:308'));
  console.log('[PASS] Отклонены некорректный кадастр и повреждённый XML.');

  // 4. Граничный: размер > 10 МБ
  const oversized = Buffer.alloc(MAX_DOC_SIZE_BYTES + 1, 65);
  assert.throws(() =>
    svc.submitDocument({
      fieldId: 'fld-5',
      cadastralNumber: '57:20:0050110:17',
      fileName: 'huge.pdf',
      contentBuffer: oversized,
    })
  );
  console.log('[PASS] Отклонён файл размером 10 МБ + 1 байт.');

  // 5. Негативный: попытка модерации без роли moderator
  assert.throws(() =>
    svc.moderateDocument({ docId: 'doc-5', actorRole: 'farmer', decision: 'approve' })
  );
  console.log('[PASS] Попытка самоподтверждения фермером заблокирована.');
  console.log('Итог:', svc.getSummary());
} else {
  console.log('Использование: node modules/land-verification/cli.mjs --check');
  console.log('Сводка кластера:', svc.getSummary());
}
