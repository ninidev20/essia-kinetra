// SPDX-License-Identifier: AGPL-3.0-or-later
// Operaciones puras sobre los ajustes del usuario. Nunca mutan lo que reciben.
import type { Ajustes, Articulacion, CapaId, Direccion, Punto, Transformacion } from './tipos';

export { vacio } from './pose';

export const IDENTIDAD_T: Transformacion = { x: 0, y: 0, rotacion: 0, escalaX: 1, escalaY: 1 };

type Vista = { vista: Direccion; espejo: boolean };

export function leerTransformacion(a: Ajustes, vista: Direccion, capa: CapaId): Transformacion {
	return { ...IDENTIDAD_T, ...a.capas[`${vista}:${capa}`] };
}

export function escribirTransformacion(
	a: Ajustes,
	vista: Direccion,
	capa: CapaId,
	cambios: Partial<Transformacion>
): Ajustes {
	return {
		...a,
		capas: { ...a.capas, [`${vista}:${capa}`]: { ...leerTransformacion(a, vista, capa), ...cambios } }
	};
}

/**
 * Arrastrar una articulación de capa (cabeza, cuerpo, cola) mueve la capa entera;
 * arrastrar una raíz o planta de pata la desplaza por su cuenta y estira la pata.
 * `delta` llega en coordenadas de pantalla del arte: en vistas reflejadas se invierte x.
 */
export function arrastrarArticulacion(
	a: Ajustes,
	{ vista, espejo }: Vista,
	art: Pick<Articulacion, 'id' | 'capa' | 'tipo'>,
	delta: Punto
): Ajustes {
	const d: Punto = [espejo ? -delta[0] : delta[0], delta[1]];
	if (art.tipo === 'capa') {
		const t = leerTransformacion(a, vista, art.capa);
		return escribirTransformacion(a, vista, art.capa, { x: t.x + d[0], y: t.y + d[1] });
	}
	const clave = `${vista}:${art.id}`;
	const previo = a.articulaciones[clave] ?? [0, 0];
	return { ...a, articulaciones: { ...a.articulaciones, [clave]: [previo[0] + d[0], previo[1] + d[1]] } };
}

export function girarCapa(a: Ajustes, { vista, espejo }: Vista, capa: CapaId, grados: number): Ajustes {
	const t = leerTransformacion(a, vista, capa);
	return escribirTransformacion(a, vista, capa, { rotacion: t.rotacion + (espejo ? -grados : grados) });
}

/** Pila de estados para deshacer y rehacer, con un límite de pasos. */
export class Historial<T> {
	private pasado: T[] = [];
	private futuro: T[] = [];
	constructor(
		public actual: T,
		private limite = 100
	) {}
	guardar(nuevo: T) {
		this.pasado.push(this.actual);
		if (this.pasado.length > this.limite) this.pasado.shift();
		this.actual = nuevo;
		this.futuro = [];
	}
	deshacer(): T {
		const previo = this.pasado.pop();
		if (previo !== undefined) {
			this.futuro.push(this.actual);
			this.actual = previo;
		}
		return this.actual;
	}
	rehacer(): T {
		const siguiente = this.futuro.pop();
		if (siguiente !== undefined) {
			this.pasado.push(this.actual);
			this.actual = siguiente;
		}
		return this.actual;
	}
	get puedeDeshacer() {
		return this.pasado.length > 0;
	}
	get puedeRehacer() {
		return this.futuro.length > 0;
	}
}
