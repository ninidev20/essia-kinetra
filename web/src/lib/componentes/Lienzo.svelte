<script lang="ts">
	import Figura from './Figura.svelte';
	import Icono, { type NombreIcono } from './Icono.svelte';
	import type { Editor, Herramienta } from '#lib/editor.svelte.ts';
	import { aplicar, invertir } from '#lib/kinetra/matriz.ts';
	import type { HuesoDibujado } from '#lib/motor/escena.ts';
	import type { Objetivo, Punto } from '#lib/motor/tipos.ts';
	import { alfa, precargar } from '#lib/pixeles.ts';

	let { editor, onimportar }: { editor: Editor; onimportar: () => void } = $props();

	const HERRAMIENTAS: { id: Herramienta; nombre: string; icono: NombreIcono }[] = [
		{ id: 'seleccionar', nombre: 'Seleccionar y mover (V)', icono: 'seleccionar' },
		{ id: 'hueso', nombre: 'Crear huesos (B): arrastra en el lienzo', icono: 'hueso' },
		{ id: 'rotar', nombre: 'Rotar la selección (R)', icono: 'rotar' },
		{ id: 'mano', nombre: 'Mover la vista (H)', icono: 'mano' }
	];
	const ZOOMS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];

	let svg: SVGSVGElement;
	let soltando = $state(false);
	const L = $derived(editor.proyecto.lienzo);
	const mitad = $derived((Math.max(L.ancho, L.alto) * 0.62) / editor.zoom);
	const viewBox = $derived(
		`${L.ancho / 2 + editor.camara[0] - mitad} ${L.alto / 2 + editor.camara[1] - mitad} ${2 * mitad} ${2 * mitad}`
	);
	const trazo = $derived(Math.max(L.ancho, L.alto) / 384 / editor.zoom);
	const vacio = $derived(editor.proyecto.capas.length === 0 && editor.proyecto.huesos.length === 0);

	// Píxeles de cada imagen para saber qué capa hay bajo el puntero.
	$effect(() => {
		precargar(Object.values(editor.proyecto.imagenes).map((i) => i.datos));
	});

	type Gesto =
		| { tipo: 'mover'; objetivo: Objetivo; ultimo: Punto; inversa: DOMMatrix }
		| { tipo: 'punta'; id: string; inversa: DOMMatrix }
		| { tipo: 'rotar'; objetivo: Objetivo; pivote: Punto; angulo: number; inversa: DOMMatrix }
		| { tipo: 'crear'; inicio: Punto; inversa: DOMMatrix }
		| { tipo: 'mano'; inicio: Punto; camara: Punto; inversa: DOMMatrix };
	let gesto: Gesto | null = null;
	let borrador = $state<[Punto, Punto] | null>(null);

	const aArte = (e: PointerEvent, inversa: DOMMatrix): Punto => {
		const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(inversa);
		return [p.x, p.y];
	};
	const inversaActual = () => svg.getScreenCTM()!.inverse();

	/** Capa visible bajo el puntero, de arriba abajo, según el alfa de su imagen. */
	function capaBajo(p: Punto): string | null {
		const capas = editor.escena.capas;
		for (let k = capas.length - 1; k >= 0; k--) {
			const c = capas[k];
			if (!c.capa.visible || !c.imagen || c.opacidad <= 0) continue;
			const [x, y] = aplicar(invertir(c.matriz), p);
			if (alfa(c.imagen.datos, x, y) > 24) return c.capa.id;
		}
		return null;
	}

	function empezar(e: PointerEvent, g: Gesto) {
		gesto = g;
		editor.reproduciendo = false;
		svg.setPointerCapture(e.pointerId);
		e.preventDefault();
	}

	function pivoteDe(o: Objetivo): Punto | null {
		if (o.tipo === 'capa') return editor.escena.capas.find((c) => c.capa.id === o.id)?.pivote ?? null;
		return editor.escena.huesos.find((h) => h.hueso.id === o.id)?.inicio ?? null;
	}

	function alHueso(h: HuesoDibujado, parte: 'inicio' | 'fin', e: PointerEvent) {
		if (e.button !== 0 || editor.herramienta === 'mano') return;
		e.stopPropagation();
		const objetivo: Objetivo = { tipo: 'hueso', id: h.hueso.id };
		editor.elegir(objetivo);
		const inversa = inversaActual();
		const p = aArte(e, inversa);
		if (editor.herramienta === 'rotar') return empezar(e, { tipo: 'rotar', objetivo, pivote: h.inicio, angulo: Math.atan2(p[1] - h.inicio[1], p[0] - h.inicio[0]), inversa });
		if (editor.herramienta === 'hueso' && parte === 'fin' && !e.shiftKey) {
			// Desde la punta de un hueso, la herramienta de hueso crea un hijo.
			return empezar(e, { tipo: 'crear', inicio: h.fin, inversa });
		}
		if (parte === 'fin') return empezar(e, { tipo: 'punta', id: h.hueso.id, inversa });
		empezar(e, { tipo: 'mover', objetivo, ultimo: p, inversa });
	}

	function abajo(e: PointerEvent) {
		if (e.button !== 0) return;
		const inversa = inversaActual();
		const p = aArte(e, inversa);
		switch (editor.herramienta) {
			case 'mano':
				return empezar(e, { tipo: 'mano', inicio: [e.clientX, e.clientY], camara: [...editor.camara], inversa });
			case 'hueso':
				return empezar(e, { tipo: 'crear', inicio: p, inversa });
			case 'rotar': {
				const o = editor.seleccion;
				const pivote = o && pivoteDe(o);
				if (!o || !pivote) return editor.avisar('Elige primero una capa o un hueso para rotarlo.');
				return empezar(e, { tipo: 'rotar', objetivo: o, pivote, angulo: Math.atan2(p[1] - pivote[1], p[0] - pivote[0]), inversa });
			}
			case 'seleccionar': {
				const capa = capaBajo(p);
				if (!capa) return editor.elegir(null);
				const objetivo: Objetivo = { tipo: 'capa', id: capa };
				editor.elegir(objetivo);
				return empezar(e, { tipo: 'mover', objetivo, ultimo: p, inversa });
			}
		}
	}

	function mover(e: PointerEvent) {
		if (!gesto) return;
		if (gesto.tipo === 'mano') {
			const escala = gesto.inversa.a;
			editor.camara = [gesto.camara[0] - (e.clientX - gesto.inicio[0]) * escala, gesto.camara[1] - (e.clientY - gesto.inicio[1]) * escala];
			return;
		}
		const p = aArte(e, gesto.inversa);
		switch (gesto.tipo) {
			case 'mover':
				editor.mover(gesto.objetivo, [p[0] - gesto.ultimo[0], p[1] - gesto.ultimo[1]]);
				gesto.ultimo = p;
				break;
			case 'punta':
				editor.apuntarHueso(gesto.id, p);
				break;
			case 'crear':
				borrador = [gesto.inicio, p];
				break;
			case 'rotar': {
				const angulo = Math.atan2(p[1] - gesto.pivote[1], p[0] - gesto.pivote[0]);
				let d = ((angulo - gesto.angulo) * 180) / Math.PI;
				if (d > 180) d -= 360;
				if (d < -180) d += 360;
				editor.girar(gesto.objetivo, d);
				gesto.angulo = angulo;
			}
		}
	}

	function arriba(e: PointerEvent) {
		if (!gesto) return;
		if (svg.hasPointerCapture(e.pointerId)) svg.releasePointerCapture(e.pointerId);
		if (gesto.tipo === 'crear') {
			const fin = aArte(e, gesto.inversa);
			if (Math.hypot(fin[0] - gesto.inicio[0], fin[1] - gesto.inicio[1]) > 4 * trazo) editor.crearHueso(gesto.inicio, fin);
			else editor.avisar('Arrastra para dibujar el hueso: desde donde nace hasta su punta.');
			borrador = null;
		} else if (gesto.tipo !== 'mano') editor.confirmar();
		gesto = null;
	}

	function zoomA(z: number) {
		editor.zoom = Math.min(8, Math.max(0.25, z));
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
	function soltar(e: DragEvent) {
		e.preventDefault();
		soltando = false;
		if (e.dataTransfer?.files.length) editor.importar(e.dataTransfer.files);
	}
</script>

<section
	class="lienzo"
	class:soltando
	aria-label="Lienzo"
	ondragover={(e) => {
		e.preventDefault();
		soltando = true;
	}}
	ondragleave={() => (soltando = false)}
	ondrop={soltar}
>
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
		<span class="sep"></span>
		<div class="modo" role="radiogroup" aria-label="Modo">
			<button role="radio" aria-checked={editor.modo === 'montaje'} class:activo={editor.modo === 'montaje'} title="Montaje: arma la pose de reposo, sin claves" onclick={() => (editor.modo = 'montaje')}>Montaje</button>
			<button role="radio" aria-checked={editor.modo === 'animar'} class:activo={editor.modo === 'animar'} title="Animar: cada cambio pone una clave en el cuadro actual" onclick={() => (editor.modo = 'animar')}>Animar</button>
		</div>
	</div>

	<svg
		bind:this={svg}
		{viewBox}
		class={`h-${editor.herramienta}`}
		role="application"
		aria-label="Escena: arrastra capas y huesos"
		onpointerdown={abajo}
		onpointermove={mover}
		onpointerup={arriba}
		onpointercancel={arriba}
		onwheel={rueda}
	>
		<rect class="marco" x="0" y="0" width={L.ancho} height={L.alto} stroke-width={1.2 * trazo} />
		<Figura
			escena={editor.escena}
			seleccion={editor.seleccion}
			esqueleto
			enfasis={editor.herramienta === 'hueso'}
			escalaTrazo={trazo}
			onhueso={alHueso}
		/>
		{#if borrador}
			<line class="borrador" x1={borrador[0][0]} y1={borrador[0][1]} x2={borrador[1][0]} y2={borrador[1][1]} stroke-width={3 * trazo} />
		{/if}
	</svg>

	{#if vacio}
		<div class="vacio">
			<p>Lienzo vacío. Importa las piezas de tu personaje (PNG, WebP o SVG) o arrástralas aquí.</p>
			<button class="primario" onclick={onimportar}><Icono nombre="imagen" /> Importar imágenes</button>
		</div>
	{/if}

	<div class="zoom">
		<button class="icono" aria-label="Alejar" title="Alejar" onclick={() => paso(-1)}><Icono nombre="lupa-menos" /></button>
		<select aria-label="Zoom" value={editor.zoom} onchange={(e) => zoomA(+e.currentTarget.value)}>
			{#each ZOOMS as z (z)}<option value={z}>{z * 100}%</option>{/each}
			{#if !ZOOMS.includes(editor.zoom)}<option value={editor.zoom}>{Math.round(editor.zoom * 100)}%</option>{/if}
		</select>
		<button class="icono" aria-label="Acercar" title="Acercar" onclick={() => paso(1)}><Icono nombre="lupa-mas" /></button>
	</div>
	<p class="nota">
		{#if editor.reflejada}
			{editor.direccion} refleja {editor.anim.espejo[editor.direccion]}: para editarla deja de reflejarla.
		{:else if editor.modo === 'animar'}
			Animar · {editor.anim.nombre} · {editor.direccion} · cuadro {editor.cuadro + 1}
		{:else}
			Montaje: pose de reposo
		{/if}
	</p>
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
	.soltando {
		box-shadow: inset 0 0 0 3px var(--acento);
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
	.h-hueso {
		cursor: crosshair;
	}
	.marco {
		fill: #ffffff06;
		stroke: var(--borde);
		stroke-dasharray: 6 4;
		pointer-events: none;
	}
	.borrador {
		stroke: var(--acento);
		stroke-linecap: round;
		pointer-events: none;
	}
	.herramientas {
		position: absolute;
		top: 12px;
		left: 50%;
		translate: -50% 0;
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 5px;
		background: var(--panel);
		border: 1px solid var(--borde);
		border-radius: 12px;
		z-index: 1;
		max-width: calc(100% - 16px);
	}
	.sep {
		width: 1px;
		height: 24px;
		background: var(--borde);
		margin: 0 2px;
	}
	.modo {
		display: flex;
		background: var(--panel-2);
		border-radius: 8px;
		padding: 2px;
	}
	.modo button {
		border: 0;
		background: transparent;
		border-radius: 6px;
		padding: 6px 10px;
		font-size: 0.85rem;
	}
	.modo button.activo {
		background: var(--acento);
		color: #1a1030;
		font-weight: 600;
	}
	.vacio {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 14px;
		padding: 24px;
		text-align: center;
		pointer-events: none;
	}
	.vacio p {
		margin: 0;
		max-width: 32ch;
		color: var(--tenue);
	}
	.vacio button {
		pointer-events: auto;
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
	@media (max-width: 480px) {
		.herramientas {
			top: 8px;
		}
		.herramientas button.icono {
			width: 32px;
			height: 32px;
		}
		.modo button {
			padding: 6px 7px;
		}
	}
</style>
