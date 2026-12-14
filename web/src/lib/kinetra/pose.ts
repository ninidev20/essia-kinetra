// SPDX-License-Identifier: AGPL-3.0-or-later
// Port al navegador de Figura.bestia() en animacion.py. Trabaja en píxeles del arte
// (lienzo de 384 × 384) y devuelve una matriz SVG por pieza, en vez de rasterizar.
// Diferencia consciente: aquí cada pata es un hueso rígido que se estira entre la raíz
// y la planta; el deformado por tramos del prototipo queda para más adelante.
import { DIRECCIONES, resolverVista } from './direcciones';
import { aplicar, componer, escalar, girar, IDENTIDAD, trasladar } from './matriz';
import type {
	Ajustes,
	Articulacion,
	CapaId,
	Direccion,
	Estado,
	Hueso,
	Matriz,
	Movimientos,
	Pieza,
	Pose,
	Punto,
	Rig,
	Transformacion
} from './tipos';

export const CUADROS = 8;
export const COLORES_PATA = ['#fba347', '#d4fd78', '#48e1f5', '#ff7aaf'];

const polar = (i: number) => Math.sin((i * Math.PI) / 4);
const mod = (n: number, m: number) => ((n % m) + m) % m;
const red6 = (n: number) => Math.round(n * 1e6) / 1e6 || 0;
const suma = (a: Punto, b: Punto): Punto => [a[0] + b[0], a[1] + b[1]];
const mezcla = (a: Punto, b: Punto, t: number): Punto => [a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t];
const media = (ps: Punto[]): Punto => [
	ps.reduce((s, p) => s + p[0], 0) / ps.length,
	ps.reduce((s, p) => s + p[1], 0) / ps.length
];

export const vacio = (): Ajustes => ({ capas: {}, articulaciones: {} });

export function fpsDe(movimientos: Movimientos, estado: Estado): number {
	return Math.round(1000 / movimientos[estado].ms);
}

/** Capa a la que pertenece la pata j (0 y 2 delanteras, 1 y 3 traseras). */
export const capaDePata = (j: number): CapaId => (j % 2 === 0 ? 'pata-delantera' : 'pata-trasera');

/** Punto de giro de cada capa en la vista base, sin animar ni ajustar. */
export function pivoteBase(rig: Rig, vista: Direccion, capa: CapaId): Punto | null {
	const a = rig.vistas[vista];
	if (!a) return null;
	const raices = (js: number[]) => media(js.map((j) => [a.patitas[j][0], a.patitas[j][1]] as Punto));
	switch (capa) {
		case 'cabeza':
			return a.cuello;
		case 'cola':
			return a.cola;
		case 'cuerpo':
			return raices([0, 1, 2, 3]);
		case 'pata-delantera':
			return raices([0, 2]);
		case 'pata-trasera':
			return raices([1, 3]);
	}
}

function matrizAjuste(t: Transformacion | undefined, pivote: Punto): Matriz {
	if (!t) return IDENTIDAD;
	return componer(
		trasladar(pivote[0] + t.x, pivote[1] + t.y),
		girar(t.rotacion),
		escalar(t.escalaX, t.escalaY),
		trasladar(-pivote[0], -pivote[1])
	);
}

/** Pieza rígida: el punto `ancla` de la textura cae en `centro`, girada y escalada. */
function pieza(ancla: Punto, centro: Punto, angulo = 0, sx = 1, sy = 1): Matriz {
	return componer(trasladar(centro[0], centro[1]), girar(angulo), escalar(sx, sy), trasladar(-ancla[0], -ancla[1]));
}

/** Estira la textura de la pata para que su primer control caiga en `raiz` y el último en `planta`. */
function hueso(src: Punto[], raiz: Punto, planta: Punto, ancho: number): Matriz {
	const a: Punto = [src[3][0] - src[0][0], src[3][1] - src[0][1]];
	const b: Punto = [planta[0] - raiz[0], planta[1] - raiz[1]];
	const la = Math.hypot(...a) || 1;
	const lb = Math.hypot(...b);
	const ta = (Math.atan2(a[1], a[0]) * 180) / Math.PI;
	const tb = (Math.atan2(b[1], b[0]) * 180) / Math.PI;
	return componer(trasladar(raiz[0], raiz[1]), girar(tb), escalar(lb / la, ancho), girar(-ta), trasladar(-src[0][0], -src[0][1]));
}

