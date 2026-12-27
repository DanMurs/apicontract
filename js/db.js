/**
 * Слой базы данных, авторизации, восстановления пароля по почте
 * и подтверждения прав на землю (ЕГРН / аренда).
 *
 * Режимы работы:
 * 1. Cloud (Supabase PostgreSQL + Auth + Storage) — если в js/config.js указаны url и anonKey.
 * 2. Local (IndexedDB apicontract_db_v1) — работает сразу из коробки без сервера и ключей.
 */

import { SUPABASE_CONFIG, isCloudConfigured } from './config.js?v=20';
import {
  INITIAL_FIELDS,
  INITIAL_APIARIES,
  INITIAL_SATURN_TREATMENTS,
  INITIAL_LAND_DOCUMENTS,
} from './data.js?v=20';

const IDB_NAME = 'apicontract_db_v1';
const IDB_VERSION = 1;
const SESSION_KEY = 'apicontract_session_uid';
const MAX_DOC_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXT = ['xml', 'pdf', 'jpg', 'jpeg', 'png'];
const CADASTRAL_RE = /^\d{2}:\d{2}:\d{6,7}:\d+$/;

let backendMode = 'local';
let supabaseClient = null;
let idbPromise = null;
let currentUser = null;

/* ==================== ВАЛИДАЦИЯ И КРИПТО ==================== */

export function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

export function validatePassword(password) {
  const p = String(password || '');
  if (p.length < 8) {
    return { ok: false, error: 'Пароль должен содержать минимум 8 символов.' };
  }
  if (!/[A-Za-zА-Яа-яЁё]/.test(p) || !/\d/.test(p)) {
    return { ok: false, error: 'Пароль должен включать буквы и хотя бы одну цифру.' };
  }
  return { ok: true };
}

export function validateCadastral(cad) {
  return CADASTRAL_RE.test(String(cad || '').trim());
}

