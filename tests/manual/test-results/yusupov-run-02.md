# Прогон Run 02 (Retest + Regression): Юсупов А.А. → `pollination-analytics`

**Дата:** 2026-12-27 | **Окружение:** Windows 11, Node.js `v24.18.0` | **Версия:** после исправления `BUG-01`

| ID | Тип | Статус Run 02 | Фактический результат |
| :--- | :--- | :--- | :--- |
| `TC-ANL-01` | Retest (`BUG-01`) | **Passed** | `fieldsWithDeficit: 6, fieldsAtRisk: 1, avgCoveragePct: 26, plumeLengthKm: 3.34` |
| `TC-ANL-02` | Regression | **Passed** | `novOverlap: false` |
| `TC-ANL-03` | Regression | **Passed** | `wind 4.0 -> safe`, `wind 4.1 -> danger` |
| `TC-ANL-04` | Regression | **Passed** | `cold 8C -> flightLevel: 'danger'` |
| `TC-ANL-05` | Regression | **Passed** | `THROWN: Некорректная влажность воздуха: 140 %.` |
| `TC-ANL-06` | Regression | **Passed** | `requiredHives: 150, roiPct: 473, zeroFeeRoi: 0` |
| `TC-ANL-07` | Regression | **Passed** | `overcrowded: true, honeyPerHive: 0.4` |

**Сводка Run 02:** Всего: `7` | Passed: `7` | Failed: `0` | Blocked: `0` | Not Run: `0`. Дефект `BUG-01` подтверждён закрытым.
