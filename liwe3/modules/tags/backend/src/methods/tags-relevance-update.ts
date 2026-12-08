import { LiWEApp, type LiWECtx, LiWEResponse, LiWESysParams, and, eq, isNull, like, or, responseError, responseSuccess, z, zodBoolean } from './utils';
import { ERR_PERMISSION_DENIED, ERR_UNAUTHORIZED, paramsValidation } from '@backend/liwe3';

import { TagUpdateRelevanceResult } from '../types';

/**
 * Schema for Modifies the relevance score for an existing tag-object relationship. The relevance score affects how the tag appears in searches and calculations.
 *
 * @property {string} tag_slug - Tag slug to identify the tag (required)
 * @property {string} id_object - Object identifier (required)
 * @property {string} module - Module name that owns the object (required)
 * @property {number} relevance - New relevance score (0-1) (required)
 */
const TagsRelevanceUpdateSchema = z.object( {
	tag_slug: z.string(),
	id_object: z.string(),
	module: z.string(),
	relevance: z.coerce.number(),
} );

/** Parameters for tags_relevance_update */
export type TagsRelevanceUpdateParams = z.infer<typeof TagsRelevanceUpdateSchema>;

/*=== f2c_start tags_relevance_update_headers ===*/
import { taggables, tags_caller, tags_check_range, tags_get_assignment, tags_get_by_slug, tags_now } from './utils';
/*=== f2c_end tags_relevance_update_headers ===*/

/**
 * Modifies the relevance score for an existing tag-object relationship. The relevance score affects how the tag appears in searches and calculations.
 *
 * @permissions tags.update, tags.admin
 *
 * @param {LiWECtx} ctx - The request context (ctx.app for db/kv/cfg, ctx.user() for the current user)
 * @param {TagsRelevanceUpdateParams} params - Request parameters
 * @param {string} params.tag_slug - Tag slug to identify the tag
 * @param {string} params.id_object - Object identifier
 * @param {string} params.module - Module name that owns the object
 * @param {number} params.relevance - New relevance score (0-1)
 * @param {LiWESysParams} [sys] - System parameters for tracking and metadata
 *
 * @returns {Promise<LiWEResponse<TagUpdateRelevanceResult>>} Result object with success status and data or error details
 */
export const tags_relevance_update = async ( ctx : LiWECtx, params : TagsRelevanceUpdateParams, sys? : LiWESysParams ) : Promise<LiWEResponse<TagUpdateRelevanceResult>> => {
	const validation = paramsValidation<TagsRelevanceUpdateParams>( TagsRelevanceUpdateSchema as any, params );
	if ( !validation.success ) return validation.error;

	const { tag_slug, id_object, module, relevance } = validation.data;

	/*=== f2c_start tags_relevance_update ===*/
	const err = tags_check_range( 'relevance', relevance, 0, 1 );
	if ( err ) return responseError( err, 400, 'VALIDATION_ERROR' );

	const { domain, id_user } = await tags_caller( ctx );

	const tag = await tags_get_by_slug( ctx, domain, tag_slug );
	if ( !tag ) return responseError( `Tag with slug '${tag_slug}' not found`, 404, 'TAG_NOT_FOUND' );

	const assignment = await tags_get_assignment( ctx, tag.id, module, id_object );
	if ( !assignment ) return responseError( 'Tag assignment not found for this object', 404, 'TAG_ASSIGNMENT_NOT_FOUND' );

	await ctx.app.db
		.update( taggables )
		.set( { relevance_score: relevance, updated: tags_now(), updated_by: id_user } )
		.where( eq( taggables.id, assignment.id ) )
		.run();

	const updated = await ctx.app.db.select().from( taggables ).where( eq( taggables.id, assignment.id ) ).get();

	return responseSuccess( { updated } );
	/*=== f2c_end tags_relevance_update ===*/
};
