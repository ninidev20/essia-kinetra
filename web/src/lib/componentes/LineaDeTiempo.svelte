<script lang="ts">
	import Icono, { type NombreIcono } from './Icono.svelte';
	import Miniatura from './Miniatura.svelte';
	import type { Editor } from '#lib/editor.svelte.ts';
	import type { CapaId, Estado } from '#lib/kinetra/tipos.ts';

	let { editor }: { editor: Editor } = $props();

	const ESTADOS: { id: Estado; nombre: string }[] = [
		{ id: 'quieto', nombre: 'Quieto' },
		{ id: 'caminar', nombre: 'Caminar' },
		{ id: 'correr', nombre: 'Correr' }
	];
	const FPS = [4, 5, 6, 8, 10, 12, 14, 15, 24];
	// Cada pista agrupa capas que se mueven juntas en el ciclo procedural.
	const PISTAS: { nombre: string; icono: NombreIcono; capas: CapaId[] }[] = [
		{ nombre: 'Cuerpo', icono: 'cubo', capas: ['cuerpo', 'cabeza'] },
		{ nombre: 'Cola', icono: 'cola', capas: ['cola'] },
		{ nombre: 'Patas', icono: 'huella', capas: ['pata-delantera', 'pata-trasera'] }
	];
	const cuadros = $derived(Array.from({ length: editor.cuadros }, (_, i) => i));
	const dos = (n: number) => String(n + 1).padStart(2, '0');
	const opcionesFps = $derived(FPS.includes(editor.fps) ? FPS : [...FPS, editor.fps].sort((a, b) => a - b));
</script>

<section class="tiempo" aria-label="Línea de tiempo">
	<div class="controles">
		<select class="estado" aria-label="Animación" value={editor.estado} onchange={(e) => editor.cambiarEstado(e.currentTarget.value as Estado)}>
			{#each ESTADOS as s (s.id)}<option value={s.id}>{s.nombre}</option>{/each}
		</select>
		<button class="icono" aria-label="Cuadro anterior" title="Cuadro anterior" onclick={() => editor.irA(editor.cuadro - 1)}
			><Icono nombre="anterior" /></button
		>
		<button
			class="reproducir"
			aria-label={editor.reproduciendo ? 'Pausar' : 'Reproducir'}
			title={editor.reproduciendo ? 'Pausar (espacio)' : 'Reproducir (espacio)'}
			onclick={() => (editor.reproduciendo = !editor.reproduciendo)}
			><Icono nombre={editor.reproduciendo ? 'pausa' : 'reproducir'} tam={18} /></button
		>
		<button class="icono" aria-label="Cuadro siguiente" title="Cuadro siguiente" onclick={() => editor.irA(editor.cuadro + 1)}
			><Icono nombre="siguiente" /></button
		>
		<button
			class="icono"
			class:activo={editor.bucle}
			aria-pressed={editor.bucle}
			aria-label="Repetir en bucle"
			title="Repetir en bucle"
			onclick={() => (editor.bucle = !editor.bucle)}><Icono nombre="bucle" /></button
		>
		<span class="sep"></span>
		<select aria-label="Fotogramas por segundo" value={editor.fps} onchange={(e) => (editor.fps = +e.currentTarget.value)}>
			{#each opcionesFps as n (n)}<option value={n}>{n} FPS</option>{/each}
		</select>
	</div>

	<div class="desplazable">
		<div class="rejilla" style:--n={editor.cuadros}>
			<div class="rotulo cabecera"></div>
			{#each cuadros as i (i)}
				<button
					class="num"
					class:actual={i === editor.cuadro}
					aria-label={`Ir al cuadro ${i + 1}`}
					aria-current={i === editor.cuadro ? 'step' : undefined}
					onclick={() => editor.irA(i)}>{dos(i)}</button
				>
			{/each}

			<div class="rotulo"></div>
			{#each cuadros as i (i)}
				<button class="mini" class:actual={i === editor.cuadro} tabindex="-1" aria-hidden="true" onclick={() => editor.irA(i)}>
					<Miniatura pose={editor.poseDe(editor.direccion, i)} visibles={editor.visibles} />
				</button>
			{/each}

			{#each PISTAS as p (p.nombre)}
				<div class="rotulo pista" class:sel={p.capas.includes(editor.seleccion)}>
					<Icono nombre={p.icono} tam={16} /><span>{p.nombre}</span>
				</div>
				{#each cuadros as i (i)}
					<button
						class="clave"
						class:actual={i === editor.cuadro}
						aria-label={`${p.nombre}, cuadro ${i + 1}`}
						onclick={() => {
							editor.irA(i);
							editor.seleccion = p.capas[0];
						}}><span class="rombo"></span></button
					>
				{/each}
			{/each}
		</div>
	</div>
</section>

<style>
	.tiempo {
		display: flex;
		flex-direction: column;
		min-width: 0;
		background: var(--panel);
		border-top: 1px solid var(--borde);
	}
	.controles {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 6px;
		padding: 10px 12px;
	}
	.estado {
		min-width: 150px;
	}
	.sep {
		width: 1px;
		height: 24px;
		background: var(--borde);
		margin: 0 4px;
	}
	.reproducir {
		width: 38px;
		height: 38px;
		border-radius: 50%;
		border: 0;
		display: grid;
		place-items: center;
		background: var(--acento);
		color: #1a1030;
		padding: 0;
	}
	.desplazable {
		overflow-x: auto;
		border-top: 1px solid var(--borde);
	}
	.rejilla {
		display: grid;
		grid-template-columns: 104px repeat(var(--n), minmax(76px, 1fr));
		min-width: calc(104px + var(--n) * 76px);
	}
	.rejilla > * {
		border-right: 1px solid var(--borde);
		border-bottom: 1px solid var(--borde);
	}
	.rotulo {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 0 10px;
		font-size: 0.85rem;
		position: sticky;
		left: 0;
		background: var(--panel);
		z-index: 1;
	}
	.rotulo.sel {
		color: var(--acento);
	}
	button.num,
	button.mini,
	button.clave {
		border-radius: 0;
		border-top: 0;
		border-left: 0;
		background: transparent;
		padding: 0;
	}
	.num {
		height: 30px;
		font-size: 0.8rem;
		color: var(--tenue);
	}
	.num.actual {
		background: var(--acento-fondo-fuerte);
		color: var(--texto);
		font-weight: 600;
	}
	.mini {
		height: 64px;
		display: grid;
	}
	.mini.actual {
		box-shadow: inset 0 0 0 2px var(--acento);
	}
	.clave {
		height: 34px;
		display: grid;
		place-items: center;
		position: relative;
	}
	.clave.actual::before {
		content: '';
		position: absolute;
		inset: 0 auto 0 50%;
		width: 2px;
		translate: -1px 0;
		background: var(--acento);
	}
	.rombo {
		width: 9px;
		height: 9px;
		rotate: 45deg;
		background: var(--acento);
		position: relative;
	}
	.clave.actual .rombo {
		background: #fff;
		outline: 2px solid var(--acento);
	}
</style>
