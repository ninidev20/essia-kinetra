// SPDX-License-Identifier: AGPL-3.0-or-later
/** Pila de deshacer/rehacer con instantáneas inmutables. */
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