function bytesToHex(buf) {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Text(text) {
  const enc = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', enc);
  return bytesToHex(digest);
}

function generateSalt() {
  const arr = new Uint8Array(12);
  crypto.getRandomValues(arr);
  return bytesToHex(arr);
}

function generateResetCode() {
  const arr = new Uint8Array(3);
  crypto.getRandomValues(arr);
  return bytesToHex(arr).toUpperCase();
}

export async function computeFileSha256(file) {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return bytesToHex(digest);
}

/* ==================== ПАРСИНГ ДОКУМЕНТОВ ЕГРН / PDF ==================== */

export async function parseLandDocumentFile(file, expectedCadastral = '') {
  if (!file) {
    throw new Error('Файл не выбран.');
  }
  if (file.size === 0) {
    throw new Error('Выбран пустой файл.');
  }
  if (file.size > MAX_DOC_SIZE_BYTES) {
    throw new Error('Размер файла превышает 10 МБ.');
  }

  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (!ALLOWED_EXT.includes(ext)) {
    throw new Error('Допустимые форматы: XML (выписка ЕГРН), PDF, JPG или PNG.');
  }

  const fileHashSha256 = await computeFileSha256(file);
  const normalizedExpected = String(expectedCadastral || '').trim();
  let parsedCadastral = '';
  let parsedAreaHa = null;
  let parsedHolder = '';
  let parseSummary = '';

  if (ext === 'xml') {
    const raw = await file.text();
    const xml = new DOMParser().parseFromString(raw, 'application/xml');
    const parserErr = xml.querySelector('parsererror');
    if (parserErr) {
      throw new Error('Файл XML повреждён или имеет неверную структуру.');
    }

    const findTagText = (names) => {
      for (const n of names) {
        const el = xml.getElementsByTagName(n)[0];
        if (el && el.textContent && el.textContent.trim()) {
          return el.textContent.trim();
        }
      }
      const all = xml.getElementsByTagName('*');
      const lower = names.map((x) => x.toLowerCase());
      for (const el of all) {
        const ln = (el.localName || el.tagName || '').toLowerCase();
        if (lower.includes(ln) && el.textContent && el.textContent.trim()) {
          return el.textContent.trim();
        }
      }
      return '';
    };

    parsedCadastral = findTagText(['cad_number', 'cadastral_number', 'CadastralNumber']);
    if (!parsedCadastral) {
      const match = raw.match(/\b\d{2}:\d{2}:\d{6,7}:\d+\b/);
      if (match) parsedCadastral = match[0];
    }

    const areaRaw = findTagText(['area', 'Area', 'value']);
    const areaNum = Number(String(areaRaw).replace(',', '.').replace(/[^\d.]/g, ''));
    if (Number.isFinite(areaNum) && areaNum > 0) {
      parsedAreaHa = areaNum > 1000 ? Number((areaNum / 10000).toFixed(2)) : Number(areaNum.toFixed(2));
    }

    const org = findTagText(['org_name', 'organization', 'name_full', 'holder', 'right_holder']);
    const surname = findTagText(['surname', 'family_name']);
    const firstName = findTagText(['name', 'first_name']);
    const patronymic = findTagText(['patronymic', 'second_name']);
    if (org && org.length > 2) {
      parsedHolder = org;
    } else if (surname) {
      parsedHolder = [surname, firstName, patronymic].filter(Boolean).join(' ');
    }

    parseSummary = parsedCadastral
      ? `Из XML извлечён кадастр ${parsedCadastral}`
      : 'XML прочитан, но кадастровый номер не найден';
  } else if (ext === 'pdf') {
    const rawBytes = new Uint8Array(await file.arrayBuffer());
    const textLayer = new TextDecoder('latin1').decode(rawBytes);
    const match = textLayer.match(/\b\d{2}:\d{2}:\d{6,7}:\d+\b/);
    if (match) {
      parsedCadastral = match[0];
      parseSummary = `В текстовом слое PDF найден кадастр ${parsedCadastral}`;
    } else {
      parseSummary = 'PDF загружен (для автоматической сверки без текстового слоя нужна проверка модератором)';
    }
  } else {
    parseSummary = 'Скан документа загружен, требуется визуальная проверка модератором';
  }

  const cadastralMatches = Boolean(
    parsedCadastral && normalizedExpected && parsedCadastral === normalizedExpected
  );

  return {
    ext,
    fileName: file.name,
    fileSize: file.size,
    fileHashSha256,
    parsedCadastral,
    parsedAreaHa,
    parsedHolder,
    cadastralMatches,
    parseSummary,
  };
}

export function buildSampleEgrnXml(field) {
  const cad = field?.cadastral || '57:20:0060209:308';
  const areaSqm = Math.round((Number(field?.areaHa) || 75) * 10000);
  const holder = field?.farm || 'КФХ «Полесье»';
  const today = new Date().toISOString().slice(0, 10);

  return `<?xml version="1.0" encoding="UTF-8"?>
<extract_about_property_land>
  <details_statement>
    <group_top_requisites>
      <organ_registr_rights>Росреестр (учебный образец выписки ЕГРН)</organ_registr_rights>
      <date_formation>${today}</date_formation>
    </group_top_requisites>
  </details_statement>
  <land_record>
    <object>
      <common_data>
        <cad_number>${cad}</cad_number>
        <type>
          <value>Земельный участок</value>
        </type>
      </common_data>
    </object>
    <params>
      <area>
        <value>${areaSqm}</value>
      </area>
      <category>Земли сельскохозяйственного назначения</category>
    </params>
  </land_record>
  <right_records>
    <right_record>
      <right_holders>
        <right_holder>
          <legal_entity>
            <org_name>${holder}</org_name>
          </legal_entity>
        </right_holder>
      </right_holders>
    </right_record>
  </right_records>
</extract_about_property_land>
`;
}

/* ==================== ЛОКАЛЬНАЯ БАЗА INDEXEDDB ==================== */

function openIdb() {
  if (idbPromise) return idbPromise;

  idbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('users')) {
        const s = db.createObjectStore('users', { keyPath: 'id' });
        s.createIndex('email', 'email', { unique: true });
      }
      if (!db.objectStoreNames.contains('fields')) db.createObjectStore('fields', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('apiaries')) db.createObjectStore('apiaries', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('treatments')) db.createObjectStore('treatments', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('land_documents')) db.createObjectStore('land_documents', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('doc_blobs')) db.createObjectStore('doc_blobs', { keyPath: 'docId' });
      if (!db.objectStoreNames.contains('contracts')) db.createObjectStore('contracts', { keyPath: 'fieldId' });
      if (!db.objectStoreNames.contains('reset_tokens')) db.createObjectStore('reset_tokens', { keyPath: 'email' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  return idbPromise;
}

function idbTx(storeName, mode, fn) {
  return openIdb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = fn(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      })
  );
}

