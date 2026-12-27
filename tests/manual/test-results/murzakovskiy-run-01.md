# Прогон Run 01: Мурзаковский Д.Р. → `passport-exchange` (Юсупов А.А.)

**Дата:** 2026-12-27 | **Окружение:** Windows 11, Node.js `v24.18.0` | **Версия:** до исправления `BUG-02`

| ID | Статус | Фактический результат | Примечание |
| :--- | :--- | :--- | :--- |
| `TC-PAS-01` | **Passed** | `['fld-1']` | Фильтр культуры и ЕГРН корректен |
| `TC-PAS-02` | **Failed** | `[]` (ожидались поля с `deficitHives > 0`) | **`BUG-02`** (чтение `rep.deficit` вместо `rep.deficitHives`) |
| `TC-PAS-03` | **Failed** | `['fld-1','fld-2','fld-3','fld-4','fld-5']` (`fld-3` не исключён!) | **`BUG-02`** (чтение `rep.risks` вместо `rep.saturnAlerts`) |
| `TC-PAS-04` | **Passed** | `canPlaceApiary: false, telHref: 'tel:+79051446122', hasWarn: true` | Блокировка ЕГРН отработала |
| `TC-PAS-05` | **Failed** | `saturnRisksCount: 0` (ожидалось `>= 1`) | **`BUG-02`** |
| `TC-PAS-06` | **Failed** | `p1: approved` (OK), но `p3 (fld-3): status='approved', conflicts=[]` | **`BUG-02`** (не учтён конфликт `SAT-57-412`) |
| `TC-PAS-07` | **Passed** | Исключение без ЕГРН и без ветпаспорта | Проверено через `cli.mjs --check` |

**Сводка Run 01:** Всего: `7` | Passed: `3` | Failed: `4` | Blocked: `0` | Not Run: `0`.
