# Прогон Run 01: Юсупов А.А. → `pollination-analytics` (Зима К.В.)

**Дата:** 2026-12-27 | **Окружение:** Windows 11, Node.js `v24.18.0` | **Версия:** до исправления `BUG-01`

| ID | Статус | Фактический результат | Примечание |
| :--- | :--- | :--- | :--- |
| `TC-ANL-01` | **Failed** | `fieldsWithDeficit: 0, fieldsAtRisk: 0` при `fld-3: deficitHives=225, saturnAlerts=1 (SAT-57-412)` | **`BUG-01`** |
| `TC-ANL-02` | **Passed** | `novOverlap: false` | Ноябрьская обработка не даёт ложной тревоги |
| `TC-ANL-03` | **Passed** | `wind 4.0 -> safe`, `wind 4.1 -> danger` | Точная граница порога |
| `TC-ANL-04` | **Passed** | `cold 8C -> flightLevel: 'danger'` | Корректный запрет лёта |
| `TC-ANL-05` | **Passed** | `THROWN: Некорректная влажность воздуха: 140 %.` | Валидация сработала |
| `TC-ANL-06` | **Passed** | `requiredHives: 150, roiPct: 473, zeroFeeRoi: 0` | Нет `NaN/Infinity` |
| `TC-ANL-07` | **Passed** | `overcrowded: true, honeyPerHive: 0.4` | Порог перегрузки обнаружен |

**Сводка Run 01:** Всего: `7` | Passed: `6` | Failed: `1` | Blocked: `0` | Not Run: `0`.