function idbGetAll(storeName) {
  return idbTx(storeName, 'readonly', (s) => s.getAll());
}

function idbGet(storeName, key) {
  return idbTx(storeName, 'readonly', (s) => s.get(key));
}

function idbPut(storeName, value) {
  return idbTx(storeName, 'readwrite', (s) => s.put(value));
}

function idbDelete(storeName, key) {
  return idbTx(storeName, 'readwrite', (s) => s.delete(key));
}

function idbClear(storeName) {
  return idbTx(storeName, 'readwrite', (s) => s.clear());
}

async function seedIdbIfEmpty() {
  const existingUsers = await idbGetAll('users');
  if (existingUsers.length === 0) {
    const demoSeeds = [
      {
        id: 'usr-farmer-1',
        email: 'agro@apicontract.ru',
        passwordPlain: 'Agro2026!',
        fullName: 'Савельев И.П.',
        role: 'farmer',
        organization: 'Агрохолдинг «Черноземье»',
        inn: '5752014420',
        phone: '+7 (910) 204-11-38',
      },
      {
        id: 'usr-mod-1',
        email: 'moder@apicontract.ru',
        passwordPlain: 'Moder2026!',
        fullName: 'Модератор ЕГРН',
        role: 'moderator',
        organization: 'Реестр «АпиКонтракт»',
        inn: '',
        phone: '+7 (910) 000-00-01',
      },
      {
        id: 'usr-bee-1',
        email: 'bee@apicontract.ru',
        passwordPlain: 'Pchela2026!',
        fullName: 'Воронов С.Н.',
        role: 'beekeeper',
        organization: 'Пасека №14 «Медовый Дон»',
        inn: '',
        phone: '+7 (910) 745-12-90',
      },
    ];
    for (const u of demoSeeds) {
      const salt = generateSalt();
      const passwordHash = await sha256Text(`${salt}:${u.passwordPlain}`);
      await idbPut('users', {
        id: u.id,
        email: u.email,
        passwordHash,
        salt,
        fullName: u.fullName,
        role: u.role,
        organization: u.organization,
        inn: u.inn,
        phone: u.phone,
        createdAt: new Date().toISOString(),
      });
    }
  }

  const existingFields = await idbGetAll('fields');
  if (existingFields.length === 0) {
    await seedClusterEntitiesIdb();
  }
}

async function seedClusterEntitiesIdb() {
  for (const f of INITIAL_FIELDS) await idbPut('fields', structuredClone(f));
  for (const a of INITIAL_APIARIES) await idbPut('apiaries', structuredClone(a));
  for (const t of INITIAL_SATURN_TREATMENTS) await idbPut('treatments', structuredClone(t));
  for (const d of INITIAL_LAND_DOCUMENTS) await idbPut('land_documents', structuredClone(d));
  await idbPut('contracts', { fieldId: 'fld-1', signedAt: new Date().toISOString() });
  await idbPut('contracts', { fieldId: 'fld-2', signedAt: new Date().toISOString() });
}

function sanitizeUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    email: u.email,
    fullName: u.fullName || u.full_name || u.email.split('@')[0],
    role: u.role || 'farmer',
    organization: u.organization || '',
    inn: u.inn || '',
    phone: u.phone || '',
  };
}

/* ==================== ИНИЦИАЛИЗАЦИЯ ==================== */

export function getBackendMode() {
  return backendMode;
}

export function getCurrentUser() {
  return currentUser;
}

export async function initBackend(onRecoveryCallback = null) {
  if (isCloudConfigured()) {
    try {
      const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
      supabaseClient = mod.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);
      backendMode = 'supabase';

      supabaseClient.auth.onAuthStateChange(async (event, session) => {
        if (event === 'PASSWORD_RECOVERY' && typeof onRecoveryCallback === 'function') {
          onRecoveryCallback();
        }
        if (session?.user) {
          currentUser = await fetchSupabaseProfile(session.user);
        } else if (event === 'SIGNED_OUT') {
          currentUser = null;
        }
      });

      const { data } = await supabaseClient.auth.getSession();
      if (data?.session?.user) {
        currentUser = await fetchSupabaseProfile(data.session.user);
      }
      return { mode: backendMode, user: currentUser };
    } catch (err) {
      console.warn('Supabase недоступен, переключение на IndexedDB:', err);
      supabaseClient = null;
    }
  }

  backendMode = 'local';
  await seedIdbIfEmpty();
  const uid = localStorage.getItem(SESSION_KEY);
  if (uid) {
    const found = await idbGet('users', uid);
    currentUser = sanitizeUser(found);
  }
  return { mode: backendMode, user: currentUser };
}

