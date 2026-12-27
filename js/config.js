/**
 * Конфигурация облачной базы данных Supabase.
 * Проект: apicontract (eu-north-1)
 * Если url и anonKey пустые, приложение автоматически использует
 * встроенную базу данных IndexedDB (apicontract_db_v1) в браузере.
 * Подробная инструкция: SUPABASE_SETUP.md
 */

export const SUPABASE_CONFIG = {
  url: 'https://odamgxjiwruqffpprxbv.supabase.co',
  anonKey: 'sb_publishable_xxpkI6-UUAmJRYq0wNFsBQ_Csfe1syG',
};

export function isCloudConfigured() {
  return Boolean(
    SUPABASE_CONFIG.url &&
      SUPABASE_CONFIG.url.startsWith('https://') &&
      SUPABASE_CONFIG.anonKey &&
      SUPABASE_CONFIG.anonKey.length > 20
  );
}
