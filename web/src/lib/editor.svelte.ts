// SPDX-License-Identifier: AGPL-3.0-or-later
// Estado del editor. La lógica vive en motor/ (pura y probada); esta clase la conecta
// con la interfaz, el historial y el guardado en el navegador.
import { guardarLocal } from './almacen';
import { importarImagen } from './archivos';
import { aplicar, aplicarVector, invertir } from './kinetra/matriz';
import { evaluar, fuenteDe, valorEn, type Escena } from './motor/escena';
import { Historial } from './motor/historial';
import * as op from './motor/operaciones';
import { escribirProyecto } from './motor/proyecto';
import type { Capa, Direccion, Hueso, Interp, Objetivo, PropCapa, PropHueso, Propiedad, Proyecto, Punto } from './motor/tipos';

export type Herramienta = 'seleccionar' | 'hueso' | 'rotar' | 'mano';
export type Modo = 'montaje' | 'animar';

export const PROPS_CAPA: PropCapa[] = ['x', 'y', 'rotacion', 'escalaX', 'escalaY', 'sesgo', 'opacidad'];
export const PROPS_HUESO: PropHueso[] = ['x', 'y', 'rotacion', 'escala'];

const clave = (o: Objetivo) => `${o.tipo}:${o.id}`;

export class Editor {
	proyecto = $state.raw<Proyecto>(op.nuevoProyecto());
	animId = $state('');
	direccion = $state<Direccion>('E');
	cuadro = $state(0);
	reproduciendo = $state(false);
	modo = $state<Modo>('montaje');
	herramienta = $state<Herramienta>('seleccionar');
	seleccion = $state<Objetivo | null>(null);
	zoom = $state(1);
	camara = $state<Punto>([0, 0]);
	estadoGuardado = $state<'guardado' | 'guardando' | 'error'>('guardado');
	aviso = $state('');

	private historial = new Historial<Proyecto>(this.proyecto);
	puedeDeshacer = $state(false);
	puedeRehacer = $state(false);
	private temporizador: ReturnType<typeof setTimeout> | undefined;
	private temporizadorAviso: ReturnType<typeof setTimeout> | undefined;

	anim = $derived(this.proyecto.animaciones.find((a) => a.id === this.animId) ?? this.proyecto.animaciones[0]);
	escena = $derived<Escena>(evaluar(this.proyecto, this.modo === 'animar' ? this.anim : null, this.direccion, this.cuadro));
	reflejada = $derived(this.modo === 'animar' && fuenteDe(this.anim, this.direccion).espejo);
	capaSel = $derived(this.seleccion?.tipo === 'capa' ? (this.proyecto.capas.find((c) => c.id === this.seleccion!.id) ?? null) : null);
	huesoSel = $derived(this.seleccion?.tipo === 'hueso' ? (this.proyecto.huesos.find((h) => h.id === this.seleccion!.id) ?? null) : null);

	constructor(p?: Proyecto) {
		if (p) this.abrir(p);
	}

	/** Escena de cualquier dirección y cuadro (miniaturas), siempre con la animación. */
	escenaDe(dir: Direccion, cuadro: number) {
		return evaluar(this.proyecto, this.anim, dir, cuadro);
	}

	avisar(texto: string) {
		this.aviso = texto;
		clearTimeout(this.temporizadorAviso);
		this.temporizadorAviso = setTimeout(() => (this.aviso = ''), 5000);
	}

	abrir(p: Proyecto) {
		this.proyecto = p;
		this.historial = new Historial(p);
		this.animId = p.animaciones[0].id;
		this.cuadro = 0;
		this.direccion = 'E';
		this.seleccion = p.capas.length ? { tipo: 'capa', id: p.capas[p.capas.length - 1].id } : null;
		this.modo = p.capas.length && p.animaciones.some((a) => Object.keys(a.direcciones).length) ? 'animar' : 'montaje';
		this.reproduciendo = false;
		this.recentrar();
		this.sincronizar(false);
		this.autoguardar();
	}

	// --- Historial y guardado ---

	/** Aplica un cambio; `confirmar` lo deja en el historial (en arrastres se confirma al soltar). */
	cambiar(fn: (p: Proyecto) => Proyecto, confirmar = true) {
		const nuevo = fn(this.proyecto);
		if (nuevo === this.proyecto) return;
		this.proyecto = nuevo;
		if (confirmar) this.confirmar();
	}

	confirmar() {
		if (this.proyecto === this.historial.actual) return;
		this.historial.guardar(this.proyecto);
		this.sincronizar();
	}

