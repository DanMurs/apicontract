# BUG-01: Несовпадение имён полей `deficit` / `risks` в `pollination-analytics`

| Поле | Значение |
| :--- | :--- |
| **ID дефекта** | `BUG-01` |
| **Модуль** | `modules/pollination-analytics/analytics.mjs` (автор: Зима К.В.) |
| **Обнаружил** | Юсупов А.А. (при прогоне `TC-ANL-01`, Run 01) |
| **Связанный тест / ФТ / UC** | `TC-ANL-01`; `ФТ-07`, `UC-07` |
| **Severity / Priority** | Высокая / Высокий (искажает сводные KPI дефицитов и рисков СЗР) |
| **Статус** | Closed (исправлен и подтверждён в Run 02) |

## Описание и воспроизведение
Функция `analyzeSpatialCoverage(...)` в `js/map.js` возвращает объекты отчётов с полями `deficitHives` и `saturnAlerts`. Однако обёртка `runClusterAnalytics(...)` в `modules/pollination-analytics/analytics.mjs` обращалась к несуществующим полям `r.deficit`, `r.saturnRisk` и `r.risks`.

- **Ожидалось:** `fieldsWithDeficit > 0` и `fieldsAtRisk >= 1` (т.к. `fld-3` пересекается с `SAT-57-412` в даты цветения).
- **Получено (Run 01):** `fieldsWithDeficit: 0`, `fieldsAtRisk: 0` при `avgCoveragePct: 26%`.

## Исправление
В `modules/pollination-analytics/analytics.mjs` обновлено чтение полей отчёта на `r.deficitHives > 0` и `Array.isArray(r.saturnAlerts) && r.saturnAlerts.length > 0`.
