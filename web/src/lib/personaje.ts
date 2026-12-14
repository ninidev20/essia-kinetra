// SPDX-License-Identifier: AGPL-3.0-or-later
// El personaje de ejemplo sale de la misma carpeta que usa el prototipo Python,
// así el arte, el rig y los movimientos no se duplican.
import rig from '../../../recursos/zorro/rig.json';
import movimientos from '../../../movimientos.json';
import type { CapaId, Movimientos, Rig } from './kinetra/tipos';

const archivos = import.meta.glob('../../../recursos/zorro/*.png', {
	eager: true,
	query: '?url',
	import: 'default'
}) as Record<string, string>;

/** Nombre de textura (sin extensión) → URL servida por Vite. */
export const TEXTURAS: Record<string, string> = Object.fromEntries(
	Object.entries(archivos).map(([ruta, url]) => [ruta.split('/').pop()!.replace(/\.png$/, ''), url])
);

export const RIG = rig as unknown as Rig;
export const MOVIMIENTOS = movimientos as unknown as Movimientos;
export const NOMBRE = 'Zorro';
export const CLAVE = 'zorro';

export interface Capa {
	id: CapaId;
	nombre: string;
	/** Textura de muestra para la miniatura; las de vista llevan la dirección delante. */
	miniatura: string;
}

export const CAPAS: Capa[] = [
	{ id: 'cabeza', nombre: 'Cabeza', miniatura: 'E-cabeza' },
	{ id: 'cuerpo', nombre: 'Cuerpo', miniatura: 'E-tronco' },
	{ id: 'cola', nombre: 'Cola', miniatura: 'E-cola' },
	{ id: 'pata-delantera', nombre: 'Pata delantera', miniatura: 'mano-perfil' },
	{ id: 'pata-trasera', nombre: 'Pata trasera', miniatura: 'pie-perfil' }
];
