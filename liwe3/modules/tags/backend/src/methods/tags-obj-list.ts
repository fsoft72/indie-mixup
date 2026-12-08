import { LiWEApp, type LiWECtx, LiWEResponse, LiWESysParams, and, eq, isNull, like, or, responseError, responseSuccess, z, zodBoolean } from './utils';
import { ERR_PERMISSION_DENIED, ERR_UNAUTHORIZED, paramsValidation } from '@backend/liwe3';

import { TagListByObjectResult } from '../types';

/**
 * Schema for Returns a list of all tags associated with an object, including tag details and assignment metadata like relevance scores and creation timestamps.
 *
 * @property {string} id_object - Required object identifier (required)
 * @property {string} module - Required module name that owns the object (required)
 * @property {[boolean]} active_only - Whether to include only active tags (default true)
 */
const TagsObjListSchema = z.object( {
	id_object: z.string(),
	module: z.string(),
	active_only: zodBoolean.optional().default( true ),
} );

/** Parameters for tags_obj_list */
export type TagsObjListParams = z.infer<typeof TagsObjListSchema>;

/*=== f2c_start tags_obj_list_headers ===*/
import { desc, taggables, tags, tags_caller } from './utils';
/*=== f2c_end tags_obj_list_headers ===*/

/**
 * Returns a list of all tags associated with an object, including tag details and assignment metadata like relevance scores and creation timestamps.
 *
 * @permissions logged
 *
 * @param {LiWECtx} ctx - The request context (ctx.app for db/kv/cfg, ctx.user() for the current user)
 * @param {TagsObjListParams} params - Request parameters
 * @param {string} params.id_object - Required object identifier
 * @param {string} params.module - Required module name that owns the object
 * @param {boolean} ?params.active_only - Whether to include only active tags (default true)
 * @param {LiWESysParams} [sys] - System parameters for tracking and metadata
 *
 * @returns {Promise<LiWEResponse<TagListByObjectResult>>} Result object with success status and data or error details
 */
export const tags_obj_list = async ( ctx : LiWECtx, params : TagsObjListParams, sys? : LiWESysParams ) : Promise<LiWEResponse<TagListByObjectResult>> => {
	const validation = paramsValidation<TagsObjListParams>( TagsObjListSchema as any, params );
	if ( !validation.success ) return validation.error;

	const { id_object, module, active_only } = validation.data;

	/*=== f2c_start tags_obj_list ===*/
	const { domain } = await tags_caller( ctx );

	const conds = [ eq( tags.domain, domain ), eq( taggables.module, module ), eq( taggables.id_object, id_object ) ];
	if ( active_only ) conds.push( eq( tags.is_active, true ) );

	const rows = await ctx.app.db
		.select( {
			tagId: tags.id,
			tagName: tags.name,
			tagSlug: tags.slug,
			category: tags.category,
			color: tags.color,
			weight: tags.weight,
			relevanceScore: taggables.relevance_score,
			created: taggables.created,
			updated: taggables.updated,
			updated_by: taggables.updated_by,
			auto_tagged: taggables.auto_tagged,
		} )
		.from( taggables )
		.innerJoin( tags, eq( taggables.tag_id, tags.id ) )
		.where( and( ...conds ) )
		.orderBy( desc( taggables.relevance_score ), tags.name )
		.all();

	return responseSuccess( { tags: rows } );
	/*=== f2c_end tags_obj_list ===*/
};
