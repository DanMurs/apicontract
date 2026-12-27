# Прогон Run 02 (Retest + Regression): Мурзаковский Д.Р. → `passport-exchange`

**Дата:** 2026-12-27 | **Окружение:** Windows 11, Node.js `v24.18.0` | **Версия:** после исправления `BUG-02`

| ID | Тип | Статус Run 02 | Фактический результат |
| :--- | :--- | :--- | :--- |
| `TC-PAS-02` | Retest (`BUG-02`) | **Passed** | `['fld-1','fld-2','fld-3','fld-4','fld-5','fld-6']` |
| `TC-PAS-03` | Retest (`BUG-02`) | **Passed** | `['fld-1','fld-2','fld-4','fld-5']` (`fld-3` и `fld-6` исключены) |
| `TC-PAS-05` | Retest (`BUG-02`) | **Passed** | `saturnRisksCount: 1` для `fld-3` |
| `TC-PAS-06` | Retest (`BUG-02`) | **Passed** | `p1: approved`; `p3 (fld-3): status='needs_review', conflicts=['SAT-57-412']` |
| `TC-PAS-01` | Regression | **Passed** | `['fld-1']` |
| `TC-PAS-04` | Regression | **Passed** | `canPlaceApiary: false, telHref: 'tel:+79051446122', hasWarn: true` |
| `TC-PAS-07` | Regression | **Passed** | Исключение без ЕГРН и без ветпаспорта |

**Сводка Run 02:** Всего: `7` | Passed: `7` | Failed: `0` | Blocked: `0` | Not Run: `0`. Дефект `BUG-02` подтверждён закрытым.
