import { LiWEApp, type LiWECtx, LiWEResponse, LiWESysParams, and, eq, isNull, like, or, responseError, responseSuccess, z, zodBoolean } from './utils';
import { ERR_PERMISSION_DENIED, ERR_UNAUTHORIZED, paramsValidation } from '@backend/liwe3';

import { TagBulkRemoveResult } from '../types';

/**
 * Schema for Efficiently removes multiple tag assignments from a single object. Only removes tags that actually exist and are assigned to the object.
 *
 * @property {string[]} tag_slugs - Array of tag slugs to remove (min 1 required) (required)
 * @property {string} id_object - Object identifier (required)
 * @property {string} module - Module name that owns the object (required)
 */
const TagsBulkDelSchema = z.object( {
	tag_slugs: z.string().array(),
	id_object: z.string(),
	module: z.string(),
} );

/** Parameters for tags_bulk_del */
export type TagsBulkDelParams = z.infer<typeof TagsBulkDelSchema>;

/*=== f2c_start tags_bulk_del_headers ===*/
import { inArray, taggables, tags_caller, tags_get_by_slugs } from './utils';
/*=== f2c_end tags_bulk_del_headers ===*/

/**
 * Efficiently removes multiple tag assignments from a single object. Only removes tags that actually exist and are assigned to the object.
 *
 * @permissions tags.admin
 *
 * @param {LiWECtx} ctx - The request context (ctx.app for db/kv/cfg, ctx.user() for the current user)
 * @param {TagsBulkDelParams} params - Request parameters
 * @param {string[]} params.tag_slugs - Array of tag slugs to remove (min 1 required)
 * @param {string} params.id_object - Object identifier
 * @param {string} params.module - Module name that owns the object
 * @param {LiWESysParams} [sys] - System parameters for tracking and metadata
 *
 * @returns {Promise<LiWEResponse<TagBulkRemoveResult>>} Result object with success status and data or error details
 */
export const tags_bulk_del = async ( ctx : LiWECtx, params : TagsBulkDelParams, sys? : LiWESysParams ) : Promise<LiWEResponse<TagBulkRemoveResult>> => {
	const validation = paramsValidation<TagsBulkDelParams>( TagsBulkDelSchema as any, params );
	if ( !validation.success ) return validation.error;

	const { tag_slugs, id_object, module } = validation.data;

	/*=== f2c_start tags_bulk_del ===*/
	if ( !tag_slugs.length ) return responseError( 'At least one tag slug is required', 400, 'VALIDATION_ERROR' );

	const { domain } = await tags_caller( ctx );

	const target_tags = await tags_get_by_slugs( ctx, domain, tag_slugs );
	if ( !target_tags.length ) return responseError( 'No valid tags found', 404, 'NO_VALID_TAGS' );

	const where = and(
		eq( taggables.module, module ),
		eq( taggables.id_object, id_object ),
		inArray( taggables.tag_id, target_tags.map( ( t ) => t.id ) ),
	);

	const assigned = await ctx.app.db.select( { id: taggables.id } ).from( taggables ).where( where ).all();
	if ( assigned.length ) await ctx.app.db.delete( taggables ).where( where ).run();

	return responseSuccess( { removed_count: assigned.length, message: `Removed ${assigned.length} tags from ${module}:${id_object}` } );
	/*=== f2c_end tags_bulk_del ===*/
};
