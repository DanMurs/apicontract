# Модуль `pollination-analytics`

**Автор:** Зима Константин Валентинович  
**Трассировка:** `ФТ-07, ФТ-08, ФТ-09` → `UC-07, UC-08, UC-09` → `SD-02`

## Назначение
Пространственный анализ покрытия полей пчелосемьями (`2.0 / 3.5 км`) с учётом конкуренции за опылителей и календарного пересечения с обработками ФГИС «Сатурн», психрометрический индекс $\Delta T$ (формула Сталла, 2011) и двусторонний экономический расчёт. Переиспользует расчётные функции основного приложения (`js/data.js`, `js/calculator.js`, `js/map.js`).

## Запуск
```bash
node modules/pollination-analytics/cli.mjs --check
```

## Основные функции (`analytics.mjs`)
- `runClusterAnalytics(fields, apiaries, treatments, meteo)` — валидация параметров и полный расчёт кластера + метеостатуса.
- `evaluateFieldEconomics(params)` — валидированный двусторонний расчёт экономики опыления (хозяйство и пасека).
- Реэкспорт чистых функций: `calculateDualEconomics`, `calculateDeltaT`, `evaluateMeteoConditions`, `haversineKm`, `datesOverlap`, `isPointInWindPlume`, `analyzeSpatialCoverage`.
