<script lang="ts">
import { onMount } from 'svelte';
import { Button } from '@frontend/liwe3';
import store from '../store.svelte';
import { SvelteSet } from 'svelte/reactivity';

interface Props {
	oncancel? : () => void;
	onconfirm? : ( perms : string[] ) => void;
	onchange? : ( perms : string[] ) => void;

	perms? : string[];
}

let { oncancel, onconfirm, onchange, perms = [] } : Props = $props();
// svelte-ignore state_referenced_locally (seeds local set once; selection is owned locally from here on, emitted back via onchange)
let selectedPerms : SvelteSet<string> = new SvelteSet( perms );

// modules whose permission list is currently collapsed
const collapsed : SvelteSet<string> = new SvelteSet();

/**
 * Opens or closes the permission list of a module.
 *
 * @param module - the module name
 */
const toggleModule = ( module : string ) => {
	if ( collapsed.has( module ) ) collapsed.delete( module );
	else collapsed.add( module );
};

/** Opens every module block. */
const expandAll = () => collapsed.clear();

/** Closes every module block. */
const collapseAll = () => {
	for ( const module of Object.keys( store.perms ) ) collapsed.add( module );
};

const chkPerm = ( name : string, checked : boolean ) => {
	if ( !checked ) {
		selectedPerms.delete( name );
	} else {
		selectedPerms.add( name );
	}

	onchange?.( [ ...selectedPerms ] );
};

const MIN_COL_WIDTH_PX = 272;

let blockWidth : number = $state( 0 );

type ModuleEntry = [ string, { name : string; description : string }[] ];

// masonry: modules are dealt to the shortest column, so the columns always fill the full width
let columns : ModuleEntry[][] = $derived.by( () => {
	const count = Math.max( 1, Math.floor( blockWidth / MIN_COL_WIDTH_PX ) );
	const cols : ModuleEntry[][] = Array.from( { length: count }, () => [] );
	const heights : number[] = new Array( count ).fill( 0 );

	for ( const entry of Object.entries( store.perms ) as ModuleEntry[] ) {
		const shortest = heights.indexOf( Math.min( ...heights ) );
		cols[shortest].push( entry );
		// header counts as roughly two rows
		heights[shortest] += collapsed.has( entry[0] ) ? 2 : entry[1].length + 2;
	}

	return cols;
} );

onMount( async () => {
	// load permissions from store
	await store.load();
} );
</script>

