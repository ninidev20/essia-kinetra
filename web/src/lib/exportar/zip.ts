// SPDX-License-Identifier: AGPL-3.0-or-later
// ZIP sin compresión (método "store"): los PNG ya vienen comprimidos, así que basta
// con empaquetarlos. Escrito a mano para no añadir dependencias.

const TABLA = (() => {
	const t = new Uint32Array(256);
	for (let n = 0; n < 256; n++) {
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		t[n] = c >>> 0;
	}
	return t;
})();

export function crc32(datos: Uint8Array): number {
	let c = 0xffffffff;
	for (let i = 0; i < datos.length; i++) c = TABLA[(c ^ datos[i]) & 0xff] ^ (c >>> 8);
	return (c ^ 0xffffffff) >>> 0;
}

export interface ArchivoZip {
	nombre: string;
	datos: Uint8Array;
}

export function crearZip(archivos: ArchivoZip[]): Uint8Array<ArrayBuffer> {
	const codificador = new TextEncoder();
	const locales: Uint8Array[] = [];
	const centrales: Uint8Array[] = [];
	let desplazamiento = 0;
	// Fecha fija (1 ene 2026) para que el mismo proyecto dé el mismo ZIP.
	const hora = 0;
	const fecha = ((2026 - 1980) << 9) | (1 << 5) | 1;
	for (const { nombre, datos } of archivos) {
		const n = codificador.encode(nombre);
		const crc = crc32(datos);
		const local = new Uint8Array(30 + n.length);
		const v = new DataView(local.buffer);
		v.setUint32(0, 0x04034b50, true);
		v.setUint16(4, 20, true);
		v.setUint16(6, 0x0800, true); // nombres en UTF-8
		v.setUint16(8, 0, true);
		v.setUint16(10, hora, true);
		v.setUint16(12, fecha, true);
		v.setUint32(14, crc, true);
		v.setUint32(18, datos.length, true);
		v.setUint32(22, datos.length, true);
		v.setUint16(26, n.length, true);
		local.set(n, 30);

		const central = new Uint8Array(46 + n.length);
		const w = new DataView(central.buffer);
		w.setUint32(0, 0x02014b50, true);
		w.setUint16(4, 20, true);
		w.setUint16(6, 20, true);
		w.setUint16(8, 0x0800, true);
		w.setUint16(10, 0, true);
		w.setUint16(12, hora, true);
		w.setUint16(14, fecha, true);
		w.setUint32(16, crc, true);
		w.setUint32(20, datos.length, true);
		w.setUint32(24, datos.length, true);
		w.setUint16(28, n.length, true);
		w.setUint32(42, desplazamiento, true);
		central.set(n, 46);

		locales.push(local, datos);
		centrales.push(central);
		desplazamiento += local.length + datos.length;
	}
	const tamCentral = centrales.reduce((s, c) => s + c.length, 0);
	const fin = new Uint8Array(22);
	const f = new DataView(fin.buffer);
	f.setUint32(0, 0x06054b50, true);
	f.setUint16(8, archivos.length, true);
	f.setUint16(10, archivos.length, true);
	f.setUint32(12, tamCentral, true);
	f.setUint32(16, desplazamiento, true);
	const salida = new Uint8Array(desplazamiento + tamCentral + 22);
	let i = 0;
	for (const parte of [...locales, ...centrales, fin]) {
		salida.set(parte, i);
		i += parte.length;
	}
	return salida;
}
