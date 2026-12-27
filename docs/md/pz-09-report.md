# Отчёт по практическому занятию № 9: «Контейнеризация и доставка (Docker, CD)»

**Дисциплина:** Программная инженерия  
**Проект:** «АпиКонтракт»  
**Репозиторий:** https://github.com/DanMurs/apicontract  
**Онлайн-версия (GitHub Pages):** https://danmurs.github.io/apicontract/  
**Группа:** ДЭ 25-24  
**Команда:** Мурзаковский Даниил Романович (`@DanMurs`), Зима Константин Валентинович, Юсупов Айдар Альбертович (`@AidarYusupov`)  
**Word-версия отчёта:** [pz-09-report.docx](../doc/pz-09-report.docx)

---

## 1. Цель работы и особенности среды выполнения

**Цель работы:** контейнеризировать платформу «АпиКонтракт» и её набор автотестов (`Dockerfile`, `Dockerfile.test`, `.dockerignore`, `compose.yaml`, `.env.example`), настроить автоматическую сборку, проверку и публикацию проверенного образа в **GitHub Container Registry (GHCR)** через GitHub Actions (`.github/workflows/docker-delivery.yml`).

> **Честная фиксация окружения:** на локальной машине Windows Docker Desktop не установлен. Поэтому вся фактическая сборка Docker-образов, запуск тестового контейнера (`Dockerfile.test`), smoke-проверка рабочего контейнера и публикация образа в GHCR выполнены и подтверждены на реальном runner **`ubuntu-latest`** в **GitHub Actions**.

---

## 2. Подготовленные файлы контейнеризации

| Файл | Назначение | Ключевые особенности |
| :--- | :--- | :--- |
| [`Dockerfile`](../../Dockerfile) | Рабочий образ приложения | `FROM node:22-alpine`, `LABEL org.opencontainers.image.source=...`, непривилегированный `USER node`, `EXPOSE 8000`, встроенный `HEALTHCHECK` на `/health`, `CMD ["node", "projects/src/server.mjs"]` |
| [`Dockerfile.test`](../../Dockerfile.test) | Тестовый образ CI | `FROM node:22-alpine`, `USER node`, копирует исходники, `tests/automated/` и эталонные XML `tests/manual/test-data/`, `CMD ["npm", "test"]` |
| [`.dockerignore`](../../.dockerignore) | Очистка контекста сборки | Исключает `.git`, `.github`, `docs/`, `source-material/`, `teams/`, ручные отчёты (`test-cases`, `test-results`, `bug-reports`), `.env*`, `*.docx`, `*.tar`, сохраняя `tests/manual/test-data/` для `Dockerfile.test` |
| [`compose.yaml`](../../compose.yaml) | Локальная оркестрация | Основной сервис `web` (`8000:8000`, `restart: unless-stopped`, `healthcheck`); опциональный профиль `local-db` (`postgres:17-alpine`, том `pgdata`, `pg_isready`, инициализация `./supabase/schema.sql`) |
| [`.env.example`](../../.env.example) | Шаблон переменных | Безопасные значения по умолчанию без реальных секретов |
| [`projects/docs/docker-architecture.md`](../../projects/docs/docker-architecture.md) | Архитектурная записка | Описание образов, профилей Compose и CD-конвейера |

---

## 3. Верифицированный CD-конвейер (`.github/workflows/docker-delivery.yml`)

Конвейер состоит из двух связанных этапов:
1. **`verify-image`** — собирает и запускает `Dockerfile.test` (`npm test` внутри контейнера), собирает рабочий образ с OCI-меткой `org.opencontainers.image.source`, запускает контейнер `apicontract-smoke`, проверяет `GET /health`, `GET /api/status` и `GET /index.html`, сохраняет проверенный образ в артефакт `verified-image` (`apicontract-image.tar`), печатает логи и удаляет временный контейнер (`if: always()`).
2. **`publish-image`** (`needs: verify-image`, только `push` в `main`, `permissions: packages: write`) — **не пересобирает**, а загружает именно проверенный артефакт `verified-image`, логинится в `ghcr.io` через `GITHUB_TOKEN`, тегирует и публикует образ с тегами `sha-<short>` и `latest` (владелец в нижнем регистре `danmurs`).

---

## 4. Фактические результаты живых запусков GitHub Actions

### Исправление проблемы публикации в GHCR
- В первом прогоне (`3a776f3`, run [`52165983453`](https://github.com/DanMurs/apicontract/actions/runs/52165983453)) этап `verify-image` прошёл успешно (`16 с`), но `publish-image` получил `error from registry: denied` из-за отсутствия OCI-метки источника `org.opencontainers.image.source`.
- В коммите **`9ec2f95`** добавлена метка `org.opencontainers.image.source` в `Dockerfile` и в сборку `verify-image`, а также внедрена передача проверенного образа через `upload-artifact` / `download-artifact`.

### Подтверждённые зелёные запуски на коммите `9ec2f95`

| Workflow | Run ID | Статус | Длительность | Подтверждённый результат |
| :--- | :--- | :--- | :--- | :--- |
| **`Docker delivery`** | [`52166274876`](https://github.com/DanMurs/apicontract/actions/runs/52166274876) | **success** | `41 с` (`verify-image`: `15 с`, `publish-image`: `11 с`) | В контейнере: `# tests 26`, `# pass 26`; `Container smoke check PASSED`; опубликован образ в GHCR |
| **`Smoke main`** | [`52166274761`](https://github.com/DanMurs/apicontract/actions/runs/52166274761) | **success** | `13 с` | Быстрые дымовые проверки `npm run test:smoke` пройдены |
| **`pages-build-deployment`** | [`52166273261`](https://github.com/DanMurs/apicontract/actions/runs/52166273261) | **success** | `46 с` | Онлайн-версия GitHub Pages обновлена и работает |

**Опубликованный образ и реальный digest GHCR:**
- Теги: `ghcr.io/danmurs/apicontract:sha-9ec2f95` и `ghcr.io/danmurs/apicontract:latest`
- Digest: `ghcr.io/danmurs/apicontract@sha256:e903059dde391d6bab946cfca15e71744415bee4cddad17ef9fbc5243d18790f`

---

## 5. Краткие ответы на вопросы для защиты и вывод

1. **Зачем нужен `.dockerignore`:** ускоряет сборку, уменьшает размер контекста (`295 КБ` вместо всего репозитория) и предотвращает попадание `.git`, секретов и черновых файлов в образ.
2. **Почему образ запускается от `USER node`:** принцип наименьших привилегий — при компрометации процесса злоумышленник не получает права `root` в контейнере.
3. **Зачем передавать артефакт `verified-image` между `verify-image` и `publish-image`:** гарантирует, что в реестр попадает побайтово тот же самый образ, который только что прошёл тесты и smoke-проверку.
4. **Зачем метка `org.opencontainers.image.source`:** связывает пакет GHCR с конкретным репозиторием GitHub, разрешая публикацию по `GITHUB_TOKEN` и обеспечивая трассировку provenance.

**Вывод:** платформа «АпиКонтракт» полностью контейнеризирована; тестовый и рабочий образы, smoke-проверка `/health`, `/api/status` и `/index.html`, а также автоматическая доставка проверенного образа в GHCR успешно подтверждены живым запуском GitHub Actions (`52166274876`).
