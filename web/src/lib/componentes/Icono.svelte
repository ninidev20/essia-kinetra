<script lang="ts" module>
	// Iconos propios, trazados a mano: sin paquetes de iconos.
	const TRAZOS = {
		imagen: 'M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 16M15.5 9.5a1 1 0 1 0 0-.01',
		basura: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
		copiar: 'M8 8h12v12H8zM16 8V4H4v12h4',
		subir: 'M12 19V5M6 11l6-6 6 6',
		bajar: 'M12 5v14M6 13l6 6 6-6',
		guardar: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
		cerrar: 'M6 6l12 12M18 6L6 18',
		nuevo: 'M6 3h8l4 4v14H6zM14 3v4h4M12 11v6M9 14h6',
		espejo: 'M12 3v18M9 7L4 12l5 5zM15 7l5 5-5 5z',
		llave: 'M12 3l7 9-7 9-7-9z',
		vinculo: 'M10 14l4-4M8.5 11.5L6 14a3 3 0 0 0 4 4l2.5-2.5M15.5 12.5L18 10a3 3 0 0 0-4-4l-2.5 2.5',
		seleccionar: 'M5 3l14 7-6.2 1.8L11 18z',
		hueso: 'M7.6 14.6l8.8-6.2M6 19a2.4 2.4 0 1 0 0-4.8A2.4 2.4 0 0 0 6 19zM18 9.8A2.4 2.4 0 1 0 18 5a2.4 2.4 0 0 0 0 4.8z',
		rotar: 'M20 12a8 8 0 1 1-2.34-5.66M20 4v4.5h-4.5',
		mano: 'M8 12.5V6a1.5 1.5 0 0 1 3 0v5M11 5.5a1.5 1.5 0 0 1 3 0V11M14 6.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.8a6 6 0 0 1-5-2.7L3.4 14.6A1.5 1.5 0 0 1 6 13l2 2.5',
		ojo: 'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
		'ojo-cerrado': 'M3 3l18 18M10.6 5.6A9.7 9.7 0 0 1 12 5.5c6.4 0 10 6.5 10 6.5a17 17 0 0 1-3 3.7M6.6 6.6A17 17 0 0 0 2 12s3.6 6.5 10 6.5a9.6 9.6 0 0 0 4.4-1M9.9 9.9a3 3 0 0 0 4.2 4.2',
		mas: 'M12 5v14M5 12h14',
		menos: 'M5 12h14',
		deshacer: 'M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3',
		rehacer: 'M15 14l5-5-5-5M20 9H9a5 5 0 0 0 0 10h3',
		exportar: 'M12 3v12M7.5 10.5L12 15l4.5-4.5M4 16.5V20h16v-3.5',
		abrir: 'M12 15V3M7.5 7.5L12 3l4.5 4.5M4 16.5V20h16v-3.5',
		nube: 'M7 18.5a4.5 4.5 0 0 1-.5-8.97A6 6 0 0 1 18 9.6a4.5 4.5 0 0 1-.6 8.9zM9.5 14l2 2 3.5-3.5',
		'lupa-mas': 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM20 20l-4.8-4.8M10.5 8v5M8 10.5h5',
		'lupa-menos': 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM20 20l-4.8-4.8M8 10.5h5',
		anterior: 'M6 5v14M19 5.5l-10 6.5 10 6.5z',
		siguiente: 'M18 5v14M5 5.5l10 6.5-10 6.5z',
		bucle: 'M17 2.5l3.5 3.5L17 9.5M3.5 11V9.5a3.5 3.5 0 0 1 3.5-3.5h13.5M7 21.5L3.5 18 7 14.5M20.5 13v1.5a3.5 3.5 0 0 1-3.5 3.5H3.5',
		chevron: 'M6 9l6 6 6-6',
		mira: 'M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 2v5M12 17v5M2 12h5M17 12h5',
		cubo: 'M12 2.5l8.5 4.8v9.4L12 21.5l-8.5-4.8V7.3zM3.5 7.3l8.5 4.9 8.5-4.9M12 12.2v9.3',
		cola: 'M3.5 18.5c5.5.5 8.5-2.5 10-6.5s4-7 7-6c-1 3.5-2.5 6-4.5 7.5',
		huella: 'M12 20.5c-3 0-5-1.6-5-3.6 0-2.4 2.6-4.9 5-4.9s5 2.5 5 4.9c0 2-2 3.6-5 3.6zM6 11a1.8 2.3 0 1 0 0-.01M18 11a1.8 2.3 0 1 0 0-.01M9.2 7.4a1.8 2.3 0 1 0 0-.01M14.8 7.4a1.8 2.3 0 1 0 0-.01'
	} as const;
	const LLENOS = {
		reproducir: 'M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z',
		pausa: 'M7 4.5h3.5v15H7zM13.5 4.5H17v15h-3.5z'
	} as const;
	export type NombreIcono = keyof typeof TRAZOS | keyof typeof LLENOS;
</script>

<script lang="ts">

	let { nombre, tam = 20 }: { nombre: NombreIcono; tam?: number } = $props();
	const lleno = $derived(nombre in LLENOS);
	const d = $derived(lleno ? LLENOS[nombre as keyof typeof LLENOS] : TRAZOS[nombre as keyof typeof TRAZOS]);
</script>

<svg
	width={tam}
	height={tam}
	viewBox="0 0 24 24"
	aria-hidden="true"
	fill={lleno ? 'currentColor' : 'none'}
	stroke={lleno ? 'none' : 'currentColor'}
	stroke-width="1.8"
	stroke-linecap="round"
	stroke-linejoin="round"><path {d} /></svg
>
