/**
 * @fileoverview Common utilities for tags module methods
 */

// Core imports
export { LiWEApp, LiWEResponse, LiWESysParams, responseError, responseSuccess, zodBoolean } from '@backend/liwe3';
export type { LiWECtx } from '@backend/liwe3';

// Database operation imports
export { eq, and, ne, desc, asc, count, avg, sql, inArray, or, like, isNull } from 'drizzle-orm';

// Schema imports
// == Import your schema tables here

// Zod for validation
export { z } from 'zod';

/*=== f2c_start utils ===*/
import type { LiWECtx } from '@backend/liwe3';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { taggables, tags } from '../schema';

export { notInArray } from 'drizzle-orm';
export { mkid, slugify } from '@backend/liwe3';
export { taggables, tags } from '../schema';
export type { TagDB, TaggableDB } from '../schema';

/** Domain used when the caller has no user (e.g. a system call) */
export const TAGS_DEFAULT_DOMAIN = '_';

/** Max bound parameters per query is 100 on D1: keep id lists well below it */
export const TAGS_IDS_CHUNK_SIZE = 50;

/** Fields of the tags table returned by the listing methods */
export const TAG_FIELDS = {
	id: tags.id,
	name: tags.name,
	slug: tags.slug,
	description: tags.description,
	color: tags.color,
	category: tags.category,
	weight: tags.weight,
	is_active: tags.is_active,
	created: tags.created,
	updated: tags.updated,
	updated_by: tags.updated_by,
	domain: tags.domain,
};

/**
 * Returns the identity of the caller: its domain (tags are domain scoped) and its user id.
 *
 * @param ctx - The request context
 * @returns The caller domain (`_` when there is no user) and user id (undefined when there is no user)
 */
export const tags_caller = async ( ctx : LiWECtx ) : Promise<{ domain : string; id_user : string | undefined }> => {
	const user = await ctx.user();

	return { domain: user?.domain ?? TAGS_DEFAULT_DOMAIN, id_user: user?.id };
};

/**
 * Finds a tag of a domain by its slug.
 *
 * @param ctx - The request context
 * @param domain - The tag domain
 * @param slug - The tag slug
 * @returns The tag, or undefined when the domain has no tag with that slug
 */
export const tags_get_by_slug = async ( ctx : LiWECtx, domain : string, slug : string ) => {
	return ctx.app.db.select().from( tags ).where( and( eq( tags.domain, domain ), eq( tags.slug, slug ) ) ).get();
};

/**
 * Finds the tags of a domain matching a list of slugs.
 *
 * @param ctx - The request context
 * @param domain - The tag domain
 * @param slugs - The tag slugs
 * @param active_only - When true, inactive tags are skipped
 * @returns The tags found (missing slugs are simply absent)
 */
export const tags_get_by_slugs = async ( ctx : LiWECtx, domain : string, slugs : string[], active_only = false ) => {
	if ( !slugs.length ) return [];

	const found = [];
	for ( const chunk of tags_chunk( [ ...new Set( slugs ) ], TAGS_IDS_CHUNK_SIZE ) ) {
		const conds = [ eq( tags.domain, domain ), inArray( tags.slug, chunk ) ];
		if ( active_only ) conds.push( eq( tags.is_active, true ) );

		found.push( ...await ctx.app.db.select().from( tags ).where( and( ...conds ) ).all() );
	}

	return found;
};

/**
 * Finds the assignment of a tag to an object.
 *
 * @param ctx - The request context
 * @param tag_id - The tag id
 * @param module - The module owning the object
 * @param id_object - The object id
 * @returns The assignment, or undefined when the object does not carry the tag
 */
export const tags_get_assignment = async ( ctx : LiWECtx, tag_id : string, module : string, id_object : string ) => {
	return ctx.app.db.select().from( taggables ).where(
		and( eq( taggables.tag_id, tag_id ), eq( taggables.module, module ), eq( taggables.id_object, id_object ) ),
	).get();
};

/**
 * Splits a list in chunks of at most `size` items.
 *
 * @param items - The list to split
 * @param size - Max items per chunk
 * @returns The chunks
 */
export const tags_chunk = <T>( items : T[], size : number ) : T[][] => {
	const out : T[][] = [];
	for ( let i = 0; i < items.length; i += size ) out.push( items.slice( i, i + size ) );

	return out;
};

/**
 * Returns a "range" validation error message, or undefined when the value is inside [min, max].
 *
 * @param name - The parameter name
 * @param value - The value to check (undefined is always valid)
 * @param min - The min value (inclusive)
 * @param max - The max value (inclusive)
 * @returns The error message or undefined
 */
export const tags_check_range = ( name : string, value : number | undefined, min : number, max : number ) : string | undefined => {
	if ( value === undefined ) return undefined;
	if ( Number.isNaN( value ) || value < min || value > max ) return `${name} must be between ${min} and ${max}`;

	return undefined;
};

/** SQL expression for "now", in the same format as the CURRENT_TIMESTAMP column defaults */
export const tags_now = () => sql`CURRENT_TIMESTAMP`;
/*=== f2c_end utils ===*/
