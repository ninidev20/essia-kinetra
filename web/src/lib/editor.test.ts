import { describe, expect, it } from 'vitest';
import { Editor } from './editor.svelte.ts';

describe('Editor', () => {
	it('al cambiar de animación ajusta los FPS y vuelve al primer cuadro', () => {
		const e = new Editor();
		e.irA(5);
		e.cambiarEstado('correr');
		expect(e.fps).toBe(14);
		expect(e.cuadro).toBe(0);
	});

	it('los cuadros dan la vuelta en los dos sentidos', () => {
		const e = new Editor();
		e.irA(-1);
		expect(e.cuadro).toBe(7);
		e.irA(8);
		expect(e.cuadro).toBe(0);
	});

	it('ocultar todas y volver a mostrarlas', () => {
		const e = new Editor();
		e.alternarVisible('cola');
		expect(e.visibles.cola).toBe(false);
		e.alternarTodas();
		expect(Object.values(e.visibles).every(Boolean)).toBe(true);
		e.alternarTodas();
		expect(Object.values(e.visibles).some(Boolean)).toBe(false);
	});

	it('un arrastre completo cuenta como un solo paso para deshacer', () => {
		const e = new Editor();
		const cabeza = { id: 'cabeza', capa: 'cabeza' as const, tipo: 'capa' as const };
		e.arrastrar(cabeza, [3, 0]);
		e.arrastrar(cabeza, [3, 0]);
		e.confirmar();
		expect(e.transformacion).toMatchObject({ x: 0 }); // la selección por defecto es la cola
		e.seleccion = 'cabeza';
		expect(e.transformacion.x).toBe(6);
		expect(e.puedeDeshacer).toBe(true);
		e.deshacer();
		expect(e.transformacion.x).toBe(0);
		e.rehacer();
		expect(e.transformacion.x).toBe(6);
	});

	it('la pose sigue a la dirección elegida', () => {
		const e = new Editor();
		e.direccion = 'W';
		expect(e.pose.espejo).toBe(true);
		expect(e.pose.vista).toBe('E');
	});

	it('rechaza archivos que no son de Kinetra o son de otro personaje', () => {
		const e = new Editor();
		expect(e.cargar({ hola: 1 })).toMatch(/no es un proyecto/);
		expect(e.cargar({ kinetra: 1, personaje: 'humano', ajustes: { capas: {}, articulaciones: {} } })).toMatch(/otro personaje/);
	});

	it('exporta y vuelve a abrir el mismo proyecto', async () => {
		const a = new Editor();
		a.seleccion = 'cuerpo';
		a.transformar({ rotacion: 12 });
		a.alternarVisible('cola');
		const b = new Editor();
		expect(b.cargar(JSON.parse(await a.exportar().text()))).toBeNull();
		b.seleccion = 'cuerpo';
		expect(b.transformacion.rotacion).toBe(12);
		expect(b.visibles.cola).toBe(false);
	});
});
