<script lang="ts">
	import Icono from './Icono.svelte';
	import Miniatura from './Miniatura.svelte';
	import type { Editor } from '#lib/editor.svelte.ts';
	import { NOMBRES } from '#lib/kinetra/direcciones.ts';
	import { DIRECCIONES_TODAS } from '#lib/motor/operaciones.ts';
	import type { Direccion } from '#lib/motor/tipos.ts';

	let { editor }: { editor: Editor } = $props();
	// Rosa de los vientos: el norte arriba, el centro recentra la vista.
	const REJILLA: (Direccion | null)[] = ['NW', 'N', 'NE', 'W', null, 'E', 'SW', 'S', 'SE'];
	const L = $derived(editor.proyecto.lienzo);
	const espejo = $derived(editor.anim.espejo[editor.direccion] ?? '');
	// Solo se puede reflejar una dirección que no refleja a otra.
	const bases = $derived(DIRECCIONES_TODAS.filter((d) => d !== editor.direccion && !editor.anim.espejo[d]));
	const conClaves = (d: Direccion) => Object.values(editor.anim.direcciones[d] ?? {}).some((p) => Object.keys(p).length);
	let copiarA = $state('');
</script>

<section class="panel" aria-labelledby="titulo-direccion">
	<header><h2 id="titulo-direccion">Dirección</h2><span class="sub">{NOMBRES[editor.direccion]}</span></header>
	<div class="rejilla">
		{#each REJILLA as d, i (d ?? i)}
			{#if d}
				<button
					class="celda"
					class:activa={editor.direccion === d}
					aria-pressed={editor.direccion === d}
					aria-label={NOMBRES[d]}
					title={`${NOMBRES[d]}${editor.anim.espejo[d] ? ` (refleja ${editor.anim.espejo[d]})` : conClaves(d) ? '' : ' (sin claves)'}`}
					onclick={() => (editor.direccion = d)}
				>
					<Miniatura escena={editor.escenaDe(d, editor.cuadro)} ancho={L.ancho} alto={L.alto} />
					<span class="sigla">{d}{#if editor.anim.espejo[d]}<Icono nombre="espejo" tam={11} />{:else if conClaves(d)}<span class="punto"></span>{/if}</span>
				</button>
			{:else}
				<button class="celda centro" aria-label="Recentrar la vista" title="Recentrar la vista" onclick={() => editor.recentrar()}>
					<Icono nombre="mira" tam={26} />
				</button>
			{/if}
		{/each}
	</div>
	<div class="opciones">
		<label>
			<span>Dibujo de {editor.direccion}</span>
			<select value={espejo} onchange={(e) => editor.reflejar((e.currentTarget.value || null) as Direccion | null)}>
				<option value="">Claves propias</option>
				{#each bases as b (b)}<option value={b}>Reflejar {b}</option>{/each}
			</select>
		</label>
		<label>
			<span>Copiar claves a</span>
			<select
				value={copiarA}
				onchange={(e) => {
					const d = e.currentTarget.value as Direccion;
					if (d) editor.copiarDireccionA(d);
					copiarA = '';
					e.currentTarget.value = '';
				}}
			>
				<option value="">Elegir…</option>
				{#each DIRECCIONES_TODAS.filter((d) => d !== editor.direccion) as d (d)}<option value={d}>{d}</option>{/each}
			</select>
		</label>
	</div>
</section>

<style>
	header .sub {
		font-size: 0.8rem;
		color: var(--tenue);
	}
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
		min-width: 0;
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
		display: flex;
		align-items: center;
		gap: 3px;
	}
	.punto {
		width: 6px;
		height: 6px;
		rotate: 45deg;
		background: var(--acento);
	}
	.opciones {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin-top: 10px;
	}
	label {
		display: grid;
		gap: 4px;
		font-size: 0.8rem;
		color: var(--tenue);
		min-width: 0;
	}
	select {
		width: 100%;
		color: var(--texto);
	}
</style>
