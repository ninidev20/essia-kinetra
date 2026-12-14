<script lang="ts">
	import Icono from './Icono.svelte';
	import { onMount } from 'svelte';
	import { borrarLocal, recientes, type Reciente } from '#lib/almacen.ts';

	let {
		oncrear,
		onabrirArchivo,
		onabrirReciente,
		onejemplo,
		ocupado = false
	}: {
		oncrear: (nombre: string, ancho: number, alto: number) => void;
		onabrirArchivo: () => void;
		onabrirReciente: (id: string) => void;
		onejemplo: () => void;
		ocupado?: boolean;
	} = $props();

	let nombre = $state('Mi personaje');
	let ancho = $state(256);
	let alto = $state(256);
	let lista = $state<Reciente[]>([]);
	let sinAlmacen = $state(false);

	async function cargar() {
		try {
			lista = await recientes();
		} catch {
			sinAlmacen = true;
		}
	}
	onMount(cargar);

	const fecha = (t: number) => new Date(t).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' });
	const valido = $derived(ancho >= 8 && ancho <= 4096 && alto >= 8 && alto <= 4096);
</script>

<main class="inicio">
	<header class="marca">
		<svg viewBox="0 0 32 32" width="40" height="40" aria-hidden="true"><path d="M5 4h6v10L21 4h7L16 16l12 12h-7L11 18v10H5z" fill="var(--acento)" /></svg>
		<div>
			<h1>Kinetra</h1>
			<p>Anima personajes 2D en ocho direcciones, en tu navegador y sin registro.</p>
		</div>
	</header>

	<div class="columnas">
		<form
			class="panel"
			onsubmit={(e) => {
				e.preventDefault();
				if (valido) oncrear(nombre.trim() || 'Proyecto sin título', Math.round(ancho), Math.round(alto));
			}}
		>
			<header><h2>Proyecto nuevo</h2></header>
			<label>Nombre<input type="text" bind:value={nombre} maxlength="120" /></label>
			<div class="dos">
				<label>Ancho del lienzo<input type="number" min="8" max="4096" bind:value={ancho} /></label>
				<label>Alto<input type="number" min="8" max="4096" bind:value={alto} /></label>
			</div>
			<p class="ayuda">El lienzo es el tamaño de cada cuadro al exportar. Empiezas vacío: importas tus imágenes, armas el esqueleto y animas.</p>
			<button class="primario" type="submit" disabled={!valido || ocupado}><Icono nombre="nuevo" /> Crear proyecto vacío</button>
		</form>

		<section class="panel">
			<header><h2>Abrir</h2></header>
			<div class="pila">
				<button class="secundario" disabled={ocupado} onclick={onabrirArchivo}><Icono nombre="abrir" /> Abrir un archivo .kinetra</button>
				<button class="secundario" disabled={ocupado} onclick={onejemplo}><Icono nombre="huella" /> Abrir el ejemplo: un zorro</button>
			</div>
			<h3>Recientes en este navegador</h3>
			{#if sinAlmacen}
				<p class="ayuda">Este navegador no deja guardar proyectos localmente. Guarda tu trabajo como archivo.</p>
			{:else if lista.length === 0}
				<p class="ayuda">Todavía no hay proyectos. Se guardan solos mientras trabajas.</p>
			{:else}
				<ul>
					{#each lista as r (r.id)}
						<li>
							<button class="abrir" disabled={ocupado} onclick={() => onabrirReciente(r.id)}>
								<span class="nombre">{r.nombre}</span>
								<span class="detalle">{r.capas} capas · {r.animaciones} animaciones · {fecha(r.modificado)}</span>
							</button>
							<button
								class="icono"
								aria-label={`Borrar ${r.nombre} de este navegador`}
								title="Borrar de este navegador"
								onclick={async () => {
									await borrarLocal(r.id);
									await cargar();
								}}><Icono nombre="basura" tam={18} /></button
							>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>
	<footer>Software libre (AGPL-3.0). Tus proyectos se quedan en tu equipo.</footer>
</main>

<style>
	.inicio {
		max-width: 980px;
		margin: 0 auto;
		padding: 32px 20px;
		display: grid;
		gap: 24px;
	}
	.marca {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	h1 {
		margin: 0;
		font-size: 2rem;
	}
	.marca p {
		margin: 2px 0 0;
		color: var(--tenue);
	}
	.columnas {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
		gap: 16px;
		align-items: start;
	}
	form,
	section {
		display: grid;
		gap: 12px;
	}
	.panel > header {
		margin: 0;
	}
	label {
		display: grid;
		gap: 5px;
		font-size: 0.9rem;
		color: var(--tenue);
	}
	label input {
		color: var(--texto);
		width: 100%;
	}
	.dos {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}
	.ayuda {
		margin: 0;
		font-size: 0.85rem;
		color: var(--tenue);
	}
	.pila {
		display: grid;
		gap: 8px;
	}
	h3 {
		margin: 6px 0 0;
		font-size: 0.95rem;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 6px;
	}
	li {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.abrir {
		flex: 1;
		display: grid;
		text-align: left;
		gap: 2px;
		padding: 8px 10px;
		background: var(--panel-2);
		border: 1px solid var(--borde);
		border-radius: 8px;
		min-width: 0;
	}
	.abrir:hover:not(:disabled) {
		border-color: var(--acento);
	}
	.nombre {
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.detalle {
		font-size: 0.78rem;
		color: var(--tenue);
	}
	footer {
		font-size: 0.8rem;
		color: var(--tenue);
	}
</style>