	deshacer() {
		this.proyecto = this.historial.deshacer();
		this.sincronizar();
	}

	rehacer() {
		this.proyecto = this.historial.rehacer();
		this.sincronizar();
	}

	private sincronizar(guardar = true) {
		this.puedeDeshacer = this.historial.puedeDeshacer;
		this.puedeRehacer = this.historial.puedeRehacer;
		if (this.seleccion && !this.existe(this.seleccion)) this.seleccion = null;
		if (!this.proyecto.animaciones.some((a) => a.id === this.animId)) this.animId = this.proyecto.animaciones[0].id;
		if (this.cuadro >= this.anim.cuadros) this.cuadro = this.anim.cuadros - 1;
		if (guardar) this.autoguardar();
	}

	private existe(o: Objetivo) {
		return (o.tipo === 'capa' ? this.proyecto.capas : this.proyecto.huesos).some((x) => x.id === o.id);
	}

	autoguardar() {
		clearTimeout(this.temporizador);
		this.estadoGuardado = 'guardando';
		this.temporizador = setTimeout(() => this.guardarAhora(), 400);
	}

	async guardarAhora() {
		clearTimeout(this.temporizador);
		try {
			await guardarLocal(this.proyecto);
			this.estadoGuardado = 'guardado';
		} catch {
			this.estadoGuardado = 'error';
		}
	}

	archivo(): string {
		return escribirProyecto(this.proyecto);
	}

	renombrarProyecto(nombre: string) {
		const limpio = nombre.trim();
		if (limpio) this.cambiar((p) => ({ ...p, nombre: limpio }));
	}

	cambiarLienzo(ancho: number, alto: number) {
		if (!(ancho >= 8 && alto >= 8 && ancho <= 4096 && alto <= 4096)) return;
		this.cambiar((p) => ({ ...p, lienzo: { ancho: Math.round(ancho), alto: Math.round(alto) } }));
	}

	// --- Tiempo ---

	irA(cuadro: number) {
		const n = this.anim.cuadros;
		this.cuadro = ((Math.round(cuadro) % n) + n) % n;
	}

	elegirAnimacion(id: string) {
		this.animId = id;
		this.irA(Math.min(this.cuadro, this.anim.cuadros - 1));
	}

	nuevaAnimacion() {
		const r = op.agregarAnimacion(this.proyecto, `Animación ${this.proyecto.animaciones.length + 1}`);
		this.cambiar(() => r.proyecto);
		this.animId = r.id;
		this.modo = 'animar';
		this.cuadro = 0;
	}

	duplicarAnimacion() {
		const r = op.duplicarAnimacion(this.proyecto, this.anim.id);
		this.cambiar(() => r.proyecto);
		this.animId = r.id;
	}

	eliminarAnimacion() {
		const nombre = this.anim.nombre;
		this.cambiar((p) => op.eliminarAnimacion(p, this.anim.id));
		this.avisar(`Borraste la animación ${nombre}.`);
	}

	editarAnimacion(cambios: Parameters<typeof op.editarAnimacion>[2]) {
		this.cambiar((p) => op.editarAnimacion(p, this.anim.id, cambios));
		if (this.cuadro >= this.anim.cuadros) this.cuadro = this.anim.cuadros - 1;
	}

	// --- Direcciones ---

	reflejar(base: Direccion | null) {
		this.cambiar((p) => op.reflejar(p, this.anim.id, this.direccion, base));
	}

	copiarDireccionA(destino: Direccion) {
		const fuente = fuenteDe(this.anim, this.direccion).fuente;
		this.cambiar((p) => op.copiarDireccion(p, this.anim.id, fuente, destino));
		this.avisar(`Copiaste las claves de ${fuente} a ${destino}.`);
	}

	// --- Capas e imágenes ---

	async importar(archivos: FileList | File[]) {
		const errores: string[] = [];
		let ultima: string | null = null;
		let p = this.proyecto;
		for (const archivo of archivos) {
			try {
				const img = await importarImagen(archivo);
				p = op.agregarImagen(p, img);
				const capa = op.capaNueva(p, img.nombre, img);
				p = op.agregarCapa(p, capa);
				ultima = capa.id;
			} catch (e) {
				errores.push((e as Error).message);
			}
		}
		this.cambiar(() => p);
		if (ultima) {
			this.seleccion = { tipo: 'capa', id: ultima };
			this.herramienta = 'seleccionar';
		}
		if (errores.length) this.avisar(errores.join(' '));
		else if (ultima) this.avisar(archivos.length > 1 ? `Importaste ${archivos.length} imágenes.` : `Importaste ${archivos[0].name}.`);
	}

