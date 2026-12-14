// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import rig from '../../../../recursos/zorro/rig.json';
import movimientos from '../../../../movimientos.json';
import { hornearEjemplo } from './ejemplo';
import { evaluar } from './escena';
import { calcularPose } from '../kinetra/pose';
import { aplicar } from '../kinetra/matriz';
import type { Movimientos, Rig } from '../kinetra/tipos';
import type { Imagen } from './tipos';

const TEXTURAS = ['E-cabeza', 'E-cola', 'E-tronco', 'N-cabeza', 'N-cola', 'N-tronco', 'NE-cabeza', 'NE-cola', 'NE-tronco', 'S-cabeza', 'S-tronco', 'SE-cabeza', 'SE-cola', 'SE-tronco', 'mano-frente', 'mano-perfil', 'pie-frente', 'pie-perfil'];
const imagenes: Record<string, Imagen> = Object.fromEntries(
	TEXTURAS.map((t) => [t, { id: `img-${t}`, nombre: t, tipo: 'image/png', datos: 'data:image/png;base64,', ancho: 384, alto: 384 } satisfies Imagen])
);

describe('zorro de ejemplo horneado', () => {
	const p = hornearEjemplo(rig as unknown as Rig, movimientos as unknown as Movimientos, imagenes);

	it('es un proyecto normal con tres animaciones de ocho cuadros', () => {
		expect(p.animaciones.map((a) => [a.nombre, a.cuadros])).toEqual([
			['Quieto', 8],
			['Caminar', 8],
			['Correr', 8]
		]);
		expect(p.capas).toHaveLength(7);
	});

	it('reproduce la pose del motor original en cada dirección y cuadro', () => {
		const a = p.animaciones[1];
		for (const dir of ['N', 'E', 'SW', 'W'] as const)
			for (const i of [0, 3, 6]) {
				const original = calcularPose(rig as unknown as Rig, movimientos as unknown as Movimientos, 'caminar', dir, i);
				const escena = evaluar(p, a, dir, i).capas.filter((c) => c.opacidad > 0);
				expect(escena.map((c) => c.imagen?.nombre)).toEqual(original.piezas.map((x) => x.textura));
				escena.forEach((c, k) => {
					for (const punto of [[0, 0], [384, 384]] as [number, number][]) {
						const [x1, y1] = aplicar(c.matriz, punto);
						const [x2, y2] = aplicar(original.piezas[k].matriz, punto);
						expect(Math.abs(x1 - x2)).toBeLessThan(0.05);
						expect(Math.abs(y1 - y2)).toBeLessThan(0.05);
					}
				});
			}
	});
});
