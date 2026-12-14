<script lang="ts">
	import type { Editor } from '#lib/editor.svelte.ts';
	import { pivoteBase } from '#lib/kinetra/pose.ts';
	import type { Transformacion } from '#lib/kinetra/tipos.ts';
	import { CAPAS, RIG } from '#lib/personaje.ts';

	let { editor }: { editor: Editor } = $props();

	const pivote = $derived(pivoteBase(RIG, editor.vista.vista, editor.seleccion));
	const t = $derived(editor.transformacion);
	const nombre = $derived(CAPAS.find((c) => c.id === editor.seleccion)?.nombre ?? '');
	const f = (n: number) => n.toFixed(2);

	function cambiar(campo: keyof Transformacion | 'posX' | 'posY', valor: number) {
		if (!Number.isFinite(valor) || !pivote) return;
		if (campo === 'posX') editor.transformar({ x: valor - pivote[0] });
		else if (campo === 'posY') editor.transformar({ y: valor - pivote[1] });
		else editor.transformar({ [campo]: valor });
	}
</script>

<section class="panel" aria-labelledby="titulo-transf">
	<header>
		<h2 id="titulo-transf">Transformación</h2>
		<span class="capa">{nombre} · {editor.vista.vista}</span>
	</header>
	{#if pivote}
		<div class="campos">
			<span class="etq">Posición</span>
			<label><span>X</span><input type="number" step="1" value={f(pivote[0] + t.x)} onchange={(e) => cambiar('posX', +e.currentTarget.value)} /></label>
			<label><span>Y</span><input type="number" step="1" value={f(pivote[1] + t.y)} onchange={(e) => cambiar('posY', +e.currentTarget.value)} /></label>

			<span class="etq">Rotación</span>
			<label class="ancho"
				><span class="oculto">Grados</span><input type="number" step="1" value={f(t.rotacion)} onchange={(e) => cambiar('rotacion', +e.currentTarget.value)} /><span
					class="unidad">°</span
				></label
			>

			<span class="etq">Escala</span>
			<label><span>X</span><input type="number" step="0.05" value={f(t.escalaX)} onchange={(e) => cambiar('escalaX', +e.currentTarget.value)} /></label>
			<label><span>Y</span><input type="number" step="0.05" value={f(t.escalaY)} onchange={(e) => cambiar('escalaY', +e.currentTarget.value)} /></label>
		</div>
	{:else}
		<p class="vacio">{nombre} no se dibuja mirando hacia {editor.direccion}.</p>
	{/if}
</section>

<style>
	header .capa {
		font-size: 0.8rem;
		color: var(--tenue);
	}
	.campos {
		display: grid;
		grid-template-columns: auto 1fr 1fr;
		align-items: center;
		gap: 10px 10px;
	}
	.etq {
		color: var(--tenue);
		font-size: 0.9rem;
	}
	label {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
	}
	label span {
		color: var(--tenue);
		font-size: 0.85rem;
	}
	.ancho {
		grid-column: span 2;
		max-width: calc(50% + 8px);
	}
	input {
		width: 100%;
		min-width: 0;
	}
	.oculto {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	.vacio {
		margin: 0;
		color: var(--tenue);
		font-size: 0.9rem;
	}
</style>
