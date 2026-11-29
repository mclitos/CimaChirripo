# CimaChirripo Testnet frontend
Bind the Bitácora screen to the deployed contract. No Pages deployment or manual Varial smoke test in this slice.
Design: `design/cimachirripo/02-log.html` in the enclosing workspace.

## Specs

- S1: “Frontend: una página donde la persona conecta su wallet, juega y ve el resultado.”
- S2: “la lógica del juego vive en el contrato, es decir, las reglas y el resultado de cada partida.”
- S3: “usa lo colores azul blanco y amarillo estilo pixelart”.

## Tasks

- T1 S1–S2: Testnet wallet and contract adapter; local candidate `3d839c5`, independent execution blocked by dependency symlinks.
- T2 S1–S3: Bitácora controls, confirmed game state and trail choices; locally verified with Playwright and Vite; commit `feat: connect the ascent log to the Testnet contract`.
- T3 S1: Real Varial smoke test is waiting for wallet access; publish the verified branch after resolving the remaining checks.

## Log

- L1: “dale”
- Existing Testnet contract documented in `README.md`; real Varial smoke test deferred while the wallet is unavailable.
- Slice boundary: this branch builds on `feat/soroban-route` at `1af587b`; review the frontend diff from there, not from `main`.
- Local evidence: 14 JavaScript tests, Vite build, live read-only `get_run` and `get_record`, and Playwright mobile flow with a simulated wallet and submission. No real signature or Pages deployment.
