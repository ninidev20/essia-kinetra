<svelte:options namespace="svg" />

<script lang="ts">
	// Dibuja una pose. No sabe nada del editor: el lienzo, las miniaturas de dirección
	// y las de la línea de tiempo la usan igual.
	import { aCadena } from '#lib/kinetra/matriz.ts';
	import type { Articulacion, CapaId, Pose } from '#lib/kinetra/tipos.ts';
	import { COLORES_PATA } from '#lib/kinetra/pose.ts';

	let {
		pose,
		texturas,
		visibles,
		seleccion = null,
		esqueleto = false,
		enfasis = false,
		escalaTrazo = 1,
		onarticulacion
	}: {
		pose: Pose;
		texturas: Record<string, string>;
		visibles?: Record<CapaId, boolean>;
		seleccion?: CapaId | null;
		esqueleto?: boolean;
		/** Herramienta de hueso: piezas tenues y articulaciones más grandes. */
		enfasis?: boolean;
		/** Compensa el zoom para que los trazos no engorden. */
		escalaTrazo?: number;
		onarticulacion?: (art: Articulacion, e: PointerEvent) => void;
	} = $props();

	const ve = (capa: CapaId) => !visibles || visibles[capa];
	const colorHueso = (id: string, capa: CapaId) => {
		if (capa === seleccion) return 'var(--acento)';
		if (id.startsWith('pata') && enfasis) return COLORES_PATA[+id.slice(4)];
		return 'var(--hueso)';
	};
	const editable = (a: Articulacion) => a.tipo === 'capa' || a.tipo === 'raiz' || a.tipo === 'planta';
</script>

<g class:tenue={enfasis}>
	{#each pose.piezas as p (p.id)}
		{#if ve(p.capa)}
			<image
				href={texturas[p.textura]}
				width="384"
				height="384"
				transform={aCadena(p.matriz)}
				class:seleccionada={esqueleto && p.capa === seleccion}
				style:filter={p.tono < 1 ? `brightness(${p.tono})` : undefined}
			/>
		{/if}
	{/each}
</g>

{#if esqueleto}
	<g class="esqueleto" style:--trazo={escalaTrazo}>
		{#each pose.huesos as h (h.id)}
			{#if ve(h.capa)}
				<polyline
					points={h.puntos.map((p) => p.join(',')).join(' ')}
					stroke={colorHueso(h.id, h.capa)}
					stroke-width={(enfasis ? 3 : 2.2) * escalaTrazo}
				/>
			{/if}
		{/each}
		{#each pose.articulaciones as a (a.id)}
			{#if ve(a.capa)}
				{@const grande = editable(a)}
				<circle
					cx={a.punto[0]}
					cy={a.punto[1]}
					r={(grande ? (enfasis ? 6 : 4.6) : 2.6) * escalaTrazo}
					fill={grande ? 'var(--fondo-lienzo)' : colorHueso(a.id, a.capa)}
					stroke={colorHueso(a.id, a.capa)}
					stroke-width={2 * escalaTrazo}
					class:editable={grande && !!onarticulacion}
					role={grande && onarticulacion ? 'button' : undefined}
					aria-label={grande && onarticulacion ? `Articulación ${a.id}` : undefined}
					onpointerdown={grande && onarticulacion ? (e) => onarticulacion(a, e) : undefined}
				/>
			{/if}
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
	polyline {
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
		pointer-events: none;
	}
	circle {
		pointer-events: none;
	}
	circle.editable {
		pointer-events: all;
		cursor: grab;
	}
</style>
