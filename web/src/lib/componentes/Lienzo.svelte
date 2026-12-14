<script lang="ts">
	import Figura from './Figura.svelte';
	import Icono, { type NombreIcono } from './Icono.svelte';
	import type { Editor, Herramienta } from '#lib/editor.svelte.ts';
	import { aplicar, invertir } from '#lib/kinetra/matriz.ts';
	import type { Articulacion, CapaId, Punto } from '#lib/kinetra/tipos.ts';
	import { alfa } from '#lib/pixeles.ts';
	import { RIG, TEXTURAS } from '#lib/personaje.ts';

	let { editor }: { editor: Editor } = $props();

	const HERRAMIENTAS: { id: Herramienta; nombre: string; icono: NombreIcono }[] = [
		{ id: 'seleccionar', nombre: 'Seleccionar y mover', icono: 'seleccionar' },
		{ id: 'hueso', nombre: 'Articulaciones', icono: 'hueso' },
		{ id: 'rotar', nombre: 'Rotar capa', icono: 'rotar' },
		{ id: 'mano', nombre: 'Mover la vista', icono: 'mano' }
	];
	const ZOOMS = [0.5, 0.75, 1, 1.5, 2, 3, 4];
	const CENTRO: Punto = [192, 236];

	let svg: SVGSVGElement;
	const mitad = $derived(170 / editor.zoom);
	// En vistas reflejadas el dibujo se voltea alrededor de su origen, así que el centro también.
	const centroX = $derived(
		editor.pose.espejo ? 2 * (RIG.vistas[editor.pose.vista]?.origen[0] ?? CENTRO[0]) - CENTRO[0] : CENTRO[0]
	);
	const viewBox = $derived(
		`${centroX + editor.camara[0] - mitad} ${CENTRO[1] + editor.camara[1] - mitad} ${2 * mitad} ${2 * mitad}`
	);
	const origen = $derived(editor.pose.articulaciones.find((a) => a.id === 'cuerpo')?.punto ?? CENTRO);
	// La sombra va a la altura del suelo de la vista, no de la pata más baja de este cuadro.
	const suelo = $derived(Math.max(...editor.pose.articulaciones.filter((a) => a.tipo === 'planta').map((a) => a.punto[1])) + 13);

	type Gesto =
		| { tipo: 'articulacion'; art: Pick<Articulacion, 'id' | 'capa' | 'tipo'>; ultimo: Punto; inversa: DOMMatrix }
		| { tipo: 'rotar'; capa: CapaId; pivote: Punto; angulo: number; inversa: DOMMatrix }
		| { tipo: 'mano'; inicio: Punto; camara: Punto; inversa: DOMMatrix };
	let gesto: Gesto | null = null;

	function aArte(e: PointerEvent, inversa: DOMMatrix): Punto {
		const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(inversa);
		return [p.x, p.y];
	}

	function inversaActual() {
		return svg.getScreenCTM()!.inverse();
	}

	/** Pieza visible bajo el puntero, de arriba abajo, según el alfa de su textura. */
	function capaBajo(p: Punto): CapaId | null {
		const piezas = editor.pose.piezas;
		for (let k = piezas.length - 1; k >= 0; k--) {
			const pieza = piezas[k];
			if (!editor.visibles[pieza.capa]) continue;
			const [x, y] = aplicar(invertir(pieza.matriz), p);
			if (alfa(TEXTURAS[pieza.textura], x, y) > 24) return pieza.capa;
		}
		return null;
	}

	function empezar(e: PointerEvent, g: Gesto) {
		gesto = g;
		editor.reproduciendo = false;
		svg.setPointerCapture(e.pointerId);
		e.preventDefault();
	}

	function alArticulacion(art: Articulacion, e: PointerEvent) {
		if (editor.herramienta === 'mano' || editor.herramienta === 'rotar') return;
		e.stopPropagation();
		editor.seleccion = art.capa;
		const inversa = inversaActual();
		empezar(e, { tipo: 'articulacion', art, ultimo: aArte(e, inversa), inversa });
	}

	function abajo(e: PointerEvent) {
		if (e.button !== 0) return;
		const inversa = inversaActual();
		const p = aArte(e, inversa);
		switch (editor.herramienta) {
			case 'mano':
				return empezar(e, { tipo: 'mano', inicio: [e.clientX, e.clientY], camara: [editor.camara[0], editor.camara[1]], inversa });
			case 'rotar': {
				const pivote = editor.pose.pivotes[editor.seleccion];
				if (!pivote) return;
				return empezar(e, {
					tipo: 'rotar',
					capa: editor.seleccion,
					pivote,
					angulo: Math.atan2(p[1] - pivote[1], p[0] - pivote[0]),
					inversa
				});
			}
			case 'seleccionar': {
				const capa = capaBajo(p);
				if (!capa) return;
				editor.seleccion = capa;
				return empezar(e, { tipo: 'articulacion', art: { id: capa, capa, tipo: 'capa' }, ultimo: p, inversa });
			}
		}
	}

	function mover(e: PointerEvent) {
		if (!gesto) return;
		if (gesto.tipo === 'mano') {
			const escala = gesto.inversa.a;
			editor.camara = [
				gesto.camara[0] - (e.clientX - gesto.inicio[0]) * escala,
				gesto.camara[1] - (e.clientY - gesto.inicio[1]) * escala
			];
			return;
		}
		const p = aArte(e, gesto.inversa);
		if (gesto.tipo === 'articulacion') {
			editor.arrastrar(gesto.art, [p[0] - gesto.ultimo[0], p[1] - gesto.ultimo[1]]);
			gesto.ultimo = p;
		} else {
			const angulo = Math.atan2(p[1] - gesto.pivote[1], p[0] - gesto.pivote[0]);
			let d = ((angulo - gesto.angulo) * 180) / Math.PI;
			if (d > 180) d -= 360;
			if (d < -180) d += 360;
			editor.girar(gesto.capa, d);
			gesto.angulo = angulo;
		}
	}

	function arriba(e: PointerEvent) {
		if (!gesto) return;
		if (svg.hasPointerCapture(e.pointerId)) svg.releasePointerCapture(e.pointerId);
		if (gesto.tipo !== 'mano') editor.confirmar();
		gesto = null;
	}

	function zoomA(z: number) {
		editor.zoom = Math.min(4, Math.max(0.5, z));
	}
	function paso(dir: 1 | -1) {
		const i = ZOOMS.findIndex((z) => z >= editor.zoom - 1e-6);
		zoomA(ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, (i < 0 ? ZOOMS.length - 1 : i) + dir))]);
	}
	function rueda(e: WheelEvent) {
		if (!e.ctrlKey && !e.metaKey) return;
		e.preventDefault();
		zoomA(editor.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
	}
</script>

<section class="lienzo" aria-label="Lienzo">
	<div class="herramientas" role="toolbar" aria-label="Herramientas">
		{#each HERRAMIENTAS as h (h.id)}
			<button
				class="icono"
				class:activo={editor.herramienta === h.id}
				aria-pressed={editor.herramienta === h.id}
				title={h.nombre}
				aria-label={h.nombre}
				onclick={() => (editor.herramienta = h.id)}><Icono nombre={h.icono} /></button
			>
		{/each}
	</div>

	<svg
		bind:this={svg}
		{viewBox}
		class={`h-${editor.herramienta}`}
		role="application"
		aria-label="Personaje: arrastra las articulaciones o las piezas"
		onpointerdown={abajo}
		onpointermove={mover}
		onpointerup={arriba}
		onpointercancel={arriba}
		onwheel={rueda}
	>
		<ellipse cx={origen[0]} cy={suelo} rx="92" ry="11" class="sombra" />
		<Figura
			pose={editor.pose}
			texturas={TEXTURAS}
			visibles={editor.visibles}
			seleccion={editor.seleccion}
			esqueleto
			enfasis={editor.herramienta === 'hueso'}
			escalaTrazo={1 / editor.zoom}
			onarticulacion={alArticulacion}
		/>
	</svg>

	<div class="zoom">
		<button class="icono" aria-label="Alejar" title="Alejar" onclick={() => paso(-1)}><Icono nombre="lupa-menos" /></button>
		<select aria-label="Zoom" value={editor.zoom} onchange={(e) => zoomA(+e.currentTarget.value)}>
			{#each ZOOMS as z (z)}<option value={z}>{z * 100}%</option>{/each}
			{#if !ZOOMS.includes(editor.zoom)}<option value={editor.zoom}>{Math.round(editor.zoom * 100)}%</option>{/if}
		</select>
		<button class="icono" aria-label="Acercar" title="Acercar" onclick={() => paso(1)}><Icono nombre="lupa-mas" /></button>
	</div>
	{#if editor.pose.espejo}
		<p class="nota">Vista reflejada de {editor.pose.vista}: los cambios se guardan en esa vista.</p>
	{/if}
</section>

<style>
	.lienzo {
		position: relative;
		min-height: 0;
		min-width: 0;
		background-color: var(--fondo-lienzo);
		background-image: radial-gradient(circle, #ffffff14 1px, transparent 1.2px);
		background-size: 18px 18px;
		overflow: hidden;
	}
	svg {
		display: block;
		width: 100%;
		height: 100%;
		touch-action: none;
		user-select: none;
	}
	.h-mano {
		cursor: grab;
	}
	.h-rotar {
		cursor: alias;
	}
	.sombra {
		fill: #00000059;
		pointer-events: none;
	}
	.herramientas {
		position: absolute;
		top: 12px;
		left: 50%;
		translate: -50% 0;
		display: flex;
		gap: 4px;
		padding: 5px;
		background: var(--panel);
		border: 1px solid var(--borde);
		border-radius: 12px;
		z-index: 1;
	}
	.zoom {
		position: absolute;
		left: 12px;
		bottom: 12px;
		display: flex;
		align-items: center;
		gap: 2px;
		padding: 3px;
		background: var(--panel);
		border: 1px solid var(--borde);
		border-radius: 10px;
	}
	.zoom select {
		background: transparent;
		border: 0;
		padding: 4px 2px;
	}
	.nota {
		position: absolute;
		right: 12px;
		bottom: 12px;
		margin: 0;
		max-width: 46%;
		font-size: 0.75rem;
		color: var(--tenue);
		text-align: right;
	}
</style>
