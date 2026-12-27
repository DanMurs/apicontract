# Отчёт по практическому занятию № 4: «Организация репозитория командного проекта»

**Дисциплина:** Программная инженерия  
**Проект:** «АпиКонтракт» — геоинформационная веб-платформа координации кочевого пчеловодства и контрактного опыления в АПК  
**Репозиторий:** https://github.com/DanMurs/apicontract  
**Демо-версия:** https://danmurs.github.io/apicontract/  
**Группа:** ДЭ 25-24  
**Команда:** Мурзаковский Даниил Романович (`@DanMurs`), Зима Константин Валентинович, Юсупов Айдар Альбертович (`@AidarYusupov`)  
**Word-версия отчёта:** [pz-04-report.docx](../doc/pz-04-report.docx)

---

## 1. Цель и задачи работы

**Цель работы:** привести командный Git-репозиторий «АпиКонтракт» на GitHub к единой понятной структуре для параллельной работы трёх участников, настроить файл `.gitignore`, зафиксировать правила ветвления, коммитов, рецензирования Pull Request и синхронизации документации (`Markdown → DOCX`), при этом **полностью сохранив непрерывную работу онлайн-версии на GitHub Pages**.

---

## 2. Итоговая структура репозитория

Корневые файлы веб-приложения (`index.html`, `css/`, `js/`, `supabase/`) оставлены в корне, чтобы GitHub Pages (`https://danmurs.github.io/apicontract/`) работал непрерывно без перенастройки сборки. Рядом развёрнуты стандартные проектные каталоги:

| Путь | Назначение |
| :--- | :--- |
| `index.html`, `css/`, `js/`, `supabase/` | Клиентское веб-приложение «АпиКонтракт» и SQL-схема облачной БД (PostgreSQL + RLS + Storage) |
| `README.md` | Главная навигационная страница с быстрым запуском, командами проверок и ссылками на все разделы |
| `CONTRIBUTING.md` | Регламент веток (`main`, `feature/*`, `docs/*`, `fix/*`), коммитов, PR-ревью и правила первичности Markdown |
| `.gitignore` | Исключение `node_modules/`, `.env*` (кроме `.env.example`), `~$*.docx`, `*.log`, `*.tar`, настроек IDE |
| `docs/README.md`, `docs/report.docx` | Сводный отчёт команды по всем выполненным ПЗ |
| `docs/md/`, `docs/doc/` | Отчёты по каждому ПЗ (`pz-01..pz-09`) и индивидуальные отчёты в двух форматах |
| `docs/draw/`, `docs/img/` | Редактируемые исходники PlantUML (`.puml`) и проверенные PNG-изображения диаграмм |
| `modules/` | Изолированные программные модули ПЗ № 5 (`land-verification`, `pollination-analytics`, `passport-exchange`) |
| `projects/` | Интегрированный Node.js HTTP-сервер (`projects/src/server.mjs`) и руководства (`projects/docs/`) |
| `tests/` | Ручные тесты и результаты ПЗ № 7 (`tests/manual/`) и автотесты `node:test` ПЗ № 8 (`tests/automated/`) |
| `teams/` | Состав команды, роли, учётные записи GitHub и распределение ответственности |
| `source-material/` | Реестр выполненных практических заданий ПЗ № 1–5, 7–9 |
| `.github/workflows/` | Сценарии CI/CD (`features.yml`, `pr.yml`, `smoke.yml`, `docker-delivery.yml`) |

---

## 3. Настройка `.gitignore` и правил командной работы (`CONTRIBUTING.md`)

- **Защита секретов и чистоты истории:** `.gitignore` исключает `.env` и `.env.*` (сохраняя безопасный шаблон `.env.example`), временные блокировочные файлы MS Office (`~$*.docx`, `~$*.pptx`), зависимости (`node_modules/`), архивы (`*.tar`, `*.zip`) и локальные логи (`*.log`).
- **Модель ветвления:**
  - `main` — рабочая ветка онлайн-версии и автоматического CD;
  - `feature/<module>` — разработка отдельных модулей;
  - `docs/<topic>` — обновление Markdown/DOCX и диаграмм;
  - `fix/<bug-id>` — исправление подтверждённых дефектов.
- **Правило синхронизации документации:** все изменения вносятся сначала в Markdown (`docs/md/*.md`, `docs/README.md`), после чего пересобираются соответствующие файлы Word (`docs/doc/*.docx`, `docs/report.docx`).

---

## 4. Распределение ролей по разделам репозитория

| Участник | Ответственные каталоги |
| :--- | :--- |
| **Мурзаковский Д.Р.** (`@DanMurs`) | `supabase/`, `modules/land-verification/`, `.github/workflows/`, `Dockerfile*`, `compose.yaml` |
| **Зима К.В.** | `js/calculator.js`, `modules/pollination-analytics/`, `tests/manual/test-cases/zima.md`, `tests/automated/test_pollination_analytics.test.mjs` |
| **Юсупов А.А.** (`@AidarYusupov`) | `css/`, `js/map.js`, `modules/passport-exchange/`, `docs/draw/`, `tests/manual/test-cases/yusupov.md` |

---

## 5. Вывод по ПЗ № 4

Репозиторий `https://github.com/DanMurs/apicontract` организован по командному стандарту: добавлены навигационные файлы `README.md` для всех каталогов, настроен `.gitignore`, регламентирована работа через ветки и Pull Request (`CONTRIBUTING.md`), сохранена стопроцентная работоспособность онлайн-приложения на GitHub Pages.
