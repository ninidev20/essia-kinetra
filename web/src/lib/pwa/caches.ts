// SPDX-License-Identifier: AGPL-3.0-or-later
// Nombres de las cachés del service worker. Kinetra vive en la raíz de kinetra.essia.ninidev20.dev
// y bajo /kinetra en ninidev20.dev, donde hay otras apps del mismo origen (Myria, Eidos):
// cada copia solo crea y borra cachés con su propio prefijo, nunca las de nadie más.

/** «kinetra-» en la raíz (el de siempre) y «kinetra@/kinetra/-» bajo /kinetra. */
export function prefijoDeCache(alcance: string): string {
	return alcance === '/' ? 'kinetra-' : `kinetra@${alcance}-`;
}

/** Cachés de versiones anteriores de esta misma copia, que se pueden borrar. */
export function cachesViejas(nombres: readonly string[], actual: string, prefijo: string): string[] {
	return nombres.filter((n) => n !== actual && n.startsWith(prefijo));
}
