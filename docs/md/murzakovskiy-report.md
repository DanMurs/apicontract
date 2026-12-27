# Индивидуальный отчёт (ПЗ № 1–9): Мурзаковский Даниил Романович

**Университет:** ФГБОУ ВО РГАУ-МСХА имени К.А. Тимирязева, Институт экономики и управления АПК  
**Дисциплина:** Программная инженерия  
**Группа:** ДЭ 25-24  
**Студент:** Мурзаковский Даниил Романович (`@DanMurs`)  
**Проект:** «АпиКонтракт» (`https://github.com/DanMurs/apicontract`, https://danmurs.github.io/apicontract/)  
**Word-версия:** [murzakovskiy-report.docx](../doc/murzakovskiy-report.docx)

---

## 1. Проектные роли и зона ответственности
- Ведущий архитектор, Scrum-мастер, разработчик.
- Архитектура БД (`Supabase PostgreSQL` + RLS + приватный бакет `land-documents`, резервная `IndexedDB`), регистрация/вход, восстановление пароля по почте (`ФТ-01, ФТ-02`).
- Подсистема подтверждения права на землю по ЕГРН/аренде и жёсткая блокировка установки пасеки на неподтверждённый участок (`ФТ-03, ФТ-04`).
- Инфраструктура CI/CD (`.github/workflows/`), контейнеризация Docker (`Dockerfile`, `Dockerfile.test`, `compose.yaml`) и интеграционный HTTP-сервер `projects/src/server.mjs`.

## 2. Выполненные работы по каждому ПЗ

| ПЗ | Индивидуальный вклад | Артефакты |
| :--- | :--- | :--- |
| **ПЗ № 1** | Сформулировал требования `ФТ-01 – ФТ-04`, нефункциональные требования безопасности `НФТ-02`, согласовал отказ от платного SMS и модель подтверждения земли через ЕГРН + модерацию | [`pz-01-report.md`](pz-01-report.md) |
| **ПЗ № 2** | Разработал полные спецификации `UC-01`, `UC-03`, `UC-04` и краткую спецификацию `UC-02` | [`pz-02-report.md`](pz-02-report.md) |
| **ПЗ № 3** | Построил диаграмму последовательностей `SD-01` (`UC-03, UC-04`), проверил `SD-02` (Зима К.В.) | [`sd_land_verification_murzakovskiy.puml`](../draw/sd_land_verification_murzakovskiy.puml) |
| **ПЗ № 4** | Настроил структуру репозитория, `.gitignore`, `CONTRIBUTING.md`, сохранил непрерывную публикацию GitHub Pages | [`CONTRIBUTING.md`](../../CONTRIBUTING.md) |
| **ПЗ № 5** | Реализовал модуль `land-verification` (`validateCadastral`, `computeSha256`, `parseEgrnXml`, `LandVerificationService`), `cli.mjs --check` и `projects/src/server.mjs` | [`modules/land-verification/`](../../modules/land-verification/README.md) |
| **ПЗ № 7** | Разработал `7` тест-кейсов на чужой модуль `passport-exchange` (Юсупов А.А.), **обнаружил критический дефект `BUG-02`**, провёл Run 01 (`3/7`) и Run 02 (`7/7` после исправления) | [`murzakovskiy.md`](../../tests/manual/test-cases/murzakovskiy.md), [`BUG-02.md`](../../tests/manual/bug-reports/BUG-02.md) |
| **ПЗ № 8** | Реализовал `7` автотестов `test_land_verification.test.mjs`, настроил `features.yml`, `pr.yml`, `smoke.yml` | [`test_land_verification.test.mjs`](../../tests/automated/test_land_verification.test.mjs) |
| **ПЗ № 9** | Подготовил `Dockerfile`, `Dockerfile.test`, `.dockerignore`, `compose.yaml`, `docker-delivery.yml` и проконтролировал зелёную сборку и публикацию образа в GitHub Actions | [`pz-09-report.md`](pz-09-report.md) |

## 3. Вывод
В ходе выполнения ПЗ № 1–9 спроектирована и реализована защищённая архитектура данных, подсистема ЕГРН с блокировкой пасек на неподтверждённых участках, перекрёстно протестирован модуль биржи и паспорта (найден и закрыт `BUG-02`), а также настроена полная автоматизация CI/CD и контейнеризации Docker.
