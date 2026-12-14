<svelte:options namespace="svg" />

<script lang="ts">
	// Dibuja una escena evaluada. No sabe nada del editor: el lienzo, las miniaturas de
	// dirección y las de la línea de tiempo la usan igual.
	import { aCadena } from '#lib/kinetra/matriz.ts';
	import type { Escena, HuesoDibujado } from '#lib/motor/escena.ts';
	import type { Objetivo } from '#lib/motor/tipos.ts';

	let {
		escena,
		seleccion = null,
		esqueleto = false,
		enfasis = false,
		escalaTrazo = 1,
		onhueso
	}: {
		escena: Escena;
		seleccion?: Objetivo | null;
		esqueleto?: boolean;
		/** Herramienta de hueso: piezas tenues y huesos más gruesos. */
		enfasis?: boolean;
		/** Compensa el zoom para que los trazos no engorden. */
		escalaTrazo?: number;
		onhueso?: (h: HuesoDibujado, parte: 'inicio' | 'fin', e: PointerEvent) => void;
	} = $props();

	const elegido = (tipo: 'capa' | 'hueso', id: string) => seleccion?.tipo === tipo && seleccion.id === id;
	const t = $derived(escalaTrazo);
</script>

<g class:tenue={enfasis}>
	{#each escena.capas as c (c.capa.id)}
		{#if c.capa.visible && c.imagen && c.opacidad > 0}
			<image
				href={c.imagen.datos}
				width={c.imagen.ancho}
				height={c.imagen.alto}
				transform={aCadena(c.matriz)}
				opacity={c.opacidad < 1 ? c.opacidad : undefined}
				class:seleccionada={esqueleto && elegido('capa', c.capa.id)}
				style:filter={c.brillo !== 1 ? `brightness(${c.brillo})` : undefined}
				preserveAspectRatio="none"
			/>
		{/if}
	{/each}
</g>

{#if esqueleto}
	<g class="esqueleto">
		{#each escena.huesos as h (h.hueso.id)}
			{@const sel = elegido('hueso', h.hueso.id)}
			{@const ang = Math.atan2(h.fin[1] - h.inicio[1], h.fin[0] - h.inicio[0])}
			{@const ancho = Math.min(9 * t, Math.hypot(h.fin[0] - h.inicio[0], h.fin[1] - h.inicio[1]) / 4)}
			<!-- Hueso en forma de rombo, como en los editores de rigging. -->
			<polygon
				class="cuerpo"
				class:sel
				points={[
					h.inicio,
					[h.inicio[0] + Math.cos(ang - 0.6) * ancho * 1.6, h.inicio[1] + Math.sin(ang - 0.6) * ancho * 1.6],
					h.fin,
					[h.inicio[0] + Math.cos(ang + 0.6) * ancho * 1.6, h.inicio[1] + Math.sin(ang + 0.6) * ancho * 1.6]
				]
					.map((p) => p.join(','))
					.join(' ')}
				stroke-width={(enfasis ? 2.4 : 1.8) * t}
				role={onhueso ? 'button' : undefined}
				aria-label={onhueso ? `Hueso ${h.hueso.nombre}` : undefined}
				onpointerdown={onhueso ? (e) => onhueso(h, 'inicio', e) : undefined}
			/>
			<circle
				class="articulacion"
				class:sel
				cx={h.inicio[0]}
				cy={h.inicio[1]}
				r={(enfasis ? 6 : 4.6) * t}
				stroke-width={2 * t}
				role={onhueso ? 'button' : undefined}
				aria-label={onhueso ? `Base de ${h.hueso.nombre}` : undefined}
				onpointerdown={onhueso ? (e) => onhueso(h, 'inicio', e) : undefined}
			/>
			<circle
				class="punta"
				class:sel
				cx={h.fin[0]}
				cy={h.fin[1]}
				r={(enfasis ? 5 : 3.6) * t}
				stroke-width={2 * t}
				role={onhueso ? 'button' : undefined}
				aria-label={onhueso ? `Punta de ${h.hueso.nombre}` : undefined}
				onpointerdown={onhueso ? (e) => onhueso(h, 'fin', e) : undefined}
			/>
		{/each}
	</g>
{/if}

<style>
	image {
		pointer-events: none;
	}
	.tenue image {
		opacity: 0.55;
	}
	.seleccionada {
		filter: drop-shadow(0 0 1.5px var(--acento)) drop-shadow(0 0 1.5px var(--acento));
	}
	.cuerpo {
		fill: color-mix(in srgb, var(--hueso) 22%, transparent);
		stroke: var(--hueso);
		stroke-linejoin: round;
	}
	.articulacion,
	.punta {
		fill: var(--fondo-lienzo);
		stroke: var(--hueso);
	}
	.sel {
		stroke: var(--acento);
	}
	.cuerpo.sel {
		fill: var(--acento-fondo);
	}
	[role='button'] {
		cursor: grab;
	}
	.esqueleto :not([role='button']) {
		pointer-events: none;
	}
</style>
