// SPDX-License-Identifier: AGPL-3.0-or-later
// Tipos del rig y de los movimientos, con los mismos nombres que usa el prototipo Python.

export type Punto = [number, number];
export type Direccion = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';
export type Estado = 'quieto' | 'caminar' | 'correr';

/** Fila de `patitas`: x e y de la raíz, x de la planta, y del suelo y escala. */
export type Patita = [number, number, number, number, number];

export interface Vista {
	origen: Punto;
	cuello: Punto;
	cola: Punto | null;
	giro: number;
	patitas: Patita[];
	escala?: number;
	piezas?: { patas?: (string | null)[] };
}

export interface Rig {
	familia: string;
	escala: number;
	proyeccion: number;
	/** Cuatro controles por textura de pata, de arriba abajo. */
	articulaciones: Record<string, Punto[]>;
	centro_pata: number;
	vistas: Partial<Record<Direccion, Vista>>;
	zancada?: number;
}

export interface Ciclo {
	paso: number;
	x?: number[];
	z?: number[];
	giro?: number[];
	cuerpo?: number[];
	fases?: number[];
	apoyos?: number;
}

export type Movimientos = Record<Estado, { ms: number; cuadrupedo: Ciclo; bipedo: Ciclo }>;

/** Matriz afín de SVG: x' = a·x + c·y + e, y' = b·x + d·y + f. */
export type Matriz = [number, number, number, number, number, number];

export type CapaId = 'cabeza' | 'cuerpo' | 'cola' | 'pata-delantera' | 'pata-trasera';

export interface Transformacion {
	x: number;
	y: number;
	rotacion: number;
	escalaX: number;
	escalaY: number;
}

/**
 * Cambios del usuario sobre el rig. Las claves llevan la vista base delante
 * (`E:cabeza`, `SE:pata1.planta`) porque cada vista tiene su propio dibujo;
 * las direcciones reflejadas comparten los ajustes de su vista base.
 */
export interface Ajustes {
	capas: Record<string, Transformacion>;
	articulaciones: Record<string, Punto>;
}

export interface Pieza {
	id: string;
	capa: CapaId;
	textura: string;
	matriz: Matriz;
	tono: number;
}

export type TipoArticulacion = 'capa' | 'raiz' | 'codo' | 'muneca' | 'planta';

export interface Articulacion {
	id: string;
	capa: CapaId;
	tipo: TipoArticulacion;
	punto: Punto;
}

export interface Hueso {
	id: string;
	capa: CapaId;
	puntos: Punto[];
}

export interface Pose {
	vista: Direccion;
	espejo: boolean;
	piezas: Pieza[];
	articulaciones: Articulacion[];
	huesos: Hueso[];
	/** Punto de giro de cada capa tal como se ve, para la herramienta de rotar. */
	pivotes: Partial<Record<CapaId, Punto>>;
}
