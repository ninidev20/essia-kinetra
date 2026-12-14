// SPDX-License-Identifier: AGPL-3.0-or-later
// Exportación en el navegador: dibuja la misma escena que ve el editor en un canvas
// y la empaqueta como spritesheet + atlas, secuencia de PNG o GIF animado.
import { evaluar, type Escena } from '../motor/escena';
import { DIRECCIONES_TODAS } from '../motor/operaciones';
import { nombreArchivo } from '../motor/proyecto';
import type { Animacion, Direccion, Proyecto } from '../motor/tipos';
import { codificarGif } from './gif';
import { crearZip, type ArchivoZip } from './zip';

export type Formato = 'spritesheet' | 'secuencia' | 'gif' | 'proyecto';

export interface Opciones {
	formato: Formato;
	animaciones: Animacion[];
	direcciones: Direccion[];
	escala: number;
}

export interface Resultado {
	nombre: string;
	blob: Blob;
	resumen: string;
}

export async function cargarImagenes(p: Proyecto): Promise<Map<string, HTMLImageElement>> {
	const mapa = new Map<string, HTMLImageElement>();
	await Promise.all(
		Object.values(p.imagenes).map(
			(img) =>
				new Promise<void>((listo) => {
					const el = new Image();
					el.onload = () => {
						mapa.set(img.id, el);
						listo();
					};
					el.onerror = () => listo();
					el.src = img.datos;
				})
		)
	);
	return mapa;
}

export function dibujarEscena(ctx: CanvasRenderingContext2D, escena: Escena, imagenes: Map<string, HTMLImageElement>, escala: number) {
	for (const c of escena.capas) {
		if (!c.capa.visible || !c.imagen || c.opacidad <= 0) continue;
		const el = imagenes.get(c.imagen.id);
		if (!el) continue;
		const [a, b, cc, d, e, f] = c.matriz;
		ctx.save();
		ctx.setTransform(a * escala, b * escala, cc * escala, d * escala, e * escala, f * escala);
		ctx.globalAlpha = c.opacidad;
		if (c.brillo !== 1) ctx.filter = `brightness(${c.brillo})`;
		ctx.drawImage(el, 0, 0, c.imagen.ancho, c.imagen.alto);
		ctx.restore();
	}
}

function lienzo(ancho: number, alto: number) {
	const canvas = document.createElement('canvas');
	canvas.width = ancho;
	canvas.height = alto;
	const ctx = canvas.getContext('2d', { willReadFrequently: true });
	if (!ctx) throw new Error('Este navegador no deja dibujar en canvas.');
	return { canvas, ctx };
}

const aPng = (canvas: HTMLCanvasElement) =>
	new Promise<Uint8Array>((listo, falla) =>
		canvas.toBlob((b) => (b ? b.arrayBuffer().then((x) => listo(new Uint8Array(x))) : falla(new Error('No pude crear el PNG.'))), 'image/png')
	);

/** Un cuadro suelto, del tamaño del lienzo por la escala. */
export function renderizar(p: Proyecto, anim: Animacion, dir: Direccion, cuadro: number, imagenes: Map<string, HTMLImageElement>, escala: number) {
	const ancho = Math.round(p.lienzo.ancho * escala);
	const alto = Math.round(p.lienzo.alto * escala);
	const { canvas, ctx } = lienzo(ancho, alto);
	dibujarEscena(ctx, evaluar(p, anim, dir, cuadro), imagenes, escala);
	return { canvas, ctx, ancho, alto };
}

const carpeta = (texto: string) => nombreArchivo(texto, '');
const dos = (n: number) => String(n).padStart(2, '0');

