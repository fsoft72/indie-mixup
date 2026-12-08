<script lang="ts">
/**
 * DataGrid column visibility modal: one checkbox per field, toggling `hidden`.
 */

import Checkbox from '../Checkbox.svelte';
import Modal from '../Modal.svelte';
import type { DataGridField } from './datagrid_types';

interface Props {
	fields : DataGridField[];

	onclose : () => void;
}

let { fields, onclose } : Props = $props();
</script>

<Modal title="Fields show" size="sm" padding="var(--liwe3-space-3)" {onclose} oncancel={onclose}>
	<div class="fields-cont">
		{#each fields as field}
			<div class="field">
				<Checkbox
					checked={!field.hidden}
					onchange={( e : any ) => ( field.hidden = !e.target?.checked )}
					size="sm"
					label={field.label || field.name}
				/>
			</div>
		{/each}
	</div>
</Modal>

<style>
/* two column grid of compact "chip" rows, one per field */
.fields-cont {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: var(--liwe3-space-2);
	min-width: 18rem;
}

.field {
	border: 1px solid var(--liwe3-border-subtle);
	border-radius: var(--liwe3-radius-md);
	background: var(--liwe3-surface-raised);
	transition: border-color var(--liwe3-duration-fast) var(--liwe3-ease-out), background var(--liwe3-duration-fast) var(--liwe3-ease-out);
}

.field:hover {
	border-color: var(--liwe3-primary);
	background: color-mix(in oklch, var(--liwe3-primary) 8%, var(--liwe3-surface-raised));
}

.field :global(.liwe3-checkbox-container) {
	width: 100% !important;
	justify-content: flex-start;
	flex-direction: row-reverse;
	padding: 0.15rem 0.6rem;
}

.field :global(.liwe3-label) {
	flex: 1;
	cursor: pointer;
	font-size: var(--liwe3-text-sm, 0.875rem) !important;
	overflow: hidden;
	text-overflow: ellipsis;
}
</style>
