# Прогон Run 01: Зима К.В. → `land-verification` (Мурзаковский Д.Р.)

**Дата:** 2026-12-27 | **Окружение:** Windows 11, Node.js `v24.18.0` | **Дефектов не выявлено**

| ID | Статус | Фактический результат |
| :--- | :--- | :--- |
| `TC-EGRN-01` | **Passed** | `parsedCad: '57:20:0060209:308', areaHa: 75, hashLen: 64, match: true, status: 'pending'` |
| `TC-EGRN-02` | **Passed** | `match: false, status: 'pending'` |
| `TC-EGRN-03` | **Passed** | `validateCadastral('57:20:abc:1') = false`; `virus.exe` → `THROWN` |
| `TC-EGRN-04` | **Passed** | Пустой файл (`0 Б`) → `THROWN`; файл `10 МБ + 1 Б` → `THROWN` |
| `TC-EGRN-05` | **Passed** | Незакрытый XML → `THROWN` |
| `TC-EGRN-06` | **Passed** | `gateBefore: false → approve → status: 'verified', gateAfter: true` |
| `TC-EGRN-07` | **Passed** | `farmerBlocked: 'THROWN'`, `rejectStatus: 'rejected'`, `gateAfterReject: false` |

**Сводка Run 01:** Всего: `7` | Passed: `7` | Failed: `0` | Blocked: `0` | Not Run: `0`.