/** Una hoja por animación: filas = direcciones (N, NE, E…), columnas = cuadros, y su atlas. */
async function spritesheets(p: Proyecto, o: Opciones, imagenes: Map<string, HTMLImageElement>): Promise<ArchivoZip[]> {
	const celdaX = Math.round(p.lienzo.ancho * o.escala);
	const celdaY = Math.round(p.lienzo.alto * o.escala);
	const atlas = {
		kinetra: 2,
		actor: p.nombre,
		celda: [celdaX, celdaY],
		orden: o.direcciones,
		animaciones: {} as Record<string, unknown>
	};
	const archivos: ArchivoZip[] = [];
	for (const a of o.animaciones) {
		const { canvas, ctx } = lienzo(celdaX * a.cuadros, celdaY * o.direcciones.length);
		const imagen = `${carpeta(a.nombre)}.png`;
		o.direcciones.forEach((dir, fila) => {
			const fotogramas = [];
			for (let i = 0; i < a.cuadros; i++) {
				ctx.save();
				ctx.translate(i * celdaX, fila * celdaY);
				ctx.beginPath();
				ctx.rect(0, 0, celdaX, celdaY);
				ctx.clip();
				const escena = evaluar(p, a, dir, i);
				// dibujarEscena usa setTransform: se le suma el desplazamiento de la celda.
				for (const c of escena.capas) c.matriz = [c.matriz[0], c.matriz[1], c.matriz[2], c.matriz[3], c.matriz[4] + (i * celdaX) / o.escala, c.matriz[5] + (fila * celdaY) / o.escala];
				dibujarEscena(ctx, escena, imagenes, o.escala);
				ctx.restore();
				fotogramas.push({ rect: [i * celdaX, fila * celdaY, celdaX, celdaY] });
			}
			atlas.animaciones[`${a.nombre}/${dir}`] = {
				animacion: a.nombre,
				direccion: dir,
				fila,
				ms: Math.round(1000 / a.fps),
				fps: a.fps,
				bucle: a.bucle,
				imagen,
				reflejo: Boolean(a.espejo[dir]),
				fotogramas
			};
		});
		archivos.push({ nombre: imagen, datos: await aPng(canvas) });
	}
	archivos.push({ nombre: 'atlas.json', datos: new TextEncoder().encode(JSON.stringify(atlas, null, '\t') + '\n') });
	return archivos;
}

async function secuencia(p: Proyecto, o: Opciones, imagenes: Map<string, HTMLImageElement>): Promise<ArchivoZip[]> {
	const archivos: ArchivoZip[] = [];
	for (const a of o.animaciones)
		for (const dir of o.direcciones)
			for (let i = 0; i < a.cuadros; i++)
				archivos.push({ nombre: `${carpeta(a.nombre)}/${dir}/${dos(i)}.png`, datos: await aPng(renderizar(p, a, dir, i, imagenes, o.escala).canvas) });
	return archivos;
}

function gif(p: Proyecto, a: Animacion, dir: Direccion, imagenes: Map<string, HTMLImageElement>, escala: number): Uint8Array<ArrayBuffer> {
	const cuadros: Uint8ClampedArray[] = [];
	let ancho = 0;
	let alto = 0;
	for (let i = 0; i < a.cuadros; i++) {
		const r = renderizar(p, a, dir, i, imagenes, escala);
		ancho = r.ancho;
		alto = r.alto;
		cuadros.push(r.ctx.getImageData(0, 0, ancho, alto).data);
	}
	return codificarGif(cuadros, ancho, alto, 100 / a.fps, a.bucle);
}

export async function exportar(p: Proyecto, o: Opciones, proyectoJson: () => string): Promise<Resultado> {
	const base = nombreArchivo(p.nombre, '');
	if (o.formato === 'proyecto')
		return { nombre: nombreArchivo(p.nombre), blob: new Blob([proyectoJson()], { type: 'application/json' }), resumen: 'el proyecto editable' };
	if (o.animaciones.length === 0 || o.direcciones.length === 0) throw new Error('Elige al menos una animación y una dirección.');
	const imagenes = await cargarImagenes(p);
	const orden = DIRECCIONES_TODAS.filter((d) => o.direcciones.includes(d));
	const opciones = { ...o, direcciones: orden };
	const totalCuadros = o.animaciones.reduce((s, a) => s + a.cuadros, 0) * orden.length;
	if (o.formato === 'gif') {
		if (o.animaciones.length === 1 && orden.length === 1) {
			const a = o.animaciones[0];
			return {
				nombre: `${base}-${carpeta(a.nombre)}-${orden[0]}.gif`,
				blob: new Blob([gif(p, a, orden[0], imagenes, o.escala)], { type: 'image/gif' }),
				resumen: `un GIF de ${a.cuadros} cuadros`
			};
		}
		const archivos: ArchivoZip[] = [];
		for (const a of o.animaciones)
			for (const dir of orden) archivos.push({ nombre: `${carpeta(a.nombre)}-${dir}.gif`, datos: gif(p, a, dir, imagenes, o.escala) });
		return { nombre: `${base}-gif.zip`, blob: new Blob([crearZip(archivos)], { type: 'application/zip' }), resumen: `${archivos.length} GIF` };
	}
	const archivos = o.formato === 'spritesheet' ? await spritesheets(p, opciones, imagenes) : await secuencia(p, opciones, imagenes);
	return {
		nombre: `${base}-${o.formato}.zip`,
		blob: new Blob([crearZip(archivos)], { type: 'application/zip' }),
		resumen: o.formato === 'spritesheet' ? `${o.animaciones.length} hoja(s) con atlas` : `${totalCuadros} PNG`
	};
}
