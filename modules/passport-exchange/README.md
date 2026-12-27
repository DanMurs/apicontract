# Модуль `passport-exchange`

**Автор:** Юсупов Айдар Альбертович (`@AidarYusupov`)  
**Трассировка:** `ФТ-10, ФТ-11, ФТ-12` → `UC-10, UC-11, UC-12` → `SD-03`

## Назначение
Фильтрация заявок биржи контрактов, формирование карточки прямых контактов владельца поля (`tel:`, схема подъезда, проверка ЕГРН), детерминированная генерация QR-матрицы `21×21` в формате SVG и выпуск Паспорта-договора кочёвки с протоколом проверки ФГИС «Сатурн».

## Запуск
```bash
node modules/passport-exchange/cli.mjs --check
```

## Основные функции (`passport.mjs`)
- `filterExchangeLots(fieldReports, filters)` — фильтрация по `cropId`, `onlyDeficit`, `onlySafe`, `onlyVerified`.
- `buildFarmContactCard(field, fieldReport)` — карточка контактов агронома и флаг допуска пасеки по ЕГРН.
- `generateQrMatrix(payloadText)` / `renderQrSvg(payloadText)` — детерминированный SVG QR-код.
- `buildMigrationPassport({ field, apiary, fieldReport, arrivalWindow })` — сборка паспорта с обязательной проверкой `verified`, ветпаспорта и GPS.
