# Модуль `land-verification`

**Автор:** Мурзаковский Даниил Романович (`@DanMurs`)  
**Трассировка:** `ФТ-03, ФТ-04` → `UC-03, UC-04` → `SD-01`

## Назначение
Проверка формата кадастрового номера, контрольной суммы `SHA-256`, разбор XML-выписки ЕГРН, управление очередью модерации (`unverified → pending → verified | rejected`) и жёсткая блокировка размещения пасеки на неподтверждённом участке.

## Запуск
```bash
node modules/land-verification/cli.mjs --check
```

## Основные функции (`verifier.mjs`)
- `validateCadastral(cadastral)` — проверка шаблона `AA:BB:CCCCCC(C):N`.
- `computeSha256(content)` — вычисление SHA-256 отпечатка документа (`node:crypto`).
- `parseEgrnXml(xmlText, expectedCadastral)` — извлечение кадастра, площади (м² → га), правообладателя и проверка целостности.
- `LandVerificationService` — методы `submitDocument`, `moderateDocument`, `canPlaceApiaryOnField`, `getSummary`.

## Ограничения
- Максимальный размер файла: `10 МБ`.
- Допустимые форматы: `XML`, `PDF`, `JPG`, `JPEG`, `PNG`.
- Менять статус участка на `verified` / `rejected` имеет право только роль `moderator`.
