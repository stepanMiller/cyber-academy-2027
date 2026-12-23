# Cyber Academy 2027 · MCP 1.1

Модуль `tools.mjs` обрабатывает одно сообщение JSON-RPC за вызов. Сам по себе модуль не разворачивает HTTP-сервис и не подтверждает подключение ChatGPT.

## Что видит преподаватель

Все семь инструментов принимают пустой объект `{}`. Для каждого объявлены OAuth 2.0 с единственным разрешением `academy.read`, `readOnlyHint: true`, `idempotentHint: true`, `destructiveHint: false` и `openWorldHint: false`. Эти аннотации помогают клиенту понять назначение инструментов. Права проверяет сервер при каждом запросе.

Результат находится в `result.structuredContent`. В `result.content[0].text` передаётся тот же JSON для совместимости. Всегда проверяйте `hasProfile` и `revision`. При `hasProfile: false` сервер ещё не получил профиль. Ученик должен синхронизироваться с академией. Нулевой результат со значением `hasProfile: true` соответствует уже сохранённому профилю. Если между запросами изменилась ревизия, запросите нужные данные повторно.

| Инструмент | Необязательные параметры | Результат для сохранённого профиля |
| --- | --- | --- |
| `get_progress` | — | `completed` зачтённых уроков из `total`, `activeDays`, `hoursPerWeek`, `diagnostic`, `examAttempts`, `latestExamPassed`, `reviewsDue` |
| `get_lesson_results` | `lesson_index` от 0 до 11 | `lessons` с этапами, попытками, подсказками, числом ошибок и способом зачёта |
| `get_exam_results` | `offset`, `limit` | Завершённые попытки контроля № 1. Каждая запись содержит `submittedAt`, `correct`, `total`, `passed` и баллы по четырём блокам `blocks` |
| `get_mistakes` | `offset`, `limit` | Урок, этап `stage` и время `occurredAt` для каждой ошибки |
| `get_skill_map` | — | `skills` по 12 опубликованным урокам. Навыки оценены в учебном симуляторе |
| `get_review_queue` | — | `reviews` в порядке `dueAt`. Флаг `ready` означает, что пора повторить материал |
| `get_next_lesson` | — | `action` и данные следующего шага. Для урока это `lesson_index`, `title`, `skill`, `stage` |

Номер урока в интерфейсе равен `lesson_index + 1`. Даты указаны в UTC в формате ISO 8601. Для истории доступны последние 200 экзаменов и 500 ошибок. Записи идут от новых к старым. Поле `total` содержит длину доступной истории, `items` — текущую страницу, `nextOffset` — смещение следующей страницы или `null`. По умолчанию `offset = 0`, `limit = 10`. Принимаются целые числа от 0 до 500 и от 1 до 25 соответственно.

У диагностики `correct` заполняется после всех шести ответов. Для зачёта контроля требуется минимум 10 из 12 и минимум 2 из 3 в каждом блоке. Этап `extra` означает дополнительную проверку после подсказки, разбора или ошибки. Шаги рекомендации по приоритету идут от диагностики (`diagnostic`) к первому незачтённому уроку (`lesson`), незавершённому экзамену (`resume_exam`), наступившему повторению (`review`), экзамену (`exam`) или завершению опубликованной части курса (`published_lessons_complete`). Последний статус не свидетельствует об аттестации в университете.

## Граница доступа и транспорт

HTTP-обработчик отвечает за HTTPS, проверку Origin, размера тела, OAuth-токена, его назначения и разрешения `academy.read`. Привязывайте `loadProfile` к владельцу из проверенного токена. При отсутствии авторизации верните OAuth challenge по [инструкции OpenAI](https://developers.openai.com/plugins/build/auth). Исключите кэширование ответов с помощью `Cache-Control: no-store`.

```js
import { dispatch, validateHeaders, httpStatus } from './tools.mjs';

// После авторизации и разбора тела одного POST
const response = validateHeaders(message, request.headers) ?? await dispatch(message, loadProfile);
const status = httpStatus(message, response);
```

Функция `loadProfile()` должна прочитать актуальные серверные данные и вернуть `{ revision, state }`, где `revision` — целое неотрицательное число, а `state` — проверенный функцией `validate` из `src/engine.js` снимок версии 1 либо `null`. Запрос к хранилищу выполняется только при корректном `tools/call`. При сбое чтения возвращается `isError: true` без технических деталей. Свободный ввод, содержимое тренажёров, выбранные варианты ответов, ключи решений, идентификаторы и контакты в выдачу не входят.

Для [Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http) ответ `null` соответствует HTTP 202 без тела. Для остальных ответов используйте JSON с рассчитанным статусом. Реализованы `initialize` для версий 2025-03-26, 2025-06-18 и 2025-11-25, а также [server/discover](https://modelcontextprotocol.io/specification/2026-07-28/server/discover) и метаданные запроса версии 2026-07-28. Заголовки `MCP-Protocol-Version`, `Mcp-Method` и для вызова инструмента `Mcp-Name` сверяются с телом современного запроса. Вызов `dispatch` без HTTP-обработчика предназначен для локальной проверки и не проверяет токен.

Проверка модуля из корня проекта выполняется командой `node --test --test-isolation=none tests/mcp-tools.test.mjs`. Она использует синтетические снимки и не устанавливает соединение с Supabase или ChatGPT.
