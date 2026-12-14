// SPDX-License-Identifier: AGPL-3.0-or-later
// Evalúa un proyecto en una animación, dirección y cuadro: la misma escena alimenta
// el lienzo SVG del editor, las miniaturas y el exportador en canvas.
import { muestrear } from './claves';
import { aplicar, componer, escalar, girar, IDENTIDAD, multiplicar, sesgar, trasladar } from '../kinetra/matriz';
import type { Animacion, Capa, Direccion, Hueso, Imagen, Matriz, Pistas, Propiedad, Proyecto, Punto } from './tipos';

export interface CapaDibujada {
	capa: Capa;
	imagen: Imagen | null;
	matriz: Matriz;
	opacidad: number;
	brillo: number;
	/** Pivote de la capa en el lienzo, para rotarla desde la interfaz. */
	pivote: Punto;
	/** Matriz del espacio padre (hueso o lienzo) al lienzo. */
	padre: Matriz;
}

export interface HuesoDibujado {
	hueso: Hueso;
	inicio: Punto;
	fin: Punto;
	matriz: Matriz;
	padre: Matriz;
}

export interface Escena {
	capas: CapaDibujada[];
	huesos: HuesoDibujado[];
	/** La dirección cuyas claves se usaron (la base si esta se refleja). */
	fuente: Direccion;
	espejo: boolean;
}

/** Dirección de la que salen las claves: la propia o la que refleja. */
export function fuenteDe(anim: Animacion | null, dir: Direccion): { fuente: Direccion; espejo: boolean } {
	const base = anim?.espejo[dir];
	return base && base !== dir ? { fuente: base, espejo: true } : { fuente: dir, espejo: false };
}

export function matrizHueso(h: Pick<Hueso, 'x' | 'y' | 'rotacion' | 'escala'>): Matriz {
	return componer(trasladar(h.x, h.y), girar(h.rotacion), escalar(h.escala));
}

export function matrizCapa(c: Pick<Capa, 'x' | 'y' | 'rotacion' | 'sesgo' | 'escalaX' | 'escalaY' | 'pivoteX' | 'pivoteY'>): Matriz {
	return componer(
		trasladar(c.x, c.y),
		girar(c.rotacion),
		sesgar(c.sesgo),
		escalar(c.escalaX, c.escalaY),
		trasladar(-c.pivoteX, -c.pivoteY)
	);
}

/** Valores animados de un objetivo: lo que hay en reposo, pisado por sus claves. */
function animado<T extends object>(base: T, pistas: Pistas | undefined, objetivo: string, cuadro: number): T {
	const props = pistas?.[objetivo];
	if (!props) return base;
	const salida = { ...base } as Record<string, unknown>;
	for (const [prop, claves] of Object.entries(props)) {
		const reposo = (base as Record<string, unknown>)[prop];
		salida[prop] = muestrear(claves, cuadro, typeof reposo === 'number' ? reposo : 0);
	}
	return salida as T;
}

export function huesoAnimado(h: Hueso, pistas: Pistas | undefined, cuadro: number): Hueso {
	return animado(h, pistas, `hueso:${h.id}`, cuadro);
}

export function capaAnimada(c: Capa, pistas: Pistas | undefined, cuadro: number): Capa & { orden: number } {
	return animado({ ...c, orden: Number.NaN }, pistas, `capa:${c.id}`, cuadro);
}

/** Matrices de los huesos en el lienzo, padres antes que hijos. */
export function mundoHuesos(huesos: Hueso[]): Map<string, { matriz: Matriz; padre: Matriz }> {
	const porId = new Map(huesos.map((h) => [h.id, h]));
	const hecho = new Map<string, { matriz: Matriz; padre: Matriz }>();
	const visitar = (h: Hueso, pila: Set<string>): Matriz => {
		const ya = hecho.get(h.id);
		if (ya) return ya.matriz;
		const padreH = h.padre ? porId.get(h.padre) : undefined;
		// Un ciclo (archivo dañado) se rompe tratando el hueso como raíz.
		const padre = padreH && !pila.has(padreH.id) ? visitar(padreH, new Set(pila).add(h.id)) : IDENTIDAD;
		const matriz = multiplicar(padre, matrizHueso(h));
		hecho.set(h.id, { matriz, padre });
		return matriz;
	};
	for (const h of huesos) visitar(h, new Set([h.id]));
	return hecho;
}

export function evaluar(p: Proyecto, anim: Animacion | null, dir: Direccion, cuadro: number): Escena {
	const { fuente, espejo } = fuenteDe(anim, dir);
	const pistas = anim?.direcciones[fuente];
	const reflejo: Matriz = espejo ? [-1, 0, 0, 1, p.lienzo.ancho, 0] : IDENTIDAD;

	const huesosAnimados = p.huesos.map((h) => huesoAnimado(h, pistas, cuadro));
	const mundo = mundoHuesos(huesosAnimados);
	const huesos: HuesoDibujado[] = huesosAnimados.map((hueso) => {
		const { matriz, padre } = mundo.get(hueso.id)!;
		const m = multiplicar(reflejo, matriz);
		return { hueso, matriz: m, padre: multiplicar(reflejo, padre), inicio: aplicar(m, [0, 0]), fin: aplicar(m, [hueso.largo, 0]) };
	});

	const capas = p.capas
		.map((c, indice) => {
			const capa = capaAnimada(c, pistas, cuadro);
			const base = capa.hueso && mundo.has(capa.hueso) ? mundo.get(capa.hueso)!.matriz : IDENTIDAD;
			const padre = multiplicar(reflejo, base);
			const idImagen = capa.imagenes[fuente] ?? capa.imagen;
			return {
				orden: Number.isNaN(capa.orden) ? indice : capa.orden,
				indice,
				dibujo: {
					capa,
					imagen: idImagen ? (p.imagenes[idImagen] ?? null) : null,
					matriz: multiplicar(padre, matrizCapa(capa)),
					opacidad: Math.max(0, Math.min(1, capa.opacidad)),
					brillo: capa.brillo,
					pivote: aplicar(padre, [capa.x, capa.y]),
					padre
				} satisfies CapaDibujada
			};
		})
		.sort((a, b) => a.orden - b.orden || a.indice - b.indice)
		.map((c) => c.dibujo);

	return { capas, huesos, fuente, espejo };
}

/** Valor animado de una propiedad, para mostrarlo en el panel. */
export function valorEn(p: Proyecto, anim: Animacion | null, dir: Direccion, cuadro: number, objetivo: string, prop: Propiedad): number {
	const { fuente } = fuenteDe(anim, dir);
	const [tipo, id] = objetivo.split(':');
	const base = (tipo === 'capa' ? p.capas : p.huesos).find((o) => o.id === id) as unknown as Record<string, number> | undefined;
	return muestrear(anim?.direcciones[fuente]?.[objetivo]?.[prop], cuadro, base?.[prop] ?? 0);
}
