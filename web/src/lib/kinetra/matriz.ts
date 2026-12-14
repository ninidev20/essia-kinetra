// SPDX-License-Identifier: AGPL-3.0-or-later
import type { Matriz, Punto } from './tipos';

export const IDENTIDAD: Matriz = [1, 0, 0, 1, 0, 0];

/** m·n: aplica primero n y después m. */
export function multiplicar(m: Matriz, n: Matriz): Matriz {
	return [
		m[0] * n[0] + m[2] * n[1],
		m[1] * n[0] + m[3] * n[1],
		m[0] * n[2] + m[2] * n[3],
		m[1] * n[2] + m[3] * n[3],
		m[0] * n[4] + m[2] * n[5] + m[4],
		m[1] * n[4] + m[3] * n[5] + m[5]
	];
}

export function componer(...ms: Matriz[]): Matriz {
	return ms.reduce(multiplicar, IDENTIDAD);
}

export const trasladar = (x: number, y: number): Matriz => [1, 0, 0, 1, x, y];
export const escalar = (sx: number, sy = sx): Matriz => [sx, 0, 0, sy, 0, 0];

/** Giro horario en grados con la y hacia abajo, igual que `rot()` en animacion.py. */
export function girar(grados: number): Matriz {
	const r = (grados * Math.PI) / 180;
	const c = Math.cos(r);
	const s = Math.sin(r);
	return [c, s, -s, c, 0, 0];
}

export function aplicar(m: Matriz, [x, y]: Punto): Punto {
	return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

/** Aplica solo la parte lineal (sin traslación), para vectores de arrastre. */
export function aplicarVector(m: Matriz, [x, y]: Punto): Punto {
	return [m[0] * x + m[2] * y, m[1] * x + m[3] * y];
}

export function invertir(m: Matriz): Matriz {
	const det = m[0] * m[3] - m[1] * m[2];
	if (Math.abs(det) < 1e-12) return IDENTIDAD;
	const a = m[3] / det;
	const b = -m[1] / det;
	const c = -m[2] / det;
	const d = m[0] / det;
	return [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])];
}

export function aCadena(m: Matriz): string {
	return `matrix(${m.map((v) => +v.toFixed(4)).join(' ')})`;
}
