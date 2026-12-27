# Интегрированное приложение (`projects/`)

В каталоге `projects/` размещён лёгкий сервер запуска платформы «АпиКонтракт» и эксплуатационная документация.

- [`src/server.mjs`](src/server.mjs) — HTTP-сервер без внешних зависимостей (раздача корневого веб-приложения `index.html`, `css/`, `js/` для GitHub Pages / Docker + эндпоинты `GET /health` и `GET /api/status`).
- [`docs/run-guide.md`](docs/docs/run-guide.md) — руководство по локальному и контейнерному запуску.
- [`docs/interfaces.md`](docs/docs/interfaces.md) — описание интерфейсов взаимодействия модулей.
- [`docs/docker-architecture.md`](docs/docs/docker-architecture.md) — архитектура контейнеров Docker и Compose (ПЗ № 9).
