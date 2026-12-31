# AI Office

A local, deterministic simulator for role handoffs, review and spending limits. No model or network access is needed. The mock builds a trace from your text and role names. It checks that the stages returned text. It cannot judge quality or perform the requested work.

## English quickstart

Use Node.js 24.18 and a UTF-8 terminal in the project folder. No install step. For an in-memory smoke test run `node demo.mjs`. For the persistent console run

```sh
node cabinet.mjs
```

The console uses Russian labels and English commands. Enter the following lines one at a time in a fresh session. Use fictional inputs only.

```text
team plan write check
add Three stars
run
back 1 Add a moon
run
ok 1
show
log
exit
```

The last role reviews. Each run processes the oldest pending task by ID and costs one simulated unit per role. Look for `#1  done`, two versions and `34/40`. Restart and enter `show` to confirm persistence. In an existing session use the displayed task ID. A new team applies only to new tasks. Each return repeats the full team with the latest instruction. At most two returns are allowed.

The console stores **unencrypted** commands, drafts and balances in `AI-Office-State/desk.sqlite` under your home folder. Keep it outside your checkout, on a private local disk. Do not submit personal information or credentials. Use one session at a time. On interruption restart and check `show` before repeating a command. If validation fails, close all sessions and preserve the folder. Restore only a trusted compatible backup. To start a separate simulation, rename the closed state folder and keep it for later. There is no automatic backup or migration.

Each store allows 500 changes and 40 mock units. Unaffordable tasks stay queued and may stop later jobs. No live adapter, billing limit or process isolation is provided. See [scope](SCOPE.md) and [review notes](REVIEW.md).

## Русский запуск

Для запуска в папке проекта на Node.js 24.18 используйте одну команду.

    node cabinet.mjs

Только вымышленные данные. Интернет и установка пакетов не нужны. На некоторых сборках Node выводит предупреждение об экспериментальном SQLite. Пример первого сеанса, по одной строке за раз.

    team plan write check
    add Небо из трёх звёзд
    run
    back 1 Добавить луну
    run
    ok 1
    log
    exit

При следующем запуске команда show покажет обе версии и остаток 34/40. Для последующих заданий используйте их номер. Последняя роль проверяет наличие текста. Решение принимает оператор. Доработка запускает заново весь состав задания и учитывает последнюю правку. Первой запускается ожидающая задача с меньшим номером. Новая команда действует на будущие задания.

Это dry-run. Исполнитель формирует шаблон из задания и названий ролей. Смысл текста он не проверяет. Доступны 40 условных единиц на хранилище, одна на роль, максимум 500 изменений. Неполный цикл не запускается. Пополнения и автоматического сброса нет.

Состояние хранится открытым текстом в AI-Office-State/desk.sqlite в домашней папке, вне проекта. Не передавайте эту папку. Работайте в одном сеансе. При конфликте перезапустите кабинет. При повреждении закройте сеансы, сохраните папку целиком и восстанавливайте только из известной исправной локальной копии при закрытом кабинете. Для отдельной чистой демонстрации можно переименовать закрытую папку состояния и сохранить её. Новая сессия получит отдельный условный баланс.

## Developer checks

    node --test
    node audit.mjs

## Optional in-memory example

    node demo.mjs

The synthetic example delegates a symbol count, carries it into a plan and draft, then requests one revision. The console shows both task IDs, each role, the revision number and units left. Expect both tasks done, zero units left and the text "three stars shine". Nothing is saved.

## Embedding

Import Office from ./office.mjs and construct it with a nonnegative safe integer allowance. Register each role with register(name, provider, cost). Use generic lowercase role names because they appear in events. Cost defaults to one positive integer unit per invocation. Each provider implements execute(request), sync or async.

* A work request contains kind, role, brief, round, inputs (accepted child outputs), reports (prior stage outputs) and feedback. Return a nonempty string up to 8192 characters.
* Review receives the same fields including the final draft. Return an object with verdict (pass, revise or block) and evidence (15 to 1500 characters). Use a different role for review. The demo shares a mock implementation across roles.
* Call submit with brief, ordered stages, reviewer and an accept function. It returns an ID. Use that ID as parent for delegated jobs before drain. Revisions default to one, maximum ten. A pass also requires accept(text) to return true. A revision repeats the final stage and review.
* Await drain() for serial processing. Each eligible task takes one step per turn. Use snapshot() for live status and result(id) for accepted text only. A failed child blocks its parent. Malformed replies and exceptions fail the job. Exhaustion is terminal.

Only use trusted local code and synthetic data. This is an in-memory simulation. Providers and validators run with process privileges. A stalled promise can stall the queue. There is no persistence, cancellation, isolation, identity verification or billing integration. The allowance cannot enforce an external invoice. See SCOPE.md and REVIEW.md.



## Provider configuration for trusted hosts

Import configure from ./providers.mjs. Supply adapters as reviewed code objects. The following fragment expects writer and reviewer objects implementing execute as described above.

    const registry = new Map([['draft', writer], ['review', reviewer]])
    const office = configure(8, [
      { role: 'author', adapter: 'draft', cost: 2 },
      { role: 'editor', adapter: 'review', cost: 1 }
    ], registry)

This is a separate in-memory embedding interface. No live provider is bundled. Never add a side-effecting provider to cabinet replay. External billing, authorization, idempotency, timeouts and reconciliation must be implemented independently before any live use.

## License and participation

Copyright (c) 2026 SHUXGO. Released under the [MIT License](LICENSE).

See [Contributing](CONTRIBUTING.md) for local checks and [Security](SECURITY.md) for safe reporting.
