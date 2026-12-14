// SPDX-License-Identifier: AGPL-3.0-or-later
// Proyectos recientes en IndexedDB de este navegador: autoguardado sin cuentas.
import { escribirProyecto, leerProyecto } from './motor/proyecto';
import type { Proyecto } from './motor/tipos';

export interface Reciente {
	id: string;
	nombre: string;
	modificado: number;
	capas: number;
	animaciones: number;
}

const BASE = 'essia-kinetra';
const TABLA = 'proyectos';

function abrir(): Promise<IDBDatabase> {
	return new Promise((listo, falla) => {
		const pedido = indexedDB.open(BASE, 1);
		pedido.onupgradeneeded = () => pedido.result.createObjectStore(TABLA, { keyPath: 'id' });
		pedido.onsuccess = () => listo(pedido.result);
		pedido.onerror = () => falla(pedido.error);
	});
}

async function tx<T>(modo: IDBTransactionMode, hacer: (t: IDBObjectStore) => IDBRequest<T>): Promise<T> {
	const db = await abrir();
	return new Promise((listo, falla) => {
		const pedido = hacer(db.transaction(TABLA, modo).objectStore(TABLA));
		pedido.onsuccess = () => listo(pedido.result);
		pedido.onerror = () => falla(pedido.error);
	}).finally(() => db.close()) as Promise<T>;
}

export function guardarLocal(p: Proyecto) {
	const fila = { id: p.id, nombre: p.nombre, modificado: Date.now(), capas: p.capas.length, animaciones: p.animaciones.length, datos: escribirProyecto(p) };
	return tx('readwrite', (t) => t.put(fila));
}

export async function recientes(): Promise<Reciente[]> {
	const filas = (await tx('readonly', (t) => t.getAll())) as (Reciente & { datos: string })[];
	return filas.map(({ datos: _, ...r }) => r).sort((a, b) => b.modificado - a.modificado);
}

export async function abrirLocal(id: string): Promise<Proyecto | string> {
	const fila = (await tx('readonly', (t) => t.get(id))) as { datos: string } | undefined;
	if (!fila) return 'Ese proyecto ya no está en este navegador.';
	return leerProyecto(JSON.parse(fila.datos));
}

export function borrarLocal(id: string) {
	return tx('readwrite', (t) => t.delete(id));
}
