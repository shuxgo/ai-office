# Release assessment

The port preserves behavioral rules listed in SCOPE.md. All implementation files are newly written. Upstream storage, live adapters and external review tools were deliberately excluded. This is a functional subset. The local demo uses a deterministic mock, including simulated review and a separate exact-text acceptance check.

## Verification procedure

Run `node cabinet.mjs` in a UTF-8 terminal with Node.js 24.18 and follow the [quickstart](README.md). The console uses an offline mock. A passing review checks the presence of text, without evaluating its meaning. The budget only tracks synthetic units.

Run node --test and node audit.mjs in the project folder. Automated tests spawn the real terminal entry point with isolated temporary homes and inspect the generated SQLite file. They cover restart, revision, approval, input filtering, insufficient units, transaction rollback, corrupt records and adapter configuration in addition to the in-memory suite.

Each state-changing command replaces the snapshot and journal together inside an immediate SQLite transaction with full synchronization. An optimistic checksum check rejects stale writers. On startup the cabinet validates SQLite, the snapshot checksum and deterministic reconstruction from the command journal. Replaying the synthetic reducer has no external effects or cumulative charge. A crash before commit leaves the prior state. Check show after an interruption before resubmitting. Recovery requires the same reducer version. There is no automatic repair, backup, authentication, encryption or protection against deliberate local rewriting. The cabinet checks regular files, owner-only directory access on POSIX and the expected SQLite schema. Windows uses inherited folder permissions. Only use a private home directory. Checks cannot prevent a hostile local process from changing files between operations. Do not share the state folder. Input filters only catch common patterns.

Run node audit.mjs to check the file inventory, common secret patterns and static imports. Maintainers can also run node audit.mjs --release in an isolated full Git repository on main without remotes to inspect local config, history, working tree and unreachable objects. This stricter check intentionally rejects ordinary remote clones. No scanner proves absence of secrets. The SQLite file is excluded by location, with synthetic tests checking rejected text and side files.

## Dependencies and rights

No package manager, vendored libraries, fonts, media, datasets or bundled runtimes. Runtime uses Node built-ins including the SQLite implementation supplied with Node. Tests and audit use Node built-in modules. Node and Git are separately installed tools. Reassess their notices and bundled components if distributing binaries. No external package licenses to reconcile in this snapshot.

SHUXGO releases the original implementation in this repository under the [MIT License](LICENSE). Keep the copyright and permission notices with copies or substantial portions. Check the provenance and licensing of any new dependencies or assets before including them.

Before real integrations, design isolation, request deadlines, data retention, access controls, reliable accounting and provider-specific spend limits. Review any future credentials separately. Do not include local Git metadata in an export.
