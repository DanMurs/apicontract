# Архитектура контейнеризации Docker и CD (ПЗ № 9)

## Образы
- **`Dockerfile`** (`node:22-alpine`, непривилегированный `USER node`):
  - Содержит статический веб-клиент (`index.html`, `css/`, `js/`), три программных модуля (`modules/`) и HTTP-сервер (`projects/src/server.mjs`).
  - Исключает документацию, `.git`, `.github`, секреты и ручные отчёты через `.dockerignore`.
  - Встроенный `HEALTHCHECK` опрашивает `GET /health` на порту `8000`.
- **`Dockerfile.test`** (`node:22-alpine`, `USER node`):
  - Запускает полный набор автотестов `npm test` (26 тестов) в изолированном контейнере вместе с эталонными XML из `tests/manual/test-data/`.

## Оркестрация (`compose.yaml`)
- Основной сервис `web` публикует порт `${APP_PORT:-8000}:8000` с политикой `restart: unless-stopped`.
- Опциональный профиль `local-db` поднимает `postgres:17-alpine` с именованным томом `pgdata`, проверкой `pg_isready` и автозагрузкой `supabase/schema.sql`. В облачной версии используется `Supabase` (URL и публичный ключ в `js/config.js`).

## Доставка (`.github/workflows/docker-delivery.yml`)
1. `verify-image`: собирает `Dockerfile.test` и прогоняет `npm test` в контейнере, затем собирает `Dockerfile`, запускает его на `127.0.0.1:8000`, проверяет `GET /health` и `GET /index.html`, выводит диагностические логи и удаляет контейнер (`if: always()`).
2. `publish-image` (только `push` в `main` после успешного `verify-image`): публикует образ в `ghcr.io/<owner-lowercase>/apicontract:sha-<short>` и `:latest` с использованием `GITHUB_TOKEN` (`permissions: packages: write`).
