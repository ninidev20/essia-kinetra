// Configuración de Cloudflare para el CLI cf. Solo sirve los archivos estáticos de `build/`:
// no hay código de servidor ni se guarda nada de quien edita (todo queda en su navegador).
// Workers Builds: directorio raíz `web`, comando de build `bun run build`, comando de deploy `bunx cf deploy build`.
// El repo completo se clona, así que el build puede leer ../recursos y ../movimientos.json.
export default {
	worker: {
		name: 'essia-kinetra',
		compatibilityDate: '2026-12-01',
		// Kinetra es parte de ESSIA (decisión de Ricardo, 2026-12-14), con el mismo esquema que Eidos.
		domains: ['kinetra.essia.ninidev20.dev'],
		assets: {
			notFoundHandling: '404-page'
		}
	}
};
