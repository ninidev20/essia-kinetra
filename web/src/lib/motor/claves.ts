// SPDX-License-Identifier: AGPL-3.0-or-later
// Fotogramas clave e interpolación. Funciones puras: nunca mutan lo que reciben.
import type { Clave, Interp } from './tipos';

const suavizar = (t: number) => t * t * (3 - 2 * t);

/** Valor en un cuadro (puede ser fraccionario). Sin claves devuelve `reposo`. */
export function muestrear(claves: Clave[] | undefined, cuadro: number, reposo: number): number {
	if (!claves || claves.length === 0) return reposo;
	if (cuadro <= claves[0].cuadro) return claves[0].valor;
	const ultima = claves[claves.length - 1];
	if (cuadro >= ultima.cuadro) return ultima.valor;
	let i = 0;
	while (claves[i + 1].cuadro <= cuadro) i++;
	const a = claves[i];
	const b = claves[i + 1];
	if (a.interp === 'constante') return a.valor;
	const t = (cuadro - a.cuadro) / (b.cuadro - a.cuadro);
	const u = a.interp === 'suave' ? suavizar(t) : t;
	return a.valor + (b.valor - a.valor) * u;
}

/** Pone (o reemplaza) la clave de un cuadro y deja la lista ordenada. */
export function ponerClave(claves: Clave[] | undefined, cuadro: number, valor: number, interp?: Interp): Clave[] {
	const lista = claves ?? [];
	const previa = lista.find((c) => c.cuadro === cuadro);
	const nueva: Clave = { cuadro, valor, interp: interp ?? previa?.interp ?? 'lineal' };
	return [...lista.filter((c) => c.cuadro !== cuadro), nueva].sort((p, q) => p.cuadro - q.cuadro);
}

export function quitarClave(claves: Clave[] | undefined, cuadro: number): Clave[] {
	return (claves ?? []).filter((c) => c.cuadro !== cuadro);
}

/** Desenrolla ángulos para que la interpolación tome el camino corto (350° → 370°, no → 10°). */
export function desenrollar(angulos: number[]): number[] {
	const salida: number[] = [];
	for (const a of angulos) {
		if (salida.length === 0) {
			salida.push(a);
			continue;
		}
		const previo = salida[salida.length - 1];
		let v = a;
		while (v - previo > 180) v -= 360;
		while (v - previo < -180) v += 360;
		salida.push(v);
	}
	return salida;
}
