# Тестирование проекта «АпиКонтракт» (`tests/`)

- [`manual/`](manual/) — ручное перекрёстное тестирование (ПЗ № 7):
  - `test-cases/` — спецификации тест-кейсов (`murzakovskiy.md`, `zima.md`, `yusupov.md`, `e2e.md`)
  - `test-data/` — эталонные XML выписки ЕГРН и JSON-кластер
  - `test-results/` — протоколы фактического выполнения
- [`automated/`](automated/) — автоматизированные тесты на встроенном `node:test` (ПЗ № 8):
  - `test_land_verification.test.mjs`
  - `test_pollination_analytics.test.mjs`
  - `test_passport_exchange.test.mjs`
  - `test_integration.test.mjs`
  - `test_smoke.test.mjs`

## Команды запуска
```bash
npm test
npm run test:smoke
npm run test:non-smoke
npm run test:integration
```
