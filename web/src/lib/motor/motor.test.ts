// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { desenrollar, muestrear, ponerClave } from './claves';
import { evaluar, mundoHuesos } from './escena';
import { aplicar } from '../kinetra/matriz';
import {
	agregarCapa,
	agregarImagen,
	cambiarPadre,
	capaNueva,
	copiarDireccion,
	crearHueso,
	duplicarCapa,
	eliminarCapa,
	eliminarHueso,
	moverCapa,
	nuevoProyecto,
	ponerClaves,
	quitarClaves,
	reflejar,
	vincularCapa
} from './operaciones';
import { leerProyecto, escribirProyecto, nombreArchivo } from './proyecto';
import type { Imagen, Proyecto, Punto } from './tipos';

const cerca = (a: Punto, b: Punto) => {
	expect(a[0]).toBeCloseTo(b[0], 6);
	expect(a[1]).toBeCloseTo(b[1], 6);
};
const img = (id: string, ancho = 40, alto = 20): Imagen => ({ id, nombre: id, tipo: 'image/png', datos: 'data:image/png;base64,AAAA', ancho, alto });

/** Proyecto con una imagen, una capa y un brazo de dos huesos. */
function brazo() {
	let p = nuevoProyecto('Prueba', 200, 200);
	p = agregarImagen(p, img('i1'));
	const capa = capaNueva(p, 'Antebrazo', p.imagenes.i1);
	p = agregarCapa(p, capa);
	const h1 = crearHueso(p, null, [50, 100], [100, 100]);
	const h2 = crearHueso(h1.proyecto, h1.id, [100, 100], [100, 150]);
	return { p: h2.proyecto, capa: capa.id, hombro: h1.id, codo: h2.id, anim: p.animaciones[0].id };
}

describe('claves', () => {
	const claves = [
		{ cuadro: 0, valor: 0, interp: 'lineal' as const },
		{ cuadro: 4, valor: 8, interp: 'suave' as const },
		{ cuadro: 8, valor: 0, interp: 'constante' as const }
	];
	it('interpola lineal, suave y constante, y sostiene en los extremos', () => {
		expect(muestrear(claves, 2, 99)).toBe(4);
		expect(muestrear(claves, 6, 99)).toBe(4); // suave en la mitad cae en la mitad
		expect(muestrear(claves, 5, 99)).toBeCloseTo(8 - 8 * 0.15625, 6);
		expect(muestrear(claves, -1, 99)).toBe(0);
		expect(muestrear(claves, 12, 99)).toBe(0);
		expect(muestrear([], 3, 99)).toBe(99);
		expect(muestrear([{ cuadro: 0, valor: 5, interp: 'constante' }, { cuadro: 4, valor: 9, interp: 'lineal' }], 3, 0)).toBe(5);
	});
	it('pone claves ordenadas y reemplaza la del mismo cuadro', () => {
		let c = ponerClave(undefined, 5, 1);
		c = ponerClave(c, 2, 3);
		c = ponerClave(c, 5, 7);
		expect(c.map((k) => [k.cuadro, k.valor])).toEqual([
			[2, 3],
			[5, 7]
		]);
	});
	it('desenrolla ángulos para tomar el camino corto', () => {
		expect(desenrollar([170, -170, -10])).toEqual([170, 190, 350]);
	});
});

describe('esqueleto', () => {
	it('crea huesos hijos en el espacio del padre', () => {
		const { p, hombro, codo } = brazo();
		const h2 = p.huesos.find((h) => h.id === codo)!;
		expect(h2.padre).toBe(hombro);
		expect(h2.x).toBeCloseTo(50, 6);
		expect(h2.y).toBeCloseTo(0, 6);
		expect(h2.rotacion).toBeCloseTo(90, 6);
		const escena = evaluar(p, null, 'E', 0);
		cerca(escena.huesos[1].fin, [100, 150]);
	});
	it('rotar el padre arrastra al hijo y a la capa vinculada', () => {
		const { p: base, capa, hombro, codo, anim } = brazo();
		let p = vincularCapa(base, capa, codo);
		const antes = evaluar(p, p.animaciones[0], 'E', 0);
		// Vincular no mueve la capa en reposo.
		cerca(aplicar(antes.capas[0].matriz, [0, 0]), [100 - 20, 100 - 10]);
		p = ponerClaves(p, anim, 'E', `hueso:${hombro}`, 0, { rotacion: 0 });
		p = ponerClaves(p, anim, 'E', `hueso:${hombro}`, 10, { rotacion: 90 });
		const a = p.animaciones[0];
		const despues = evaluar(p, a, 'E', 10);
		cerca(despues.huesos[0].fin, [50, 150]);
		cerca(despues.huesos[1].fin, [0, 150]);
		// La capa centrada en (100,100) gira 90° alrededor del hombro (50,100).
		cerca(despues.capas[0].pivote, [50, 150]);
		// A mitad de camino (cuadro 5) el hombro va por 45°.
		const mitad = evaluar(p, a, 'E', 5);
		cerca(mitad.huesos[0].fin, [50 + 50 * Math.SQRT1_2, 100 + 50 * Math.SQRT1_2]);
		// Otra dirección no tiene esas claves.
		cerca(evaluar(p, a, 'N', 10).huesos[0].fin, [100, 100]);
	});
	it('borrar un hueso conserva hijos y capas donde estaban', () => {
		const { p: base, capa, hombro, codo } = brazo();
		let p = vincularCapa(base, capa, codo);
		const antes = evaluar(p, null, 'E', 0);
		p = eliminarHueso(p, hombro);
		const despues = evaluar(p, null, 'E', 0);
		expect(p.huesos.map((h) => h.id)).toEqual([codo]);
		expect(p.huesos[0].padre).toBeNull();
		cerca(despues.huesos[0].fin, antes.huesos[1].fin);
		cerca(despues.capas[0].pivote, antes.capas[0].pivote);
	});
	it('no deja crear ciclos al cambiar de padre', () => {
		const { p, hombro, codo } = brazo();
		expect(cambiarPadre(p, hombro, codo)).toBe(p);
		const suelto = cambiarPadre(p, codo, null);
		cerca(evaluar(suelto, null, 'E', 0).huesos[1].fin, [100, 150]);
		expect(mundoHuesos(suelto.huesos).size).toBe(2);
	});
});

