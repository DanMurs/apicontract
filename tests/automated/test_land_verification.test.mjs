import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { INITIAL_FIELDS, INITIAL_LAND_DOCUMENTS } from '../../js/data.js';
import {
  LandVerificationService,
  MAX_DOC_SIZE_BYTES,
  FIELD_STATUS,
  validateCadastral,
  parseEgrnXml,
  computeSha256,
} from '../../modules/land-verification/verifier.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../manual/test-data');
const validXml = fs.readFileSync(path.join(DATA_DIR, 'sample_egrn_valid.xml'), 'utf8');
const mismatchXml = fs.readFileSync(path.join(DATA_DIR, 'sample_egrn_mismatch.xml'), 'utf8');

describe('land-verification (Мурзаковский Д.Р., ФТ-03/04)', () => {
  test('TC-EGRN-01: разбор валидной XML-выписки ЕГРН и расчёт SHA-256', () => {
    const svc = new LandVerificationService(INITIAL_FIELDS, INITIAL_LAND_DOCUMENTS);
    const res = svc.submitDocument({
      fieldId: 'fld-6',
      ownerEmail: 'agro@apicontract.ru',
      cadastralNumber: '57:20:0060209:308',
      fileName: 'sample_egrn_valid.xml',
      contentBuffer: Buffer.from(validXml, 'utf8'),
    });
    assert.equal(res.fieldStatus, FIELD_STATUS.PENDING);
    assert.equal(res.doc.parsedCadastral, '57:20:0060209:308');
    assert.equal(res.doc.parsedAreaHa, 75);
    assert.equal(res.doc.cadastralMatches, true);
    assert.equal(res.doc.fileHashSha256, computeSha256(validXml));
    assert.equal(res.doc.fileHashSha256.length, 64);
  });

  test('TC-EGRN-02: чужой кадастровый номер фиксируется как несовпадение', () => {
    const parsed = parseEgrnXml(mismatchXml, '57:20:0060209:308');
    assert.equal(parsed.parsedCadastral, '57:20:0099999:001');
    assert.equal(parsed.cadastralMatches, false);
  });

  test('TC-EGRN-03: отказ на неверный формат кадастра и запрещённое расширение', () => {
    assert.equal(validateCadastral('57:20:0060209:308'), true);
    assert.equal(validateCadastral('57:20:abc:1'), false);
    const svc = new LandVerificationService(INITIAL_FIELDS, INITIAL_LAND_DOCUMENTS);
    assert.throws(() =>
      svc.submitDocument({
        fieldId: 'fld-6',
        cadastralNumber: '57:20:0060209:308',
        fileName: 'payload.exe',
        contentBuffer: Buffer.from('bad'),
      })
    );
  });

  test('TC-EGRN-04: граничная проверка размера файла (0 Б и 10 МБ + 1 Б)', () => {
    const svc = new LandVerificationService(INITIAL_FIELDS, INITIAL_LAND_DOCUMENTS);
    assert.throws(() =>
      svc.submitDocument({
        fieldId: 'fld-6',
        cadastralNumber: '57:20:0060209:308',
        fileName: 'empty.pdf',
        contentBuffer: Buffer.alloc(0),
      })
    );
    assert.throws(() =>
      svc.submitDocument({
        fieldId: 'fld-6',
        cadastralNumber: '57:20:0060209:308',
        fileName: 'too_big.pdf',
        contentBuffer: Buffer.alloc(MAX_DOC_SIZE_BYTES + 1, 65),
      })
    );
  });

  test('TC-EGRN-05: повреждённый (незакрытый) XML отклоняется', () => {
    assert.throws(() => parseEgrnXml('<extract_about_property_land><cad_number>57:20:0060209:308', '57:20:0060209:308'));
  });

  test('TC-EGRN-06: пасека заблокирована до одобрения и разблокирована после approve', () => {
    const svc = new LandVerificationService(INITIAL_FIELDS, INITIAL_LAND_DOCUMENTS);
    assert.equal(svc.canPlaceApiaryOnField('fld-6').allowed, false);
    const sub = svc.submitDocument({
      fieldId: 'fld-6',
      cadastralNumber: '57:20:0060209:308',
      fileName: 'egrn.xml',
      contentBuffer: Buffer.from(validXml, 'utf8'),
    });
    assert.equal(svc.canPlaceApiaryOnField('fld-6').allowed, false);
    svc.moderateDocument({ docId: sub.doc.id, actorRole: 'moderator', decision: 'approve', comment: 'OK' });
    assert.equal(svc.canPlaceApiaryOnField('fld-6').allowed, true);
  });

  test('TC-EGRN-07: фермер не может сам подтвердить участок; reject сохраняет блокировку', () => {
    const svc = new LandVerificationService(INITIAL_FIELDS, INITIAL_LAND_DOCUMENTS);
    assert.throws(() => svc.moderateDocument({ docId: 'doc-5', actorRole: 'farmer', decision: 'approve' }));
    const res = svc.moderateDocument({ docId: 'doc-5', actorRole: 'moderator', decision: 'reject', comment: 'Нечитаемый скан' });
    assert.equal(res.fieldStatus, FIELD_STATUS.REJECTED);
    assert.equal(svc.canPlaceApiaryOnField('fld-5').allowed, false);
  });
});
