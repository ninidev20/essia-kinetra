// Construye Kinetra dos veces en una sola carpeta `build/`, que publica el mismo Worker:
//   build/           raíz, para kinetra.essia.ninidev20.dev
//   build/kinetra/   con base /kinetra, para ninidev20.dev/kinetra (ruta del Worker en esa zona)
// Primero la raíz: el adaptador vacía su carpeta de salida, y la segunda vive dentro.
// Mismo molde que Myria (ninidev20/myria, docs/adr/0015-myria-bajo-ninidev20.md).
import { spawnSync } from 'node:child_process';

export const SITIOS = [
	{ base: '', salida: 'build' },
	{ base: '/kinetra', salida: 'build/kinetra' }
] as const;

if (import.meta.main) {
	for (const { base, salida } of SITIOS) {
		console.log(`\n▸ Kinetra con base «${base || '/'}» en ${salida}/`);
		const r = spawnSync('bunx', ['vite', 'build'], {
			stdio: 'inherit',
			env: { ...process.env, KINETRA_BASE: base, KINETRA_SALIDA: salida }
		});
		if (r.status !== 0) process.exit(r.status ?? 1);
	}
}
