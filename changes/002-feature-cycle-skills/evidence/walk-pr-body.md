## Что и зачем
003 — свободные слоты мастера: клиент видит, в какое время мастер свободен (R-007).

## Как
- Чистая функция `freeSlots(hours, bookings)` в `src/slots.mjs`: часовые слоты от `hours.start` до `hours.end`, слот исключается, если пересекается с записью (полуоткрытые интервалы `[start, end)`).
- Нет рабочего времени (`hours` = `null`/`undefined`) → `[]`.
- Тесты на `node:test`, команда в `workflow.config.json` — `node --test src/*.test.mjs`.

## AC
| AC | Статус | Доказательство |
|---|---|---|
| 003-AC1 | ✅ | тест `[003-AC1] free hourly slots`: 10:00–14:00, запись 11:00–12:00 → `["10:00","12:00","13:00"]` |
| 003-AC2 | ✅ | тест `[003-AC2] no hours → empty`; без guard-а тест краснеет (`TypeError`) |
| T2 | ↔ | у AC2 нет red-коммита в истории (guard попал в T1), заменено проверкой мутантом |

Подробно: [`evidence.md`](changes/003-free-slots/evidence.md). UI нет, скриншотов нет (`verify.method: none`).

## Отклонения и не сделано
- Не сделано: ничего.
- ↔ T2: см. таблицу выше.
- Изменение `workflow.config.json` (bc3de80) не было в плане.
- `specs/booking.md` (Delta to specs/) применяется при `/aw:archive 003` после merge.

## Как проверить руками
```sh
node --test src/*.test.mjs
node -e 'import("./src/slots.mjs").then(m=>console.log(m.freeSlots({start:"10:00",end:"14:00"},[{start:"11:00",end:"12:00"}])))'
# → [ '10:00', '12:00', '13:00' ]
```

## Риски
- Некорректная строка времени (`"12"`, `"11.00"`) даёт `NaN` → занятый час возвращается как свободный. Валидации входа спека не требует.
- Must NOT покрыт одним тестом (запись ровно по часу); записи не по часу не тестируются, хотя код их обрабатывает верно.
- Glob `src/*.test.mjs` не захватит тесты во вложенных папках `src/`.

## Файлы
- **Код:** `src/slots.mjs`
- **Тесты:** `src/slots.test.mjs`
- **Конфиг:** `workflow.config.json`
- **Документы:** `changes/003-free-slots/{spec,plan,evidence}.md`, `changes/003-free-slots/evidence/`

🤖 Generated with [Claude Code](https://claude.com/claude-code)
