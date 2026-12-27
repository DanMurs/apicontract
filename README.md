# АпиКонтракт

Геоинформационная веб-платформа координации кочевого пчеловодства и контрактного опыления энтомофильных культур в АПК.

- **Онлайн-версия (GitHub Pages 24/7):** https://danmurs.github.io/apicontract/
- **Репозиторий:** https://github.com/DanMurs/apicontract
- **Команда (группа ДЭ 25-24, РГАУ-МСХА им. К.А. Тимирязева):**
  - Мурзаковский Даниил Романович (`@DanMurs`)
  - Зима Константин Валентинович
  - Юсупов Айдар Альбертович (`@AidarYusupov`)

---

## Быстрый запуск

### 1. Веб-приложение (статически или через Node.js сервер)
```bash
# Через встроенный Node-сервер с /health и /api/status (ПЗ № 5 / 8 / 9)
npm start
# Откройте http://127.0.0.1:8000
```
Корневые файлы `index.html`, `css/`, `js/` сохраняются в корне репозитория, чтобы публикация GitHub Pages работала непрерывно. Облачная БД, авторизация, восстановление пароля по email и хранение документов ЕГРН подключены через Supabase (подробности в [`SUPABASE_SETUP.md`](SUPABASE_SETUP.md)).

### 2. Проверка модулей и автотесты
```bash
node modules/land-verification/cli.mjs --check
node modules/pollination-analytics/cli.mjs --check
node modules/passport-exchange/cli.mjs --check
npm test
```

### 3. Запуск в Docker
```bash
docker build -t apicontract:local .
docker run --rm -p 8000:8000 apicontract:local
# или через Compose:
docker compose up --build
```

---

## Навигация по структуре репозитория (ПЗ № 1–9)

| Раздел | Назначение |
| :--- | :--- |
| [`index.html`](index.html), [`css/`](css/), [`js/`](js/), [`supabase/`](supabase/) | Живое веб-приложение «АпиКонтракт» и SQL-схема облачной БД (PostgreSQL + RLS + Storage) |
| [`docs/`](docs/README.md) | Общий отчёт (`README.md`, `report.docx`), отчёты ПЗ № 1–5, 7–9 (`docs/md/`, `docs/doc/`), индивидуальные отчёты, исходники UML (`docs/draw/`) и PNG (`docs/img/`) |
| [`modules/`](modules/README.md) | 3 самостоятельных программных модуля ПЗ № 5 (`land-verification`, `pollination-analytics`, `passport-exchange`) |
| [`projects/`](projects/README.md) | Интегрированный HTTP-сервер (`projects/src/server.mjs`) и эксплуатационная документация (`projects/docs/`) |
| [`tests/`](tests/README.md) | Ручные тест-кейсы, тестовые данные и протоколы ПЗ № 7 (`tests/manual/`) и автотесты `node:test` ПЗ № 8 (`tests/automated/`) |
| [`teams/`](teams/README.md) | Состав команды, роли, учётные записи GitHub и распределение ответственности |
| [`source-material/`](source-material/README.md) | Реестр исходных практических заданий (ПЗ № 1–5, 7–9) |
| [`.github/workflows/`](.github/workflows/) | CI/CD сценарии GitHub Actions (`features.yml`, `pr.yml`, `smoke.yml`, `docker-delivery.yml`) |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Правила ветвления Git, PR-проверки, коммитов и синхронизации Markdown → DOCX |
