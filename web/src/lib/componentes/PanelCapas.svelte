<script lang="ts">
	import Icono from './Icono.svelte';
	import Miniatura from './Miniatura.svelte';
	import type { Editor } from '#lib/editor.svelte.ts';
	import { CAPAS, NOMBRE, TEXTURAS } from '#lib/personaje.ts';

	let { editor, listo }: { editor: Editor; listo: boolean } = $props();
	let abierto = $state(true);
	const todas = $derived(CAPAS.every((c) => editor.visibles[c.id]));
</script>

<section class="panel capas" aria-labelledby="titulo-capas">
	<header>
		<h2 id="titulo-capas">Capas</h2>
		<button class="icono borde" disabled title="Agregar capas llega en una próxima versión" aria-label="Agregar capa (próximamente)"
			><Icono nombre="mas" tam={18} /></button
		>
	</header>
	<ul role="tree" aria-label="Capas del personaje">
		<li role="treeitem" aria-expanded={abierto} aria-selected="false">
			<div class="fila raiz">
				<button class="icono plegar" class:cerrado={!abierto} aria-label={abierto ? 'Plegar' : 'Desplegar'} onclick={() => (abierto = !abierto)}
					><Icono nombre="chevron" tam={16} /></button
				>
				<span class="mini"><Miniatura pose={editor.poseDe('E', 0, 'quieto')} /></span>
				<span class="nombre">{NOMBRE}</span>
				<button
					class="icono ojo"
					class:apagado={!todas}
					aria-label={todas ? 'Ocultar todas las capas' : 'Mostrar todas las capas'}
					onclick={() => editor.alternarTodas()}><Icono nombre={todas ? 'ojo' : 'ojo-cerrado'} /></button
				>
			</div>
			{#if abierto}
				<ul role="group">
					{#each CAPAS as c (c.id)}
						<li role="treeitem" aria-selected={editor.seleccion === c.id} class:sel={editor.seleccion === c.id}>
							<div class="fila">
								<button class="elegir" onclick={() => (editor.seleccion = c.id)}>
									<span class="mini"><Miniatura textura={TEXTURAS[c.miniatura]} {listo} /></span>
									<span class="nombre">{c.nombre}</span>
								</button>
								<button
									class="icono ojo"
									class:apagado={!editor.visibles[c.id]}
									aria-label={`${editor.visibles[c.id] ? 'Ocultar' : 'Mostrar'} ${c.nombre}`}
									aria-pressed={!editor.visibles[c.id]}
									onclick={() => editor.alternarVisible(c.id)}
									><Icono nombre={editor.visibles[c.id] ? 'ojo' : 'ojo-cerrado'} /></button
								>
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</li>
	</ul>
</section>

<style>
	.capas {
		overflow: auto;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	ul[role='group'] {
		margin-left: 22px;
		border-left: 1px solid var(--borde);
	}
	.fila {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 5px 6px;
		border-radius: 8px;
	}
	li.sel > .fila {
		background: var(--acento-fondo);
	}
	.elegir {
		flex: 1;
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
		padding: 0;
		background: none;
		border: 0;
		text-align: left;
	}
	.mini {
		flex: none;
		width: 44px;
		height: 44px;
		border-radius: 8px;
		background: var(--panel-2);
		border: 1px solid var(--borde);
		overflow: hidden;
		display: grid;
	}
	.nombre {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ojo {
		color: var(--acento);
	}
	.ojo.apagado {
		color: var(--tenue);
	}
	.plegar :global(svg) {
		transition: rotate 0.15s;
	}
	.plegar.cerrado :global(svg) {
		rotate: -90deg;
	}
</style>
