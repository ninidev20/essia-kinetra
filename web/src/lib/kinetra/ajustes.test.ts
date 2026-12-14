import { describe, expect, it } from 'vitest';
import { arrastrarArticulacion, girarCapa, leerTransformacion, escribirTransformacion, Historial, vacio } from './ajustes';
import type { Ajustes } from './tipos';

describe('arrastrarArticulacion', () => {
	it('una articulación de capa mueve toda la capa en su vista', () => {
		const a = arrastrarArticulacion(vacio(), { vista: 'E', espejo: false }, { id: 'cabeza', capa: 'cabeza', tipo: 'capa' }, [4, 6]);
		expect(a.capas['E:cabeza']).toMatchObject({ x: 4, y: 6 });
	});
	it('en una vista reflejada invierte el eje x del arrastre', () => {
		const a = arrastrarArticulacion(vacio(), { vista: 'E', espejo: true }, { id: 'cola', capa: 'cola', tipo: 'capa' }, [4, 6]);
		expect(a.capas['E:cola']).toMatchObject({ x: -4, y: 6 });
	});
	it('una raíz o planta se guarda como desplazamiento propio y se acumula', () => {
		let a: Ajustes = vacio();
		const art = { id: 'pata1.planta', capa: 'pata-trasera' as const, tipo: 'planta' as const };
		a = arrastrarArticulacion(a, { vista: 'SE', espejo: false }, art, [1, 2]);
		a = arrastrarArticulacion(a, { vista: 'SE', espejo: false }, art, [1, 2]);
		expect(a.articulaciones['SE:pata1.planta']).toEqual([2, 4]);
	});
	it('no muta los ajustes que recibe', () => {
		const antes = vacio();
		arrastrarArticulacion(antes, { vista: 'E', espejo: false }, { id: 'cabeza', capa: 'cabeza', tipo: 'capa' }, [1, 1]);
		expect(antes).toEqual(vacio());
	});
});

describe('transformaciones', () => {
	it('lee la identidad cuando no hay ajuste', () => {
		expect(leerTransformacion(vacio(), 'N', 'cuerpo')).toEqual({ x: 0, y: 0, rotacion: 0, escalaX: 1, escalaY: 1 });
	});
	it('escribe un campo sin perder los demás', () => {
		let a = escribirTransformacion(vacio(), 'N', 'cuerpo', { rotacion: 15 });
		a = escribirTransformacion(a, 'N', 'cuerpo', { escalaX: 1.5 });
		expect(leerTransformacion(a, 'N', 'cuerpo')).toEqual({ x: 0, y: 0, rotacion: 15, escalaX: 1.5, escalaY: 1 });
	});
	it('girar en una vista reflejada gira al revés', () => {
		const a = girarCapa(vacio(), { vista: 'E', espejo: true }, 'cola', 10);
		expect(leerTransformacion(a, 'E', 'cola').rotacion).toBe(-10);
	});
});

describe('Historial', () => {
	it('deshace y rehace', () => {
		const h = new Historial<number>(0);
		h.guardar(1);
		h.guardar(2);
		expect(h.deshacer()).toBe(1);
		expect(h.deshacer()).toBe(0);
		expect(h.deshacer()).toBe(0);
		expect(h.rehacer()).toBe(1);
		h.guardar(5);
		expect(h.rehacer()).toBe(5);
		expect(h.puedeRehacer).toBe(false);
		expect(h.puedeDeshacer).toBe(true);
	});
	it('limita cuántos pasos recuerda', () => {
		const h = new Historial<number>(0, 3);
		for (let i = 1; i <= 10; i++) h.guardar(i);
		h.deshacer();
		h.deshacer();
		h.deshacer();
		expect(h.actual).toBe(7);
		expect(h.puedeDeshacer).toBe(false);
	});
});
