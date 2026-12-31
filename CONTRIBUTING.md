# Contributing to AI Office

Use Node.js 24.18 and a clean checkout. No package installation is required.

1. Reproduce the behavior with fictional input and describe what you expected.
2. Keep changes small. Include a regression test and update the quickstart if behavior changes.
3. Run `node --test`, `node audit.mjs` and the [console example](README.md). The audit expects an exact file inventory, including hidden files. Review any new file before updating that inventory.
4. Open a pull request describing your checks and platform. Include only material you can contribute under the MIT license.

Keep the console deterministic and offline. Do not include local state, environment files, credentials or real user data. For sensitive findings follow [Security](SECURITY.md).
