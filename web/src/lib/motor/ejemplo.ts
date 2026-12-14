// SPDX-License-Identifier: AGPL-3.0-or-later
// El zorro de ejemplo convertido en un proyecto normal: el motor procedural original
// (kinetra/pose.ts, port de animacion.py) se "hornea" en fotogramas clave. Al abrirlo
// ya no depende de nada del zorro: se edita, guarda y exporta como cualquier proyecto.
import { desenrollar } from './claves';
import { DIRECCIONES } from '../kinetra/direcciones';
import { descomponer } from '../kinetra/matriz';
import { calcularPose, CUADROS, fpsDe } from '../kinetra/pose';
import type { Estado, Movimientos, Rig } from '../kinetra/tipos';
import { nuevoId } from './operaciones';
import type { Animacion, Capa, Clave, Direccion, Imagen, Pistas, Proyecto } from './tipos';

const ESTADOS: { estado: Estado; nombre: string }[] = [
	{ estado: 'quieto', nombre: 'Quieto' },
	{ estado: 'caminar', nombre: 'Caminar' },
	{ estado: 'correr', nombre: 'Correr' }
];
const NOMBRES: Record<string, string> = {
	cabeza: 'Cabeza',
	cuerpo: 'Cuerpo',
	cola: 'Cola',
	pata0: 'Pata delantera cercana',
	pata1: 'Pata trasera cercana',
	pata2: 'Pata delantera lejana',
	pata3: 'Pata trasera lejana'
};
const LADO = 384;

/** `imagenes` va de nombre de textura (E-cabeza, mano-perfil…) a su imagen ya cargada. */
export function hornearEjemplo(rig: Rig, movimientos: Movimientos, imagenes: Record<string, Imagen>, nombre = 'Zorro (ejemplo)'): Proyecto {
	const idImagen = (textura: string) => imagenes[textura]?.id ?? null;
	const capas = new Map<string, Capa>();
	const animaciones: Animacion[] = [];

	for (const { estado, nombre: nombreAnim } of ESTADOS) {
		const direcciones: Partial<Record<Direccion, Pistas>> = {};
		for (const dir of DIRECCIONES) {
			const poses = Array.from({ length: CUADROS }, (_, i) => calcularPose(rig, movimientos, estado, dir, i));
			const ids = new Set(poses.flatMap((p) => p.piezas.map((x) => x.id)));
			const pistas: Pistas = {};
			for (const id of ids) {
				const filas = poses.map((pose) => {
					const orden = pose.piezas.findIndex((x) => x.id === id);
					const pieza = pose.piezas[orden];
					return pieza ? { orden, pieza, d: descomponer(pieza.matriz) } : null;
				});
				const primera = filas.find((f) => f !== null)!;
				if (!capas.has(id)) {
					const d = primera.d;
					capas.set(id, {
						id: `capa-${id}`,
						nombre: NOMBRES[id] ?? id,
						imagen: idImagen(primera.pieza.textura),
						imagenes: {},
						hueso: null,
						visible: true,
						x: d.x,
						y: d.y,
						rotacion: d.rotacion,
						escalaX: d.escalaX,
						escalaY: d.escalaY,
						sesgo: d.sesgo,
						pivoteX: 0,
						pivoteY: 0,
						opacidad: 1,
						brillo: primera.pieza.tono
					});
				}
				const capa = capas.get(id)!;
				const img = idImagen(primera.pieza.textura);
				if (img && img !== capa.imagen) capa.imagenes[dir] = img;
				// Un hueco (pieza que no se dibuja en ese cuadro) repite el último valor y se oculta.
				let ultima = primera;
				const llenas = filas.map((f) => (f ? (ultima = f) : ultima));
				const claves = (valores: number[], interp: Clave['interp'] = 'lineal'): Clave[] =>
					valores.map((valor, cuadro) => ({ cuadro, valor: Math.round(valor * 1e4) / 1e4, interp }));
				pistas[`capa:${capa.id}`] = {
					x: claves(llenas.map((f) => f.d.x)),
					y: claves(llenas.map((f) => f.d.y)),
					rotacion: claves(desenrollar(llenas.map((f) => f.d.rotacion))),
					escalaX: claves(llenas.map((f) => f.d.escalaX)),
					escalaY: claves(llenas.map((f) => f.d.escalaY)),
					sesgo: claves(llenas.map((f) => f.d.sesgo)),
					brillo: claves(llenas.map((f) => f.pieza.tono), 'constante'),
					orden: claves(llenas.map((f) => f.orden), 'constante'),
					opacidad: claves(
						filas.map((f) => (f ? 1 : 0)),
						'constante'
					)
				};
			}
			// Las capas que esta dirección no dibuja en ningún cuadro quedan ocultas.
			for (const id of Object.keys(NOMBRES))
				if (!ids.has(id)) pistas[`capa:capa-${id}`] = { opacidad: [{ cuadro: 0, valor: 0, interp: 'constante' }] };
			direcciones[dir] = pistas;
		}
		animaciones.push({ id: nuevoId('anim'), nombre: nombreAnim, fps: fpsDe(movimientos, estado), cuadros: CUADROS, bucle: true, direcciones, espejo: {} });
	}

	const usadas = new Set([...capas.values()].flatMap((c) => [c.imagen, ...Object.values(c.imagenes)]));
	return {
		kinetra: 2,
		id: nuevoId('proy'),
		nombre,
		lienzo: { ancho: LADO, alto: LADO },
		imagenes: Object.fromEntries(Object.values(imagenes).filter((i) => usadas.has(i.id)).map((i) => [i.id, i])),
		huesos: [],
		capas: [...capas.values()],
		animaciones
	};
}
