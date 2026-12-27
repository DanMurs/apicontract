/**
 * Модуль подтверждения прав на землю (ЕГРН / аренда) и блокировки установки пасеки.
 * Автор: Мурзаковский Даниил Романович (@DanMurs)
 * Трассировка: ФТ-03, ФТ-04 -> UC-03, UC-04 -> SD-01
 */

import crypto from 'node:crypto';

export const MAX_DOC_SIZE_BYTES = 10 * 1024 * 1024;
export const ALLOWED_EXTENSIONS = ['xml', 'pdf', 'jpg', 'jpeg', 'png'];
export const CADASTRAL_RE = /^\d{2}:\d{2}:\d{6,7}:\d+$/;

export const FIELD_STATUS = Object.freeze({
  UNVERIFIED: 'unverified',
  PENDING: 'pending',
  VERIFIED: 'verified',
  REJECTED: 'rejected',
});

/**
 * Проверяет корректность кадастрового номера РФ (AA:BB:CCCCCC(C):N).
 */
export function validateCadastral(cadastral) {
  return CADASTRAL_RE.test(String(cadastral || '').trim());
}

/**
 * Вычисляет SHA-256 отпечаток буфера или строки.
 */
export function computeSha256(content) {
  const buf = Buffer.isBuffer(content) ? content : Buffer.from(String(content ?? ''), 'utf8');
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function extractXmlTag(rawXml, tagNames) {
  for (const name of tagNames) {
    const re = new RegExp(`<(?:[\\w-]+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w-]+:)?${name}>`, 'i');
    const match = rawXml.match(re);
    if (match && match[1] && match[1].trim()) {
      return match[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    }
  }
  return '';
}

/**
 * Проверяет базовую целостность и извлекает реквизиты из XML-выписки ЕГРН без внешних зависимостей.
 */
export function parseEgrnXml(xmlText, expectedCadastral = '') {
  const raw = String(xmlText || '').trim();
  if (!raw) {
    throw new Error('XML-файл пуст.');
  }
  if (!raw.startsWith('<') || !raw.includes('>')) {
    throw new Error('Файл XML повреждён или имеет неверную структуру.');
  }

  // Простая проверка баланса корневого тега (защита от обрезанного XML)
  const rootMatch = raw.match(/<(?:[\w-]+:)?([a-zA-Z_][\w.-]*)(?:\s[^>]*)?>/);
  if (!rootMatch) {
    throw new Error('Не найден корневой элемент XML.');
  }
  const rootTag = rootMatch[1];
  const closingRe = new RegExp(`</(?:[\\w-]+:)?${rootTag}\\s*>`, 'i');
  if (!closingRe.test(raw) && !raw.endsWith('/>')) {
    throw new Error(`Файл XML повреждён: не закрыт корневой элемент <${rootTag}>.`);
  }

  let parsedCadastral = extractXmlTag(raw, ['cad_number', 'cadastral_number', 'CadastralNumber']);
  if (!parsedCadastral) {
    const inlineCad = raw.match(/\b\d{2}:\d{2}:\d{6,7}:\d+\b/);
    if (inlineCad) parsedCadastral = inlineCad[0];
  }

  const areaRaw = extractXmlTag(raw, ['area', 'Area', 'value']);
  const areaNum = Number(String(areaRaw).replace(',', '.').replace(/[^\d.]/g, ''));
  let parsedAreaHa = null;
  if (Number.isFinite(areaNum) && areaNum > 0) {
    parsedAreaHa = areaNum > 1000 ? Number((areaNum / 10000).toFixed(2)) : Number(areaNum.toFixed(2));
  }

  const org = extractXmlTag(raw, ['org_name', 'organization', 'name_full', 'holder', 'right_holder']);
  const surname = extractXmlTag(raw, ['surname', 'family_name']);
  const firstName = extractXmlTag(raw, ['name', 'first_name']);
  const patronymic = extractXmlTag(raw, ['patronymic', 'second_name']);
  const parsedHolder =
    org && org.length > 2
      ? org
      : surname
        ? [surname, firstName, patronymic].filter(Boolean).join(' ')
        : '';

  const normalizedExpected = String(expectedCadastral || '').trim();
  const cadastralMatches = Boolean(
    parsedCadastral && normalizedExpected && parsedCadastral === normalizedExpected
  );

  return {
    parsedCadastral,
    parsedAreaHa,
    parsedHolder,
    cadastralMatches,
    parseSummary: parsedCadastral
      ? `Из XML извлечён кадастр ${parsedCadastral}`
      : 'XML прочитан, но кадастровый номер не найден',
  };
}

/**
 * Сервис жизненного цикла подтверждения участков:
 * unverified -> pending -> verified | rejected
 */
export class LandVerificationService {
  constructor(initialFields = [], initialDocs = []) {
    this.fields = new Map();
    this.documents = new Map();

    for (const f of initialFields) {
      this.fields.set(f.id, {
        ...f,
        verificationStatus: f.verificationStatus || FIELD_STATUS.UNVERIFIED,
      });
    }
    for (const d of initialDocs) {
      this.documents.set(d.id, { ...d });
    }
  }

  getField(fieldId) {
    const field = this.fields.get(fieldId);
    if (!field) {
      throw new Error(`Участок "${fieldId}" не найден.`);
    }
    return { ...field };
  }

  getFieldStatus(fieldId) {
    return this.getField(fieldId).verificationStatus;
  }

  /**
   * Загрузка документа подтверждения земли (UC-03).
   */
  submitDocument({ fieldId, ownerEmail, cadastralNumber, docKind = 'egrn_xml', fileName, contentBuffer }) {
    const field = this.fields.get(fieldId);
    if (!field) {
      throw new Error(`Участок "${fieldId}" не найден.`);
    }
    const cad = String(cadastralNumber || field.cadastral || '').trim();
    if (!validateCadastral(cad)) {
      throw new Error(`Некорректный формат кадастрового номера: "${cad}".`);
    }
    if (!fileName || typeof fileName !== 'string') {
      throw new Error('Не указано имя файла.');
    }

    const ext = (fileName.split('.').pop() || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      throw new Error(`Недопустимый формат ".${ext}". Допустимы: ${ALLOWED_EXTENSIONS.join(', ').toUpperCase()}.`);
    }

    const buf = Buffer.isBuffer(contentBuffer) ? contentBuffer : Buffer.from(String(contentBuffer ?? ''), 'utf8');
    if (buf.length === 0) {
      throw new Error('Выбран пустой файл.');
    }
    if (buf.length > MAX_DOC_SIZE_BYTES) {
      throw new Error('Размер файла превышает допустимый лимит 10 МБ.');
    }

    const fileHashSha256 = computeSha256(buf);
    let parsed = {
      parsedCadastral: '',
      parsedAreaHa: null,
      parsedHolder: '',
      cadastralMatches: false,
      parseSummary: 'Документ загружен, требуется проверка модератором',
    };

    if (ext === 'xml') {
      parsed = parseEgrnXml(buf.toString('utf8'), cad);
    } else if (ext === 'pdf') {
      const latinText = buf.toString('latin1');
      const match = latinText.match(/\b\d{2}:\d{2}:\d{6,7}:\d+\b/);
      if (match) {
        parsed.parsedCadastral = match[0];
        parsed.cadastralMatches = match[0] === cad;
        parsed.parseSummary = `В текстовом слое PDF найден кадастр ${match[0]}`;
      } else {
        parsed.parseSummary = 'PDF загружен (без текстового слоя — требуется проверка модератором)';
      }
    }

    const docId = `doc-${this.documents.size + 1}`;
    const doc = {
      id: docId,
      fieldId,
      ownerEmail: ownerEmail || field.ownerEmail || 'unknown@apicontract.ru',
      cadastralNumber: cad,
      docKind,
      fileName,
      fileSize: buf.length,
      fileHashSha256,
      ...parsed,
      status: FIELD_STATUS.PENDING,
      reviewerComment: '',
      createdAt: new Date().toISOString(),
      reviewedAt: null,
    };

    this.documents.set(docId, doc);
    field.verificationStatus = FIELD_STATUS.PENDING;
    field.verificationNote = parsed.cadastralMatches
      ? 'Ожидает проверки модератором (кадастр совпал)'
      : 'Ожидает ручной проверки модератором';

    return {
      doc: { ...doc },
      fieldStatus: field.verificationStatus,
    };
  }

  /**
   * Модерация загруженного документа (UC-04).
   */
  moderateDocument({ docId, actorRole, decision, comment = '' }) {
    if (actorRole !== 'moderator') {
      throw new Error('Отказ в доступе: подтверждать или отклонять участки может только модератор ЕГРН.');
    }
    const doc = this.documents.get(docId);
    if (!doc) {
      throw new Error(`Документ "${docId}" не найден.`);
    }
    if (decision !== 'approve' && decision !== 'reject') {
      throw new Error('Некорректное решение модератора: допустимы approve или reject.');
    }

    const field = this.fields.get(doc.fieldId);
    const nextStatus = decision === 'approve' ? FIELD_STATUS.VERIFIED : FIELD_STATUS.REJECTED;
    doc.status = nextStatus;
    doc.reviewerComment = String(comment || '').trim() || (nextStatus === FIELD_STATUS.VERIFIED ? 'Документ подтверждён' : 'Отклонён модератором');
    doc.reviewedAt = new Date().toISOString();

    if (field) {
      field.verificationStatus = nextStatus;
      field.verificationNote = doc.reviewerComment;
    }

    return {
      doc: { ...doc },
      fieldStatus: field ? field.verificationStatus : nextStatus,
    };
  }

  /**
   * Проверка допуска установки пасеки на участок (жёсткая блокировка UC-04 A2).
   */
  canPlaceApiaryOnField(fieldId) {
    const field = this.fields.get(fieldId);
    if (!field) {
      return { allowed: false, status: 'missing', reason: `Участок "${fieldId}" не найден.` };
    }
    if (field.verificationStatus !== FIELD_STATUS.VERIFIED) {
      return {
        allowed: false,
        status: field.verificationStatus,
        reason: `Установка пасеки заблокирована: участок "${field.name}" имеет статус "${field.verificationStatus}". Подтвердите право на землю (ЕГРН).`,
      };
    }
    return {
      allowed: true,
      status: FIELD_STATUS.VERIFIED,
      reason: 'Участок подтверждён по ЕГРН, размещение пасеки разрешено.',
    };
  }

  /**
   * Сводка по статусам всех участков.
   */
  getSummary() {
    const counts = { verified: 0, pending: 0, unverified: 0, rejected: 0 };
    for (const field of this.fields.values()) {
      const s = field.verificationStatus;
      counts[s] = (counts[s] || 0) + 1;
    }
    return { totalFields: this.fields.size, totalDocuments: this.documents.size, ...counts };
  }
}
