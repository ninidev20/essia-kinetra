// SPDX-License-Identifier: AGPL-3.0-or-later
// Codificador de GIF animado escrito a mano: paleta común por corte de mediana,
// transparencia de 1 bit y compresión LZW. Recibe píxeles RGBA, sin canvas.

type Color = [number, number, number];

/** Paleta de hasta `max` colores a partir de los píxeles opacos (corte de mediana). */
export function paleta(cuadros: Uint8ClampedArray[], max = 255): Color[] {
	const muestras: Color[] = [];
	const total = cuadros.reduce((s, c) => s + c.length / 4, 0);
	const paso = Math.max(1, Math.floor(total / 60000));
	let k = 0;
	for (const c of cuadros)
		for (let i = 0; i < c.length; i += 4, k++) if (k % paso === 0 && c[i + 3] >= 128) muestras.push([c[i], c[i + 1], c[i + 2]]);
	if (muestras.length === 0) return [[0, 0, 0]];
	let cajas: Color[][] = [muestras];
	while (cajas.length < max) {
		let mejor = -1;
		let rango = 0;
		let canal = 0;
		cajas.forEach((caja, i) => {
			if (caja.length < 2) return;
			for (let ch = 0; ch < 3; ch++) {
				let lo = 255,
					hi = 0;
				for (const c of caja) {
					if (c[ch] < lo) lo = c[ch];
					if (c[ch] > hi) hi = c[ch];
				}
				if (hi - lo > rango) {
					rango = hi - lo;
					mejor = i;
					canal = ch;
				}
			}
		});
		if (mejor < 0 || rango === 0) break;
		const caja = cajas[mejor].sort((a, b) => a[canal] - b[canal]);
		const mitad = caja.length >> 1;
		cajas = [...cajas.slice(0, mejor), caja.slice(0, mitad), caja.slice(mitad), ...cajas.slice(mejor + 1)];
	}
	return cajas.map((caja) => {
		const s = caja.reduce((a, c) => [a[0] + c[0], a[1] + c[1], a[2] + c[2]], [0, 0, 0]);
		return [Math.round(s[0] / caja.length), Math.round(s[1] / caja.length), Math.round(s[2] / caja.length)] as Color;
	});
}

function indexar(cuadro: Uint8ClampedArray, colores: Color[], transparente: number): Uint8Array {
	const salida = new Uint8Array(cuadro.length / 4);
	const cache = new Map<number, number>();
	for (let i = 0, p = 0; i < cuadro.length; i += 4, p++) {
		if (cuadro[i + 3] < 128) {
			salida[p] = transparente;
			continue;
		}
		const clave = (cuadro[i] << 16) | (cuadro[i + 1] << 8) | cuadro[i + 2];
		let idx = cache.get(clave);
		if (idx === undefined) {
			let mejor = Infinity;
			idx = 0;
			for (let j = 0; j < colores.length; j++) {
				const dr = colores[j][0] - cuadro[i];
				const dg = colores[j][1] - cuadro[i + 1];
				const db = colores[j][2] - cuadro[i + 2];
				const dist = dr * dr + dg * dg + db * db;
				if (dist < mejor) {
					mejor = dist;
					idx = j;
				}
			}
			cache.set(clave, idx);
		}
		salida[p] = idx;
	}
	return salida;
}

/** Compresión LZW de GIF, ya partida en sub-bloques de 255 bytes. */
export function lzw(indices: Uint8Array, bitsMinimos: number): number[] {
	const limpiar = 1 << bitsMinimos;
	const fin = limpiar + 1;
	const salida: number[] = [];
	let bits = bitsMinimos + 1;
	let siguiente = fin + 1;
	let dicc = new Map<number, number>();
	let acumulado = 0;
	let nAcum = 0;
	const emitir = (codigo: number) => {
		acumulado |= codigo << nAcum;
		nAcum += bits;
		while (nAcum >= 8) {
			salida.push(acumulado & 0xff);
			acumulado >>>= 8;
			nAcum -= 8;
		}
	};
	emitir(limpiar);
	let prefijo = indices[0];
	for (let i = 1; i < indices.length; i++) {
		const c = indices[i];
		const clave = (prefijo << 8) | c;
		const hallado = dicc.get(clave);
		if (hallado !== undefined) {
			prefijo = hallado;
			continue;
		}
		emitir(prefijo);
		if (siguiente < 4096) {
			dicc.set(clave, siguiente++);
			if (siguiente > 1 << bits && bits < 12) bits++;
		} else {
			emitir(limpiar);
			dicc = new Map();
			bits = bitsMinimos + 1;
			siguiente = fin + 1;
		}
		prefijo = c;
	}
	emitir(prefijo);
	emitir(fin);
	if (nAcum > 0) salida.push(acumulado & 0xff);
	const bloques: number[] = [];
	for (let i = 0; i < salida.length; i += 255) {
		const trozo = salida.slice(i, i + 255);
		bloques.push(trozo.length, ...trozo);
	}
	bloques.push(0);
	return bloques;
}

/** GIF animado. `demora` en centésimas de segundo; `bucle` repite sin fin. */
export function codificarGif(cuadros: Uint8ClampedArray[], ancho: number, alto: number, demora: number, bucle = true): Uint8Array<ArrayBuffer> {
	const colores = paleta(cuadros, 255);
	const transparente = colores.length;
	let bitsTabla = 1;
	while (1 << bitsTabla < colores.length + 1) bitsTabla++;
	const tam = 1 << bitsTabla;
	const b: number[] = [];
	const u16 = (n: number) => b.push(n & 0xff, (n >> 8) & 0xff);
	b.push(...[...'GIF89a'].map((c) => c.charCodeAt(0)));
	u16(ancho);
	u16(alto);
	b.push(0x80 | ((bitsTabla - 1) << 4) | (bitsTabla - 1), transparente, 0);
	for (let i = 0; i < tam; i++) {
		const c = colores[i] ?? [0, 0, 0];
		b.push(c[0], c[1], c[2]);
	}
	if (bucle) b.push(0x21, 0xff, 11, ...[...'NETSCAPE2.0'].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0);
	const minimos = Math.max(2, bitsTabla);
	for (const cuadro of cuadros) {
		// Extensión de control: transparencia y borrar al fondo antes del siguiente cuadro.
		b.push(0x21, 0xf9, 4, (2 << 2) | 1);
		u16(Math.max(2, Math.round(demora)));
		b.push(transparente, 0);
		b.push(0x2c);
		u16(0);
		u16(0);
		u16(ancho);
		u16(alto);
		b.push(0, minimos);
		const datos = lzw(indexar(cuadro, colores, transparente), minimos);
		for (const x of datos) b.push(x);
	}
	b.push(0x3b);
	return new Uint8Array(b);
}
