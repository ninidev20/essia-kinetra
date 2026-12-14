<script lang="ts">
	import Icono from './Icono.svelte';
	import Miniatura from './Miniatura.svelte';
	import type { Editor } from '#lib/editor.svelte.ts';
	import type { Interp, Objetivo } from '#lib/motor/tipos.ts';

	let { editor }: { editor: Editor } = $props();

	const a = $derived(editor.anim);
	const cuadros = $derived(Array.from({ length: a.cuadros }, (_, i) => i));
	const dos = (n: number) => String(n + 1).padStart(2, '0');
	const L = $derived(editor.proyecto.lienzo);
	const filas = $derived<{ o: Objetivo; nombre: string; hueso: boolean }[]>([
		...[...editor.proyecto.capas].reverse().map((c) => ({ o: { tipo: 'capa' as const, id: c.id }, nombre: c.nombre, hueso: false })),
		...editor.proyecto.huesos.map((h) => ({ o: { tipo: 'hueso' as const, id: h.id }, nombre: h.nombre, hueso: true }))
	]);
	const claves = $derived(new Map(filas.map((f) => [`${f.o.tipo}:${f.o.id}`, editor.clavesDe(f.o)])));
	const interp = $derived(editor.seleccion ? editor.interpEn(editor.seleccion, editor.cuadro) : null);
	const haySel = $derived(!!editor.seleccion);
	const animando = $derived(editor.modo === 'animar');
	const duracion = $derived((a.cuadros / a.fps).toFixed(2));
</script>

