<script lang="ts">
	import { onMount } from 'svelte';
	import Icono from '#lib/componentes/Icono.svelte';
	import Lienzo from '#lib/componentes/Lienzo.svelte';
	import PanelCapas from '#lib/componentes/PanelCapas.svelte';
	import PanelDireccion from '#lib/componentes/PanelDireccion.svelte';
	import PanelTransformacion from '#lib/componentes/PanelTransformacion.svelte';
	import LineaDeTiempo from '#lib/componentes/LineaDeTiempo.svelte';
	import { Editor } from '#lib/editor.svelte.ts';
	import { CLAVE, NOMBRE, TEXTURAS } from '#lib/personaje.ts';
	import { precargar } from '#lib/pixeles.ts';

	const editor = new Editor();
	let listo = $state(false);
	let aviso = $state('');
	let entrada: HTMLInputElement;

	onMount(() => {
		editor.restaurar();
		precargar(Object.values(TEXTURAS)).then(() => (listo = true));
	});

	// Reproducción: avanza cuadros al ritmo de los FPS elegidos.
	$effect(() => {
		if (!editor.reproduciendo) return;
		let ultimo = performance.now();
		let acumulado = 0;
		let raf = requestAnimationFrame(function tic(t) {
			acumulado += t - ultimo;
			ultimo = t;
			const paso = 1000 / editor.fps;
			while (acumulado >= paso) {
				acumulado -= paso;
				if (!editor.bucle && editor.cuadro === editor.cuadros - 1) {
					editor.reproduciendo = false;
					return;
				}
				editor.irA(editor.cuadro + 1);
			}
			raf = requestAnimationFrame(tic);
		});
		return () => cancelAnimationFrame(raf);
	});

	function teclas(e: KeyboardEvent) {
		const enCampo = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
			e.preventDefault();
			if (e.shiftKey) editor.rehacer();
			else editor.deshacer();
		} else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
			e.preventDefault();
			editor.rehacer();
		} else if (!enCampo && e.key === ' ' && !(e.target instanceof HTMLButtonElement)) {
			e.preventDefault();
			editor.reproduciendo = !editor.reproduciendo;
		} else if (!enCampo && e.key === 'ArrowRight') editor.irA(editor.cuadro + 1);
		else if (!enCampo && e.key === 'ArrowLeft') editor.irA(editor.cuadro - 1);
	}

	function exportar() {
		const url = URL.createObjectURL(editor.exportar());
		const a = document.createElement('a');
		a.href = url;
		a.download = `${CLAVE}.kinetra.json`;
		a.click();
		URL.revokeObjectURL(url);
	}

	async function abrir(e: Event) {
		const archivo = (e.currentTarget as HTMLInputElement).files?.[0];
		if (!archivo) return;
		try {
			aviso = editor.cargar(JSON.parse(await archivo.text())) ?? `Abriste ${archivo.name}.`;
		} catch {
			aviso = 'No pude leer ese archivo.';
		}
		entrada.value = '';
		setTimeout(() => (aviso = ''), 4000);
	}
</script>

<svelte:head>
	<title>{NOMBRE} · ESSIA Kinetra</title>
	<meta name="description" content="ESSIA Kinetra: editor de animación 2D en ocho direcciones, en tu navegador y sin registro." />
</svelte:head>

<svelte:window onkeydown={teclas} />

<div class="app">
	<header class="barra">
		<div class="marca">
			<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"
				><path d="M5 4h6v10L21 4h7L16 16l12 12h-7L11 18v10H5z" fill="var(--acento)" /></svg
			>
			<h1>Kinetra</h1>
		</div>
		<span class="ruta" aria-label="Proyecto">/ {NOMBRE}</span>
		<span class="guardado" title={editor.guardadoLocal ? 'Guardado en este navegador' : 'Sin guardar'}
			><Icono nombre="nube" /><span class="oculto">{editor.guardadoLocal ? 'Guardado en este navegador' : 'Sin guardar'}</span></span
		>
		<span class="aviso" role="status">{aviso}</span>
		<div class="acciones">
			<button class="icono borde" aria-label="Deshacer" title="Deshacer (Ctrl+Z)" disabled={!editor.puedeDeshacer} onclick={() => editor.deshacer()}
				><Icono nombre="deshacer" /></button
			>
			<button class="icono borde" aria-label="Rehacer" title="Rehacer (Ctrl+Shift+Z)" disabled={!editor.puedeRehacer} onclick={() => editor.rehacer()}
				><Icono nombre="rehacer" /></button
			>
			<button class="icono borde" aria-label="Abrir proyecto" title="Abrir un proyecto .kinetra.json" onclick={() => entrada.click()}
				><Icono nombre="abrir" /></button
			>
			<input bind:this={entrada} type="file" accept=".json,application/json" hidden onchange={abrir} />
			<button class="exportar" title="Descargar el proyecto a tu equipo" onclick={exportar}><Icono nombre="exportar" /><span>Exportar</span></button>
		</div>
	</header>

	<aside class="izquierda"><PanelCapas {editor} {listo} /></aside>
	<main class="centro"><Lienzo {editor} /></main>
	<aside class="derecha">
		<PanelDireccion {editor} />
		<PanelTransformacion {editor} />
	</aside>
	<div class="abajo"><LineaDeTiempo {editor} /></div>
</div>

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
		font-size: 1.1rem;
		color: var(--texto);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.guardado {
		color: var(--hueso);
		display: grid;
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
		gap: 8px;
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

	/* Tableta y teléfono: una columna; el lienzo primero, luego tiempo, dirección y capas. */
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
	@media (max-width: 480px) {
		.barra {
			flex-wrap: wrap;
			gap: 8px 10px;
			padding: 8px 10px;
		}
		h1 {
			font-size: 1.15rem;
		}
		.ruta {
			font-size: 0.95rem;
		}
		.aviso {
			order: 5;
			flex-basis: 100%;
		}
		.acciones {
			margin-left: auto;
			gap: 4px;
		}
		.exportar span {
			display: none;
		}
		.exportar {
			padding: 0 10px;
		}
	}
</style>
