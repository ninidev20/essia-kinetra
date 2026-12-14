# ESSIA Kinetra · editor web

Se publica en https://kinetra.essia.ninidev20.dev. Es la cara de Kinetra, una herramienta de [ESSIA](https://github.com/ninidev20/essia-site); el generador Python de la raíz del repo queda como herramienta aparte para automatizar.

Editor de animación 2D en el navegador: capas, articulaciones, ocho direcciones y línea de tiempo. Sin cuentas ni servidor: todo corre en tu navegador, se guarda solo en él y puedes descargar el proyecto como archivo `.kinetra.json` para guardarlo en tu equipo o pasárselo a alguien.

## Qué hace

- **Capas**: Cabeza, Cuerpo, Cola, Pata delantera y Pata trasera del zorro de ejemplo. Selecciona una capa y muéstrala u ocúltala con el ojo.
- **Lienzo**: herramientas para seleccionar y mover piezas, editar articulaciones (raíz y planta de cada pata, cabeza, cuerpo, cola), rotar la capa elegida y mover la vista. Zoom con los botones o con Ctrl + rueda.
- **Dirección**: las ocho direcciones del atlas. SW, W y NW se calculan reflejando SE, E y NE, igual que en el prototipo Python, y comparten sus ajustes.
- **Transformación**: posición, rotación y escala de la capa elegida en la vista actual.
- **Línea de tiempo**: Quieto, Caminar y Correr con sus 8 cuadros, reproducir, cuadro a cuadro, bucle y FPS. Atajos: espacio, flechas, Ctrl+Z y Ctrl+Shift+Z.

## Cómo está hecho

- SvelteKit + TypeScript + CSS nativo, sin librerías de interfaz. Se prerenderiza a HTML estático (`adapter-static`).
- `src/lib/kinetra/` es la lógica pura: `pose.ts` porta `Figura.bestia()` de `animacion.py` y devuelve una matriz SVG por pieza; `ajustes.ts` guarda los cambios del usuario sin mutar nada. Tiene pruebas con Vitest.
- El arte, el `rig.json` y `movimientos.json` **no se copian**: se importan desde `../recursos` y `../movimientos.json`, los mismos que usa el prototipo Python.
- Diferencia con el prototipo: aquí cada pata es un hueso rígido que se estira entre raíz y planta; el deformado por tramos de Python queda pendiente.

## Comandos

Con [Bun](https://bun.sh) (versión fijada en `packageManager`):

```sh
bun install
bun run dev      # servidor local
bun run test     # pruebas de la lógica
bun run check    # tipos y Svelte
bun run build    # HTML estático en build/
```

## Licencias

El código es AGPL-3.0-or-later, igual que el resto de Kinetra. Los dibujos de ejemplo de `../recursos` siguen fuera de esa licencia hasta confirmar sus derechos (ver el README principal).