export function calcularPose(
	rig: Rig,
	movimientos: Movimientos,
	estado: Estado,
	direccion: Direccion,
	i: number,
	ajustes: Ajustes = vacio()
): Pose {
	const { vista, espejo } = resolverVista(direccion, rig);
	const a = rig.vistas[vista];
	if (!a) throw new Error(`El rig no tiene la vista ${vista}`);
	const g = movimientos[estado].cuadrupedo;
	const quieto = estado === 'quieto';
	const correr = estado === 'correr';
	const zancada = rig.zancada ?? 1;
	const theta = (DIRECCIONES.indexOf(vista) * Math.PI) / 4;
	const dx = red6(Math.sin(theta));
	const dy = red6(-Math.cos(theta));
	const avance: Punto = [dx, dy * rig.proyeccion];
	const frente = Math.abs(dx) < 0.001;
	const dato = (clave: 'x' | 'z' | 'giro' | 'cuerpo', f: number, porDefecto = 0) =>
		quieto ? porDefecto : (g[clave]?.[mod(f, CUADROS)] ?? porDefecto);

	const ajusteCapa = (capa: CapaId) => {
		const pivote = pivoteBase(rig, vista, capa) ?? [0, 0];
		return matrizAjuste(ajustes.capas[`${vista}:${capa}`], pivote);
	};
	const ajusteArt = (id: string): Punto => ajustes.articulaciones[`${vista}:${id}`] ?? [0, 0];
	const reflejo: Matriz = espejo ? [-1, 0, 0, 1, 2 * a.origen[0], 0] : IDENTIDAD;
	const ver = (m: Matriz, p: Punto) => aplicar(reflejo, aplicar(m, p));

	// Pulso del tronco y transferencia de peso.
	const hombro = dato('cuerpo', i, 2.2 * polar(i));
	const cadera = !correr ? dato('cuerpo', i + 2, 1.35 * polar(i - 1)) : hombro * 0.9;
	const vaiven = dy * polar(i - 1) * (quieto ? 1.1 : 3);
	const delta: Punto = [vaiven, (cadera + hombro) / 2];

	const piezas: Pieza[] = [];
	const articulaciones: Articulacion[] = [];
	const huesos: Hueso[] = [];
	const pivotes: Partial<Record<CapaId, Punto>> = {};

	type Pata = { j: number; lejana: boolean; py: number; pieza: Pieza; cadena: Punto[] };
	const patas: Pata[] = [];
	const raicesAnimadas: Punto[] = [];

	a.patitas.forEach(([rx, ry, px, py, sc], j) => {
		const delantera = j % 2 === 0;
		const lejana = !frente ? (j >= 2) === dx > 0 : delantera !== dy > 0;
		const f = mod(i + (quieto ? 0 : (g.fases?.[j] ?? 0)) + 4 * (espejo ? 1 : 0), CUADROS);
		const base = (delantera ? 'mano' : 'pie') + (frente ? '-frente' : '-perfil');
		const textura = a.piezas?.patas?.[j] ?? base;
		const src = rig.articulaciones[textura];
		const x = dato('x', f) * g.paso * zancada;
		const z = dato('z', f);
		const suelo = suma([px + x * avance[0], py + x * avance[1] - z], ajusteArt(`pata${j}.planta`));
		const planta: Punto = [suelo[0], suelo[1] - rig.centro_pata * sc];
		const ddx = dato('x', f) * g.paso * dx * zancada;
		const arriba = delantera ? hombro : cadera;
		const raiz = suma([rx + vaiven + ddx * 0.16, ry + arriba], ajusteArt(`pata${j}.raiz`));
		if (!delantera && correr) raiz[0] += dx * Math.min(7, z * 0.21);
		raiz[1] = Math.min(raiz[1], planta[1] - (delantera ? 45 : 49) * sc);
		const alza = z * (correr ? 0.69 : 0.85);
		const codo = mezcla(raiz, planta, 0.37);
		const muneca = mezcla(raiz, planta, 0.69);
		codo[0] += dx * ((delantera ? -5 : 7) + alza * (delantera ? 0.33 : 0.4));
		muneca[0] += dx * ((delantera ? -7 : -12) + alza * (delantera ? 0.48 : -0.09));
		if (!delantera && correr) {
			codo[0] -= dx * alza * 0.28;
			muneca[0] += dx * alza * 0.22;
		}
		if (frente) {
			const lateral = rx > a.origen[0] ? 1 : -1;
			codo[0] += lateral * alza * 0.18;
			muneca[0] += lateral * alza * 0.16;
		}
		const capa = capaDePata(j);
		const m = ajusteCapa(capa);
		const ancho = sc * (frente && !delantera ? 0.85 : 1);
		const cadena = [raiz, codo, muneca, planta].map((p) => ver(m, p));
		raicesAnimadas[j] = aplicar(m, raiz);
		patas.push({
			j,
			lejana,
			py,
			cadena,
			pieza: {
				id: `pata${j}`,
				capa,
				textura,
				matriz: componer(reflejo, m, hueso(src, raiz, planta, ancho)),
				tono: lejana ? 0.71 : 1
			}
		});
		const tipos = ['raiz', 'codo', 'muneca', 'planta'] as const;
		cadena.forEach((punto, k) => articulaciones.push({ id: `pata${j}.${tipos[k]}`, capa, tipo: tipos[k], punto }));
		huesos.push({ id: `pata${j}`, capa, puntos: cadena });
	});

	const dibujarPatas = (lejanas: boolean) =>
		patas
			.filter((p) => p.lejana === lejanas)
			.sort((p, q) => p.py - q.py)
			.forEach((p) => piezas.push(p.pieza));

	let puntoCola: Punto | null = null;
	const cola = () => {
		const c = a.cola;
		if (!c) return;
		const amp = frente ? (quieto ? 6 : correr ? 13 : 9) : quieto ? 4 : correr ? 9 : 5;
		const giro = a.giro + amp * polar(i - 1) + (frente ? 5 : 0);
		const m = ajusteCapa('cola');
		const centro = suma(c, [vaiven, cadera]);
		piezas.push({
			id: 'cola',
			capa: 'cola',
			textura: `${vista}-cola`,
			matriz: componer(reflejo, m, pieza(c, centro, giro, 1, frente ? 0.84 : 1)),
			tono: 1
		});
		puntoCola = ver(m, centro);
	};

	if (dy > 0) cola();
	dibujarPatas(true);
	const mCuerpo = ajusteCapa('cuerpo');
	piezas.push({
		id: 'cuerpo',
		capa: 'cuerpo',
		textura: `${vista}-tronco`,
		matriz: componer(reflejo, mCuerpo, pieza(a.origen, suma(a.origen, delta))),
		tono: 1
	});
	dibujarPatas(false);
	if (dy <= 0) cola();

	const inclinacion = dx * (correr ? 1.8 * polar(i * 2 - 1) + 2 : 0.85 * polar(i + 1));
	const mCabeza = ajusteCapa('cabeza');
	const centroCabeza = suma(a.cuello, [vaiven + (correr ? 4 * dx : 0), hombro]);
	piezas.push({
		id: 'cabeza',
		capa: 'cabeza',
		textura: `${vista}-cabeza`,
		matriz: componer(reflejo, mCabeza, pieza(a.cuello, centroCabeza, inclinacion)),
		tono: 1
	});

	// Articulaciones de capa y columna: cola → cadera → hombro → cuello.
	const puntoCabeza = ver(mCabeza, centroCabeza);
	const pivoteCuerpo = pivoteBase(rig, vista, 'cuerpo')!;
	const puntoCuerpo = ver(mCuerpo, suma(pivoteCuerpo, delta));
	const caderaVista = ver(mCuerpo, media([raicesAnimadas[1], raicesAnimadas[3]]));
	const hombroVista = ver(mCuerpo, media([raicesAnimadas[0], raicesAnimadas[2]]));
	const columna = [puntoCola, caderaVista, hombroVista, puntoCabeza].filter((p): p is Punto => p !== null);
	huesos.unshift({ id: 'columna', capa: 'cuerpo', puntos: columna });
	articulaciones.unshift({ id: 'cabeza', capa: 'cabeza', tipo: 'capa', punto: puntoCabeza });
	articulaciones.unshift({ id: 'cuerpo', capa: 'cuerpo', tipo: 'capa', punto: puntoCuerpo });
	if (puntoCola) articulaciones.unshift({ id: 'cola', capa: 'cola', tipo: 'capa', punto: puntoCola });

	pivotes.cabeza = puntoCabeza;
	pivotes.cuerpo = puntoCuerpo;
	if (puntoCola) pivotes.cola = puntoCola;
	pivotes['pata-delantera'] = media([patas[0].cadena[0], patas[2].cadena[0]]);
	pivotes['pata-trasera'] = media([patas[1].cadena[0], patas[3].cadena[0]]);

	return { vista, espejo, piezas, articulaciones, huesos, pivotes };
}
