// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { Editor } from './editor.svelte';
import { agregarCapa, agregarImagen, capaNueva, nuevoProyecto } from './motor/operaciones';
import type { Proyecto } from './motor/tipos';

function proyecto(): Proyecto {
	let p = nuevoProyecto('Prueba', 200, 200);
	p = agregarImagen(p, { id: 'i', nombre: 'i', tipo: 'image/png', datos: 'data:image/png;base64,', ancho: 20, alto: 20 });
	return agregarCapa(p, { ...capaNueva(p, 'Cuerpo', p.imagenes.i), id: 'c' });
}

describe('Editor', () => {
	it('en montaje cambia el reposo; en animar pone claves desde el cuadro 0', () => {
		const ed = new Editor(proyecto());
		expect(ed.modo).toBe('montaje');
		ed.elegir({ tipo: 'capa', id: 'c' });
		ed.fijar({ x: 120 });
		expect(ed.proyecto.capas[0].x).toBe(120);

		ed.modo = 'animar';
		ed.irA(6);
		ed.fijar({ x: 160 });
		const claves = ed.anim.direcciones.E?.['capa:c']?.x;
		expect(claves?.map((k) => [k.cuadro, k.valor])).toEqual([
			[0, 120],
			[6, 160]
		]);
		ed.irA(3);
		expect(ed.valor('x')).toBe(140);
		// El reposo no cambió.
		expect(ed.proyecto.capas[0].x).toBe(120);
		expect(ed.clavesDe({ tipo: 'capa', id: 'c' })).toEqual(new Set([0, 6]));
	});

	it('deshace y rehace', () => {
		const ed = new Editor(proyecto());
		ed.elegir({ tipo: 'capa', id: 'c' });
		ed.fijar({ rotacion: 30 });
		ed.renombrar({ tipo: 'capa', id: 'c' }, 'Torso');
		ed.deshacer();
		expect(ed.proyecto.capas[0].nombre).toBe('Cuerpo');
		ed.deshacer();
		expect(ed.proyecto.capas[0].rotacion).toBe(0);
		expect(ed.puedeDeshacer).toBe(false);
		ed.rehacer();
		expect(ed.proyecto.capas[0].rotacion).toBe(30);
	});

	it('crea huesos hijos del hueso elegido y vincula capas', () => {
		const ed = new Editor(proyecto());
		ed.crearHueso([100, 150], [100, 100]);
		const raiz = ed.huesoSel!.id;
		ed.crearHueso([100, 100], [100, 60]);
		expect(ed.huesoSel!.padre).toBe(raiz);
		ed.elegir({ tipo: 'capa', id: 'c' });
		ed.vincular(raiz);
		expect(ed.capaSel!.hueso).toBe(raiz);
		// Sigue en el mismo sitio del lienzo.
		const c = ed.escena.capas[0];
		expect(c.pivote[0]).toBeCloseTo(100, 6);
		expect(c.pivote[1]).toBeCloseTo(100, 6);
	});

	it('arrastrar mueve en el espacio del hueso padre', () => {
		const ed = new Editor(proyecto());
		ed.crearHueso([100, 100], [150, 100]);
		ed.elegir({ tipo: 'capa', id: 'c' });
		ed.vincular(ed.proyecto.huesos[0].id);
		ed.fijar({ rotacion: 0 }, true, { tipo: 'hueso', id: ed.proyecto.huesos[0].id });
		ed.cambiar((p) => ({ ...p, huesos: p.huesos.map((h) => ({ ...h, rotacion: 90 })) }));
		ed.mover({ tipo: 'capa', id: 'c' }, [0, 10]);
		ed.confirmar();
		// Con el hueso girado 90°, bajar 10 en el lienzo es avanzar 10 en x del hueso.
		expect(ed.proyecto.capas[0].x).toBeCloseTo(10, 6);
		expect(ed.proyecto.capas[0].y).toBeCloseTo(0, 6);
	});

	it('no anima una dirección reflejada', () => {
		const ed = new Editor(proyecto());
		ed.modo = 'animar';
		ed.direccion = 'W';
		ed.reflejar('E');
		expect(ed.reflejada).toBe(true);
		ed.elegir({ tipo: 'capa', id: 'c' });
		ed.fijar({ x: 5 });
		expect(ed.anim.direcciones.W).toBeUndefined();
		expect(ed.aviso).toMatch(/refleja E/);
	});

	it('maneja varias animaciones y su duración', () => {
		const ed = new Editor(proyecto());
		ed.nuevaAnimacion();
		expect(ed.proyecto.animaciones).toHaveLength(2);
		ed.editarAnimacion({ fps: 24, cuadros: 6, nombre: 'Saltar' });
		expect(ed.anim).toMatchObject({ fps: 24, cuadros: 6, nombre: 'Saltar' });
		ed.irA(9);
		expect(ed.cuadro).toBe(3);
		ed.eliminarAnimacion();
		expect(ed.proyecto.animaciones).toHaveLength(1);
		expect(ed.anim.nombre).toBe('Animación 1');
	});
});
