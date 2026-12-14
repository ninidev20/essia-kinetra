// SPDX-License-Identifier: AGPL-3.0-or-later
// Estado del editor. La lógica pesada vive en kinetra/ (pura y probada);
// esta clase solo la conecta con la interfaz y con el guardado en el navegador.
import { calcularPose, CUADROS, fpsDe, vacio } from './kinetra/pose';
import { arrastrarArticulacion, escribirTransformacion, girarCapa, Historial, leerTransformacion } from './kinetra/ajustes';
import { resolverVista } from './kinetra/direcciones';
import type { Ajustes, Articulacion, CapaId, Direccion, Estado, Punto, Transformacion } from './kinetra/tipos';
import { CAPAS, CLAVE, MOVIMIENTOS, RIG } from './personaje';

export type Herramienta = 'seleccionar' | 'hueso' | 'rotar' | 'mano';

const GUARDADO = `kinetra:${CLAVE}:v1`;

interface Archivo {
	kinetra: 1;
	personaje: string;
	ajustes: Ajustes;
	visibles?: Partial<Record<CapaId, boolean>>;
}

export class Editor {
	ajustes = $state.raw<Ajustes>(vacio());
	visibles = $state<Record<CapaId, boolean>>(
		Object.fromEntries(CAPAS.map((c) => [c.id, true])) as Record<CapaId, boolean>
	);
	seleccion = $state<CapaId>('cola');
	direccion = $state<Direccion>('E');
	estado = $state<Estado>('caminar');
	cuadro = $state(0);
	fps = $state(fpsDe(MOVIMIENTOS, 'caminar'));
	reproduciendo = $state(false);
	bucle = $state(true);
	herramienta = $state<Herramienta>('seleccionar');
	zoom = $state(1);
	camara = $state<Punto>([0, 0]);
	guardadoLocal = $state(false);

	private historial = new Historial<Ajustes>(vacio());
	puedeDeshacer = $state(false);
	puedeRehacer = $state(false);

	vista = $derived(resolverVista(this.direccion, RIG));
	pose = $derived(calcularPose(RIG, MOVIMIENTOS, this.estado, this.direccion, this.cuadro, this.ajustes));
	transformacion = $derived(leerTransformacion(this.ajustes, this.vista.vista, this.seleccion));

	readonly cuadros = CUADROS;

	poseDe(direccion: Direccion, cuadro: number, estado: Estado = this.estado) {
		return calcularPose(RIG, MOVIMIENTOS, estado, direccion, cuadro, this.ajustes);
	}

	cambiarEstado(estado: Estado) {
		this.estado = estado;
		this.fps = fpsDe(MOVIMIENTOS, estado);
		this.cuadro = 0;
	}

	irA(cuadro: number) {
		this.cuadro = ((cuadro % CUADROS) + CUADROS) % CUADROS;
	}

	alternarVisible(capa: CapaId) {
		this.visibles[capa] = !this.visibles[capa];
		this.persistir();
	}

	alternarTodas() {
		const todas = CAPAS.every((c) => this.visibles[c.id]);
		for (const c of CAPAS) this.visibles[c.id] = !todas;
		this.persistir();
	}

	/** Cambio en vivo (durante un arrastre); `confirmar` lo deja en el historial. */
	arrastrar(art: Pick<Articulacion, 'id' | 'capa' | 'tipo'>, delta: Punto) {
		this.ajustes = arrastrarArticulacion(this.ajustes, this.vista, art, delta);
	}

	girar(capa: CapaId, grados: number) {
		this.ajustes = girarCapa(this.ajustes, this.vista, capa, grados);
	}

	transformar(cambios: Partial<Transformacion>) {
		this.ajustes = escribirTransformacion(this.ajustes, this.vista.vista, this.seleccion, cambios);
		this.confirmar();
	}

	confirmar() {
		if (this.ajustes === this.historial.actual) return;
		this.historial.guardar(this.ajustes);
		this.sincronizar();
	}

	deshacer() {
		this.ajustes = this.historial.deshacer();
		this.sincronizar();
	}

	rehacer() {
		this.ajustes = this.historial.rehacer();
		this.sincronizar();
	}

	private sincronizar() {
		this.puedeDeshacer = this.historial.puedeDeshacer;
		this.puedeRehacer = this.historial.puedeRehacer;
		this.persistir();
	}

	recentrar() {
		this.zoom = 1;
		this.camara = [0, 0];
	}

	// --- Guardado: todo queda en este navegador o en un archivo del usuario. ---

	private archivo(): Archivo {
		return { kinetra: 1, personaje: CLAVE, ajustes: this.ajustes, visibles: { ...this.visibles } };
	}

	persistir() {
		try {
			localStorage.setItem(GUARDADO, JSON.stringify(this.archivo()));
			this.guardadoLocal = true;
		} catch {
			this.guardadoLocal = false;
		}
	}

	restaurar() {
		try {
			const texto = localStorage.getItem(GUARDADO);
			if (texto) this.cargar(JSON.parse(texto), false);
			this.guardadoLocal = true;
		} catch {
			this.guardadoLocal = false;
		}
	}

	/** Valida un archivo .kinetra.json. Devuelve un mensaje si no sirve. */
	cargar(datos: unknown, guardarHistorial = true): string | null {
		const d = datos as Partial<Archivo>;
		if (!d || d.kinetra !== 1 || typeof d.ajustes !== 'object' || !d.ajustes) {
			return 'Ese archivo no es un proyecto de Kinetra.';
		}
		if (d.personaje !== CLAVE) return `Ese proyecto es de otro personaje (${String(d.personaje)}).`;
		const ajustes: Ajustes = { capas: { ...d.ajustes.capas }, articulaciones: { ...d.ajustes.articulaciones } };
		this.ajustes = ajustes;
		if (d.visibles) for (const c of CAPAS) this.visibles[c.id] = d.visibles[c.id] ?? true;
		if (guardarHistorial) this.confirmar();
		else this.historial = new Historial(ajustes);
		return null;
	}

	exportar(): Blob {
		return new Blob([JSON.stringify(this.archivo(), null, '\t')], { type: 'application/json' });
	}
}
