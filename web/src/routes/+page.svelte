<script lang="ts">
	import Icono from '#lib/componentes/Icono.svelte';
	import Inicio from '#lib/componentes/Inicio.svelte';
	import Lienzo from '#lib/componentes/Lienzo.svelte';
	import PanelCapas from '#lib/componentes/PanelCapas.svelte';
	import PanelDireccion from '#lib/componentes/PanelDireccion.svelte';
	import PanelTransformacion from '#lib/componentes/PanelTransformacion.svelte';
	import LineaDeTiempo from '#lib/componentes/LineaDeTiempo.svelte';
	import DialogoExportar from '#lib/componentes/DialogoExportar.svelte';
	import { Editor, type Herramienta } from '#lib/editor.svelte.ts';
	import { abrirLocal } from '#lib/almacen.ts';
	import { ACEPTAR_IMAGENES, guardarArchivo } from '#lib/archivos.ts';
	import { EXTENSION, leerProyecto, nombreArchivo } from '#lib/motor/proyecto.ts';
	import { nuevoProyecto } from '#lib/motor/operaciones.ts';
	import type { Proyecto } from '#lib/motor/tipos.ts';

	let editor = $state<Editor | null>(null);
	let ocupado = $state(false);
	let avisoInicio = $state('');
	let entradaProyecto: HTMLInputElement;
	let entradaImagenes: HTMLInputElement;
	let exportar: { abrir(): void } | undefined = $state();

	function abrirEditor(p: Proyecto, mensaje?: string) {
		editor = new Editor(p);
		if (mensaje) editor.avisar(mensaje);
	}

	async function ejemplo() {
		ocupado = true;
		try {
			const { abrirEjemplo } = await import('#lib/personaje.ts');
			abrirEditor(await abrirEjemplo(), 'Abriste el zorro de ejemplo: es un proyecto normal, puedes cambiarlo todo.');
		} catch {
			avisoInicio = 'No pude cargar el ejemplo.';
		} finally {
			ocupado = false;
		}
	}

	async function abrirArchivo(e: Event) {
		const archivo = (e.currentTarget as HTMLInputElement).files?.[0];
		entradaProyecto.value = '';
		if (!archivo) return;
		try {
			const p = leerProyecto(JSON.parse(await archivo.text()));
			if (typeof p === 'string') throw new Error(p);
			if (editor) await editor.guardarAhora();
			abrirEditor(p, `Abriste ${archivo.name}.`);
		} catch (err) {
			const texto = err instanceof SyntaxError ? 'Ese archivo no es un proyecto de Kinetra.' : (err as Error).message;
			if (editor) editor.avisar(texto);
			else avisoInicio = texto;
		}
	}

	async function abrirReciente(id: string) {
		const p = await abrirLocal(id);
		if (typeof p === 'string') avisoInicio = p;
		else abrirEditor(p);
	}

	async function guardar() {
		if (!editor) return;
		await editor.guardarAhora();
		const blob = new Blob([editor.archivo()], { type: 'application/json' });
		if (await guardarArchivo(blob, nombreArchivo(editor.proyecto.nombre), 'Proyecto de Kinetra', EXTENSION)) editor.avisar('Guardaste el proyecto en tu equipo.');
	}

	async function cerrar() {
		if (!editor) return;
		await editor.guardarAhora();
		editor = null;
		avisoInicio = '';
	}

	async function nuevo() {
		if (editor) await editor.guardarAhora();
		editor = null;
		avisoInicio = 'Cerraste el proyecto anterior; sigue entre los recientes.';
	}

	// Reproducción: avanza cuadros al ritmo de los FPS de la animación.
	$effect(() => {
		const ed = editor;
		if (!ed?.reproduciendo) return;
		let ultimo = performance.now();
		let acumulado = 0;
		let raf = requestAnimationFrame(function tic(t) {
			acumulado += t - ultimo;
			ultimo = t;
			const paso = 1000 / ed.anim.fps;
			while (acumulado >= paso) {
				acumulado -= paso;
				if (!ed.anim.bucle && ed.cuadro === ed.anim.cuadros - 1) {
					ed.reproduciendo = false;
					return;
				}
				ed.irA(ed.cuadro + 1);
			}
			raf = requestAnimationFrame(tic);
		});
		return () => cancelAnimationFrame(raf);
	});

	const ATAJOS: Record<string, Herramienta> = { v: 'seleccionar', b: 'hueso', r: 'rotar', h: 'mano' };

	function teclas(e: KeyboardEvent) {
		if (!editor) return;
		const t = e.target;
		const enCampo = t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement;
		const ctrl = e.ctrlKey || e.metaKey;
		const k = e.key.toLowerCase();
		if (ctrl && k === 'z') {
			e.preventDefault();
			if (e.shiftKey) editor.rehacer();
			else editor.deshacer();
		} else if (ctrl && k === 'y') {
			e.preventDefault();
			editor.rehacer();
		} else if (ctrl && k === 's') {
			e.preventDefault();
			guardar();
		} else if (enCampo || ctrl || e.altKey) return;
		else if (e.key === ' ' && !(t instanceof HTMLButtonElement)) {
			e.preventDefault();
			editor.reproduciendo = !editor.reproduciendo;
		} else if (e.key === 'ArrowRight') editor.irA(editor.cuadro + 1);
		else if (e.key === 'ArrowLeft') editor.irA(editor.cuadro - 1);
		else if (e.key === 'Delete' || e.key === 'Backspace') editor.eliminarSeleccion();
		else if (k === 'k') editor.ponerClave();
		else if (ATAJOS[k]) editor.herramienta = ATAJOS[k];
	}

	const textoGuardado = $derived(
		!editor ? '' : editor.estadoGuardado === 'guardado' ? 'Guardado en este navegador' : editor.estadoGuardado === 'guardando' ? 'Guardando…' : 'No se pudo guardar en este navegador'
	);