async function fetchSupabaseProfile(authUser) {
  const { data } = await supabaseClient
    .from('profiles')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();
  if (data) return sanitizeUser(data);
  return sanitizeUser({
    id: authUser.id,
    email: authUser.email,
    fullName: authUser.user_metadata?.full_name || authUser.email.split('@')[0],
    role: authUser.user_metadata?.role || 'farmer',
    organization: authUser.user_metadata?.organization || '',
    inn: authUser.user_metadata?.inn || '',
    phone: authUser.user_metadata?.phone || '',
  });
}

/* ==================== АВТОРИЗАЦИЯ И ВОССТАНОВЛЕНИЕ ==================== */

export async function registerUser({ email, password, fullName, role, organization = '', inn = '', phone = '' }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(fullName || '').trim();
  const cleanRole = ['farmer', 'beekeeper'].includes(role) ? role : 'farmer';

  if (!validateEmail(cleanEmail)) {
    throw new Error('Введите корректный адрес электронной почты.');
  }
  const passCheck = validatePassword(password);
  if (!passCheck.ok) {
    throw new Error(passCheck.error);
  }
  if (cleanName.length < 2) {
    throw new Error('Укажите ФИО или название контактного лица.');
  }

  if (backendMode === 'supabase') {
    const { data, error } = await supabaseClient.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        emailRedirectTo: window.location.origin + window.location.pathname,
        data: {
          full_name: cleanName,
          role: cleanRole,
          organization: organization.trim(),
          inn: inn.trim(),
          phone: phone.trim(),
        },
      },
    });
    if (error) throw new Error(error.message);
    if (data.user) {
      currentUser = await fetchSupabaseProfile(data.user);
    }
    return {
      user: currentUser,
      needsEmailConfirm: Boolean(data.user && !data.session),
    };
  }

  const all = await idbGetAll('users');
  if (all.some((u) => u.email === cleanEmail)) {
    throw new Error('Пользователь с такой почтой уже зарегистрирован.');
  }

  const salt = generateSalt();
  const passwordHash = await sha256Text(`${salt}:${password}`);
  const userObj = {
    id: `usr-${Date.now()}`,
    email: cleanEmail,
    passwordHash,
    salt,
    fullName: cleanName,
    role: cleanRole,
    organization: organization.trim(),
    inn: inn.trim(),
    phone: phone.trim(),
    createdAt: new Date().toISOString(),
  };
  await idbPut('users', userObj);
  localStorage.setItem(SESSION_KEY, userObj.id);
  currentUser = sanitizeUser(userObj);
  return { user: currentUser, needsEmailConfirm: false };
}

export async function loginUser({ email, password }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!validateEmail(cleanEmail)) {
    throw new Error('Введите корректный адрес электронной почты.');
  }
  if (!password) {
    throw new Error('Введите пароль.');
  }

  if (backendMode === 'supabase') {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error) throw new Error('Неверная почта или пароль.');
    currentUser = await fetchSupabaseProfile(data.user);
    return currentUser;
  }

  const all = await idbGetAll('users');
  const found = all.find((u) => u.email === cleanEmail);
  if (!found) {
    throw new Error('Аккаунт с такой почтой не найден.');
  }
  const candidateHash = await sha256Text(`${found.salt}:${password}`);
  if (candidateHash !== found.passwordHash) {
    throw new Error('Неверный пароль.');
  }
  localStorage.setItem(SESSION_KEY, found.id);
  currentUser = sanitizeUser(found);
  return currentUser;
}

export async function logoutUser() {
  if (backendMode === 'supabase' && supabaseClient) {
    await supabaseClient.auth.signOut();
  }
  localStorage.removeItem(SESSION_KEY);
  currentUser = null;
}