	/** Imagen nueva para la capa elegida, en todas las direcciones o solo en la actual. */
	async cambiarImagen(archivo: File, soloDireccion: boolean) {
		const capa = this.capaSel;
		if (!capa) return;
		try {
			const img = await importarImagen(archivo);
			this.cambiar((p) => {
				const q = op.agregarImagen(p, img);
				return op.editarCapa(q, capa.id, soloDireccion ? { imagenes: { ...capa.imagenes, [this.direccion]: img.id } } : { imagen: img.id });
			});
		} catch (e) {
			this.avisar((e as Error).message);
		}
	}

	quitarImagenDireccion() {
		const capa = this.capaSel;
		if (!capa) return;
		const { [this.direccion]: _, ...resto } = capa.imagenes;
		this.cambiar((p) => op.editarCapa(p, capa.id, { imagenes: resto }));
	}

	elegir(o: Objetivo | null) {
		this.seleccion = o;
	}

	eliminarSeleccion() {
		const s = this.seleccion;
		if (!s) return;
		const nombre = s.tipo === 'capa' ? this.capaSel?.nombre : this.huesoSel?.nombre;
		this.cambiar((p) => (s.tipo === 'capa' ? op.eliminarCapa(p, s.id) : op.eliminarHueso(p, s.id)));
		this.seleccion = null;
		this.avisar(`Borraste ${nombre}.`);
	}

	duplicarCapa() {
		const c = this.capaSel;
		if (!c) return;
		const r = op.duplicarCapa(this.proyecto, c.id);
		this.cambiar(() => r.proyecto);
		this.seleccion = { tipo: 'capa', id: r.id };
	}

	moverCapa(id: string, paso: 1 | -1) {
		this.cambiar((p) => op.moverCapa(p, id, paso));
	}

	alternarVisible(id: string) {
		this.cambiar((p) => op.editarCapa(p, id, { visible: !p.capas.find((c) => c.id === id)?.visible }));
	}

	renombrar(o: Objetivo, nombre: string) {
		const limpio = nombre.trim();
		if (!limpio) return;
		this.cambiar((p) => (o.tipo === 'capa' ? op.editarCapa(p, o.id, { nombre: limpio }) : op.editarHueso(p, o.id, { nombre: limpio })));
	}

	editarCapaReposo(cambios: Partial<Capa>) {
		const c = this.capaSel;
		if (c) this.cambiar((p) => op.editarCapa(p, c.id, cambios));
	}

	vincular(hueso: string | null) {
		const c = this.capaSel;
		if (c) this.cambiar((p) => op.vincularCapa(p, c.id, hueso));
	}

	// --- Huesos ---

	crearHueso(inicio: Punto, fin: Punto) {
		const padre = this.huesoSel?.id ?? null;
		const r = op.crearHueso(this.proyecto, padre, inicio, fin);
		this.cambiar(() => r.proyecto);
		this.seleccion = { tipo: 'hueso', id: r.id };
	}

	cambiarPadre(padre: string | null) {
		const h = this.huesoSel;
		if (h) this.cambiar((p) => op.cambiarPadre(p, h.id, padre));
	}

	// --- Transformar: en montaje cambia la pose de reposo; en animar pone claves. ---

	/** Valor actual (animado si se está animando) de una propiedad de la selección. */
	valor(prop: Propiedad): number {
		const s = this.seleccion;
		if (!s) return 0;
		return valorEn(this.proyecto, this.modo === 'animar' ? this.anim : null, this.direccion, this.cuadro, clave(s), prop);
	}

	puedeAnimar(): boolean {
		if (this.modo !== 'animar') return true;
		if (this.reflejada) {
			this.avisar(`${this.direccion} refleja ${this.anim.espejo[this.direccion]}: deja de reflejarla o anima ${this.anim.espejo[this.direccion]}.`);
			return false;
		}
		return true;
	}

