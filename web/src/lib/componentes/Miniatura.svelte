<script lang="ts">
	// Miniatura de una textura recortada a su dibujo, o de una pose completa.
	import Figura from './Figura.svelte';
	import type { CapaId, Pose } from '#lib/kinetra/tipos.ts';
	import { recorte } from '#lib/pixeles.ts';
	import { RIG, TEXTURAS } from '#lib/personaje.ts';

	let {
		textura,
		pose,
		visibles,
		listo = false,
		vista = '40 120 304 248'
	}: { textura?: string; pose?: Pose; visibles?: Record<CapaId, boolean>; listo?: boolean; vista?: string } = $props();

	// Las vistas reflejadas se voltean alrededor de su origen: se refleja también el encuadre.
	const encuadre = $derived.by(() => {
		if (!pose?.espejo) return vista;
		const [x, y, w, h] = vista.split(' ').map(Number);
		const ox = RIG.vistas[pose.vista]?.origen[0] ?? 192;
		return `${2 * ox - x - w} ${y} ${w} ${h}`;
	});
	const caja = $derived.by(() => {
		if (!textura || !listo) return '0 0 384 384';
		const r = recorte(textura);
		return r ? `${r.x} ${r.y} ${r.w} ${r.h}` : '0 0 384 384';
	});
</script>

{#if pose}
	<svg viewBox={encuadre} aria-hidden="true"><Figura {pose} texturas={TEXTURAS} {visibles} /></svg>
{:else if textura}
	<svg viewBox={caja} aria-hidden="true"><image href={textura} width="384" height="384" /></svg>
{/if}

<style>
	svg {
		width: 100%;
		height: 100%;
		display: block;
	}
</style>
