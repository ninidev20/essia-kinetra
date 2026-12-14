// SPDX-License-Identifier: AGPL-3.0-or-later
// Modelo de un proyecto de Kinetra. No sabe nada de ningún personaje en concreto:
// el usuario trae sus imágenes, arma su esqueleto y anima en ocho direcciones.
import type { Direccion, Matriz, Punto } from '../kinetra/tipos';

export type { Direccion, Matriz, Punto };

export type Interp = 'lineal' | 'suave' | 'constante';

export interface Clave {
	cuadro: number;
	valor: number;
	interp: Interp;
}

export type PropCapa = 'x' | 'y' | 'rotacion' | 'escalaX' | 'escalaY' | 'sesgo' | 'opacidad' | 'brillo' | 'orden';
export type PropHueso = 'x' | 'y' | 'rotacion' | 'escala';
export type Propiedad = PropCapa | PropHueso;

export type TipoImagen = 'image/png' | 'image/webp' | 'image/svg+xml';

export interface Imagen {
	id: string;
	nombre: string;
	tipo: TipoImagen;
	/** Data URL: el proyecto se guarda entero en un solo archivo, sin servidor. */
	datos: string;
	ancho: number;
	alto: number;
}

/**
 * Hueso en el espacio de su padre (o del lienzo si es raíz): nace en (x, y),
 * apunta a `rotacion` grados (horario, y hacia abajo) y mide `largo`.
 */
export interface Hueso {
	id: string;
	nombre: string;
	padre: string | null;
	x: number;
	y: number;
	rotacion: number;
	largo: number;
	escala: number;
}

/**
 * Capa: una imagen colocada en el espacio de su hueso (o del lienzo).
 * El pivote está en píxeles de la imagen; x e y dicen dónde cae ese pivote.
 */
export interface Capa {
	id: string;
	nombre: string;
	imagen: string | null;
	/** Imagen distinta en alguna dirección (por ejemplo, la cabeza vista de frente). */
	imagenes: Partial<Record<Direccion, string>>;
	hueso: string | null;
	visible: boolean;
	x: number;
	y: number;
	rotacion: number;
	escalaX: number;
	escalaY: number;
	sesgo: number;
	pivoteX: number;
	pivoteY: number;
	opacidad: number;
	brillo: number;
}

/** Claves de una dirección: objetivo (`capa:id` o `hueso:id`) → propiedad → claves ordenadas. */
export type Pistas = Record<string, Partial<Record<Propiedad, Clave[]>>>;

export interface Animacion {
	id: string;
	nombre: string;
	fps: number;
	cuadros: number;
	bucle: boolean;
	direcciones: Partial<Record<Direccion, Pistas>>;
	/** Direcciones que se dibujan reflejando otra (por ejemplo W refleja E). */
	espejo: Partial<Record<Direccion, Direccion>>;
}

export interface Proyecto {
	kinetra: 2;
	id: string;
	nombre: string;
	lienzo: { ancho: number; alto: number };
	imagenes: Record<string, Imagen>;
	huesos: Hueso[];
	/** De abajo arriba: la última se dibuja encima. */
	capas: Capa[];
	animaciones: Animacion[];
}

export type Objetivo = { tipo: 'capa'; id: string } | { tipo: 'hueso'; id: string };
