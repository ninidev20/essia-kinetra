# ESSIA Kinetra

Anima personajes 2D en ocho direcciones, en tu navegador.

Kinetra es una herramienta de [ESSIA](https://github.com/ninidev20/essia-site), una familia de herramientas creativas open source de NiniDev20. Su cara es el editor web: creas tu personaje desde cero con capas, esqueleto, fotogramas clave y ocho direcciones, y exportas hojas de sprites, PNG o GIF, sin cuenta ni servidor.

- **Editor web:** la carpeta [web/](web/README.md) (SvelteKit). Se publica en https://kinetra.essia.ninidev20.dev.
- **Generador Python:** herramienta aparte para automatizar. Genera desde la terminal las hojas de sprites, los atlas y el visor. Es lo que describe el resto de este README.

El generador usa las piezas de recursos/ y movimientos.json; el editor web las usa solo para el zorro de ejemplo.

## Generador Python

Este paquete genera ciclos de reposo, caminata y carrera a partir de piezas PNG y coordenadas de articulaciones. Incluye un humano de túnica amarilla y un zorro turquesa con gema naranja. Ambos están preparados. Se puede ejecutar todo localmente con Python, NumPy y Pillow.

## Inicio rápido

Desde el directorio del proyecto con Python 3.12 y un entorno virtual activo ejecuta

```sh
python -m pip install -r requirements.txt
python generar.py --sueltos --portatil
python comprobar.py --sueltos
```

## Ver la prueba

Después de generar los archivos, abre **salida/visor.html** en un navegador. Conserva junto a él el archivo datos.js y las carpetas de los personajes. Activa **Articulaciones**, pausa y avanza cuadro por cuadro. Los círculos verdes indican los contactos programados. La cruz marca el origen. Si el navegador del teléfono restringe archivos contiguos, usa el HTML portátil.

Cada personaje tiene 24 ciclos de 8 fotogramas. Hay seis hojas transparentes y 384 PNG individuales en total. Los fondos, rótulos, guías y sombras del visor se dibujan aparte.

| Archivo o carpeta | Función |
|---|---|
| recursos/ | Piezas preparadas y un rig.json por personaje |
| generar.py | Exportación por lotes y validación inicial |
| animacion.py | Movimiento de las piezas, proyección, deformación y composición |
| movimientos.json | Fases, altura, longitud del paso y tiempos por familia |
| comprobar.py | Comprobaciones de lo exportado |
| web/ | Editor web en SvelteKit |
| portatil.py y visor.plantilla | Construcción del visor local |
| salida/humano/ y salida/zorro/ | Hojas por estado, atlas.json y carpetas png/ |
| salida/comprobaciones.json | Informe de cada ciclo, apoyos y margen |
| salida/datos.js | Datos del visor para uso local sin servidor |

## Regenerar

Se probó con Python 3.12, NumPy 2.3.5 y Pillow 13.0.0. Desde la carpeta que contiene generar.py, en Linux o macOS se puede crear un entorno aislado.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python generar.py --sueltos --portatil
python comprobar.py --sueltos
```

En NixOS se pueden usar los paquetes disponibles en nixpkgs. Para reproducir píxeles idénticos se recomienda igualar las versiones probadas.

```sh
nix-shell -p 'python3.withPackages (p: [ p.numpy p.pillow ])' --run 'python generar.py --sueltos --portatil && python comprobar.py --sueltos'
```

Con las dependencias instaladas, basta ejecutar `python generar.py` para producir las hojas, los datos y el visor estándar de todos los directorios que tengan rig.json. Añade `--sueltos` para volver a exportar también los PNG individuales y `--portatil` para crear salida/Kinetra-visor.html con hojas incrustadas. Si cambias los movimientos, usa una carpeta de salida nueva o vuelve a pedir los PNG sueltos para evitar archivos antiguos.

```sh
python generar.py --actor humano --destino prueba --sueltos
python comprobar.py --destino prueba --sueltos
python generar.py --recursos recursos --movimientos movimientos.json --destino lote
```

El generador admite varios argumentos `--actor`. Al procesar más de dos actores, el visor permite seleccionarlos individualmente.

## Integración en el juego

- Cada hoja mide 2048 × 2048 píxeles. Las columnas 0–7 recorren el ciclo. Las filas siguen el orden N, NE, E, SE, S, SW, W, NW. SW, W y NW indican suroeste, oeste y noroeste.
- Las celdas miden 256 × 256. El anclaje común está en (128, 214) desde la esquina superior izquierda. El anclaje normalizado es (0.5, 0.8359375). Conserva el rectángulo completo al importar.
- En atlas.json, `animaciones["caminar/NE"]` contiene la imagen, la fila, los milisegundos por cuadro, el desplazamiento en pantalla y los ocho fotogramas. Cada `rect` está en orden x, y, ancho, alto. Se incluyen cadenas de articulaciones y plantas para depurar.
- El ciclo va de 0 a 7 y vuelve a 0. Duración de cada fotograma en los ejemplos de reposo, marcha y carrera de 200, 100 y 70 ms respectivamente.
- Los sprites avanzan en el sitio. El juego debe mover el personaje. `avance_px` es la distancia proyectada por cuadro al tamaño nativo. La velocidad de referencia en píxeles por segundo es `avance_px × 1000 / ms`. A otra escala de dibujo, escala también ese desplazamiento. Si el juego manda la velocidad, sincroniza la fase con la distancia recorrida para minimizar deslizamiento. Cada familia tiene una zancada diferente.
- Las coordenadas Y positivas apuntan hacia abajo. El factor de proyección vertical en ambos ejemplos es 0.46. Ajusta la proyección y los apoyos si cambia la cámara. La cuadrícula del visor utiliza el ritmo de cada personaje.

Ejemplo de dibujo en TypeScript con una hoja PNG ya cargada.

```ts
type Ciclo = {
  ms: number
  fotogramas: { rect: [number, number, number, number] }[]
}

function dibujar(ctx: CanvasRenderingContext2D, hoja: HTMLImageElement,
                 ciclo: Ciclo, tiempoMs: number, x: number, y: number) {
  const i = Math.floor(tiempoMs / ciclo.ms) % ciclo.fotogramas.length
  const [sx, sy, w, h] = ciclo.fotogramas[i].rect
  ctx.drawImage(hoja, sx, sy, w, h, x - 128, y - 214, w, h)
}
```

## Preparar otro personaje

1. Duplica la carpeta de la familia más cercana, dale un nombre nuevo y conserva el original. Para otro humano de la misma complexión, una variante de ropa o paleta puede compartir los puntos y los ciclos.
2. Dibuja o recorta las vistas N, NE, E, SE y S. Mantén el mismo tamaño de lienzo dentro de cada conjunto, transparencia RGBA y coordenadas de registro. Las piezas de ejemplo usan 320 × 460 en el humano y 384 × 384 en el zorro. Dibuja bajo las partes ocultas del cuerpo y deja solape en las uniones. El motor lee los PNG preparados de recursos/.
3. Ajusta los puntos de rig.json sobre cada pieza en píxeles del dibujo original. Usa la esquina superior izquierda como (0, 0). `origen` es el punto del suelo que se alinea con el anclaje del juego. `escala` define el tamaño y `zancada` multiplica la distancia de paso. También se acepta una escala adicional en cada vista.
4. Para diseños simétricos, SW, W y NW se calculan reflejando SE, E y NE y cambiando la fase de las extremidades. Para conservar una hombrera, una cicatriz o texto en su lado correcto, añade las claves occidentales que necesites en `vistas` y sus PNG con sus puntos propios. El motor da prioridad a esas vistas.
5. Ejecuta el exportador en una carpeta de prueba. Revisa la pose inicial y la opuesta, después los cruces y el paso 7 → 0. Inspecciona el dibujo con y sin las articulaciones, primero a un cuarto de velocidad y luego a velocidad normal. Verifica el avance en el juego con su cámara real.

### Humano

- Cada dirección base usa una capa de cara, pelo y túnica `E-cuerpo.png` y una bota `E-bota.png`, sustituyendo E por el rumbo correspondiente. El brazo usa manga.png y mano.png. Se reconstruyeron pequeños sectores de túnica ocultos en el dibujo. Los pantalones se dibujan entre cadera, rodilla y caña con el color, contorno y radio del rig.
- En cada vista, `hombros` y `plantas` llevan primero el lado derecho anatómico y luego el izquierdo. `cintura` es el centro de giro. `suela` y `cania` son el contacto y la parte superior de la textura de bota. `manga`, `codo` y `mano` fijan las uniones del brazo. Los campos brazo, antebrazo y cadera_y ajustan la longitud y la altura.
- El pie opuesto lleva cuatro cuadros de desfase. Los brazos llevan el ritmo contrario de las piernas. En la carrera aumentan la flexión del codo, la inclinación, el recorrido y la altura del pie.
- En una vista se puede añadir `"piezas": {"mangas":["manga-con-insignia",null]}` para usar manga-con-insignia.png a la derecha y la manga base a la izquierda. Las claves manos y botas siguen la misma convención y heredan los puntos de sus piezas base.

### Cuadrúpedo

- Cada vista base combina cabeza y pecho, tronco y, cuando se ve, cola. Las patas usan cuatro texturas maestras para la parte delantera y trasera de frente y de perfil. Las piezas lejanas se oscurecen. En frontal, la cola del zorro queda detrás del cuerpo y se omite.
- `patitas` guarda cuatro filas en orden delantera derecha, trasera derecha, delantera izquierda y trasera izquierda. Cada fila contiene x de la raíz, y de la raíz, x de la planta, y del suelo y escala. Los cuatro puntos de `articulaciones` por textura van de arriba abajo. `centro_pata` es la distancia vertical entre el último control y el suelo.
- El motor desplaza las franjas de textura entre las cuatro articulaciones y conserva la forma de los dedos al girar. Cabeza, lomo y cola tienen movimientos propios. La marcha tiene cuatro tiempos y dos o tres apoyos. La carrera es un trote rápido con apoyos diagonales y dos momentos de suspensión por ciclo.
- Para usar una pata distinta por lado o por vista, declara la pieza en `articulaciones` y referencia su nombre sin extensión en `piezas.patas` dentro de la vista. Usa cuatro elementos en el orden de patitas y null para heredar un valor.

### Editar el movimiento

Los números de `x` se multiplican por paso y zancada. `z` expresa la elevación en píxeles de arte. `giro` define el ángulo de la bota o la pata. `cuerpo` controla el rebote vertical. `apoyos` cuenta los cuadros iniciales de contacto de cada extremidad antes de aplicar su fase. Mientras un pie está apoyado, z debe valer cero y x debe retroceder una unidad por cuadro. El validador comprueba esa regla también en el cierre del ciclo.

## Alcance de la prueba

El control automático comprueba formato, dimensión, margen, ocho imágenes distintas por fila, presencia de dibujo junto a los apoyos, contactos, fases de vuelo y desplazamiento de los controles. Con `--sueltos`, comprobar.py compara los PNG individuales con las celdas píxel a píxel. El informe mide el error de los puntos de apoyo calculados. La anatomía, las deformaciones, los cambios de plano y el deslizamiento percibido requieren revisión visual.

El trabajo artístico inicial incluye separar piezas, completar zonas ocultas y marcar articulaciones. Un solo retrato no contiene la espalda ni las partes ocultas. La prueba cubre estos dos personajes, con cinco vistas maestras cada uno. En ciertas diagonales el pecho o la cola ocultan una o más patas y pueden apreciarse uniones de las capas en ampliación. Un personaje con otro número de extremidades, un vestido largo, alas o una anatomía muy distinta puede requerir nuevas piezas y lógica de movimiento. El paquete no incluye ataques, galope específico ni integración en un cliente de Aevora.

## Licencias

- El código y el visor se distribuyen bajo [GNU AGPL v3 o posterior](LICENSE) (AGPL-3.0-or-later).
- La documentación se distribuye bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) con atribución a NiniDev20.
- Los dibujos de ejemplo de Aevora en recursos/ quedan fuera de estas licencias hasta confirmar los derechos para dedicarlos al dominio público. No se concede aquí una licencia CC0 para esos dibujos.
- Cada usuario conserva los derechos sobre sus propias creaciones. Respeta las licencias de los materiales que incorpores.
