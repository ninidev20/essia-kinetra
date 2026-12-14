import { describe, expect, it } from 'vitest';
import rig from '../../../../recursos/zorro/rig.json';
import movimientos from '../../../../movimientos.json';
import { resolverVista, DIRECCIONES } from './direcciones';
import { calcularPose, fpsDe, CUADROS } from './pose';
import { aplicar } from './matriz';
import type { Rig, Movimientos, Ajustes } from './tipos';

const R = rig as unknown as Rig;
const M = movimientos as unknown as Movimientos;
const cerca = (a: [number, number], b: [number, number]) => {
	expect(a[0]).toBeCloseTo(b[0], 4);
	expect(a[1]).toBeCloseTo(b[1], 4);
};

describe('direcciones', () => {
	it('usa la vista propia cuando el rig la tiene', () => {
		expect(resolverVista('E', R)).toEqual({ vista: 'E', espejo: false });
		expect(resolverVista('S', R)).toEqual({ vista: 'S', espejo: false });
	});
	it('refleja las occidentales que el rig no dibuja', () => {
		expect(resolverVista('W', R)).toEqual({ vista: 'E', espejo: true });
		expect(resolverVista('SW', R)).toEqual({ vista: 'SE', espejo: true });
		expect(resolverVista('NW', R)).toEqual({ vista: 'NE', espejo: true });
	});
	it('tiene ocho direcciones en el orden del atlas', () => {
		expect(DIRECCIONES).toEqual(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']);
	});
});

describe('calcularPose', () => {
	it('en reposo hacia el este la cabeza queda sobre su cuello', () => {
		const pose = calcularPose(R, M, 'quieto', 'E', 0);
		const cabeza = pose.articulaciones.find((a) => a.id === 'cabeza')!;
		cerca(cabeza.punto, [252, 226]);
		const pieza = pose.piezas.find((p) => p.capa === 'cabeza')!;
		cerca(aplicar(pieza.matriz, [252, 226]), [252, 226]);
	});

	it('hacia el oeste refleja el este alrededor del origen', () => {
		const pose = calcularPose(R, M, 'quieto', 'W', 0);
		const cabeza = pose.articulaciones.find((a) => a.id === 'cabeza')!;
		// El origen E está en x = 218; reflejo de 252 es 184.
		cerca(cabeza.punto, [184, 226]);
		expect(pose.espejo).toBe(true);
	});

	it('mueve la planta según la fase de la marcha', () => {
		// Pata 0 (delantera derecha) con fase 1: x = 1, z = 0, paso 14.
		const pose = calcularPose(R, M, 'caminar', 'E', 0);
		const planta = pose.articulaciones.find((a) => a.id === 'pata0.planta')!;
		cerca(planta.punto, [273 + 14, 350 - 13]);
	});

	it('levanta la pata en el aire durante el vuelo', () => {
		// Con i = 4 la pata 0 está en f = 5: x = -2.1, z = 13.
		const pose = calcularPose(R, M, 'caminar', 'E', 4);
		const planta = pose.articulaciones.find((a) => a.id === 'pata0.planta')!;
		cerca(planta.punto, [273 - 2.1 * 14, 350 - 13 - 13]);
	});

	it('cada ciclo da poses distintas en sus cuadros', () => {
		const a = calcularPose(R, M, 'caminar', 'SE', 0);
		const b = calcularPose(R, M, 'caminar', 'SE', 3);
		expect(a.piezas.map((p) => p.matriz)).not.toEqual(b.piezas.map((p) => p.matriz));
		expect(CUADROS).toBe(8);
	});

	it('aplica el desplazamiento de capa a su pieza y su articulación', () => {
		const ajustes: Ajustes = {
			capas: { 'E:cabeza': { x: 10, y: -5, rotacion: 0, escalaX: 1, escalaY: 1 } },
			articulaciones: {}
		};
		const pose = calcularPose(R, M, 'quieto', 'E', 0, ajustes);
		cerca(pose.articulaciones.find((a) => a.id === 'cabeza')!.punto, [262, 221]);
		const pieza = pose.piezas.find((p) => p.capa === 'cabeza')!;
		cerca(aplicar(pieza.matriz, [252, 226]), [262, 221]);
	});

	it('el ajuste de una vista no toca las otras', () => {
		const ajustes: Ajustes = {
			capas: { 'E:cabeza': { x: 10, y: 0, rotacion: 0, escalaX: 1, escalaY: 1 } },
			articulaciones: {}
		};
		const pose = calcularPose(R, M, 'quieto', 'S', 0, ajustes);
		// En reposo hacia el sur la cabeza se mece un poco: swing = sin(-45°) × 1.1.
		cerca(pose.articulaciones.find((a) => a.id === 'cabeza')!.punto, [191 - 1.1 * Math.SQRT1_2, 221]);
	});

	it('el ajuste de una planta estira la pata hasta ella', () => {
		const ajustes: Ajustes = { capas: {}, articulaciones: { 'E:pata0.planta': [5, -20] } };
		const pose = calcularPose(R, M, 'quieto', 'E', 0, ajustes);
		cerca(pose.articulaciones.find((a) => a.id === 'pata0.planta')!.punto, [278, 317]);
		const pata = pose.piezas.find((p) => p.id === 'pata0')!;
		const textura = R.articulaciones['mano-perfil'];
		cerca(aplicar(pata.matriz, textura[3]), [278, 317]);
	});

	it('las vistas frontales no dibujan cola si el rig no la tiene', () => {
		const pose = calcularPose(R, M, 'quieto', 'S', 0);
		expect(pose.piezas.some((p) => p.capa === 'cola')).toBe(false);
		expect(pose.articulaciones.some((a) => a.id === 'cola')).toBe(false);
	});

	it('oscurece las patas lejanas', () => {
		const pose = calcularPose(R, M, 'quieto', 'E', 0);
		const tonos = pose.piezas.filter((p) => p.id.startsWith('pata')).map((p) => p.tono);
		expect(tonos).toContain(0.71);
		expect(tonos).toContain(1);
	});
});

describe('fpsDe', () => {
	it('convierte los milisegundos por cuadro en fotogramas por segundo', () => {
		expect(fpsDe(M, 'caminar')).toBe(10);
		expect(fpsDe(M, 'quieto')).toBe(5);
		expect(fpsDe(M, 'correr')).toBe(14);
	});
});
