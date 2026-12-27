# Общий отчёт по проекту «АпиКонтракт» (ПЗ № 1–9)

**Дисциплина:** Программная инженерия  
**Университет:** ФГБОУ ВО РГАУ-МСХА имени К.А. ТИМИРЯЗЕВА, Институт экономики и управления АПК  
**Группа:** ДЭ 25-24  
**Команда:** Мурзаковский Даниил Романович (`@DanMurs`), Зима Константин Валентинович, Юсупов Айдар Альбертович (`@AidarYusupov`)  
**Репозиторий:** https://github.com/DanMurs/apicontract  
**Онлайн-версия (GitHub Pages 24/7):** https://danmurs.github.io/apicontract/  

> **Статус сводного отчёта Word (`report.docx`):** Сверена с Markdown перед сдачей (актуальна, включает ПЗ № 1–5, 7–9).  
> **Основная Word-версия общего отчёта:** [report.docx](report.docx)  
> **Индивидуальные отчёты участников (ПЗ № 1–9):**  
> - **Мурзаковский Даниил Романович (`@DanMurs`):** [Markdown](md/murzakovskiy-report.md) | [Word (DOCX)](doc/murzakovskiy-report.docx)  
> - **Зима Константин Валентинович:** [Markdown](md/zima-report.md) | [Word (DOCX)](doc/zima-report.docx)  
> - **Юсупов Айдар Альбертович (`@AidarYusupov`):** [Markdown](md/yusupov-report.md) | [Word (DOCX)](doc/yusupov-report.docx)

---

## Реестр отчётов по всем практическим занятиям

| № ПЗ | Тема практического задания | Markdown (`docs/md/`) | Word (`docs/doc/`) | Ключевой результат |
| :--- | :--- | :--- | :--- | :--- |
| **ПЗ № 1** | Сбор и анализ требований к программному продукту | [pz-01-report.md](md/pz-01-report.md) | [pz-01-report.docx](doc/pz-01-report.docx) | 22 вопроса интервью, `ФТ-01–12`, `НФТ-01–06` |
| **ПЗ № 2** | Варианты использования (Use Cases) | [pz-02-report.md](md/pz-02-report.md) | [pz-02-report.docx](doc/pz-02-report.docx) | `UC-01–12` (9 полных + 3 кратких), 100% покрытие `ФТ` |
| **ПЗ № 3** | UML-диаграммы вариантов использования и последовательностей | [pz-03-report.md](md/pz-03-report.md) | [pz-03-report.docx](doc/pz-03-report.docx) | 4 PlantUML-диаграммы (`.puml` + `.png`), разбор 5 ошибок |
| **ПЗ № 4** | Организация репозитория командного проекта | [pz-04-report.md](md/pz-04-report.md) | [pz-04-report.docx](doc/pz-04-report.docx) | `.gitignore`, `CONTRIBUTING.md`, структура каталогов |
| **ПЗ № 5** | Разработка индивидуального программного модуля | [pz-05-report.md](md/pz-05-report.md) | [pz-05-report.docx](doc/pz-05-report.docx) | 3 модуля ES6 (`cli.mjs --check`) + `projects/src/server.mjs` |
| **ПЗ № 7** | Тест-кейсы и ручное тестирование (22 задания) | [pz-07-report.md](md/pz-07-report.md) | [pz-07-report.docx](doc/pz-07-report.docx) | Run 01 (`16/21`), закрыты `BUG-01`/`BUG-02`, Run 02 (`22/22`) |
| **ПЗ № 8** | Автоматизированное тестирование и CI (GitHub Actions) | [pz-08-report.md](md/pz-08-report.md) | [pz-08-report.docx](doc/pz-08-report.docx) | `26/26` автотестов (`node:test`), `features/pr/smoke.yml` |
| **ПЗ № 9** | Контейнеризация и доставка (Docker, CD) | [pz-09-report.md](md/pz-09-report.md) | [pz-09-report.docx](doc/pz-09-report.docx) | Docker + Compose + GHCR (`run 52166274876`, `success`) |

---

## 1. Назначение и границы системы «АпиКонтракт»
**«АпиКонтракт»** — геоинформационная веб-платформа координации кочевого пчеловодства и контрактного опыления энтомофильных культур в АПК (снижение потерь урожая и защита пчёл от пестицидов в рамках ФЗ № 490).
- **Внутренний контур:** интерактивная ГИС-карта (`Leaflet`), справочники культур и СЗР, пространственный анализ (`2.0 / 3.5 / 7.0 км`), двусторонний калькулятор, биржа заявок, генератор Паспорта-договора с QR-кодом, модуль авторизации и проверки документов ЕГРН, хранилище данных.
- **Внешние акторы:** **Гость**, **Владелец поля (КФХ)**, **Пчеловод**, **Модератор ЕГРН**, **ФГИС «Сатурн» (`bee-saturn.ru`)**, **`Open-Meteo API`**, **`Supabase Auth / Email`**.

