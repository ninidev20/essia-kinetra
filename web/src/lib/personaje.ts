// SPDX-License-Identifier: AGPL-3.0-or-later
// El zorro de ejemplo sale de la misma carpeta que usa el prototipo Python, así el arte,
// el rig y los movimientos no se duplican. Solo se usa al abrir el ejemplo: el editor no
// depende de él.
import rig from '../../../recursos/zorro/rig.json';
import movimientos from '../../../movimientos.json';
import { imagenDesdeUrl } from './archivos';
import { hornearEjemplo } from './motor/ejemplo';
import type { Movimientos, Rig } from './kinetra/tipos';
import type { Imagen, Proyecto } from './motor/tipos';

const archivos = import.meta.glob('../../../recursos/zorro/*.png', {
	eager: true,
	query: '?url',
	import: 'default'
}) as Record<string, string>;

export async function abrirEjemplo(): Promise<Proyecto> {
	const imagenes: Record<string, Imagen> = {};
	await Promise.all(
		Object.entries(archivos).map(async ([ruta, url]) => {
			const textura = ruta.split('/').pop()!.replace(/\.png$/, '');
			imagenes[textura] = await imagenDesdeUrl(url, textura, `img-${textura}`);
		})
	);
	return hornearEjemplo(rig as unknown as Rig, movimientos as unknown as Movimientos, imagenes);
}
