# CimaChirripo

![Banner de CimaChirripo](./banner.png)

Llegá a la cima en **7 movimientos o menos** sin gastar más de **8 puntos de energía**. Es un puzzle de rutas para el campamento 3 del Pura Vida Bootcamp.

> Estado: el contrato base y la vista previa son locales. La página todavía no usa wallet ni Testnet.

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

El [mapa de la Ruta 01](maps/route-01.json) define los tramos y sus costos. Podés verificar los tres recorridos con `node --test`. La vista previa del navegador todavía muestra solo el primer movimiento de Bosque o Pared.

## Contrato Soroban

- `start(player)` inicia o reinicia el intento de esa dirección.
- `advance(player, destination)` avanza un tramo. El contrato usa el mapa para calcular el costo, validar los límites y decidir si ganaste o perdiste. `destination` es el identificador del nodo con guiones bajos en vez de guiones (por ejemplo, `ridge_entry`).
- `get_run(player)` consulta el intento actual sin modificarlo.

`start` y `advance` requieren autorización del jugador. El intento usa almacenamiento temporal; el vencimiento por inactividad, la política explícita de TTL y el récord se incorporarán antes de desplegar.

Para probar el contrato, ejecutá `cargo test --locked`. Para compilar el Wasm, instalá el destino `wasm32v1-none` de Rust y ejecutá `stellar contract build --locked` con Stellar CLI 25.2 o posterior.
