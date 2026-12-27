# Отчёт по практическому занятию № 5: «Разработка индивидуального программного модуля»

**Дисциплина:** Программная инженерия  
**Проект:** «АпиКонтракт» — геоинформационная веб-платформа координации кочевого пчеловодства и контрактного опыления в АПК  
**Репозиторий:** https://github.com/DanMurs/apicontract  
**Группа:** ДЭ 25-24  
**Команда:** Мурзаковский Даниил Романович (`@DanMurs`), Зима Константин Валентинович, Юсупов Айдар Альбертович (`@AidarYusupov`)  
**Word-версия отчёта:** [pz-05-report.docx](../doc/pz-05-report.docx)

---

## 1. Цель работы и согласованный технический стек

**Цель работы:** разработать три самостоятельных, документированных и исполняемых программных модуля, трассируемых к требованиям ПЗ № 1, сценариям ПЗ № 2 и диаграммам последовательностей ПЗ № 3, а также интегрировать их с лёгким HTTP-сервером (`projects/src/server.mjs`) без нарушения работы статического сайта на GitHub Pages.

**Согласованный стек команды:**
- **Язык и среда:** `ES6+ JavaScript` (`"type": "module"`), `Node.js 22+` (проверено локально на `v24.18.0`), **0 внешних npm-зависимостей**;
- **Кодировка:** `UTF-8`;
- **Обмен данными:** чистые объекты JavaScript / JSON;
- **Документирование и запуск:** `README.md` + автономный проверяющий скрипт `cli.mjs --check` в каждом модуле;
- **Конвенции:** функции/переменные в `camelCase`, классы в `PascalCase`, константы в `UPPER_SNAKE_CASE`.

---

## 2. Реализованные модули и трассировка (`ФТ → UC → SD → Код`)

| Разработчик | Модуль (`modules/`) | Цепочка трассировки | Ключевые функции / классы | CLI-проверка |
| :--- | :--- | :--- | :--- | :--- |
| **Мурзаковский Д.Р.** (`@DanMurs`) | [`land-verification/`](../../modules/land-verification/README.md) | `ФТ-03, ФТ-04 → UC-03, UC-04 → SD-01` | `validateCadastral`, `computeSha256`, `parseEgrnXml`, `LandVerificationService` (`submitDocument`, `moderateDocument`, `canPlaceApiaryOnField`) | `node modules/land-verification/cli.mjs --check` (`exit 0`) |
| **Зима К.В.** | [`pollination-analytics/`](../../modules/pollination-analytics/README.md) | `ФТ-07, ФТ-08, ФТ-09 → UC-07, UC-08, UC-09 → SD-02` | `runClusterAnalytics`, `evaluateFieldEconomics`, реэкспорт `calculateDualEconomics`, `calculateDeltaT`, `evaluateMeteoConditions`, `analyzeSpatialCoverage` | `node modules/pollination-analytics/cli.mjs --check` (`exit 0`) |
| **Юсупов А.А.** (`@AidarYusupov`) | [`passport-exchange/`](../../modules/passport-exchange/README.md) | `ФТ-10, ФТ-11, ФТ-12 → UC-10, UC-11, UC-12 → SD-03` | `filterExchangeLots`, `buildFarmContactCard`, `generateQrMatrix`, `renderQrSvg`, `buildMigrationPassport` | `node modules/passport-exchange/cli.mjs --check` (`exit 0`) |

---

## 3. Интеграционный сервер (`projects/src/server.mjs`)

Для единого запуска веб-приложения, интеграционных тестов и Docker-контейнеризации разработан сервер без внешних зависимостей:
- раздаёт корневое веб-приложение (`index.html`, `/css/*`, `/js/*`) с защитой от path-traversal и `404` на отсутствующие пути;
- предоставляет `GET /health` (`200 OK`, JSON `{ status: "ok", app: "apicontract", version: "1.0.0" }`);
- предоставляет `GET /api/status`, объединяющий результаты всех трёх модулей (`LandVerificationService`, `runClusterAnalytics`, `filterExchangeLots`) на стартовом кластере.

---

## 4. Результаты локального запуска модулей (`--check`)

### 4.1. `modules/land-verification/cli.mjs --check`
- Проверены: разбор валидной XML-выписки ЕГРН для `fld-6` (`SHA-256`, перевод в `pending`, сохранение блокировки пасеки), одобрение модератором (`verified`, снятие блокировки), отказ для невалидного кадастра и повреждённого XML, отказ для файла `10 МБ + 1 байт`, запрет самоподтверждения ролью `farmer`.
- Результат: все проверки `[PASS]`, `exit 0`.

### 4.2. `modules/pollination-analytics/cli.mjs --check`
- Проверены: пространственный расчёт кластера (среднее покрытие `26%`), срабатывание `danger` при ветре `> 4.0 м/с`, отсутствие ложной тревоги для ноябрьской обработки ФГИС «Сатурн» (`2026-11-24`), двусторонний расчёт экономики подсолнечника (`100 га / 150 семей → ROI 473%, доход пасеки 828 600 руб.`), граничный случай нулевой ставки (`ROI = 0%`) и отказ при некорректных входах.
- Примечание: в ходе последующего перекрёстного ручного тестирования (ПЗ № 7) выявлены несовпадения имён полей контракта `analyzeSpatialCoverage` (`deficitHives` и `saturnAlerts` вместо `deficit` и `risks`) — зарегистрированы и устранены как `BUG-01` и `BUG-02`.

### 4.3. `modules/passport-exchange/cli.mjs --check`
- Проверены: фильтры биржи (`onlyVerified` = 4, `cropId: 'sunflower'` = 1), карточки контактов (`tel:` и предупреждение ЕГРН для неподтверждённого поля), детерминированная матрица QR `21×21`, выпуск Паспорта-договора `APK-2026-0408C0CE` и блокировка выпуска без ЕГРН или без ветпаспорта пасеки.

---

## 5. Вывод по ПЗ № 5

Реализованы и проверены три самостоятельных модуля (`land-verification`, `pollination-analytics`, `passport-exchange`) и интегрированный HTTP-сервер (`projects/src/server.mjs`), полностью соответствующие проектной цепочке `ФТ → UC → SD → Код`. Подготовлена база для перекрёстного тестирования в ПЗ № 7 и автоматизированного тестирования в ПЗ № 8.
