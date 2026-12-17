// Configuración de Cloudflare para el CLI cf. Solo sirve los archivos estáticos de `build/`:
// no hay código de servidor ni se guarda nada de quien edita (todo queda en su navegador).
// Workers Builds: directorio raíz `web`, comando de build `bun run build` (construye las dos copias), comando de deploy `bunx cf deploy build`.
// El repo completo se clona, así que el build puede leer ../recursos y ../movimientos.json.
export default {
	worker: {
		name: 'essia-kinetra',
		compatibilityDate: '2026-12-01',
		// Kinetra es parte de ESSIA (decisión de Ricardo, 2026-12-14), con el mismo esquema que Eidos.
		domains: ['kinetra.essia.ninidev20.dev'],
		// ninidev20.dev/kinetra (pedido de Ricardo, 2026-12-17): estas rutas le ganan al dominio propio
		// del Worker de ninidev20.dev solo en /kinetra y sirven la copia construida con base /kinetra.
		triggers: [
			{ type: 'fetch', pattern: 'ninidev20.dev/kinetra', zone: 'ninidev20.dev' },
			{ type: 'fetch', pattern: 'ninidev20.dev/kinetra/*', zone: 'ninidev20.dev' }
		],
		assets: {
			notFoundHandling: '404-page'
		}
	}
};
