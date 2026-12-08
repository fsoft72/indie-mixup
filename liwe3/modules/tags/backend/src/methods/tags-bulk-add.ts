import { LiWEApp, type LiWECtx, LiWEResponse, LiWESysParams, and, eq, isNull, like, or, responseError, responseSuccess, z, zodBoolean } from './utils';
import { ERR_PERMISSION_DENIED, ERR_UNAUTHORIZED, paramsValidation } from '@backend/liwe3';

import { TagBulkAddResult } from '../types';

/**
 * Schema for Efficiently assigns multiple tags to a single object in a single operation. Can optionally overwrite existing tag assignments and provides detailed results about successes and failures.
 *
 * @property {string[]} tag_slugs - Array of tag slugs to add (min 1 required) (required)
 * @property {string} id_object - Object identifier (required)
 * @property {string} module - Module name that owns the object (required)
 * @property {[number]} relevance - Relevance score for all tags (0-1, default 1.0)
 * @property {[boolean]} auto_tagged - Whether tags were auto-assigned
 * @property {[boolean]} overwrite_existing - Whether to remove existing tags first
 */
const TagsBulkAddSchema = z.object( {
	tag_slugs: z.string().array(),
	id_object: z.string(),
	module: z.string(),
	relevance: z.coerce.number().optional().default( 1.0 ),
	auto_tagged: zodBoolean.optional().default( false ),
	overwrite_existing: zodBoolean.optional().default( false ),
} );

/** Parameters for tags_bulk_add */
export type TagsBulkAddParams = z.infer<typeof TagsBulkAddSchema>;

/*=== f2c_start tags_bulk_add_headers ===*/
import type { TaggableDB } from './utils';
import { inArray, mkid, taggables, tags, tags_caller, tags_check_range, tags_get_assignment, tags_get_by_slugs } from './utils';
/*=== f2c_end tags_bulk_add_headers ===*/

/**
 * Efficiently assigns multiple tags to a single object in a single operation. Can optionally overwrite existing tag assignments and provides detailed results about successes and failures.
 *
 * @permissions tags.admin
 *
 * @param {LiWECtx} ctx - The request context (ctx.app for db/kv/cfg, ctx.user() for the current user)
 * @param {TagsBulkAddParams} params - Request parameters
 * @param {string[]} params.tag_slugs - Array of tag slugs to add (min 1 required)
 * @param {string} params.id_object - Object identifier
 * @param {string} params.module - Module name that owns the object
 * @param {number} ?params.relevance - Relevance score for all tags (0-1, default 1.0)
 * @param {boolean} ?params.auto_tagged - Whether tags were auto-assigned
 * @param {boolean} ?params.overwrite_existing - Whether to remove existing tags first
 * @param {LiWESysParams} [sys] - System parameters for tracking and metadata
 *
 * @returns {Promise<LiWEResponse<TagBulkAddResult>>} Result object with success status and data or error details
 */
export const tags_bulk_add = async ( ctx : LiWECtx, params : TagsBulkAddParams, sys? : LiWESysParams ) : Promise<LiWEResponse<TagBulkAddResult>> => {
	const validation = paramsValidation<TagsBulkAddParams>( TagsBulkAddSchema as any, params );
	if ( !validation.success ) return validation.error;

	const { tag_slugs, id_object, module, relevance, auto_tagged, overwrite_existing } = validation.data;

	/*=== f2c_start tags_bulk_add ===*/
	if ( !tag_slugs.length ) return responseError( 'At least one tag slug is required', 400, 'VALIDATION_ERROR' );

	const err = tags_check_range( 'relevance', relevance, 0, 1 );
	if ( err ) return responseError( err, 400, 'VALIDATION_ERROR' );

	const { domain, id_user } = await tags_caller( ctx );

	const target_tags = await tags_get_by_slugs( ctx, domain, tag_slugs );
	const found = new Set( target_tags.map( ( t ) => t.slug ) );
	const missing = [ ...new Set( tag_slugs ) ].filter( ( s ) => !found.has( s ) );
	if ( missing.length ) return responseError( `Tags not found: ${missing.join( ', ' )}`, 404, 'TAGS_NOT_FOUND' );

	if ( overwrite_existing ) {
		// only the assignments of this domain: the same object id may carry tags of other domains
		const domain_tags = ctx.app.db.select( { id: tags.id } ).from( tags ).where( eq( tags.domain, domain ) );
		await ctx.app.db.delete( taggables ).where(
			and( eq( taggables.module, module ), eq( taggables.id_object, id_object ), inArray( taggables.tag_id, domain_tags ) ),
		).run();
	}

	const tagged : { tag_slug : string; result : TaggableDB }[] = [];
	const errors : { tag_slug : string; error : string }[] = [];

	for ( const tag of target_tags ) {
		if ( await tags_get_assignment( ctx, tag.id, module, id_object ) ) {
			errors.push( { tag_slug: tag.slug, error: 'Already tagged' } );
			continue;
		}

		const id = mkid( 'tgb' );
		await ctx.app.db.insert( taggables ).values( {
			id,
			tag_id: tag.id,
			module,
			id_object,
			relevance_score: relevance ?? 1.0,
			updated_by: id_user,
			auto_tagged: auto_tagged ?? false,
		} ).run();

		const result = await ctx.app.db.select().from( taggables ).where( eq( taggables.id, id ) ).get();
		if ( result ) tagged.push( { tag_slug: tag.slug, result } );
		else errors.push( { tag_slug: tag.slug, error: 'Could not tag the object' } );
	}

	return responseSuccess( { tagged, errors, summary: `${tagged.length} tags added, ${errors.length} errors` } );
	/*=== f2c_end tags_bulk_add ===*/
};