	fijar(valores: Partial<Record<Propiedad, number>>, confirmar = true, objetivo = this.seleccion) {
		if (!objetivo || !this.puedeAnimar()) return;
		const o = objetivo;
		this.cambiar((p) => {
			if (this.modo === 'animar') {
				// La primera clave de una propiedad fuera del cuadro 0 deja también el reposo en el 0,
				// así el movimiento empieza desde la pose de montaje en lugar de saltar.
				const pistas = this.anim.direcciones[this.direccion]?.[clave(o)];
				const inicio = Object.fromEntries(
					Object.keys(valores)
						.filter((k) => this.cuadro !== 0 && !pistas?.[k as Propiedad]?.length)
						.map((k) => [k, valorEn(p, this.anim, this.direccion, 0, clave(o), k as Propiedad)])
				);
				const q = Object.keys(inicio).length ? op.ponerClaves(p, this.anim.id, this.direccion, clave(o), 0, inicio) : p;
				return op.ponerClaves(q, this.anim.id, this.direccion, clave(o), this.cuadro, valores);
			}
			return o.tipo === 'capa' ? op.editarCapa(p, o.id, valores as Partial<Capa>) : op.editarHueso(p, o.id, valores as Partial<Hueso>);
		}, confirmar);
	}

	/** Mueve la selección un vector del lienzo (arrastre). */
	mover(o: Objetivo, delta: Punto) {
		const dib = o.tipo === 'capa' ? this.escena.capas.find((c) => c.capa.id === o.id) : this.escena.huesos.find((h) => h.hueso.id === o.id);
		if (!dib) return;
		const [dx, dy] = aplicarVector(invertir(dib.padre), delta);
		const actual = o.tipo === 'capa' ? (dib as Escena['capas'][number]).capa : (dib as Escena['huesos'][number]).hueso;
		this.fijar({ x: actual.x + dx, y: actual.y + dy }, false, o);
	}

	girar(o: Objetivo, grados: number) {
		const actual = o.tipo === 'capa' ? this.escena.capas.find((c) => c.capa.id === o.id)?.capa : this.escena.huesos.find((h) => h.hueso.id === o.id)?.hueso;
		if (!actual) return;
		// En una vista reflejada el giro se ve al revés.
		const signo = this.escena.espejo ? -1 : 1;
		this.fijar({ rotacion: actual.rotacion + signo * grados }, false, o);
	}

	/** Lleva la punta de un hueso a un punto del lienzo: gira, y en montaje también cambia el largo. */
	apuntarHueso(id: string, punta: Punto) {
		const h = this.escena.huesos.find((x) => x.hueso.id === id);
		if (!h) return;
		const local = aplicar(invertir(h.padre), punta);
		const v: Punto = [local[0] - h.hueso.x, local[1] - h.hueso.y];
		const rotacion = (Math.atan2(v[1], v[0]) * 180) / Math.PI;
		// Se elige la vuelta más cercana para no saltar 360° al interpolar.
		let r = rotacion;
		while (r - h.hueso.rotacion > 180) r -= 360;
		while (r - h.hueso.rotacion < -180) r += 360;
		const o: Objetivo = { tipo: 'hueso', id };
		if (this.modo === 'animar') this.fijar({ rotacion: r }, false, o);
		else this.fijar({ rotacion: r, largo: Math.max(1, Math.hypot(...v) / h.hueso.escala) } as Partial<Record<Propiedad, number>>, false, o);
	}

	// --- Claves ---

	ponerClave() {
		const s = this.seleccion;
		if (!s || this.modo !== 'animar' || !this.puedeAnimar()) return;
		const props = s.tipo === 'capa' ? PROPS_CAPA : PROPS_HUESO;
		const valores = Object.fromEntries(props.map((p) => [p, this.valor(p)]));
		this.cambiar((p) => op.ponerClaves(p, this.anim.id, this.direccion, clave(s), this.cuadro, valores));
	}

	quitarClave() {
		const s = this.seleccion;
		if (!s || !this.puedeAnimar()) return;
		this.cambiar((p) => op.quitarClaves(p, this.anim.id, this.direccion, clave(s), this.cuadro));
	}

	cambiarInterp(interp: Interp) {
		const s = this.seleccion;
		if (!s || !this.puedeAnimar()) return;
		this.cambiar((p) => op.cambiarInterp(p, this.anim.id, this.direccion, clave(s), this.cuadro, interp));
	}

	/** Cuadros con clave de un objetivo en la dirección que se ve (la base si se refleja). */
	clavesDe(o: Objetivo): Set<number> {
		return op.cuadrosConClave(this.anim.direcciones[fuenteDe(this.anim, this.direccion).fuente], clave(o));
	}

	interpEn(o: Objetivo, cuadro: number): Interp | null {
		const props = this.anim.direcciones[fuenteDe(this.anim, this.direccion).fuente]?.[clave(o)];
		for (const claves of Object.values(props ?? {})) {
			const k = claves?.find((c) => c.cuadro === cuadro);
			if (k) return k.interp;
		}
		return null;
	}

	recentrar() {
		this.zoom = 1;
		this.camara = [0, 0];
	}
}
