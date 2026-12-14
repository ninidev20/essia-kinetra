<script lang="ts">
	import Icono from './Icono.svelte';
	import Miniatura from './Miniatura.svelte';
	import type { Editor } from '#lib/editor.svelte.ts';
	import { NOMBRES } from '#lib/kinetra/direcciones.ts';
	import type { Direccion } from '#lib/kinetra/tipos.ts';

	let { editor }: { editor: Editor } = $props();
	// Rosa de los vientos: el norte arriba, el centro recentra la vista.
	const REJILLA: (Direccion | null)[] = ['NW', 'N', 'NE', 'W', null, 'E', 'SW', 'S', 'SE'];
</script>

<section class="panel" aria-labelledby="titulo-direccion">
	<header><h2 id="titulo-direccion">Dirección</h2></header>
	<div class="rejilla">
		{#each REJILLA as d, i (d ?? i)}
			{#if d}
				<button
					class="celda"
					class:activa={editor.direccion === d}
					aria-pressed={editor.direccion === d}
					aria-label={NOMBRES[d]}
					title={NOMBRES[d]}
					onclick={() => (editor.direccion = d)}
				>
					<Miniatura pose={editor.poseDe(d, 0, 'quieto')} visibles={editor.visibles} vista="60 140 264 220" />
					<span class="sigla">{d}</span>
				</button>
			{:else}
				<button class="celda centro" aria-label="Recentrar la vista" title="Recentrar la vista" onclick={() => editor.recentrar()}>
					<Icono nombre="mira" tam={26} />
				</button>
			{/if}
		{/each}
	</div>
</section>

<style>
	.rejilla {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 1px;
		background: var(--borde);
		border: 1px solid var(--borde);
		border-radius: 10px;
		overflow: hidden;
	}
	.celda {
		position: relative;
		aspect-ratio: 1.25;
		padding: 4px;
		background: var(--panel);
		border: 0;
		border-radius: 0;
		display: grid;
		place-items: center;
		outline-offset: -3px;
	}
	.celda:hover {
		background: var(--panel-2);
	}
	.celda.activa {
		box-shadow: inset 0 0 0 2px var(--acento);
		background: var(--acento-fondo);
	}
	.centro {
		color: var(--tenue);
	}
	.sigla {
		position: absolute;
		right: 5px;
		bottom: 3px;
		font-size: 0.65rem;
		color: var(--tenue);
	}
</style>
