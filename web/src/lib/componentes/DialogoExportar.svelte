<script lang="ts">
	import Icono from './Icono.svelte';
	import type { Editor } from '#lib/editor.svelte.ts';
	import { descargar } from '#lib/archivos.ts';
	import { exportar, type Formato } from '#lib/exportar/lienzo.ts';
	import { DIRECCIONES_TODAS } from '#lib/motor/operaciones.ts';
	import type { Direccion } from '#lib/motor/tipos.ts';

	let { editor }: { editor: Editor } = $props();

	let dialogo: HTMLDialogElement;
	let formato = $state<Formato>('spritesheet');
	let anims = $state<string[]>([]);
	let dirs = $state<Direccion[]>([...DIRECCIONES_TODAS]);
	let escala = $state(1);
	let trabajando = $state(false);
	let error = $state('');

	const FORMATOS: { id: Formato; nombre: string; detalle: string }[] = [
		{ id: 'spritesheet', nombre: 'Spritesheet + atlas', detalle: 'Una hoja PNG por animación (filas = direcciones) y atlas.json, en un ZIP.' },
		{ id: 'secuencia', nombre: 'Secuencia PNG', detalle: 'Un PNG por cuadro, en carpetas animación/dirección, en un ZIP.' },
		{ id: 'gif', nombre: 'GIF animado', detalle: 'Un GIF por animación y dirección (varios van en un ZIP).' },
		{ id: 'proyecto', nombre: 'Proyecto editable', detalle: 'Archivo .kinetra con imágenes, esqueleto y claves.' }
	];

	export function abrir() {
		anims = [editor.anim.id];
		error = '';
		dialogo.showModal();
	}

	const alternar = <T,>(lista: T[], v: T) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);

	async function hacer() {
		trabajando = true;
		error = '';
		try {
			const animaciones = editor.proyecto.animaciones.filter((a) => anims.includes(a.id));
			const r = await exportar(editor.proyecto, { formato, animaciones, direcciones: dirs, escala }, () => editor.archivo());
			descargar(r.blob, r.nombre);
			editor.avisar(`Exportaste ${r.resumen}: ${r.nombre}.`);
			dialogo.close();
		} catch (e) {
			error = (e as Error).message;
		} finally {
			trabajando = false;
		}
	}
	const L = $derived(editor.proyecto.lienzo);
</script>

<dialog bind:this={dialogo} aria-labelledby="titulo-exportar">
	<form method="dialog" onsubmit={(e) => (e.preventDefault(), hacer())}>
		<header>
			<h2 id="titulo-exportar">Exportar</h2>
			<button type="button" class="icono" aria-label="Cerrar" onclick={() => dialogo.close()}><Icono nombre="cerrar" /></button>
		</header>
		<fieldset>
			<legend>Formato</legend>
			{#each FORMATOS as f (f.id)}
				<label class="opcion"><input type="radio" name="formato" value={f.id} bind:group={formato} /><span><strong>{f.nombre}</strong><small>{f.detalle}</small></span></label>
			{/each}
		</fieldset>
		{#if formato !== 'proyecto'}
			<fieldset>
				<legend>Animaciones</legend>
				<div class="chips">
					{#each editor.proyecto.animaciones as a (a.id)}
						<label class="chip"><input type="checkbox" checked={anims.includes(a.id)} onchange={() => (anims = alternar(anims, a.id))} />{a.nombre}</label>
					{/each}
				</div>
			</fieldset>
			<fieldset>
				<legend>Direcciones <button type="button" class="enlace" onclick={() => (dirs = [editor.direccion])}>Solo {editor.direccion}</button> · <button type="button" class="enlace" onclick={() => (dirs = [...DIRECCIONES_TODAS])}>Las 8</button></legend>
				<div class="chips">
					{#each DIRECCIONES_TODAS as d (d)}
						<label class="chip"><input type="checkbox" checked={dirs.includes(d)} onchange={() => (dirs = alternar(dirs, d))} />{d}</label>
					{/each}
				</div>
			</fieldset>
			<label class="escala"
				>Tamaño de cada cuadro
				<select bind:value={escala}>
					{#each [0.25, 0.5, 1, 2] as e (e)}<option value={e}>{Math.round(L.ancho * e)} × {Math.round(L.alto * e)} px</option>{/each}
				</select></label
			>
		{/if}
		{#if error}<p class="error" role="alert">{error}</p>{/if}
		<footer>
			<button type="button" class="secundario" onclick={() => dialogo.close()}>Cancelar</button>
			<button type="submit" class="primario" disabled={trabajando || (formato !== 'proyecto' && (!anims.length || !dirs.length))}
				><Icono nombre="exportar" /> {trabajando ? 'Exportando…' : 'Exportar'}</button
			>
		</footer>
	</form>
</dialog>

<style>
	dialog {
		background: var(--panel);
		color: var(--texto);
		border: 1px solid var(--borde);
		border-radius: 14px;
		padding: 0;
		width: min(520px, calc(100vw - 24px));
		max-height: calc(100dvh - 24px);
	}
	dialog::backdrop {
		background: #0008;
	}
	form {
		display: grid;
		gap: 14px;
		padding: 16px;
	}
	header,
	footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	footer {
		justify-content: flex-end;
	}
	h2 {
		margin: 0;
		font-size: 1.15rem;
	}
	fieldset {
		border: 0;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 6px;
	}
	legend {
		font-size: 0.85rem;
		color: var(--tenue);
		margin-bottom: 6px;
	}
	.opcion {
		display: flex;
		gap: 10px;
		align-items: flex-start;
		padding: 8px 10px;
		border: 1px solid var(--borde);
		border-radius: 10px;
	}
	.opcion:has(input:checked) {
		border-color: var(--acento);
		background: var(--acento-fondo);
	}
	.opcion span {
		display: grid;
		gap: 2px;
	}
	small {
		color: var(--tenue);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.chip {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 4px 10px;
		border: 1px solid var(--borde);
		border-radius: 999px;
		font-size: 0.85rem;
	}
	.chip:has(input:checked) {
		border-color: var(--acento);
	}
	.enlace {
		background: none;
		border: 0;
		padding: 0;
		color: var(--acento);
		font-size: 0.85rem;
	}
	.escala {
		display: grid;
		gap: 5px;
		font-size: 0.85rem;
		color: var(--tenue);
	}
	.escala select {
		color: var(--texto);
	}
	.error {
		margin: 0;
		color: #ff8a8a;
	}
</style>
