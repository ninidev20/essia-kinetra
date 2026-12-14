// SPDX-License-Identifier: AGPL-3.0-or-later
// Ediciones de un proyecto. Todas son puras: devuelven un proyecto nuevo y comparten
// lo que no cambia, así el historial de deshacer guarda instantáneas baratas.
import { ponerClave, quitarClave } from './claves';
import { matrizCapa, mundoHuesos } from './escena';
import { aplicar, aplicarVector, componer, descomponer, IDENTIDAD, invertir, multiplicar, trasladar } from '../kinetra/matriz';
import type { Animacion, Capa, Direccion, Hueso, Imagen, Interp, Matriz, Pistas, Propiedad, Proyecto, Punto } from './tipos';

let contador = 0;
/** Identificador corto y único dentro del proyecto. */
export function nuevoId(prefijo: string): string {
	contador = (contador + 1) % 1e6;
	const azar = Math.random().toString(36).slice(2, 8);
	return `${prefijo}-${Date.now().toString(36)}${contador.toString(36)}${azar}`;
}

export const DIRECCIONES_TODAS: Direccion[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function nuevaAnimacion(nombre: string, fps = 12, cuadros = 12): Animacion {
	return { id: nuevoId('anim'), nombre, fps, cuadros, bucle: true, direcciones: {}, espejo: {} };
}

export function nuevoProyecto(nombre = 'Proyecto sin título', ancho = 256, alto = 256): Proyecto {
	return {
		kinetra: 2,
		id: nuevoId('proy'),
		nombre,
		lienzo: { ancho, alto },
		imagenes: {},
		huesos: [],
		capas: [],
		animaciones: [nuevaAnimacion('Animación 1')]
	};
}

// --- Imágenes y capas ---

export function agregarImagen(p: Proyecto, img: Imagen): Proyecto {
	return { ...p, imagenes: { ...p.imagenes, [img.id]: img } };
}

export function capaNueva(p: Proyecto, nombre: string, imagen: Imagen | null): Capa {
	const ancho = imagen?.ancho ?? 64;
	const alto = imagen?.alto ?? 64;
	// Si la imagen no cabe, se reduce para que se vea entera al importarla.
	const ajuste = Math.min(1, (0.8 * p.lienzo.ancho) / ancho, (0.8 * p.lienzo.alto) / alto);
	return {
		id: nuevoId('capa'),
		nombre,
		imagen: imagen?.id ?? null,
		imagenes: {},
		hueso: null,
		visible: true,
		x: p.lienzo.ancho / 2,
		y: p.lienzo.alto / 2,
		rotacion: 0,
		escalaX: ajuste,
		escalaY: ajuste,
		sesgo: 0,
		pivoteX: ancho / 2,
		pivoteY: alto / 2,
		opacidad: 1,
		brillo: 1
	};
}

export function agregarCapa(p: Proyecto, capa: Capa): Proyecto {
	return { ...p, capas: [...p.capas, capa] };
}

const sinObjetivo = (anims: Animacion[], objetivo: string): Animacion[] =>
	anims.map((a) => ({
		...a,
		direcciones: Object.fromEntries(
			Object.entries(a.direcciones).map(([d, pistas]) => {
				const { [objetivo]: _, ...resto } = pistas ?? {};
				return [d, resto];
			})
		)
	}));

export function eliminarCapa(p: Proyecto, id: string): Proyecto {
	return { ...p, capas: p.capas.filter((c) => c.id !== id), animaciones: sinObjetivo(p.animaciones, `capa:${id}`) };
}

export function duplicarCapa(p: Proyecto, id: string): { proyecto: Proyecto; id: string } {
	const i = p.capas.findIndex((c) => c.id === id);
	if (i < 0) return { proyecto: p, id };
	const copia: Capa = { ...p.capas[i], imagenes: { ...p.capas[i].imagenes }, id: nuevoId('capa'), nombre: `${p.capas[i].nombre} (copia)` };
	const capas = [...p.capas];
	capas.splice(i + 1, 0, copia);
	const animaciones = p.animaciones.map((a) => ({
		...a,
		direcciones: Object.fromEntries(
			Object.entries(a.direcciones).map(([d, pistas]) => {
				const propias = pistas?.[`capa:${id}`];
				return [d, propias ? { ...pistas, [`capa:${copia.id}`]: structuredClone(propias) } : pistas];
			})
		)
	}));
	return { proyecto: { ...p, capas, animaciones }, id: copia.id };
}

/** Sube (+1) o baja (−1) una capa en el orden de dibujo. */
export function moverCapa(p: Proyecto, id: string, paso: 1 | -1): Proyecto {
	const i = p.capas.findIndex((c) => c.id === id);
	const j = i + paso;
	if (i < 0 || j < 0 || j >= p.capas.length) return p;
	const capas = [...p.capas];
	[capas[i], capas[j]] = [capas[j], capas[i]];
	return { ...p, capas };
}

export function editarCapa(p: Proyecto, id: string, cambios: Partial<Capa>): Proyecto {
	return { ...p, capas: p.capas.map((c) => (c.id === id ? { ...c, ...cambios } : c)) };
}

/** Matriz de reposo del espacio en el que vive una capa o hueso (su hueso padre, o el lienzo). */
export function espacioReposo(p: Proyecto, hueso: string | null): Matriz {
	if (!hueso) return IDENTIDAD;
	return mundoHuesos(p.huesos).get(hueso)?.matriz ?? IDENTIDAD;
}

/** Vincula una capa a un hueso (o la suelta) sin que se mueva en la pose de reposo. */
export function vincularCapa(p: Proyecto, id: string, hueso: string | null): Proyecto {
	const capa = p.capas.find((c) => c.id === id);
	if (!capa || capa.hueso === hueso) return p;
	if (hueso && !p.huesos.some((h) => h.id === hueso)) return p;
	const mundo = multiplicar(espacioReposo(p, capa.hueso), matrizCapa(capa));
	const local = componer(invertir(espacioReposo(p, hueso)), mundo, trasladar(capa.pivoteX, capa.pivoteY));
	const d = descomponer(local);
	return editarCapa(p, id, { hueso, ...d });
}

// --- Huesos ---

/** Crea un hueso entre dos puntos del lienzo, hijo de `padre` si se indica. */
export function crearHueso(p: Proyecto, padre: string | null, inicio: Punto, fin: Punto, nombre?: string): { proyecto: Proyecto; id: string } {
	const espacio = invertir(espacioReposo(p, padre));
	const [x, y] = aplicar(espacio, inicio);
	const v = aplicarVector(espacio, [fin[0] - inicio[0], fin[1] - inicio[1]]);
	const hueso: Hueso = {
		id: nuevoId('hueso'),
		nombre: nombre ?? `Hueso ${p.huesos.length + 1}`,
		padre,
		x,
		y,
		rotacion: (Math.atan2(v[1], v[0]) * 180) / Math.PI,
		largo: Math.max(1, Math.hypot(v[0], v[1])),
		escala: 1
	};
	return { proyecto: { ...p, huesos: [...p.huesos, hueso] }, id: hueso.id };
}

export function editarHueso(p: Proyecto, id: string, cambios: Partial<Hueso>): Proyecto {
	return { ...p, huesos: p.huesos.map((h) => (h.id === id ? { ...h, ...cambios } : h)) };
}

/** Nombre del hueso y de sus descendientes, para no crear ciclos al cambiar de padre. */
export function descendientes(p: Proyecto, id: string): Set<string> {
	const salida = new Set([id]);
	let crecio = true;
	while (crecio) {
		crecio = false;
		for (const h of p.huesos)
			if (h.padre && salida.has(h.padre) && !salida.has(h.id)) {
				salida.add(h.id);
				crecio = true;
			}
	}
	return salida;
}

/** Cambia el padre de un hueso sin moverlo en la pose de reposo. */
export function cambiarPadre(p: Proyecto, id: string, padre: string | null): Proyecto {
	const h = p.huesos.find((x) => x.id === id);
	if (!h || h.padre === padre || (padre && descendientes(p, id).has(padre))) return p;
	const mundo = mundoHuesos(p.huesos).get(id)!.matriz;
	const d = descomponer(multiplicar(invertir(espacioReposo(p, padre)), mundo));
	return editarHueso(p, id, { padre, x: d.x, y: d.y, rotacion: d.rotacion, escala: d.escalaX });
}

/** Borra un hueso; sus hijos y capas pasan a su padre sin moverse. */
export function eliminarHueso(p: Proyecto, id: string): Proyecto {
	const h = p.huesos.find((x) => x.id === id);
	if (!h) return p;
	let q = p;
	for (const hijo of p.huesos.filter((x) => x.padre === id)) q = cambiarPadre(q, hijo.id, h.padre);
	for (const capa of p.capas.filter((c) => c.hueso === id)) q = vincularCapa(q, capa.id, h.padre);
	return { ...q, huesos: q.huesos.filter((x) => x.id !== id), animaciones: sinObjetivo(q.animaciones, `hueso:${id}`) };
}

// --- Animaciones ---

export function agregarAnimacion(p: Proyecto, nombre: string): { proyecto: Proyecto; id: string } {
	const a = nuevaAnimacion(nombre);
	return { proyecto: { ...p, animaciones: [...p.animaciones, a] }, id: a.id };
}

export function duplicarAnimacion(p: Proyecto, id: string): { proyecto: Proyecto; id: string } {
	const a = p.animaciones.find((x) => x.id === id);
	if (!a) return { proyecto: p, id };
	const copia: Animacion = { ...structuredClone(a), id: nuevoId('anim'), nombre: `${a.nombre} (copia)` };
	return { proyecto: { ...p, animaciones: [...p.animaciones, copia] }, id: copia.id };
}

/** Borra una animación; siempre queda al menos una. */
export function eliminarAnimacion(p: Proyecto, id: string): Proyecto {
	const resto = p.animaciones.filter((a) => a.id !== id);
	return { ...p, animaciones: resto.length ? resto : [nuevaAnimacion('Animación 1')] };
}

export function editarAnimacion(p: Proyecto, id: string, cambios: Partial<Pick<Animacion, 'nombre' | 'fps' | 'cuadros' | 'bucle'>>): Proyecto {
	const limpio = { ...cambios };
	if (limpio.fps !== undefined) limpio.fps = Math.max(1, Math.min(60, Math.round(limpio.fps)));
	if (limpio.cuadros !== undefined) limpio.cuadros = Math.max(1, Math.min(240, Math.round(limpio.cuadros)));
	return { ...p, animaciones: p.animaciones.map((a) => (a.id === id ? { ...a, ...limpio } : a)) };
}

function conPistas(p: Proyecto, animId: string, dir: Direccion, cambiar: (pistas: Pistas) => Pistas): Proyecto {
	return {
		...p,
		animaciones: p.animaciones.map((a) =>
			a.id === animId ? { ...a, direcciones: { ...a.direcciones, [dir]: cambiar(a.direcciones[dir] ?? {}) } } : a
		)
	};
}

/** Pone claves en un cuadro para varias propiedades de un objetivo (`capa:id` o `hueso:id`). */
export function ponerClaves(
	p: Proyecto,
	animId: string,
	dir: Direccion,
	objetivo: string,
	cuadro: number,
	valores: Partial<Record<Propiedad, number>>,
	interp?: Interp
): Proyecto {
	return conPistas(p, animId, dir, (pistas) => {
		const props = { ...pistas[objetivo] };
		for (const [prop, valor] of Object.entries(valores) as [Propiedad, number][])
			if (Number.isFinite(valor)) props[prop] = ponerClave(props[prop], cuadro, valor, interp);
		return { ...pistas, [objetivo]: props };
	});
}

/** Quita las claves de un objetivo en un cuadro (todas sus propiedades). */
export function quitarClaves(p: Proyecto, animId: string, dir: Direccion, objetivo: string, cuadro: number): Proyecto {
	return conPistas(p, animId, dir, (pistas) => {
		const props: Pistas[string] = {};
		for (const [prop, claves] of Object.entries(pistas[objetivo] ?? {}) as [Propiedad, NonNullable<Pistas[string][Propiedad]>][]) {
			const quedan = quitarClave(claves, cuadro);
			if (quedan.length) props[prop] = quedan;
		}
		return { ...pistas, [objetivo]: props };
	});
}

/** Cambia la interpolación que sale de las claves de un objetivo en un cuadro. */
export function cambiarInterp(p: Proyecto, animId: string, dir: Direccion, objetivo: string, cuadro: number, interp: Interp): Proyecto {
	return conPistas(p, animId, dir, (pistas) => {
		const props: Pistas[string] = {};
		for (const [prop, claves] of Object.entries(pistas[objetivo] ?? {}) as [Propiedad, NonNullable<Pistas[string][Propiedad]>][])
			props[prop] = claves.map((c) => (c.cuadro === cuadro ? { ...c, interp } : c));
		return { ...pistas, [objetivo]: props };
	});
}

/** Cuadros con alguna clave para un objetivo en una dirección. */
export function cuadrosConClave(pistas: Pistas | undefined, objetivo: string): Set<number> {
	const salida = new Set<number>();
	for (const claves of Object.values(pistas?.[objetivo] ?? {})) for (const c of claves ?? []) salida.add(c.cuadro);
	return salida;
}

/** Copia las claves de una dirección a otra (que deja de reflejar). */
export function copiarDireccion(p: Proyecto, animId: string, de: Direccion, a: Direccion): Proyecto {
	if (de === a) return p;
	return {
		...p,
		animaciones: p.animaciones.map((x) => {
			if (x.id !== animId) return x;
			const { [a]: _, ...espejo } = x.espejo;
			return { ...x, espejo, direcciones: { ...x.direcciones, [a]: structuredClone(x.direcciones[de] ?? {}) } };
		})
	};
}

/** Hace que `dir` se dibuje reflejando `base`, o lo quita con `null`. */
export function reflejar(p: Proyecto, animId: string, dir: Direccion, base: Direccion | null): Proyecto {
	return {
		...p,
		animaciones: p.animaciones.map((x) => {
			if (x.id !== animId) return x;
			const { [dir]: _, ...espejo } = x.espejo;
			return { ...x, espejo: base && base !== dir && !x.espejo[base] ? { ...espejo, [dir]: base } : espejo };
		})
	};
}