export async function requestPasswordReset(email) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!validateEmail(cleanEmail)) {
    throw new Error('Введите корректный адрес электронной почты.');
  }

  if (backendMode === 'supabase') {
    const { error } = await supabaseClient.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: window.location.origin + window.location.pathname,
    });
    if (error) throw new Error(error.message);
    return { mode: 'supabase', email: cleanEmail };
  }

  const all = await idbGetAll('users');
  const found = all.find((u) => u.email === cleanEmail);
  if (!found) {
    throw new Error('Аккаунт с такой почтой не найден в локальной базе.');
  }

  const code = generateResetCode();
  const expiresAt = Date.now() + 15 * 60 * 1000;
  await idbPut('reset_tokens', { email: cleanEmail, code, expiresAt });
  return { mode: 'local', email: cleanEmail, demoCode: code };
}

export async function completePasswordReset({ email, code, newPassword }) {
  const passCheck = validatePassword(newPassword);
  if (!passCheck.ok) {
    throw new Error(passCheck.error);
  }

  if (backendMode === 'supabase') {
    const { error } = await supabaseClient.auth.updateUser({ password: newPassword });
    if (error) throw new Error(error.message);
    return true;
  }

  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanCode = String(code || '').trim().toUpperCase();
  const token = await idbGet('reset_tokens', cleanEmail);
  if (!token || token.code !== cleanCode) {
    throw new Error('Неверный код восстановления.');
  }
  if (Date.now() > token.expiresAt) {
    await idbDelete('reset_tokens', cleanEmail);
    throw new Error('Срок действия кода истёк. Запросите новый код.');
  }

  const all = await idbGetAll('users');
  const userObj = all.find((u) => u.email === cleanEmail);
  if (!userObj) throw new Error('Пользователь не найден.');

  const salt = generateSalt();
  userObj.salt = salt;
  userObj.passwordHash = await sha256Text(`${salt}:${newPassword}`);
  await idbPut('users', userObj);
  await idbDelete('reset_tokens', cleanEmail);
  return true;
}

/* ==================== ЧТЕНИЕ И ЗАПИСЬ ГЕОДАННЫХ ==================== */

function mapFieldFromDb(row) {
  return {
    id: row.id,
    name: row.name,
    farm: row.farm,
    agronomist: row.agronomist,
    phone: row.phone || '',
    cadastral: row.cadastral,
    cropId: row.crop_id,
    areaHa: Number(row.area_ha),
    bloomStart: row.bloom_start,
    bloomEnd: row.bloom_end,
    feePerHiveRub: Number(row.fee_per_hive_rub),
    pesticideSilenceConfirmed: Boolean(row.pesticide_silence_confirmed),
    nightAccessRoad: row.night_access_road || '',
    polygon: row.polygon,
    ownerId: row.owner_id || null,
    ownerEmail: row.owner_email || '',
    verificationStatus: row.verification_status || 'unverified',
    verificationNote: row.verification_note || '',
  };
}

function mapFieldToDb(f) {
  return {
    id: f.id,
    name: f.name,
    farm: f.farm,
    agronomist: f.agronomist,
    phone: f.phone || '',
    cadastral: f.cadastral,
    crop_id: f.cropId,
    area_ha: f.areaHa,
    bloom_start: f.bloomStart,
    bloom_end: f.bloomEnd,
    fee_per_hive_rub: f.feePerHiveRub,
    pesticide_silence_confirmed: Boolean(f.pesticideSilenceConfirmed),
    night_access_road: f.nightAccessRoad || '',
    polygon: f.polygon,
    owner_id: f.ownerId || currentUser?.id || null,
    owner_email: f.ownerEmail || currentUser?.email || '',
    verification_status: f.verificationStatus || 'unverified',
    verification_note: f.verificationNote || '',
  };
}

function mapApiaryFromDb(row) {
  return {
    id: row.id,
    name: row.name,
    beekeeper: row.beekeeper,
    phone: row.phone || '',
    vetPassport: row.vet_passport || '',
    type: row.type || 'nomadic',
    trailerType: row.trailer_type || '',
    hivesCount: Number(row.hives_count),
    lat: Number(row.lat),
    lon: Number(row.lon),
    assignedFieldId: row.assigned_field_id || null,
    ownerId: row.owner_id || null,
  };
}

