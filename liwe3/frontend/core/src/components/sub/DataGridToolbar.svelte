<script lang="ts">
/**
 * DataGrid title bar: grid title, column visibility button, view mode selector
 * and the caller defined buttons.
 */

import Button from '../Button.svelte';
import Checkbox from '../Checkbox.svelte';
import type { Color } from '../../types/types';
import { mkid } from '../../utils/utils';
import type { DataGridButton } from './datagrid_types';

interface Props {
	title? : string;
	buttons? : DataGridButton[];
	mode? : Color;
	viewMode? : string;

	onviewmodechange : ( viewMode : string ) => void;
	onshowfields : () => void;
}

let {
	title,
	buttons,
	mode = 'accent',
	viewMode = 'comfy',
	onviewmodechange,
	onshowfields,
} : Props = $props();

const VIEW_MODES = [ 'condensed', 'comfy', 'large' ];

// unique per instance: two grids on the same page must not share the radio group
const groupId = mkid( 'dg-vm' );

/**
 * Runs a button action, toggling its state first when it is a checkbox button.
 *
 * @param button - the button that was activated
 */
const handleButtonClick = ( button : DataGridButton ) => {
	if ( button.type === 'checkbox' ) button.checked = !button.checked;

	button.onclick( button.checked );
};
</script>

<div class="title-bar">
	<div class="title">
		<Button size="xs" onclick={onshowfields}>Fields</Button>
		{title}
	</div>

	<div class="view-modes">
		<div class="radio-group">
			{#each VIEW_MODES as vm}
				<input
					type="radio"
					id={`${groupId}-${vm}`}
					name={groupId}
					checked={vm === viewMode}
					onchange={() => onviewmodechange( vm )}
				/>
				<label for={`${groupId}-${vm}`}>{vm}</label>
			{/each}
		</div>
	</div>

	{#if buttons}
		<div class="buttons">
			{#each buttons as button}
				{#if !button.hidden}
					{#if button.type === 'checkbox'}
						<Checkbox
							size="md"
							mode={button.mode || mode}
							checked={button.checked || false}
							onchange={() => handleButtonClick( button )}
							label={button.label}
						/>
					{:else}
						<Button
							size="md"
							mode={button.mode || mode}
							variant={button.variant}
							icon={button.icon}
							onclick={() => handleButtonClick( button )}
						>
							{button.label}
						</Button>
					{/if}
				{/if}
			{/each}
		</div>
	{/if}
</div>

<style>
/* title bar: soft gradient, primary on the left and accent on the right */
div.title-bar {
	display: flex;
	flex-direction: row;
	justify-content: space-between;
	align-items: center;
	gap: 1rem;
	padding: 0.3rem 0.75rem;
	border-bottom: 1px solid var(--liwe3-border-subtle);
	background:
		radial-gradient(120% 220% at 0% 0%, color-mix(in oklch, var(--liwe3-primary) 16%, transparent), transparent 60%),
		radial-gradient(100% 200% at 100% 100%, color-mix(in oklch, var(--liwe3-accent) 12%, transparent), transparent 60%),
		var(--liwe3-surface-raised);
}

div.title-bar .title {
	display: flex;
	align-items: center;
	gap: 0.6rem;
	line-height: 1.2;
	font-size: var(--liwe3-text-lg, 1.125rem);
	font-weight: var(--liwe3-weight-semibold);
	letter-spacing: -0.01em;
	color: var(--liwe3-text);
}

/* discreet "Fields" button */
div.title-bar .title :global(.liwe3-btn) {
	min-width: 0;
	min-height: 1.4rem;
	margin: 0;
	padding: 0.05rem 0.5rem;
	font-size: var(--liwe3-text-xs, 0.75rem);
	font-weight: var(--liwe3-weight-medium);
	color: var(--liwe3-text) !important;
	background: color-mix(in oklch, var(--liwe3-primary) 12%, var(--liwe3-surface)) !important;
	border: 1px solid var(--liwe3-border-subtle);
	box-shadow: none;
}

/* view mode radios rendered as a segmented control */
div.title-bar .view-modes .radio-group {
	display: inline-flex;
	flex-direction: row;
	flex-wrap: nowrap;
	align-items: center;
	gap: 0;
	margin: 0;
	padding: 0.1rem;
	border: 1px solid var(--liwe3-border-subtle);
	border-radius: var(--liwe3-radius-md);
	background: var(--liwe3-surface-sunken);
}

/* hidden but still focusable, for keyboard users */
div.title-bar .view-modes input[type="radio"] {
	position: absolute;
	opacity: 0;
	width: 0;
	height: 0;
	pointer-events: none;
}

div.title-bar .view-modes label {
	margin: 0;
	padding: 0 0.5rem;
	line-height: 1.5;
	font-size: var(--liwe3-text-xs, 0.75rem);
	border-radius: calc(var(--liwe3-radius-md) - 2px);
	color: var(--liwe3-text-muted, var(--liwe3-text));
	cursor: pointer;
	transition: background 0.15s, color 0.15s;
}

div.title-bar .view-modes label:hover {
	color: var(--liwe3-text);
}

div.title-bar .view-modes input[type="radio"]:checked + label {
	background: var(--liwe3-primary);
	color: var(--liwe3-text-on-primary);
	box-shadow: var(--liwe3-shadow-sm);
}

div.title-bar .view-modes input[type="radio"]:focus-visible + label {
	outline: 2px solid var(--liwe3-primary);
	outline-offset: 2px;
}

.buttons {
	display: flex;
	flex-direction: row;
	gap: var(--liwe3-space-2);
}

/* compact, single line toolbar buttons */
div.title-bar .buttons :global(.liwe3-btn) {
	min-width: 0;
	min-height: 2rem;
	max-height: 2.25rem;
	padding: 0.2rem 0.7rem;
	gap: 0.35rem;
	font-size: var(--liwe3-text-sm, 0.875rem);
	white-space: nowrap;
}
</style>
