# CimaChirripo

![Banner de CimaChirripo](./banner.png)

<p align="center">
  <strong><a href="https://mclitos.github.io/CimaChirripo/">🎮 Jugar CimaChirripo — Stellar Testnet</a></strong>
</p>

Llegá a la cima en **7 movimientos o menos** sin gastar más de **8 puntos de energía**. Es un puzzle de rutas para el campamento 3 del Pura Vida Bootcamp.

Para jugar, conectá **Varial en Stellar Testnet** con XLM de prueba. El juego está publicado en GitHub Pages y se probó manualmente desde la URL pública.

## Cómo se juega

1. Empezás en el campamento base con 8 puntos de energía y 7 movimientos disponibles.
2. En cada cruce elegís uno de los senderos que salen de tu posición. Recorrer un tramo cuenta como un movimiento y consume la energía indicada en el mapa.
3. Ganás si llegás a la cima, incluso si usás tu último movimiento o llegás con 0 de energía. Si se te acaban los movimientos antes de llegar, o no podés pagar ningún tramo disponible, perdés y podés volver a intentar.

El mapa y los costos están a la vista: podés planear la subida antes de moverte. No hay azar.

### Ejemplo

| Ruta | Movimientos | Energía | Resultado |
| --- | ---: | ---: | --- |
| Escalar por la pared | 4 | 9 | No alcanza la energía. |
| Subir por la cresta | 6 | 8 | Llegás justo. |
| Rodear por el bosque | 8 | 6 | No alcanzan los movimientos. |

No elegís una ruta completa de la tabla: avanzás tramo por tramo. También hay tramos llanos que no cuestan energía, pero sí consumen un movimiento.

El [mapa de la Ruta 01](maps/route-01.json) define los tramos y sus costos. El frontend muestra las opciones; el contrato valida cada movimiento y decide qué resultado queda en la red.

## Abrir la Bitácora en local

1. Con Node.js 22.12 o posterior, ejecutá `npm ci` y `npm run dev`.
2. Abrí la dirección que muestra Vite. Si corre en un VPS, reenviá ese puerto por SSH en vez de exponer el servidor de desarrollo.
3. Configurá Varial en **Stellar Testnet**, con XLM de prueba. Conectá la wallet, iniciá un intento y firmá cada movimiento en la extensión. Si el envío queda sin confirmar, seleccioná **Verificar transacción** en vez de repetir la jugada.

`npm test` ejecuta las pruebas del mapa y de los adaptadores con dobles de prueba. `npm run build` genera el sitio estático en `dist/`. Para comprobar que carga bajo `/CimaChirripo/` (incluye un fallo esperado sin el montaje y luego verifica encabezado e imagen), ejecutá `python3 scripts/check-pages.py` después del build. Requiere opcionalmente Playwright para Python (`playwright.sync_api`) y Chrome en `/usr/bin/google-chrome`; podés indicar otro ejecutable con `--chrome`.

Con Vite corriendo en local y Playwright para Python disponible, ejecutá `python3 scripts/check-varial.py` (o agregá `--port 4174` si Vite usa ese puerto). Esta prueba recorre la interfaz con una wallet y un juego simulados y comprueba el récord al recargar. No firma ni envía transacciones reales.

## Contrato Soroban

- **Red:** Stellar Testnet (sin fondos reales).
- **Dirección:** [`CDCTG7OS3W7VVVFYW7QP6VFKEGEO7WN5UQPZL4D5TYUENFHKEPMDPUHM`](https://lab.stellar.org/r/testnet/contract/CDCTG7OS3W7VVVFYW7QP6VFKEGEO7WN5UQPZL4D5TYUENFHKEPMDPUHM).
- **Despliegue:** [transacción en Testnet](https://stellar.expert/explorer/testnet/tx/16e7f1286daaf864c1def8aa01ae6739a12c628cf5b5a454ed45ddaebbf146c0). El contrato se compiló desde el commit `5632ce0`.

### Funciones

- `start(player)` inicia o reinicia el intento de esa dirección.
- `advance(player, destination)` avanza un tramo. El contrato usa el mapa para calcular el costo, validar los límites y decidir si ganaste o perdiste. `destination` es el identificador del nodo con guiones bajos en vez de guiones (por ejemplo, `ridge_entry`).
- `get_run(player)` consulta el intento actual sin modificarlo.

- `get_record(player)` consulta la mejor victoria: primero cuenta la menor cantidad de movimientos y, en empate, la menor energía gastada.

`start` y `advance` requieren autorización del jugador. El contrato calcula el récord a partir de una victoria; la página no puede enviar un puntaje.

### Vencimiento y TTL

- **Intento (`temporary`):** un intento activo vence al alcanzar su ledger límite de inactividad. Iniciar o avanzar válidamente en un intento que sigue activo fija un nuevo plazo de hasta 720 ledgers (aproximadamente una hora). Leer o intentar una jugada inválida no extiende el plazo. El TTL de almacenamiento apunta a 17 280 ledgers para conservar el estado más allá del plazo de juego y limpiar intentos abandonados; si alguien extiende ese TTL desde afuera, igual no puede reactivar el intento.
- **Récord (`persistent`):** queda separado del intento y puede archivarse, no se borra por perder o abandonar una partida. Al iniciar o avanzar válidamente, el contrato renueva el TTL de un récord existente hacia 518 400 ledgers si queda menos de la mitad del objetivo. La consulta no renueva el TTL.

Ambos TTL se limitan al máximo de la red y se miden en ledgers, no en minutos exactos.

Para probar el contrato, ejecutá `cargo test --locked`. Para compilar el Wasm, instalá el destino `wasm32v1-none` de Rust y ejecutá `stellar contract build --locked` con Stellar CLI 25.2 o posterior.