function mapApiaryToDb(a) {
  return {
    id: a.id,
    name: a.name,
    beekeeper: a.beekeeper,
    phone: a.phone || '',
    vet_passport: a.vetPassport || '',
    type: a.type || 'nomadic',
    trailer_type: a.trailerType || '',
    hives_count: a.hivesCount,
    lat: a.lat,
    lon: a.lon,
    assigned_field_id: a.assignedFieldId || null,
    owner_id: a.ownerId || currentUser?.id || null,
  };
}

function mapTreatmentFromDb(row) {
  return {
    id: row.id,
    saturnNumber: row.saturn_number,
    farm: row.farm,
    cadastral: row.cadastral,
    crop: row.crop || '',
    pesticideName: row.pesticide_name,
    hazardClass: Number(row.hazard_class),
    startDate: row.start_date,
    endDate: row.end_date,
    dateWindow: row.date_window || '',
    lat: Number(row.lat),
    lon: Number(row.lon),
    sourceUrl: row.source_url || '',
    polygon: row.polygon,
  };
}

function mapTreatmentToDb(t) {
  return {
    id: t.id,
    saturn_number: t.saturnNumber,
    farm: t.farm,
    cadastral: t.cadastral,
    crop: t.crop || '',
    pesticide_name: t.pesticideName,
    hazard_class: t.hazardClass,
    start_date: t.startDate,
    end_date: t.endDate,
    date_window: t.dateWindow || '',
    lat: t.lat,
    lon: t.lon,
    source_url: t.sourceUrl || '',
    polygon: t.polygon,
    created_by: currentUser?.id || null,
  };
}

function mapDocFromDb(row) {
  return {
    id: row.id,
    fieldId: row.field_id,
    ownerEmail: row.owner_email || '',
    cadastralNumber: row.cadastral_number,
    docKind: row.doc_kind,
    fileName: row.file_name,
    fileSize: Number(row.file_size),
    fileHashSha256: row.file_hash_sha256,
    storagePath: row.storage_path || '',
    parsedCadastral: row.parsed_cadastral || '',
    parsedAreaHa: row.parsed_area_ha ? Number(row.parsed_area_ha) : null,
    parsedHolder: row.parsed_holder || '',
    status: row.status,
    reviewerComment: row.reviewer_comment || '',
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at,
  };
}

export async function loadClusterState() {
  if (backendMode === 'supabase') {
    const [fRes, aRes, tRes, cRes, dRes] = await Promise.all([
      supabaseClient.from('fields').select('*').order('created_at', { ascending: false }),
      supabaseClient.from('apiaries').select('*').order('created_at', { ascending: true }),
      supabaseClient.from('treatments').select('*').order('created_at', { ascending: true }),
      supabaseClient.from('contracts').select('field_id'),
      currentUser
        ? supabaseClient.from('land_documents').select('*').order('created_at', { ascending: false })
        : Promise.resolve({ data: [] }),
    ]);

    const fields = fRes.data && fRes.data.length > 0 ? fRes.data.map(mapFieldFromDb) : structuredClone(INITIAL_FIELDS);
    const apiaries = aRes.data ? aRes.data.map(mapApiaryFromDb) : [];
    const treatments = tRes.data ? tRes.data.map(mapTreatmentFromDb) : [];
    const signedContracts = new Set((cRes.data || []).map((r) => r.field_id));
    const documents = (dRes.data || []).map(mapDocFromDb);
    return { fields, apiaries, treatments, signedContracts, documents };
  }

  const [fields, apiaries, treatments, contracts, documents] = await Promise.all([
    idbGetAll('fields'),
    idbGetAll('apiaries'),
    idbGetAll('treatments'),
    idbGetAll('contracts'),
    idbGetAll('land_documents'),
  ]);

  documents.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return {
    fields,
    apiaries,
    treatments,
    signedContracts: new Set(contracts.map((c) => c.fieldId)),
    documents,
  };
}

export async function saveField(field) {
  const normalized = {
    ...field,
    ownerEmail: field.ownerEmail || currentUser?.email || '',
    verificationStatus: field.verificationStatus || 'unverified',
    verificationNote: field.verificationNote || 'Требуется загрузка документа ЕГРН',
  };

  if (backendMode === 'supabase') {
    const { error } = await supabaseClient.from('fields').upsert(mapFieldToDb(normalized));
    if (error) throw new Error(error.message);
    return normalized;
  }

  await idbPut('fields', normalized);
  return normalized;
}

