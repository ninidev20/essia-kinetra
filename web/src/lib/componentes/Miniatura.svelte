<script lang="ts">
	// Miniatura de una escena completa o de una sola imagen.
	import Figura from './Figura.svelte';
	import type { Escena } from '#lib/motor/escena.ts';
	import type { Imagen } from '#lib/motor/tipos.ts';

	let { escena, imagen, ancho = 256, alto = 256 }: { escena?: Escena; imagen?: Imagen | null; ancho?: number; alto?: number } = $props();
</script>

{#if escena}
	<svg viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true"><Figura {escena} /></svg>
{:else if imagen}
	<svg viewBox={`0 0 ${imagen.ancho} ${imagen.alto}`} aria-hidden="true"><image href={imagen.datos} width={imagen.ancho} height={imagen.alto} /></svg>
{/if}

<style>
	svg {
		width: 100%;
		height: 100%;
		display: block;
	}
</style>
