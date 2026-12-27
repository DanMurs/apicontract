# Прогон командного E2E-сценария `TC-E2E-01`

**Дата:** 2026-12-27 | **Окружение:** Windows 11, Node.js `v24.18.0` | **Версия:** после исправления `BUG-01` и `BUG-02`

| Шаг | Действие | Фактический результат | Статус |
| :--- | :--- | :--- | :--- |
| 1 | `GET /health` на `projects/src/server.mjs` | Подтверждено автотестом `test_smoke.test.mjs` и `test_integration.test.mjs` (`200 OK`, `status: ok`) | **Passed** |
| 2 | Попытка пасеки и паспорта на `fld-6` (`unverified`) | `canPlaceApiaryOnField('fld-6').allowed = false`, `buildMigrationPassport` выбросил исключение | **Passed** |
| 3 | Загрузка `sample_egrn_valid.xml` для `fld-6` | `SHA-256` (64 символа), кадастр совпал, `areaHa = 75`, статус `pending`, пасека всё ещё заблокирована | **Passed** |
| 4 | Одобрение модератором (`moderator`, `approve`) | Статус `verified`, `canPlaceApiaryOnField('fld-6').allowed = true` | **Passed** |
| 5 | `runClusterAnalytics` + `evaluateFieldEconomics` | `fieldsWithDeficit: 6, fieldsAtRisk: 1`, `ROI: 473%` | **Passed** |
| 6 | `filterExchangeLots({ onlyVerified: true })` | После одобрения `fld-6` возвращено `5` подтверждённых участков | **Passed** |
| 7 | `buildFarmContactCard` + `buildMigrationPassport` | Выпущен Паспорт-договор `APK-2026-*`, окно `22:00–04:00`, `<svg>` QR `21×21` | **Passed** |

**Итог `TC-E2E-01`:** **Passed** (`7/7` шагов).
