// SPDX-License-Identifier: AGPL-3.0-or-later
// Entrada y salida de archivos del usuario. Todo ocurre en su navegador.
import { nuevoId } from './motor/operaciones';
import type { Imagen, TipoImagen } from './motor/tipos';

const ACEPTADOS: Record<string, TipoImagen> = { png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml' };
export const ACEPTAR_IMAGENES = '.png,.webp,.svg,image/png,image/webp,image/svg+xml';
export const MAX_IMAGEN = 20 * 1024 * 1024;

function tipoDe(archivo: File): TipoImagen | null {
	const porMime = Object.values(ACEPTADOS).find((t) => t === archivo.type);
	return porMime ?? ACEPTADOS[archivo.name.split('.').pop()?.toLowerCase() ?? ''] ?? null;
}

const leerDataUrl = (blob: Blob) =>
	new Promise<string>((listo, falla) => {
		const r = new FileReader();
		r.onload = () => listo(String(r.result));
		r.onerror = () => falla(r.error);
		r.readAsDataURL(blob);
	});

/** Tamaño natural; un SVG sin ancho ni alto toma su viewBox, o 256. */
const medir = (url: string) =>
	new Promise<{ ancho: number; alto: number }>((listo, falla) => {
		const img = new Image();
		img.onload = () => listo({ ancho: img.naturalWidth || 256, alto: img.naturalHeight || 256 });
		img.onerror = () => falla(new Error('El navegador no pudo leer esa imagen.'));
		img.src = url;
	});

export async function importarImagen(archivo: File): Promise<Imagen> {
	const tipo = tipoDe(archivo);
	if (!tipo) throw new Error(`${archivo.name}: solo se aceptan PNG, WebP y SVG.`);
	if (archivo.size > MAX_IMAGEN) throw new Error(`${archivo.name} pesa más de 20 MB.`);
	// El tipo se fija según la extensión aceptada, así el data URL nunca dice otra cosa.
	const datos = await leerDataUrl(new Blob([await archivo.arrayBuffer()], { type: tipo }));
	const { ancho, alto } = await medir(datos);
	return { id: nuevoId('img'), nombre: archivo.name.replace(/\.[^.]+$/, ''), tipo, datos, ancho, alto };
}

export async function imagenDesdeUrl(url: string, nombre: string, id: string): Promise<Imagen> {
	const blob = await (await fetch(url)).blob();
	const datos = await leerDataUrl(new Blob([blob], { type: 'image/png' }));
	const { ancho, alto } = await medir(datos);
	return { id, nombre, tipo: 'image/png', datos, ancho, alto };
}

interface Selector {
	showSaveFilePicker?: (o: unknown) => Promise<{ name: string; createWritable(): Promise<{ write(d: Blob): Promise<void>; close(): Promise<void> }> }>;
}

/**
 * Guarda un archivo en el equipo: con el selector de archivos del sistema si el
 * navegador lo tiene, o como descarga. Devuelve false si el usuario canceló.
 */
export async function guardarArchivo(blob: Blob, nombre: string, descripcion: string, extension: string): Promise<boolean> {
	const w = window as unknown as Selector;
	if (w.showSaveFilePicker) {
		try {
			const manejador = await w.showSaveFilePicker({
				suggestedName: nombre,
				types: [{ description: descripcion, accept: { [blob.type || 'application/octet-stream']: [extension] } }]
			});
			const escritor = await manejador.createWritable();
			await escritor.write(blob);
			await escritor.close();
			return true;
		} catch (e) {
			if ((e as DOMException).name === 'AbortError') return false;
			// Si el selector falla por otra razón, se cae a la descarga normal.
		}
	}
	descargar(blob, nombre);
	return true;
}

export function descargar(blob: Blob, nombre: string) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = nombre;
	document.body.append(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