<section class="tiempo" aria-label="Línea de tiempo">
	<div class="controles">
		<div class="anim">
			<select class="estado" aria-label="Animación" value={a.id} onchange={(e) => editor.elegirAnimacion(e.currentTarget.value)}>
				{#each editor.proyecto.animaciones as x (x.id)}<option value={x.id}>{x.nombre}</option>{/each}
			</select>
			<input class="nombre-anim" type="text" aria-label="Nombre de la animación" value={a.nombre} onchange={(e) => e.currentTarget.value.trim() && editor.editarAnimacion({ nombre: e.currentTarget.value.trim() })} />
			<button class="icono" aria-label="Animación nueva" title="Animación nueva" onclick={() => editor.nuevaAnimacion()}><Icono nombre="mas" /></button>
			<button class="icono" aria-label="Duplicar animación" title="Duplicar animación" onclick={() => editor.duplicarAnimacion()}><Icono nombre="copiar" /></button>
			<button class="icono" aria-label="Borrar animación" title="Borrar animación (se puede deshacer)" onclick={() => editor.eliminarAnimacion()}><Icono nombre="basura" /></button>
		</div>
		<span class="sep"></span>
		<button class="icono" aria-label="Cuadro anterior" title="Cuadro anterior (←)" onclick={() => editor.irA(editor.cuadro - 1)}><Icono nombre="anterior" /></button>
		<button
			class="reproducir"
			aria-label={editor.reproduciendo ? 'Pausar' : 'Reproducir'}
			title={editor.reproduciendo ? 'Pausar (espacio)' : 'Reproducir (espacio)'}
			onclick={() => {
				if (!editor.reproduciendo) editor.modo = 'animar';
				editor.reproduciendo = !editor.reproduciendo;
			}}><Icono nombre={editor.reproduciendo ? 'pausa' : 'reproducir'} tam={18} /></button
		>
		<button class="icono" aria-label="Cuadro siguiente" title="Cuadro siguiente (→)" onclick={() => editor.irA(editor.cuadro + 1)}><Icono nombre="siguiente" /></button>
		<button
			class="icono"
			class:activo={a.bucle}
			aria-pressed={a.bucle}
			aria-label="Repetir en bucle"
			title="Repetir en bucle"
			onclick={() => editor.editarAnimacion({ bucle: !a.bucle })}><Icono nombre="bucle" /></button
		>
		<label class="num" title="Fotogramas por segundo"><input type="number" min="1" max="60" value={a.fps} onchange={(e) => editor.editarAnimacion({ fps: +e.currentTarget.value })} /><span>FPS</span></label>
		<label class="num" title="Cuadros de la animación"><input type="number" min="1" max="240" value={a.cuadros} onchange={(e) => editor.editarAnimacion({ cuadros: +e.currentTarget.value })} /><span>cuadros · {duracion} s</span></label>
		<span class="sep"></span>
		<button class="secundario" disabled={!haySel || !animando} title="Poner clave con todos los valores de la selección (K)" onclick={() => editor.ponerClave()}><Icono nombre="llave" tam={16} /> Clave</button>
		<button class="icono" disabled={!haySel || !animando || !interp} aria-label="Quitar clave" title="Quitar la clave de la selección en este cuadro" onclick={() => editor.quitarClave()}><Icono nombre="cerrar" /></button>
		<select aria-label="Interpolación" disabled={!interp} value={interp ?? 'lineal'} onchange={(e) => editor.cambiarInterp(e.currentTarget.value as Interp)}>
			<option value="lineal">Lineal</option>
			<option value="suave">Suave</option>
			<option value="constante">Constante</option>
		</select>
	</div>

	<div class="desplazable">
		<div class="rejilla" style:--n={a.cuadros}>
			<div class="rotulo cabecera">{editor.direccion}</div>
			{#each cuadros as i (i)}
				<button class="num" class:actual={i === editor.cuadro} aria-label={`Ir al cuadro ${i + 1}`} aria-current={i === editor.cuadro ? 'step' : undefined} onclick={() => editor.irA(i)}>{dos(i)}</button>
			{/each}

			<div class="rotulo"></div>
			{#each cuadros as i (i)}
				<button class="mini" class:actual={i === editor.cuadro} tabindex="-1" aria-hidden="true" onclick={() => editor.irA(i)}>
					<Miniatura escena={editor.escenaDe(editor.direccion, i)} ancho={L.ancho} alto={L.alto} />
				</button>
			{/each}

			{#each filas as fila (fila.o.id)}
				{@const sel = editor.seleccion?.tipo === fila.o.tipo && editor.seleccion.id === fila.o.id}
				{@const suyas = claves.get(`${fila.o.tipo}:${fila.o.id}`)}
				<button class="rotulo pista" class:sel onclick={() => editor.elegir(fila.o)}>
					<Icono nombre={fila.hueso ? 'hueso' : 'imagen'} tam={15} /><span>{fila.nombre}</span>
				</button>
				{#each cuadros as i (i)}
					<button
						class="clave"
						class:actual={i === editor.cuadro}
						class:filasel={sel}
						aria-label={`${fila.nombre}, cuadro ${i + 1}${suyas?.has(i) ? ', con clave' : ''}`}
						onclick={() => {
							editor.irA(i);
							editor.elegir(fila.o);
						}}>{#if suyas?.has(i)}<span class="rombo"></span>{/if}</button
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
	.anim {
		display: flex;
		align-items: center;
		gap: 4px;
		flex-wrap: wrap;
	}
	.estado {
		min-width: 130px;
		max-width: 180px;
	}
	.nombre-anim {
		width: 130px;
	}
	.sep {
		width: 1px;
		height: 24px;
		background: var(--borde);
		margin: 0 4px;
	}
	label.num {
		display: flex;
		align-items: center;
		gap: 5px;
		font-size: 0.8rem;
		color: var(--tenue);
	}
	label.num input {
		width: 58px;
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
		overflow: auto;
		max-height: 260px;
		border-top: 1px solid var(--borde);
	}
	.rejilla {
		display: grid;
		grid-template-columns: 150px repeat(var(--n), minmax(56px, 1fr));
		min-width: calc(150px + var(--n) * 56px);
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
		font-size: 0.82rem;
		position: sticky;
		left: 0;
		background: var(--panel);
		z-index: 1;
		min-width: 0;
		text-align: left;
	}
	.cabecera {
		color: var(--tenue);
		font-size: 0.75rem;
	}
	.rotulo span {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	button.rotulo {
		border-top: 0;
		border-left: 0;
		border-radius: 0;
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
		height: 28px;
		font-size: 0.8rem;
		color: var(--tenue);
	}
	.num.actual {
		background: var(--acento-fondo-fuerte);
		color: var(--texto);
		font-weight: 600;
	}
	.mini {
		height: 56px;
		display: grid;
		padding: 2px;
	}
	.mini.actual {
		box-shadow: inset 0 0 0 2px var(--acento);
	}
	.clave {
		height: 30px;
		display: grid;
		place-items: center;
		position: relative;
	}
	.clave.filasel {
		background: #a77bff12;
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
