/// <reference types="vitest/config" />
import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-static';
import { defineConfig } from 'vite';

// Kinetra se sirve en dos lugares con el mismo Worker: en la raíz de kinetra.essia.ninidev20.dev y
// bajo /kinetra en ninidev20.dev. `herramientas/construir.ts` construye dos veces: sin base en build/
// y con KINETRA_BASE=/kinetra en build/kinetra/.
const base = (process.env.KINETRA_BASE ?? '') as '' | `/${string}`;
if (base !== '' && base !== '/kinetra') throw new Error(`KINETRA_BASE inválida: ${base}`);
const salida = process.env.KINETRA_SALIDA ?? 'build';

export default defineConfig({
	plugins: [
		sveltekit({
			// Todo se prerenderiza a HTML estático en build/: no hay servidor ni cuentas.
			adapter: adapter({ pages: salida, assets: salida, strict: true }),
			paths: { base, relative: false }
		})
	],
	server: {
		// El arte y los movimientos viven en la raíz del repo (../recursos, ../movimientos.json),
		// compartidos con el prototipo Python, así que el servidor de desarrollo debe poder leerlos.
		fs: { allow: ['..'] }
	},
	test: {
		include: ['src/**/*.test.ts']
	}
});
