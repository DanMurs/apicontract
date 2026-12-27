/**
 * Конфигурация облачной базы данных Supabase.
 * Если url и anonKey пустые, приложение автоматически использует
 * встроенную базу данных IndexedDB (apicontract_db_v1) в браузере.
 * Подробная инструкция подключения: SUPABASE_SETUP.md
 */

export const SUPABASE_CONFIG = {
  url: '',
  anonKey: '',
};

export function isCloudConfigured() {
  return Boolean(
    SUPABASE_CONFIG.url &&
      SUPABASE_CONFIG.url.startsWith('https://') &&
      SUPABASE_CONFIG.anonKey &&
      SUPABASE_CONFIG.anonKey.length > 20
  );
}
