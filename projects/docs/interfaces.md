# Контракты и интерфейсы взаимодействия модулей

Единый формат обмена данными — объекты JavaScript / JSON в кодировке `UTF-8`.

| Модуль | Разработчик | Экспортируемые функции / классы | Формат входа → выхода |
| :--- | :--- | :--- | :--- |
| `modules/land-verification/verifier.mjs` | Мурзаковский Д.Р. | `validateCadastral`, `parseEgrnXml`, `LandVerificationService` | `{ fieldId, cadastralNumber, fileName, contentBuffer, docKind }` → `{ doc, fieldStatus, sha256 }` |
| `modules/pollination-analytics/analytics.mjs` | Зима К.В. | `runClusterAnalytics`, `evaluateFieldEconomics`, `calculateDeltaT`, `evaluateMeteoConditions` | `(fields, apiaries, treatments, meteo)` → `{ fieldReports[], meteoStatus, summary }` |
| `modules/passport-exchange/passport.mjs` | Юсупов А.А. | `filterExchangeLots`, `buildFarmContactCard`, `generateQrMatrix`, `renderQrSvg`, `buildMigrationPassport` | `{ field, apiary, fieldReport, arrivalWindow }` → `{ passportNumber, qrSvg, saturnProtocol, canIssue }` |

## Связка в `projects/src/server.mjs`
Эндпоинт `GET /api/status` использует:
1. `runClusterAnalytics(...)` на стартовом наборе `INITIAL_FIELDS`, `INITIAL_APIARIES`, `INITIAL_SATURN_TREATMENTS`;
2. `filterExchangeLots(...)` для подсчёта безопасных и дефицитных заявок;
3. `LandVerificationService` для агрегации статусов подтверждения земли (`verified` / `pending` / `unverified`).