<div class="sect form-container">
	<div class="toolbar">
		<button type="button" class="tool-btn" onclick={expandAll}>Expand all</button>
		<button type="button" class="tool-btn" onclick={collapseAll}>Collapse all</button>
	</div>
	<div class="perms-block" bind:clientWidth={blockWidth}>
		{#each columns as col}
			<div class="mcol">
				{#each col as [ module, perms ]}
					<div class="mob-block">
						<button
							type="button"
							class="mod-name"
							class:closed={collapsed.has( module )}
							aria-expanded={!collapsed.has( module )}
							onclick={() => toggleModule( module )}
						>
							<span class="mod-title">
								<span class="chevron" aria-hidden="true">▾</span>
								{module}
							</span>
							<span class="mod-count">{perms.filter( ( p ) => selectedPerms.has( p.name ) ).length} / {perms.length}</span>
						</button>
						{#if !collapsed.has( module )}
							{#each perms as perm}
								<div class="chkbox">
									<input
										type="checkbox"
										id={perm.name}
										name={perm.name}
										checked={selectedPerms.has( perm.name )}
										onchange={( e : any ) => chkPerm( perm.name, e.target?.checked ?? false )}
									/>
									<label for={perm.name}>
										{perm.description}
									</label>
								</div>
							{/each}
						{/if}
					</div>
				{/each}
			</div>
		{/each}
	</div>
	<div class="buttons">
		{#if oncancel}
			<Button mode="danger" onclick={oncancel}>Cancel</Button>
		{/if}
		{#if onconfirm}
			<Button mode="success" onclick={() => onconfirm( [ ...selectedPerms ] )}>
				Confirm
			</Button>
		{/if}
	</div>
</div>

<style>
.sect {
	display: flex;
	flex-direction: column;
	/* fixed height: the modal must not resize when blocks are collapsed */
	height: 70vh;
	background: var(--liwe3-surface);
	user-select: none;
	overflow: hidden;
}

/* masonry: cards flow top to bottom through CSS columns, no empty gaps */
.toolbar {
	display: flex;
	justify-content: flex-end;
	gap: 0.5rem;
	flex-shrink: 0;
	padding: 0.5rem 0.75rem 0;
}

.tool-btn {
	padding: 0.15rem 0.7rem;
	border: 1px solid var(--liwe3-border-subtle);
	border-radius: var(--liwe3-radius-md);
	background: var(--liwe3-surface-raised);
	color: var(--liwe3-text);
	font-size: var(--liwe3-text-xs, 0.75rem);
	cursor: pointer;
	transition: border-color var(--liwe3-duration-fast, 0.15s), color var(--liwe3-duration-fast, 0.15s);
}

.tool-btn:hover {
	border-color: var(--liwe3-primary);
	color: var(--liwe3-primary);
}

.perms-block {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
	padding: 0.75rem;
	display: flex;
	align-items: flex-start;
	gap: 0.75rem;
	scrollbar-width: thin;
}

.mcol {
	display: flex;
	flex: 1 1 0;
	flex-direction: column;
	gap: 0.75rem;
	min-width: 0;
}

.mob-block {
	width: 100%;
	border: 1px solid var(--liwe3-border-subtle);
	border-radius: var(--liwe3-radius-md);
	background: var(--liwe3-surface-raised);
	overflow: hidden;
}

.mod-name {
	width: 100%;
	border: 0;
	cursor: pointer;
	text-align: left;
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 0.4rem 0.75rem;
	font-size: var(--liwe3-text-sm, 0.875rem);
	font-weight: var(--liwe3-weight-semibold);
	text-transform: uppercase;
	letter-spacing: 0.05em;
	color: var(--liwe3-text);
	background: linear-gradient(180deg, color-mix(in oklch, var(--liwe3-primary) 12%, var(--liwe3-surface-sunken)), var(--liwe3-surface-sunken));
	border-bottom: 2px solid color-mix(in oklch, var(--liwe3-primary) 35%, transparent);
}

.mod-title {
	display: inline-flex;
	align-items: center;
	gap: 0.4rem;
}

.chevron {
	display: inline-block;
	transition: transform var(--liwe3-duration-fast, 0.15s);
}

.mod-name.closed .chevron {
	transform: rotate(-90deg);
}

.mod-name.closed {
	border-bottom-color: transparent;
}

.mod-name:hover {
	color: var(--liwe3-primary);
}

.mod-count {
	padding: 0 0.5rem;
	border-radius: 999px;
	font-size: var(--liwe3-text-xs, 0.75rem);
	font-weight: var(--liwe3-weight-medium);
	letter-spacing: 0;
	color: var(--liwe3-text-muted, var(--liwe3-text));
	background: var(--liwe3-surface);
	border: 1px solid var(--liwe3-border-subtle);
}

.chkbox {
	display: flex;
	align-items: center;
	gap: 0.6rem;
	padding: 0.3rem 0.75rem;
	transition: background var(--liwe3-duration-fast, 0.15s);
}

.chkbox:hover {
	background: color-mix(in oklch, var(--liwe3-primary) 8%, transparent);
}

.chkbox input {
	margin: 0;
	flex: 0 0 auto;
	appearance: auto;
	width: 1rem;
	height: 1rem;
	accent-color: var(--liwe3-primary);
	cursor: pointer;
}

.chkbox label {
	flex: 1;
	cursor: pointer;
	font-size: var(--liwe3-text-sm, 0.875rem) !important;
	color: var(--liwe3-text);
}

.buttons {
	display: flex;
	justify-content: flex-end;
	gap: 0.75rem;
	flex-shrink: 0;
	padding: 0.6rem 0.75rem;
	border-top: 1px solid var(--liwe3-border-subtle);
	background: var(--liwe3-surface-raised);
}
</style>
