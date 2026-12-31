# Port boundary

Only these behaviors may cross the boundary. Implement them in fresh modules.

* Task core: role registration and assignment, FIFO among eligible jobs, delegation by parent ID, completion held until children finish. Replace database predicates with in-memory checks.
* Role runner: carry reports forward to the next specialist, retain earlier evidence on revision, require independent review and a separate acceptance check. Replace patch application and external checks with data-only results and a caller-supplied validator.
* Management: require review evidence (minimum 15 after trimming, maximum 1500 before trimming). Replace organization-specific scoring with a typed verdict.
* Spending: enforce an aggregate ceiling before authorization. Use fixed integer simulation units per attempt, including failed calls.
* Observation: expose state transitions and counts only.

Deny everything else by default. No original files, records, history, identities, prompts, infrastructure, assets, deployment or training jobs, model settings, network clients, shell tools, storage or third-party packages. New work includes the provider contract, bounded retries, synthetic fixture, CLI, tests and audit.



## Functional comparison for the local cabinet

| Reference behavior | Local equivalent | Remaining boundary |
| --- | --- | --- |
| Role assignment and task dependencies | Team snapshot per task, ordered handoff, child tasks via library | No identity service or distributed workers |
| Eligible queue and work runner | Explicit run of one pending task with a deterministic mock | No external tools or background jobs |
| Evidence, automated checks and revision | Presence check, template validation, operator approval and two possible returns | No domain scoring or patch execution |
| Aggregate spending ceiling | Preflight whole cycle, charge each role, persist synthetic balance | No payment controls |
| Task records and activity | Local SQLite snapshot, journal and terminal board | Single operator, no server |

This comparison uses previously reviewed behaviors only. New local persistence contains synthetic session data only. No source storage or configuration is imported.