export async function deleteField(fieldId) {
  if (backendMode === 'supabase') {
    const { error } = await supabaseClient.from('fields').delete().eq('id', fieldId);
    if (error) throw new Error(error.message);
    return;
  }
  await idbDelete('fields', fieldId);
  await idbDelete('contracts', fieldId);
}

/**
 * Сохранение пасеки с жёсткой проверкой подтверждённого участка на уровне БД.
 */
export async function saveApiary(apiary, allFields = []) {
  if (apiary.assignedFieldId) {
    const targetField = allFields.find((f) => f.id === apiary.assignedFieldId);
    if (!targetField || targetField.verificationStatus !== 'verified') {
      throw new Error(
        `Нельзя разместить пасеку: право на участок «${targetField?.name || apiary.assignedFieldId}» не подтверждено.`
      );
    }
  }

  if (backendMode === 'supabase') {
    const { error } = await supabaseClient.from('apiaries').upsert(mapApiaryToDb(apiary));
    if (error) throw new Error(error.message);
    return apiary;
  }

  await idbPut('apiaries', apiary);
  return apiary;
}

export async function deleteApiary(apiaryId) {
  if (backendMode === 'supabase') {
    const { error } = await supabaseClient.from('apiaries').delete().eq('id', apiaryId);
    if (error) throw new Error(error.message);
    return;
  }
  await idbDelete('apiaries', apiaryId);
}

export async function saveTreatment(tr) {
  if (backendMode === 'supabase') {
    const { error } = await supabaseClient.from('treatments').upsert(mapTreatmentToDb(tr));
    if (error) throw new Error(error.message);
    return tr;
  }
  await idbPut('treatments', tr);
  return tr;
}

export async function deleteTreatment(trId) {
  if (backendMode === 'supabase') {
    const { error } = await supabaseClient.from('treatments').delete().eq('id', trId);
    if (error) throw new Error(error.message);
    return;
  }
  await idbDelete('treatments', trId);
}

export async function signContract(fieldId) {
  if (backendMode === 'supabase') {
    const { error } = await supabaseClient.from('contracts').upsert({
      field_id: fieldId,
      signed_by: currentUser?.id || null,
    });
    if (error) throw new Error(error.message);
    return;
  }
  await idbPut('contracts', { fieldId, signedAt: new Date().toISOString() });
}

export async function resetDemoData() {
  if (backendMode === 'supabase') {
    throw new Error('Сброс демо-данных доступен только в локальной базе IndexedDB.');
  }
  await Promise.all([
    idbClear('fields'),
    idbClear('apiaries'),
    idbClear('treatments'),
    idbClear('land_documents'),
    idbClear('doc_blobs'),
    idbClear('contracts'),
  ]);
  await seedClusterEntitiesIdb();
  return loadClusterState();
}

/* ==================== ДОКУМЕНТЫ ПОДТВЕРЖДЕНИЯ ЗЕМЛИ ==================== */

