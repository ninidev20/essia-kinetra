/// <reference types="vitest/config" />
import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-static';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			// Todo se prerenderiza a HTML estático en build/: no hay servidor ni cuentas.
			adapter: adapter({ pages: 'build', assets: 'build', strict: true })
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
