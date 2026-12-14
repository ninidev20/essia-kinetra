<script lang="ts">
	let { children } = $props();
</script>

{@render children()}

<style>
	:global(:root) {
		--fondo: #13111c;
		--fondo-lienzo: #17151f;
		--panel: #1b1827;
		--panel-2: #242035;
		--borde: #2f2a44;
		--texto: #ece9f5;
		--tenue: #9c95b8;
		--acento: #a77bff;
		--acento-fondo: #a77bff33;
		--acento-fondo-fuerte: #a77bff66;
		--hueso: #5fe3a1;
		color-scheme: dark;
		font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
		background: var(--fondo);
		color: var(--texto);
	}
	:global(*),
	:global(*::before),
	:global(*::after) {
		box-sizing: border-box;
	}
	:global(body) {
		margin: 0;
	}
	:global(button),
	:global(select),
	:global(input) {
		font: inherit;
		color: inherit;
	}
	:global(button) {
		cursor: pointer;
	}
	:global(button:disabled) {
		cursor: not-allowed;
		opacity: 0.45;
	}
	:global(:focus-visible) {
		outline: 2px solid var(--acento);
		outline-offset: 2px;
	}
	:global(select),
	:global(input) {
		background: var(--panel-2);
		border: 1px solid var(--borde);
		border-radius: 8px;
		padding: 6px 8px;
	}
	:global(button.icono) {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		padding: 0;
		border: 0;
		border-radius: 8px;
		background: transparent;
	}
	:global(button.icono:hover:not(:disabled)) {
		background: var(--panel-2);
	}
	:global(button.icono.activo) {
		background: var(--acento);
		color: #1a1030;
	}
	:global(button.icono.borde) {
		border: 1px solid var(--borde);
	}
	:global(button.primario),
	:global(button.secundario) {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		min-height: 38px;
		padding: 0 14px;
		border-radius: 10px;
		font-weight: 600;
	}
	:global(button.primario) {
		border: 0;
		background: var(--acento);
		color: #1a1030;
	}
	:global(button.secundario) {
		border: 1px solid var(--borde);
		background: var(--panel-2);
		font-weight: 500;
	}
	:global(button.secundario:hover:not(:disabled)) {
		border-color: var(--acento);
	}
	:global(.panel) {
		background: var(--panel);
		border: 1px solid var(--borde);
		border-radius: 12px;
		padding: 12px;
		min-width: 0;
	}
	:global(.panel > header) {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 12px;
	}
	:global(.panel h2) {
		margin: 0;
		font-size: 1.05rem;
		font-weight: 600;
	}
</style>
