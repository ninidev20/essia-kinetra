// SPDX-License-Identifier: AGPL-3.0-or-later
import type { Direccion, Rig } from './tipos';

/** Mismo orden que las filas del atlas. */
export const DIRECCIONES: Direccion[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

const ESPEJO: Partial<Record<Direccion, Direccion>> = { SW: 'SE', W: 'E', NW: 'NE' };

export const NOMBRES: Record<Direccion, string> = {
	N: 'Norte',
	NE: 'Noreste',
	E: 'Este',
	SE: 'Sureste',
	S: 'Sur',
	SW: 'Suroeste',
	W: 'Oeste',
	NW: 'Noroeste'
};

/** Las occidentales sin dibujo propio se calculan reflejando su vista oriental. */
export function resolverVista(direccion: Direccion, rig: Rig): { vista: Direccion; espejo: boolean } {
	const base = ESPEJO[direccion];
	const espejo = base !== undefined && rig.vistas[direccion] === undefined;
	return { vista: espejo ? base! : direccion, espejo };
}