## 2. Требования и варианты использования (ПЗ № 1–2)
- Сформированы сквозные функциональные требования **`ФТ-01 – ФТ-12`** и нефункциональные **`НФТ-01 – НФТ-06`** (подробно — [pz-01-report.md](md/pz-01-report.md)).
- Приняты ключевые проектные решения: **отказ от платного SMS**, восстановление пароля через email, **жёсткая блокировка установки пасеки на неподтверждённый участок** (UI + триггер БД `check_apiary_field_verified`), календарное разделение обработок СЗР и периодов цветения, учёт конкуренции пчёл и переход на прямой контакт с владельцем поля на бирже.
- Построены 12 вариантов использования **`UC-01 – UC-12`** (подробно — [pz-02-report.md](md/pz-02-report.md)) со 100% покрытием `ФТ`.

## 3. UML-диаграммы (ПЗ № 3)
Редактируемые исходники PlantUML хранятся в [`docs/draw/`](draw/), проверенные изображения — в [`docs/img/`](img/):
- ![Диаграмма вариантов использования](img/use_case_diagram.png)
- ![SD-01 Мурзаковский Д.Р.](img/sd_land_verification_murzakovskiy.png)
- ![SD-02 Зима К.В.](img/sd_spatial_meteo_zima.png)
- ![SD-03 Юсупов А.А.](img/sd_exchange_passport_yusupov.png)

## 4. Репозиторий и индивидуальные модули (ПЗ № 4–5)
- Корневой веб-клиент (`index.html`, `css/`, `js/`, `supabase/`) сохранён на месте для непрерывной публикации GitHub Pages.
- Реализованы 3 самостоятельных ES6-модуля без внешних зависимостей:
  1. [`modules/land-verification/`](../modules/land-verification/README.md) (Мурзаковский Д.Р.) — `ФТ-03, ФТ-04 → UC-03, UC-04 → SD-01`;
  2. [`modules/pollination-analytics/`](../modules/pollination-analytics/README.md) (Зима К.В.) — `ФТ-07–09 → UC-07–09 → SD-02`;
  3. [`modules/passport-exchange/`](../modules/passport-exchange/README.md) (Юсупов А.А.) — `ФТ-10–12 → UC-10–12 → SD-03`.
- Интегрированный сервер [`projects/src/server.mjs`](../projects/src/server.mjs) предоставляет статическое приложение, `GET /health` и `GET /api/status`.

## 5. Тестирование, CI и Docker/CD (ПЗ № 7–9)
- **Ручное перекрёстное тестирование (ПЗ № 7):** в Run 01 (`16/21 Passed`) выявлены два реальных дефекта контракта данных — [`BUG-01`](../tests/manual/bug-reports/BUG-01.md) и [`BUG-02`](../tests/manual/bug-reports/BUG-02.md). После исправления в Run 02 и `TC-E2E-01` получено **`22/22 Passed`**.
- **Автотесты и CI (ПЗ № 8):** `26/26 passed` (`node:test`, `~408 мс`), настроены `features.yml`, `pr.yml`, `smoke.yml`.
- **Контейнеризация и доставка (ПЗ № 9):** настроены `Dockerfile`, `Dockerfile.test`, `.dockerignore`, `compose.yaml` (профиль `local-db` с `postgres:17-alpine`) и `docker-delivery.yml`. Живые зелёные запуски на коммите **`9ec2f95`**:
  - `Docker delivery`: run [`52166274876`](https://github.com/DanMurs/apicontract/actions/runs/52166274876) (**success**, `41 с`, образ `ghcr.io/danmurs/apicontract:sha-9ec2f95` и `:latest`);
  - `Smoke main`: run [`52166274761`](https://github.com/DanMurs/apicontract/actions/runs/52166274761) (**success**, `13 с`);
  - `pages-build-deployment`: run [`52166273261`](https://github.com/DanMurs/apicontract/actions/runs/52166273261) (**success**, `46 с`).

## 6. Сводный вклад участников и общий вывод
| Участник | Зона ответственности | Индивидуальный отчёт |
| :--- | :--- | :--- |
| **Мурзаковский Даниил Романович** (`@DanMurs`) | БД/Auth/ЕГРН (`land-verification`), `SD-01`, поиск `BUG-02`, CI/CD и Docker | [MD](md/murzakovskiy-report.md) · [DOCX](doc/murzakovskiy-report.docx) |
| **Зима Константин Валентинович** | Пространственный/агрометео/экономический расчёт (`pollination-analytics`), `SD-02`, закрытие `BUG-01` | [MD](md/zima-report.md) · [DOCX](doc/zima-report.docx) |
| **Юсупов Айдар Альбертович** (`@AidarYusupov`) | ГИС-карта, ФГИС «Сатурн», биржа и Паспорт-договор (`passport-exchange`), `SD-03`, поиск `BUG-01`, закрытие `BUG-02` | [MD](md/yusupov-report.md) · [DOCX](doc/yusupov-report.docx) |

**Общий вывод:** проект «АпиКонтракт» прошёл полный цикл программной инженерии от сбора требований и UML-моделирования до работающего облачного веб-приложения, модульной архитектуры, перекрёстного тестирования с реальными исправлениями, 26 автоматических тестов, CI-конвейеров GitHub Actions и верифицированной публикации Docker-образа в GHCR.
