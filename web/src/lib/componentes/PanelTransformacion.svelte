<script lang="ts">
	import Icono from './Icono.svelte';
	import type { Editor } from '#lib/editor.svelte.ts';
	import { descendientes } from '#lib/motor/operaciones.ts';
	import { ACEPTAR_IMAGENES } from '#lib/archivos.ts';
	import type { Propiedad } from '#lib/motor/tipos.ts';

	let { editor }: { editor: Editor } = $props();

	const capa = $derived(editor.capaSel);
	const hueso = $derived(editor.huesoSel);
	const montaje = $derived(editor.modo === 'montaje');
	const f = (n: number) => +n.toFixed(2);
	let entrada = $state<HTMLInputElement>();
	let soloDireccion = false;

	function cambiar(prop: Propiedad, valor: number) {
		if (Number.isFinite(valor)) editor.fijar({ [prop]: valor });
	}
	function elegirImagen(solo: boolean) {
		soloDireccion = solo;
		entrada?.click();
	}
	const padresPosibles = $derived(hueso ? editor.proyecto.huesos.filter((h) => !descendientes(editor.proyecto, hueso.id).has(h.id)) : []);
</script>

{#snippet numero(etiqueta: string, prop: Propiedad, paso = 1, escala = 1)}
	<label
		><span>{etiqueta}</span><input
			type="number"
			step={paso}
			value={f(editor.valor(prop) * escala)}
			onchange={(e) => cambiar(prop, +e.currentTarget.value / escala)}
		/></label
	>
{/snippet}

<section class="panel" aria-labelledby="titulo-transf">
	<header>
		<h2 id="titulo-transf">Transformación</h2>
		<span class="capa">{montaje ? 'Reposo' : `Clave · cuadro ${editor.cuadro + 1}`}</span>
	</header>
	{#if capa || hueso}
		{@const sel = editor.seleccion!}
		<label class="nombre"
			><span class="oculto">Nombre</span><input
				type="text"
				value={capa?.nombre ?? hueso?.nombre}
				onchange={(e) => editor.renombrar(sel, e.currentTarget.value)}
			/></label
		>
		<div class="campos">
			<span class="etq">Posición</span>
			{@render numero('X', 'x')}
			{@render numero('Y', 'y')}
			<span class="etq">Rotación</span>
			{@render numero('°', 'rotacion')}
			{#if capa}
				{@render numero('Sesgo', 'sesgo')}
				<span class="etq">Escala</span>
				{@render numero('X', 'escalaX', 0.05)}
				{@render numero('Y', 'escalaY', 0.05)}
				<span class="etq">Opacidad</span>
				{@render numero('%', 'opacidad', 5, 100)}
				<span></span>
			{:else if hueso}
				{@render numero('Escala', 'escala', 0.05)}
				{#if montaje}
					<span class="etq">Largo</span>
					<label
						><span>px</span><input
							type="number"
							step="1"
							min="1"
							value={f(hueso.largo)}
							onchange={(e) => +e.currentTarget.value > 0 && editor.fijar({ largo: +e.currentTarget.value } as never)}
						/></label
					>
					<span></span>
				{/if}
			{/if}
		</div>

		{#if capa}
			<div class="grupo">
				<label class="fila"
					><span>Hueso</span><select value={capa.hueso ?? ''} onchange={(e) => editor.vincular(e.currentTarget.value || null)}>
						<option value="">Ninguno (lienzo)</option>
						{#each editor.proyecto.huesos as h (h.id)}<option value={h.id}>{h.nombre}</option>{/each}
					</select></label
				>
				{#if montaje}
					<div class="campos dos">
						<span class="etq">Pivote</span>
						<label
							><span>X</span><input type="number" step="1" value={f(capa.pivoteX)} onchange={(e) => editor.editarCapaReposo({ pivoteX: +e.currentTarget.value })} /></label
						>
						<label
							><span>Y</span><input type="number" step="1" value={f(capa.pivoteY)} onchange={(e) => editor.editarCapaReposo({ pivoteY: +e.currentTarget.value })} /></label
						>
					</div>
				{/if}
				<div class="imagen">
					<span class="etq">Imagen{capa.imagenes[editor.direccion] ? ` propia en ${editor.direccion}` : ''}</span>
					<div class="acciones">
						<button class="secundario" onclick={() => elegirImagen(false)}><Icono nombre="imagen" tam={16} /> Cambiar</button>
						<button class="secundario" title={`Usar otra imagen solo mirando hacia ${editor.direccion}`} onclick={() => elegirImagen(true)}>Solo {editor.direccion}</button>
						{#if capa.imagenes[editor.direccion]}
							<button class="icono" aria-label={`Quitar la imagen propia de ${editor.direccion}`} title={`Quitar la imagen propia de ${editor.direccion}`} onclick={() => editor.quitarImagenDireccion()}
								><Icono nombre="cerrar" tam={16} /></button
							>
						{/if}
					</div>
					<input
						bind:this={entrada}
						type="file"
						accept={ACEPTAR_IMAGENES}
						hidden
						onchange={(e) => {
							const a = e.currentTarget.files?.[0];
							if (a) editor.cambiarImagen(a, soloDireccion);
							e.currentTarget.value = '';
						}}
					/>
				</div>
			</div>
		{:else if hueso && montaje}
			<div class="grupo">
				<label class="fila"
					><span>Padre</span><select value={hueso.padre ?? ''} onchange={(e) => editor.cambiarPadre(e.currentTarget.value || null)}>
						<option value="">Ninguno (raíz)</option>
						{#each padresPosibles as h (h.id)}<option value={h.id}>{h.nombre}</option>{/each}
					</select></label
				>
			</div>
		{/if}
	{:else}
		<p class="vacio">Elige una capa o un hueso para ver su posición, giro y escala.</p>
	{/if}
</section>

<style>
	header .capa {
		font-size: 0.8rem;
		color: var(--tenue);
	}
	.nombre {
		display: block;
		margin-bottom: 10px;
	}
	.nombre input {
		width: 100%;
	}
	.campos {
		display: grid;
		grid-template-columns: auto 1fr 1fr;
		align-items: center;
		gap: 10px;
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
		flex: none;
	}
	input,
	select {
		width: 100%;
		min-width: 0;
	}
	.grupo {
		display: grid;
		gap: 10px;
		margin-top: 12px;
		padding-top: 12px;
		border-top: 1px solid var(--borde);
	}
	.fila span {
		width: 56px;
	}
	.imagen {
		display: grid;
		gap: 6px;
	}
	.acciones {
		display: flex;
		gap: 6px;
		align-items: center;
		flex-wrap: wrap;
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