export async function submitLandDocument({ fieldId, cadastralNumber, docKind, file, parsedMeta }) {
  if (!currentUser) {
    throw new Error('Войдите в аккаунт, чтобы отправить документ на проверку.');
  }
  if (!validateCadastral(cadastralNumber)) {
    throw new Error('Неверный формат кадастрового номера (пример: 57:20:0060209:308).');
  }
  if (!file) {
    throw new Error('Прикрепите файл выписки ЕГРН или договора аренды.');
  }

  const docId = `doc-${Date.now()}`;
  const now = new Date().toISOString();
  const docRecord = {
    id: docId,
    fieldId,
    ownerEmail: currentUser.email,
    cadastralNumber: cadastralNumber.trim(),
    docKind,
    fileName: file.name,
    fileSize: file.size,
    fileHashSha256: parsedMeta.fileHashSha256,
    storagePath: '',
    parsedCadastral: parsedMeta.parsedCadastral || '',
    parsedAreaHa: parsedMeta.parsedAreaHa || null,
    parsedHolder: parsedMeta.parsedHolder || '',
    status: 'pending',
    reviewerComment: '',
    createdAt: now,
    reviewedAt: null,
  };

  if (backendMode === 'supabase') {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${currentUser.id}/${docId}_${safeName}`;
    const { error: uploadErr } = await supabaseClient.storage
      .from('land-documents')
      .upload(storagePath, file, { upsert: false });
    if (uploadErr) throw new Error(uploadErr.message);
    docRecord.storagePath = storagePath;

    const { error: insertErr } = await supabaseClient.from('land_documents').insert({
      id: docRecord.id,
      field_id: docRecord.fieldId,
      user_id: currentUser.id,
      owner_email: currentUser.email,
      cadastral_number: docRecord.cadastralNumber,
      doc_kind: docRecord.docKind,
      file_name: docRecord.fileName,
      file_size: docRecord.fileSize,
      file_hash_sha256: docRecord.fileHashSha256,
      storage_path: storagePath,
      parsed_cadastral: docRecord.parsedCadastral,
      parsed_area_ha: docRecord.parsedAreaHa,
      parsed_holder: docRecord.parsedHolder,
      status: 'pending',
    });
    if (insertErr) throw new Error(insertErr.message);

    const { error: fieldErr } = await supabaseClient
      .from('fields')
      .update({
        cadastral: docRecord.cadastralNumber,
        verification_status: 'pending',
        verification_note: 'Документ отправлен на проверку модератору',
      })
      .eq('id', fieldId);
    if (fieldErr) throw new Error(fieldErr.message);
    return docRecord;
  }

  await idbPut('doc_blobs', { docId, fileName: file.name, type: file.type, blob: file });
  await idbPut('land_documents', docRecord);
  const field = await idbGet('fields', fieldId);
  if (field) {
    field.cadastral = docRecord.cadastralNumber;
    field.verificationStatus = 'pending';
    field.verificationNote = 'Документ отправлен на проверку модератору';
    await idbPut('fields', field);
  }
  return docRecord;
}

export async function reviewLandDocument({ docId, fieldId, decision, comment = '' }) {
  if (!currentUser || currentUser.role !== 'moderator') {
    throw new Error('Одобрять или отклонять документы может только модератор.');
  }
  if (!['verified', 'rejected'].includes(decision)) {
    throw new Error('Некорректное решение проверки.');
  }

  const now = new Date().toISOString();
  const noteText =
    comment.trim() ||
    (decision === 'verified' ? 'Право на участок подтверждено модератором' : 'Документ отклонён модератором');

  if (backendMode === 'supabase') {
    const { error: docErr } = await supabaseClient
      .from('land_documents')
      .update({
        status: decision,
        reviewer_comment: noteText,
        reviewed_at: now,
      })
      .eq('id', docId);
    if (docErr) throw new Error(docErr.message);

    const { error: fieldErr } = await supabaseClient
      .from('fields')
      .update({
        verification_status: decision,
        verification_note: noteText,
        verified_at: decision === 'verified' ? now : null,
      })
      .eq('id', fieldId);
    if (fieldErr) throw new Error(fieldErr.message);
    return;
  }

  const doc = await idbGet('land_documents', docId);
  if (doc) {
    doc.status = decision;
    doc.reviewerComment = noteText;
    doc.reviewedAt = now;
    await idbPut('land_documents', doc);
  }
  const field = await idbGet('fields', fieldId);
  if (field) {
    field.verificationStatus = decision;
    field.verificationNote = noteText;
    field.verifiedAt = decision === 'verified' ? now : null;
    await idbPut('fields', field);
  }
}

export async function openDocumentFile(doc) {
  if (!doc) throw new Error('Документ не найден.');

  if (backendMode === 'supabase') {
    if (!doc.storagePath) {
      throw new Error('Демо-запись не содержит загруженного файла.');
    }
    const { data, error } = await supabaseClient.storage
      .from('land-documents')
      .createSignedUrl(doc.storagePath, 120);
    if (error || !data?.signedUrl) {
      throw new Error('Не удалось получить ссылку на документ.');
    }
    window.open(data.signedUrl, '_blank', 'noopener');
    return;
  }

  const stored = await idbGet('doc_blobs', doc.id);
  if (!stored?.blob) {
    throw new Error('Для стартовой демо-записи файл не прикреплён. Загрузите новый файл или образец XML.');
  }
  const url = URL.createObjectURL(stored.blob);
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
