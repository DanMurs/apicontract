# Отчёт по практическому занятию № 8: «Автоматизированное тестирование и непрерывная интеграция (CI)»

**Дисциплина:** Программная инженерия  
**Проект:** «АпиКонтракт»  
**Группа:** ДЭ 25-24  
**Команда:** Мурзаковский Даниил Романович (`@DanMurs`), Зима Константин Валентинович, Юсупов Айдар Альбертович (`@AidarYusupov`)  
**Word-версия отчёта:** [pz-08-report.docx](../doc/pz-08-report.docx)

---

## 1. Цель работы и выбор фреймворка

**Цель работы:** перенести сценарии ручного тестирования ПЗ № 7 (включая регрессионные проверки `BUG-01` и `BUG-02`) в автоматизированный набор тестов, добавить интеграционную и smoke-проверки HTTP-сервера и настроить три обязательных workflow **GitHub Actions** (`features.yml`, `pr.yml`, `smoke.yml`).

**Выбор инструмента:** так как платформа «АпиКонтракт» написана на чистом `ES6+ JavaScript` без сторонних зависимостей, в соответствии с требованием *«менять ранее согласованный стек не требуется»* использован встроенный тест-раннер **`node:test` + `node:assert/strict`** (Node.js 22+).

---

## 2. Структура набора автотестов (`tests/automated/`)

| Файл | Автор / зона | Тестов | Покрытие |
| :--- | :--- | :--- | :--- |
| [`test_land_verification.test.mjs`](../../tests/automated/test_land_verification.test.mjs) | Мурзаковский Д.Р. | 7 | `TC-EGRN-01..07`: XML ЕГРН, SHA-256, чужой кадастр, формат `.exe`, границы `0 Б / 10 МБ + 1 Б`, блокировка пасеки, права модератора |
| [`test_pollination_analytics.test.mjs`](../../tests/automated/test_pollination_analytics.test.mjs) | Зима К.В. | 8 | `TC-ANL-01..07` + гаверсинус/ΔT, включая **регрессию `BUG-01`** |
| [`test_passport_exchange.test.mjs`](../../tests/automated/test_passport_exchange.test.mjs) | Юсупов А.А. | 7 | `TC-PAS-01..07`, включая **регрессию `BUG-02`**, детерминированный QR `21×21`, конфликт `SAT-57-412` |
| [`test_integration.test.mjs`](../../tests/automated/test_integration.test.mjs) | Команда | 2 | `TC-E2E-01` + живой HTTP-сервер (`/health`, `/api/status`, `/index.html`, `404`) |
| [`test_smoke.test.mjs`](../../tests/automated/test_smoke.test.mjs) | Команда | 2 | Быстрая проверка готовности справочников, модулей и HTTP `200 OK` |
| **Итого** | | **26** | **26 passed / 0 failed** |

---

## 3. Результаты локального прогона

| Команда (`package.json`) | Тестов | Passed | Failed | Длительность |
| :--- | :--- | :--- | :--- | :--- |
| `npm test` | 26 | 26 | 0 | `~408 мс` |
| `npm run test:smoke` | 2 | 2 | 0 | `~255 мс` |
| `npm run test:non-smoke` | 24 | 24 | 0 | `~325 мс` |
| `npm run test:integration` | 2 | 2 | 0 | `~252 мс` |

---

## 4. Настроенные сценарии GitHub Actions (CI)

| Файл workflow | Триггер | Job / Команда | Назначение |
| :--- | :--- | :--- | :--- |
| [`.github/workflows/features.yml`](../../.github/workflows/features.yml) | `push` в `feature/**` | `unit-and-integration`: `npm run test:non-smoke` | Проверка новых веток разработки модулей |
| [`.github/workflows/pr.yml`](../../.github/workflows/pr.yml) | `pull_request` в `main` | `quality`: `npm test` | Обязательный барьер качества перед слиянием (26 тестов) |
| [`.github/workflows/smoke.yml`](../../.github/workflows/smoke.yml) | `push` в `main` | `smoke`: `npm run test:smoke` | Быстрая дымовая проверка после обновления основной ветки |

Все workflow используют минимальные права `permissions: contents: read` и `actions/setup-node@v4` (`node-version: '22'`).

---

## 5. Вывод по ПЗ № 8

Все 22 ручных тест-кейса ПЗ № 7 и дополнительные проверки сервера автоматизированы средствами `node:test` (`26/26 passed`, время полного прогона около 0.4 с). Регрессионные тесты надёжно защищают код от возврата `BUG-01` и `BUG-02`. Настроены три CI-сценария GitHub Actions для веток `feature/**`, Pull Request и `main`.
