# Руководство по запуску проекта «АпиКонтракт»

## Требования к окружению
- **Node.js 22+** (локально проверено на Node.js 24.x; внешние npm-пакеты не требуются)
- **Веб-браузер** (Chrome, Edge, Firefox или Safari)
- **Docker** (опционально, для контейнерного запуска из ПЗ № 9)

## 1. Запуск веб-приложения
```bash
npm start
# или напрямую:
node projects/src/server.mjs
```
Сервер слушает `http://127.0.0.1:8000` (настраивается переменными `HOST` и `PORT`).

Доступные эндпоинты:
- `GET /` / `GET /index.html` — основной интерфейс «АпиКонтракт»
- `GET /health` — JSON-проверка работоспособности (`{ "status": "ok", ... }`)
- `GET /api/status` — сводка кластера, рассчитанная через три модуля ПЗ № 5

## 2. Запуск проверок модулей (ПЗ № 5)
```bash
node modules/land-verification/cli.mjs --check
node modules/pollination-analytics/cli.mjs --check
node modules/passport-exchange/cli.mjs --check
```

## 3. Запуск автотестов (ПЗ № 8)
```bash
npm test                 # полный набор тестов
npm run test:smoke       # быстрая проверка smoke
npm run test:non-smoke   # модульные и интеграционные тесты без smoke
npm run test:integration # интеграционный прогон + HTTP эндпоинты
```

## 4. Запуск в Docker (ПЗ № 9)
```bash
docker build -t apicontract:local .
docker run --rm -p 8000:8000 apicontract:local
curl http://127.0.0.1:8000/health
```
