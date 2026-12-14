// SPDX-License-Identifier: AGPL-3.0-or-later
// Archivo de proyecto (.kinetra): JSON con las imágenes dentro, editable y portátil.
// Al abrirlo se valida todo y se completan los campos que falten.
import { DIRECCIONES_TODAS, nuevaAnimacion } from './operaciones';
import type { Animacion, Capa, Clave, Direccion, Hueso, Imagen, Interp, Pistas, Proyecto, TipoImagen } from './tipos';

export const EXTENSION = '.kinetra';
const TIPOS: TipoImagen[] = ['image/png', 'image/webp', 'image/svg+xml'];
const INTERPS: Interp[] = ['lineal', 'suave', 'constante'];

type Crudo = Record<string, unknown>;
const esObjeto = (v: unknown): v is Crudo => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, defecto: number) => (typeof v === 'number' && Number.isFinite(v) ? v : defecto);
const texto = (v: unknown, defecto: string) => (typeof v === 'string' && v.length < 500 ? v : defecto);
const esDir = (v: unknown): v is Direccion => DIRECCIONES_TODAS.includes(v as Direccion);

function imagen(id: string, v: unknown): Imagen | null {
	if (!esObjeto(v) || typeof v.datos !== 'string') return null;
	const tipo = TIPOS.find((t) => t === v.tipo);
	if (!tipo || !v.datos.startsWith(`data:${tipo}`)) return null;
	return { id, nombre: texto(v.nombre, id), tipo, datos: v.datos, ancho: num(v.ancho, 256), alto: num(v.alto, 256) };
}

function hueso(v: unknown): Hueso | null {
	if (!esObjeto(v) || typeof v.id !== 'string') return null;
	return {
		id: v.id,
		nombre: texto(v.nombre, 'Hueso'),
		padre: typeof v.padre === 'string' ? v.padre : null,
		x: num(v.x, 0),
		y: num(v.y, 0),
		rotacion: num(v.rotacion, 0),
		largo: num(v.largo, 40),
		escala: num(v.escala, 1)
	};
}

function capa(v: unknown, imagenes: Record<string, Imagen>, huesos: Set<string>): Capa | null {
	if (!esObjeto(v) || typeof v.id !== 'string') return null;
	const img = typeof v.imagen === 'string' && imagenes[v.imagen] ? v.imagen : null;
	const porDir: Capa['imagenes'] = {};
	if (esObjeto(v.imagenes)) for (const [d, i] of Object.entries(v.imagenes)) if (esDir(d) && typeof i === 'string' && imagenes[i]) porDir[d] = i;
	return {
		id: v.id,
		nombre: texto(v.nombre, 'Capa'),
		imagen: img,
		imagenes: porDir,
		hueso: typeof v.hueso === 'string' && huesos.has(v.hueso) ? v.hueso : null,
		visible: v.visible !== false,
		x: num(v.x, 0),
		y: num(v.y, 0),
		rotacion: num(v.rotacion, 0),
		escalaX: num(v.escalaX, 1),
		escalaY: num(v.escalaY, 1),
		sesgo: num(v.sesgo, 0),
		pivoteX: num(v.pivoteX, 0),
		pivoteY: num(v.pivoteY, 0),
		opacidad: num(v.opacidad, 1),
		brillo: num(v.brillo, 1)
	};
}

function pistas(v: unknown): Pistas {
	const salida: Pistas = {};
	if (!esObjeto(v)) return salida;
	for (const [objetivo, props] of Object.entries(v)) {
		if (!/^(capa|hueso):/.test(objetivo) || !esObjeto(props)) continue;
		const limpio: Pistas[string] = {};
		for (const [prop, claves] of Object.entries(props)) {
			if (!Array.isArray(claves)) continue;
			const lista: Clave[] = claves
				.filter(esObjeto)
				.map((c) => ({ cuadro: num(c.cuadro, 0), valor: num(c.valor, 0), interp: INTERPS.find((i) => i === c.interp) ?? 'lineal' }))
				.sort((a, b) => a.cuadro - b.cuadro);
			if (lista.length) (limpio as Record<string, Clave[]>)[prop] = lista;
		}
		salida[objetivo] = limpio;
	}
	return salida;
}

function animacion(v: unknown): Animacion | null {
	if (!esObjeto(v) || typeof v.id !== 'string') return null;
	const direcciones: Animacion['direcciones'] = {};
	if (esObjeto(v.direcciones)) for (const [d, p] of Object.entries(v.direcciones)) if (esDir(d)) direcciones[d] = pistas(p);
	const espejo: Animacion['espejo'] = {};
	if (esObjeto(v.espejo)) for (const [d, b] of Object.entries(v.espejo)) if (esDir(d) && esDir(b) && d !== b) espejo[d] = b;
	return {
		id: v.id,
		nombre: texto(v.nombre, 'Animación'),
		fps: Math.max(1, Math.min(60, Math.round(num(v.fps, 12)))),
		cuadros: Math.max(1, Math.min(240, Math.round(num(v.cuadros, 12)))),
		bucle: v.bucle !== false,
		direcciones,
		espejo
	};
}

/** Lee un proyecto. Devuelve un mensaje en lugar del proyecto si el archivo no sirve. */
export function leerProyecto(datos: unknown): Proyecto | string {
	if (!esObjeto(datos)) return 'Ese archivo no es un proyecto de Kinetra.';
	if (datos.kinetra === 1) return 'Ese archivo es de la versión anterior de Kinetra (solo ajustes del zorro) y ya no se puede abrir.';
	if (datos.kinetra !== 2) return 'Ese archivo no es un proyecto de Kinetra.';
	const imagenes: Record<string, Imagen> = {};
	if (esObjeto(datos.imagenes))
		for (const [id, v] of Object.entries(datos.imagenes)) {
			const img = imagen(id, v);
			if (img) imagenes[id] = img;
		}
	const huesos = (Array.isArray(datos.huesos) ? datos.huesos : []).map(hueso).filter((h): h is Hueso => h !== null);
	const ids = new Set(huesos.map((h) => h.id));
	for (const h of huesos) if (h.padre && !ids.has(h.padre)) h.padre = null;
	const capas = (Array.isArray(datos.capas) ? datos.capas : []).map((c) => capa(c, imagenes, ids)).filter((c): c is Capa => c !== null);
	const animaciones = (Array.isArray(datos.animaciones) ? datos.animaciones : []).map(animacion).filter((a): a is Animacion => a !== null);
	const lienzo = esObjeto(datos.lienzo) ? datos.lienzo : {};
	return {
		kinetra: 2,
		id: texto(datos.id, 'proyecto'),
		nombre: texto(datos.nombre, 'Proyecto'),
		lienzo: { ancho: Math.max(8, Math.min(4096, num(lienzo.ancho, 256))), alto: Math.max(8, Math.min(4096, num(lienzo.alto, 256))) },
		imagenes,
		huesos,
		capas,
		animaciones: animaciones.length ? animaciones : [nuevaAnimacion('Animación 1')]
	};
}

export function escribirProyecto(p: Proyecto): string {
	return JSON.stringify(p);
}

/** Nombre de archivo seguro a partir del nombre del proyecto. */
export function nombreArchivo(nombre: string, extension = EXTENSION): string {
	const base = nombre
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^\w-]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.toLowerCase();
	return (base || 'proyecto') + extension;
}