</script>

<svelte:head>
	<title>{editor ? `${editor.proyecto.nombre} · ESSIA Kinetra` : 'ESSIA Kinetra · Anima personajes 2D en tu navegador'}</title>
	<meta name="description" content="ESSIA Kinetra: crea animaciones 2D en ocho direcciones con tus propias imágenes y esqueletos, en tu navegador y sin registro." />
</svelte:head>

<svelte:window onkeydown={teclas} />

<input bind:this={entradaProyecto} type="file" accept={`${EXTENSION},.json,application/json`} hidden onchange={abrirArchivo} />
<input
	bind:this={entradaImagenes}
	type="file"
	accept={ACEPTAR_IMAGENES}
	multiple
	hidden
	onchange={async (e) => {
		const archivos = [...(e.currentTarget.files ?? [])];
		e.currentTarget.value = '';
		if (archivos.length) await editor?.importar(archivos);
	}}
/>

{#if !editor}
	<Inicio
		{ocupado}
		oncrear={(nombre, ancho, alto) => abrirEditor(nuevoProyecto(nombre, ancho, alto))}
		onabrirArchivo={() => entradaProyecto.click()}
		onabrirReciente={abrirReciente}
		onejemplo={ejemplo}
	/>
	{#if avisoInicio}<p class="aviso-inicio" role="status">{avisoInicio}</p>{/if}
{:else}
	{@const ed = editor}
	<div class="app">
		<header class="barra">
			<div class="marca">
				<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M5 4h6v10L21 4h7L16 16l12 12h-7L11 18v10H5z" fill="var(--acento)" /></svg>
				<h1>Kinetra</h1>
			</div>
			<span class="ruta">/ <input aria-label="Nombre del proyecto" value={ed.proyecto.nombre} onchange={(e) => ed.renombrarProyecto(e.currentTarget.value)} /></span>
			<span class="guardado" class:error={ed.estadoGuardado === 'error'} title={textoGuardado}><Icono nombre="nube" /><span class="oculto">{textoGuardado}</span></span>
			<span class="aviso" role="status">{ed.aviso}</span>
			<div class="acciones">
				<button class="icono borde" aria-label="Deshacer" title="Deshacer (Ctrl+Z)" disabled={!ed.puedeDeshacer} onclick={() => ed.deshacer()}><Icono nombre="deshacer" /></button>
				<button class="icono borde" aria-label="Rehacer" title="Rehacer (Ctrl+Shift+Z)" disabled={!ed.puedeRehacer} onclick={() => ed.rehacer()}><Icono nombre="rehacer" /></button>
				<span class="sep"></span>
				<button class="icono borde" aria-label="Proyecto nuevo" title="Proyecto nuevo" onclick={nuevo}><Icono nombre="nuevo" /></button>
				<button class="icono borde" aria-label="Abrir proyecto" title="Abrir un archivo .kinetra" onclick={() => entradaProyecto.click()}><Icono nombre="abrir" /></button>
				<button class="icono borde" aria-label="Guardar proyecto" title="Guardar como archivo .kinetra (Ctrl+S)" onclick={guardar}><Icono nombre="guardar" /></button>
				<button class="icono borde" aria-label="Cerrar proyecto" title="Cerrar el proyecto" onclick={cerrar}><Icono nombre="cerrar" /></button>
				<button class="exportar" title="Exportar spritesheet, PNG, GIF o proyecto" onclick={() => exportar?.abrir()}><Icono nombre="exportar" /><span>Exportar</span></button>
			</div>
		</header>

		<aside class="izquierda"><PanelCapas editor={ed} onimportar={() => entradaImagenes.click()} /></aside>
		<main class="centro"><Lienzo editor={ed} onimportar={() => entradaImagenes.click()} /></main>
		<aside class="derecha">
			<PanelDireccion editor={ed} />
			<PanelTransformacion editor={ed} />
		</aside>
		<div class="abajo"><LineaDeTiempo editor={ed} /></div>
	</div>
	<DialogoExportar bind:this={exportar} editor={ed} />
{/if}

<style>
	.app {
		display: grid;
		grid-template-columns: 270px minmax(0, 1fr) 330px;
		grid-template-rows: auto minmax(0, 1fr) auto;
		grid-template-areas:
			'barra barra barra'
			'izq centro der'
			'abajo abajo abajo';
		height: 100dvh;
	}
	.barra {
		grid-area: barra;
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 8px 14px;
		border-bottom: 1px solid var(--borde);
		min-width: 0;
	}
	.marca {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	h1 {
		margin: 0;
		font-size: 1.35rem;
		font-weight: 700;
	}
	.ruta {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 1.1rem;
		min-width: 0;
	}
	.ruta input {
		font-size: 1rem;
		background: transparent;
		border-color: transparent;
		width: 16ch;
		min-width: 0;
	}
	.ruta input:hover,
	.ruta input:focus {
		border-color: var(--borde);
		background: var(--panel-2);
	}
	.guardado {
		color: var(--hueso);
		display: grid;
	}
	.guardado.error {
		color: #ff8a8a;
	}
	.aviso {
		font-size: 0.85rem;
		color: var(--tenue);
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		min-width: 0;
		flex: 1;
	}
	.acciones {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.sep {
		width: 1px;
		height: 24px;
		background: var(--borde);
	}
	.exportar {
		display: flex;
		align-items: center;
		gap: 8px;
		height: 38px;
		padding: 0 16px;
		border: 0;
		border-radius: 10px;
		background: var(--acento);
		color: #1a1030;
		font-weight: 600;
	}
	.izquierda {
		grid-area: izq;
		padding: 10px;
		display: grid;
		min-height: 0;
		border-right: 1px solid var(--borde);
	}
	.centro {
		grid-area: centro;
		display: grid;
		min-height: 0;
	}
	.derecha {
		grid-area: der;
		padding: 10px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		overflow: auto;
		border-left: 1px solid var(--borde);
	}
	.abajo {
		grid-area: abajo;
		min-width: 0;
	}
	.oculto {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	.aviso-inicio {
		max-width: 980px;
		margin: -12px auto 24px;
		padding: 0 20px;
		color: var(--tenue);
	}

	/* Tableta y teléfono: una columna; el lienzo primero, luego tiempo, transformación y capas. */
	@media (max-width: 960px) {
		.app {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: auto;
			grid-template-areas: 'barra' 'centro' 'abajo' 'der' 'izq';
			height: auto;
		}
		.centro {
			height: min(72vh, 110vw);
		}
		.izquierda,
		.derecha {
			border: 0;
		}
	}
	@media (max-width: 600px) {
		.barra {
			flex-wrap: wrap;
			gap: 8px 10px;
			padding: 8px 10px;
		}
		h1 {
			font-size: 1.15rem;
		}
		.ruta input {
			width: 12ch;
		}
		.aviso {
			order: 5;
			flex-basis: 100%;
		}
		.acciones {
			flex-wrap: wrap;
			gap: 4px;
			width: 100%;
		}
		.acciones .icono.borde {
			width: 34px;
			height: 34px;
		}
		.exportar {
			margin-left: auto;
			padding: 0 10px;
		}
		.exportar span {
			display: none;
		}
	}
</style>
