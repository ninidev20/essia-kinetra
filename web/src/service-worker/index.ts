// Service worker de Kinetra: guarda la app completa (HTML, JS, CSS, íconos y el arte del
// ejemplo del zorro) para que se pueda instalar y abrir sin internet. Los proyectos no pasan
// por aquí: viven en IndexedDB y en los archivos .kinetra de quien edita.
import { self as sw } from '$app/service-worker';
import { immutable, assets, prerendered } from '$app/manifest';
import { version } from '$app/env';
import { cachesViejas, prefijoDeCache } from '../lib/pwa/caches';

// Su alcance es la carpeta donde vive: «/» en kinetra.essia.ninidev20.dev y «/kinetra/» en
// ninidev20.dev, donde conviven otras apps del mismo origen: solo toca cachés con su prefijo.
const PREFIJO = prefijoDeCache(new URL(sw.registration.scope).pathname);
const CACHE = `${PREFIJO}${version}`;
// Las rutas del manifiesto son relativas a la base de la app ('' es la página de inicio):
// se convierten en rutas absolutas desde donde vive este service worker.
const BASE = new URL('./', sw.location.href);
const APP = [...immutable, ...assets, ...prerendered].map(({ path }) => new URL(path, BASE).pathname);
const INICIO = new URL('./', BASE).pathname;
const EN_CACHE = new Set(APP);

sw.addEventListener('install', (evento) => {
	evento.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(APP))
			.then(() => sw.skipWaiting())
	);
});

sw.addEventListener('activate', (evento) => {
	evento.waitUntil(
		caches
			.keys()
			.then((claves) => Promise.all(cachesViejas(claves, CACHE, PREFIJO).map((c) => caches.delete(c))))
			.then(() => sw.clients.claim())
	);
});

sw.addEventListener('fetch', (evento) => {
	const peticion = evento.request;
	if (peticion.method !== 'GET') return;
	const url = new URL(peticion.url);
	if (url.origin !== sw.location.origin) return;

	evento.respondWith(responder(peticion, url));
});

async function responder(peticion: Request, url: URL): Promise<Response> {
	const cache = await caches.open(CACHE);

	// Los archivos de esta versión no cambian: se sirven de la caché sin esperar a la red.
	if (EN_CACHE.has(url.pathname)) {
		const guardada = await cache.match(url.pathname);
		if (guardada) return guardada;
	}

	// Lo demás va primero a la red; sin conexión, se usa lo guardado. Una navegación sin
	// conexión a una ruta desconocida abre el editor, que es la única página.
	try {
		const respuesta = await fetch(peticion);
		if (respuesta.ok && respuesta.type === 'basic') cache.put(peticion, respuesta.clone());
		return respuesta;
	} catch (error) {
		const guardada = await cache.match(peticion);
		if (guardada) return guardada;
		if (peticion.mode === 'navigate') {
			const inicio = await cache.match(INICIO);
			if (inicio) return inicio;
		}
		throw error;
	}
}