describe('capas', () => {
	it('duplica, reordena y elimina con sus claves', () => {
		const { p: base, capa, anim } = brazo();
		let p = ponerClaves(base, anim, 'S', `capa:${capa}`, 3, { x: 10 });
		const dup = duplicarCapa(p, capa);
		p = dup.proyecto;
		expect(p.capas.map((c) => c.nombre)).toEqual(['Antebrazo', 'Antebrazo (copia)']);
		expect(p.animaciones[0].direcciones.S?.[`capa:${dup.id}`]?.x?.[0].valor).toBe(10);
		p = moverCapa(p, dup.id, -1);
		expect(p.capas[0].id).toBe(dup.id);
		p = eliminarCapa(p, dup.id);
		expect(p.capas).toHaveLength(1);
		expect(p.animaciones[0].direcciones.S?.[`capa:${dup.id}`]).toBeUndefined();
	});
	it('quita claves y usa otra imagen por dirección', () => {
		const { p: base, capa, anim } = brazo();
		let p = agregarImagen(base, img('frente'));
		p = { ...p, capas: p.capas.map((c) => ({ ...c, imagenes: { S: 'frente' } })) };
		expect(evaluar(p, null, 'S', 0).capas[0].imagen?.id).toBe('frente');
		expect(evaluar(p, null, 'E', 0).capas[0].imagen?.id).toBe('i1');
		p = ponerClaves(p, anim, 'E', `capa:${capa}`, 2, { x: 1, y: 2 });
		p = quitarClaves(p, anim, 'E', `capa:${capa}`, 2);
		expect(p.animaciones[0].direcciones.E?.[`capa:${capa}`]).toEqual({});
	});
});

describe('direcciones', () => {
	it('una dirección reflejada usa las claves de su base volteadas', () => {
		const { p: base, hombro, anim } = brazo();
		let p = ponerClaves(base, anim, 'E', `hueso:${hombro}`, 0, { rotacion: 90 });
		p = reflejar(p, anim, 'W', 'E');
		const a = p.animaciones[0];
		const w = evaluar(p, a, 'W', 0);
		expect(w.espejo).toBe(true);
		cerca(w.huesos[0].fin, [200 - 50, 150]);
		// Copiar quita el reflejo y deja claves propias.
		p = copiarDireccion(p, anim, 'E', 'W');
		expect(p.animaciones[0].espejo.W).toBeUndefined();
		cerca(evaluar(p, p.animaciones[0], 'W', 0).huesos[0].fin, [50, 150]);
	});
	it('no deja reflejar una dirección que ya refleja otra', () => {
		const { p: base, anim } = brazo();
		const p = reflejar(reflejar(base, anim, 'W', 'E'), anim, 'SW', 'W');
		expect(p.animaciones[0].espejo).toEqual({ W: 'E' });
	});
});

describe('archivo de proyecto', () => {
	it('guarda y vuelve a abrir igual', () => {
		const { p: base, hombro, anim } = brazo();
		const p = ponerClaves(base, anim, 'NE', `hueso:${hombro}`, 4, { rotacion: 30 }, 'suave');
		const leido = leerProyecto(JSON.parse(escribirProyecto(p))) as Proyecto;
		expect(leido).toEqual(p);
	});
	it('rechaza archivos ajenos y limpia referencias rotas', () => {
		expect(leerProyecto(null)).toMatch(/no es un proyecto/);
		expect(leerProyecto({ kinetra: 1 })).toMatch(/versión anterior/);
		const leido = leerProyecto({
			kinetra: 2,
			imagenes: { mala: { tipo: 'text/html', datos: 'data:text/html,<script>' } },
			huesos: [{ id: 'h', padre: 'nadie' }],
			capas: [{ id: 'c', imagen: 'mala', hueso: 'fantasma' }],
			animaciones: [{ id: 'a', fps: 999, espejo: { W: 'E', N: 'N', X: 'E' } }]
		}) as Proyecto;
		expect(leido.imagenes).toEqual({});
		expect(leido.huesos[0].padre).toBeNull();
		expect(leido.capas[0].imagen).toBeNull();
		expect(leido.capas[0].hueso).toBeNull();
		expect(leido.animaciones[0].fps).toBe(60);
		expect(leido.animaciones[0].espejo).toEqual({ W: 'E' });
	});
	it('arma nombres de archivo seguros', () => {
		expect(nombreArchivo('Dragón de Prueba!')).toBe('dragon-de-prueba.kinetra');
		expect(nombreArchivo('???')).toBe('proyecto.kinetra');
	});
});
