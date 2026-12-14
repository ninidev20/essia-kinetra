<script lang="ts">
	import Icono from './Icono.svelte';
	import Miniatura from './Miniatura.svelte';
	import type { Editor } from '#lib/editor.svelte.ts';
	import type { Hueso } from '#lib/motor/tipos.ts';

	let { editor, onimportar }: { editor: Editor; onimportar: () => void } = $props();

	// La capa de arriba de la lista es la que se dibuja encima, como en cualquier editor.
	const capas = $derived([...editor.proyecto.capas].reverse());
	const huesos = $derived(editor.proyecto.huesos);
	const nombreHueso = (id: string | null) => huesos.find((h) => h.id === id)?.nombre;

	/** Huesos en orden de árbol, con su profundidad. */
	const arbol = $derived.by(() => {
		const salida: { h: Hueso; nivel: number }[] = [];
		const visitar = (padre: string | null, nivel: number) => {
			for (const h of huesos.filter((x) => x.padre === padre)) {
				salida.push({ h, nivel });
				if (nivel < 32) visitar(h.id, nivel + 1);
			}
		};
		visitar(null, 0);
		// Huesos sueltos de un archivo dañado (padre inexistente) también se listan.
		for (const h of huesos) if (!salida.some((s) => s.h.id === h.id)) salida.push({ h, nivel: 0 });
		return salida;
	});
	const capaSel = $derived(editor.capaSel);
	const indice = $derived(capaSel ? editor.proyecto.capas.findIndex((c) => c.id === capaSel.id) : -1);
</script>

<section class="panel capas" aria-labelledby="titulo-capas">
	<header>
		<h2 id="titulo-capas">Capas</h2>
		<div class="botones">
			<button class="icono borde" title="Importar imágenes como capas nuevas" aria-label="Importar imágenes" onclick={onimportar}><Icono nombre="mas" tam={18} /></button>
		</div>
	</header>
	<div class="barra" role="toolbar" aria-label="Acciones de capa">
		<button class="icono" title="Duplicar capa" aria-label="Duplicar capa" disabled={!capaSel} onclick={() => editor.duplicarCapa()}><Icono nombre="copiar" tam={18} /></button>
		<button class="icono" title="Subir capa (dibujar encima)" aria-label="Subir capa" disabled={!capaSel || indice === editor.proyecto.capas.length - 1} onclick={() => capaSel && editor.moverCapa(capaSel.id, 1)}><Icono nombre="subir" tam={18} /></button>
		<button class="icono" title="Bajar capa (dibujar debajo)" aria-label="Bajar capa" disabled={!capaSel || indice <= 0} onclick={() => capaSel && editor.moverCapa(capaSel.id, -1)}><Icono nombre="bajar" tam={18} /></button>
		<button class="icono" title="Borrar la capa o el hueso elegido (Supr)" aria-label="Borrar selección" disabled={!editor.seleccion} onclick={() => editor.eliminarSeleccion()}><Icono nombre="basura" tam={18} /></button>
	</div>

	{#if capas.length === 0}
		<p class="vacio">Sin capas todavía. Usa + para importar PNG, WebP o SVG.</p>
	{:else}
		<ul aria-label="Capas del proyecto">
			{#each capas as c (c.id)}
				{@const sel = editor.seleccion?.tipo === 'capa' && editor.seleccion.id === c.id}
				<li class:sel>
					<div class="fila">
						<button class="elegir" aria-pressed={sel} onclick={() => editor.elegir({ tipo: 'capa', id: c.id })}>
							<span class="mini"><Miniatura imagen={c.imagen ? editor.proyecto.imagenes[c.imagen] : null} /></span>
							<span class="textos">
								<span class="nombre">{c.nombre}</span>
								{#if c.hueso}<span class="sub"><Icono nombre="vinculo" tam={12} /> {nombreHueso(c.hueso)}</span>{/if}
							</span>
						</button>
						<button
							class="icono ojo"
							class:apagado={!c.visible}
							aria-label={`${c.visible ? 'Ocultar' : 'Mostrar'} ${c.nombre}`}
							aria-pressed={!c.visible}
							onclick={() => editor.alternarVisible(c.id)}><Icono nombre={c.visible ? 'ojo' : 'ojo-cerrado'} /></button
						>
					</div>
				</li>
			{/each}
		</ul>
	{/if}

	<h3>Huesos</h3>
	{#if arbol.length === 0}
		<p class="vacio">Sin esqueleto. Elige la herramienta de hueso y arrastra en el lienzo.</p>
	{:else}
		<ul aria-label="Esqueleto">
			{#each arbol as { h, nivel } (h.id)}
				{@const sel = editor.seleccion?.tipo === 'hueso' && editor.seleccion.id === h.id}
				<li class:sel style:--nivel={nivel}>
					<div class="fila hueso">
						<button class="elegir" aria-pressed={sel} onclick={() => editor.elegir({ tipo: 'hueso', id: h.id })}>
							<span class="icono-hueso"><Icono nombre="hueso" tam={18} /></span>
							<span class="nombre">{h.nombre}</span>
						</button>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.capas {
		overflow: auto;
	}
	.botones {
		display: flex;
		gap: 4px;
	}
	.barra {
		display: flex;
		gap: 2px;
		margin: -4px 0 8px;
	}
	.barra button.icono {
		width: 32px;
		height: 32px;
	}
	h3 {
		margin: 14px 0 8px;
		font-size: 0.95rem;
		font-weight: 600;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.fila {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 4px 6px;
		border-radius: 8px;
	}
	.hueso {
		padding-left: calc(6px + var(--nivel) * 14px);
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
		width: 40px;
		height: 40px;
		border-radius: 8px;
		background: var(--panel-2);
		border: 1px solid var(--borde);
		overflow: hidden;
		display: grid;
		padding: 3px;
	}
	.icono-hueso {
		color: var(--hueso);
		display: grid;
	}
	.textos {
		display: grid;
		min-width: 0;
		flex: 1;
	}
	.nombre {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.sub {
		font-size: 0.75rem;
		color: var(--tenue);
		display: flex;
		align-items: center;
		gap: 3px;
		overflow: hidden;
		white-space: nowrap;
	}
	.ojo {
		color: var(--acento);
	}
	.ojo.apagado {
		color: var(--tenue);
	}
	.vacio {
		margin: 0;
		font-size: 0.85rem;
		color: var(--tenue);
	}
</style>
