import { describe, expect, it } from 'vitest';
import { cachesViejas, prefijoDeCache } from './caches';

describe('cachés del service worker', () => {
	it('la raíz conserva su prefijo de siempre y /kinetra usa uno propio', () => {
		expect(prefijoDeCache('/')).toBe('kinetra-');
		expect(prefijoDeCache('/kinetra/')).toBe('kinetra@/kinetra/-');
	});

	it('solo borra versiones viejas de su propia copia', () => {
		const nombres = ['kinetra@/kinetra/-1', 'kinetra@/kinetra/-2', 'myria@/myria/-9', 'eidos-ruta-eidos-3', 'kinetra-1'];
		expect(cachesViejas(nombres, 'kinetra@/kinetra/-2', prefijoDeCache('/kinetra/'))).toEqual(['kinetra@/kinetra/-1']);
		expect(cachesViejas(nombres, 'kinetra-2', prefijoDeCache('/'))).toEqual(['kinetra-1']);
	});
});
