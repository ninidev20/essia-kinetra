# ESSIA Kinetra · editor web

Se publica en https://kinetra.essia.ninidev20.dev. Es la cara de Kinetra, una herramienta de [ESSIA](https://github.com/ninidev20/essia-site); el generador Python de la raíz del repo queda como herramienta aparte para automatizar.

Editor de animación 2D en el navegador para crear tus propios personajes desde cero: importas tus piezas, las articulas con un esqueleto, las animas con fotogramas clave en ocho direcciones y exportas hojas de sprites, PNG sueltos o GIF. Sin cuentas ni servidor: todo corre en tu navegador y se guarda en él. El zorro es solo un ejemplo opcional.

## Qué hace

- **Proyectos**: crear uno vacío (nombre y tamaño del lienzo), abrir un archivo `.kinetra`, guardar (Ctrl+S) y cerrar. Se guarda solo en el navegador (IndexedDB) y aparece en *Recientes*. *Abrir el zorro de ejemplo* carga el personaje de demostración.
- **Importar**: PNG, WebP y SVG, con el botón, el + del panel de capas o arrastrando archivos al lienzo. Cada archivo es una capa.
- **Capas**: duplicar, eliminar, subir, bajar, ocultar y renombrar. Posición, rotación, sesgo, escala, opacidad y pivote. Una capa puede llevar otra imagen solo en una dirección.
- **Esqueleto**: con la herramienta Hueso (B) arrastras para crear un hueso; si empiezas en la punta del hueso elegido, sale un hijo. Cada capa se vincula a un hueso y lo sigue. Los padres se cambian sin que nada salte de sitio.
- **Montaje y Animar**: en Montaje editas la pose de reposo. En Animar cada cambio pone una clave en el cuadro actual (K pone una a mano).
- **Animaciones**: varias por proyecto, con FPS, número de cuadros, bucle y duración. Interpolación lineal, suave o constante por clave.
- **Ocho direcciones**: cada dirección tiene sus propias claves, o refleja otra (por ejemplo W refleja E). *Copiar claves a* lleva el trabajo de una dirección a otra.
- **Exportar**: hoja de sprites por animación con `atlas.json`, secuencia de PNG, GIF animado o el proyecto `.kinetra`, eligiendo animaciones, direcciones y escala. Todo sale en un ZIP.

Atajos: espacio reproduce, flechas cambian de cuadro, Supr borra lo elegido, Ctrl+Z y Ctrl+Shift+Z deshacen y rehacen, V, B, R y H eligen herramienta.

## Cómo está hecho

- SvelteKit + TypeScript + CSS nativo, sin librerías de interfaz. Se prerenderiza a HTML estático (`adapter-static`).
- `src/lib/motor/` es el modelo puro, con pruebas: el proyecto (`tipos.ts`, `proyecto.ts`), las claves e interpolación (`claves.ts`), la escena evaluada con matrices (`escena.ts`) y todas las operaciones de edición (`operaciones.ts`).
- `src/lib/exportar/` escribe ZIP y GIF sin dependencias y dibuja con canvas.
- `src/lib/kinetra/` conserva el motor original del zorro (`pose.ts` porta `Figura.bestia()` de `animacion.py`). El ejemplo se *hornea* desde ese motor a claves normales (`motor/ejemplo.ts`), así que nada del editor depende del zorro.
- `pruebas/criatura/` tiene a Pío, una criatura dibujada para probar el flujo completo con un personaje distinto (SVG, PNG y WebP).

## Comandos

Con [Bun](https://bun.sh) (versión fijada en `packageManager`):

```sh
bun install
bun run dev      # servidor local
bun run test     # pruebas del motor, exportadores y editor
bun run check    # tipos y Svelte
bun run build    # HTML estático en build/
```

## Licencias

El código es AGPL-3.0-or-later, igual que el resto de Kinetra. Los dibujos del zorro de `../recursos` siguen fuera de esa licencia hasta confirmar sus derechos (ver el README principal). Pío, en `pruebas/criatura/`, es arte propio del proyecto bajo la misma licencia del código.
