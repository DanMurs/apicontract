# BUG-02: Несовпадение имён полей `deficit` / `risks` в `passport-exchange`

| Поле | Значение |
| :--- | :--- |
| **ID дефекта** | `BUG-02` |
| **Модуль** | `modules/passport-exchange/passport.mjs` (автор: Юсупов А.А.) |
| **Обнаружил** | Мурзаковский Д.Р. (при прогоне `TC-PAS-02`, `TC-PAS-03`, `TC-PAS-05`, Run 01) |
| **Связанный тест / ФТ / UC** | `TC-PAS-02`, `TC-PAS-03`, `TC-PAS-05`; `ФТ-10, ФТ-11, ФТ-12`, `UC-10, UC-11, UC-12` |
| **Severity / Priority** | Критическая / Высокий (может выпустить «безопасный» паспорт при реальной угрозе СЗР) |
| **Статус** | Closed (исправлен и подтверждён в Run 02) |

## Описание и воспроизведение
В `modules/passport-exchange/passport.mjs` функции `filterExchangeLots`, `buildFarmContactCard` и `buildMigrationPassport` проверяли `rep.deficit`, `rep.saturnRisk` и `rep.risks`, тогда как `analyzeSpatialCoverage` возвращает `deficitHives` и `saturnAlerts`.

- **Ожидалось:** фильтр `onlyDeficit` возвращает поля с нехваткой семей, `onlySafe` исключает `fld-3` (под `SAT-57-412`), `buildFarmContactCard(fld-3)` возвращает `saturnRisksCount >= 1`, а `buildMigrationPassport` для `fld-3` выставляет `status: 'needs_review'` и предупреждение `SAT-57-412`.
- **Получено (Run 01):** `onlyDeficit` возвращал пустой массив `[]`, `fld-3` проходил фильтр `onlySafe`, `saturnRisksCount` равнялся `0`, паспорт выдавался со статусом `approved` без предупреждения.

## Исправление
В `modules/passport-exchange/passport.mjs` введён единый хелпер чтения полей контракта `getFieldDeficit(rep)` (читает `rep.deficitHives`) и `getSaturnAlerts(rep)` (читает `rep.saturnAlerts`), использованный во всех трёх функциях модуля.
