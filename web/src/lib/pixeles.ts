// SPDX-License-Identifier: AGPL-3.0-or-later
// Lee los píxeles de cada textura una sola vez para saber qué pieza hay bajo el puntero
// (un <image> de SVG responde en todo su rectángulo, también en lo transparente)
// y para recortar las miniaturas a lo que de verdad está dibujado.

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

const datos = new Map<string, Promise<ImageData | null>>();

function cargar(url: string): Promise<ImageData | null> {
	let p = datos.get(url);
	if (!p) {
		p = new Promise((listo) => {
			const img = new Image();
			img.onload = () => {
				const c = document.createElement('canvas');
				c.width = img.naturalWidth;
				c.height = img.naturalHeight;
				const ctx = c.getContext('2d', { willReadFrequently: true });
				if (!ctx) return listo(null);
				ctx.drawImage(img, 0, 0);
				listo(ctx.getImageData(0, 0, c.width, c.height));
			};
			img.onerror = () => listo(null);
			img.src = url;
		});
		datos.set(url, p);
	}
	return p;
}

const listas = new Map<string, ImageData | null>();

/** Precarga y deja los píxeles listos para consultas síncronas. */
export async function precargar(urls: string[]) {
	await Promise.all(
		urls.map(async (u) => {
			listas.set(u, await cargar(u));
		})
	);
}

/** Alfa (0–255) del píxel en coordenadas de la textura; 0 si no está cargada. */
export function alfa(url: string, x: number, y: number): number {
	const d = listas.get(url);
	if (!d) return 0;
	const ix = Math.floor(x);
	const iy = Math.floor(y);
	if (ix < 0 || iy < 0 || ix >= d.width || iy >= d.height) return 0;
	return d.data[(iy * d.width + ix) * 4 + 3];
}

/** Rectángulo con dibujo de la textura, con un margen pequeño. */
export function recorte(url: string, margen = 6): Rect | null {
	const d = listas.get(url);
	if (!d) return null;
	let x0 = d.width,
		y0 = d.height,
		x1 = -1,
		y1 = -1;
	for (let y = 0; y < d.height; y++)
		for (let x = 0; x < d.width; x++)
			if (d.data[(y * d.width + x) * 4 + 3] > 8) {
				if (x < x0) x0 = x;
				if (x > x1) x1 = x;
				if (y < y0) y0 = y;
				if (y > y1) y1 = y;
			}
	if (x1 < 0) return null;
	const lado = Math.max(x1 - x0, y1 - y0) + 2 * margen;
	return { x: (x0 + x1) / 2 - lado / 2, y: (y0 + y1) / 2 - lado / 2, w: lado, h: lado };
}
