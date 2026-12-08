import { LiWEApp, type LiWECtx, LiWEResponse, LiWESysParams, and, eq, isNull, like, or, responseError, responseSuccess, z, zodBoolean } from './utils';
import { ERR_PERMISSION_DENIED, ERR_UNAUTHORIZED, paramsValidation } from '@backend/liwe3';

import { TagListByModuleResult } from '../types';

/**
 * Schema for Retrieves objects from a specific module along with their tag counts, average relevance scores, and tag lists. Useful for getting an overview of how objects in a module are tagged.
 *
 * @property {string} module - Module name to search within (required)
 * @property {[string[]]} tag_slugs - Optional tag slugs to filter by
 * @property {[number]} min_tag_count - Minimum number of tags an object must have
 * @property {[number]} max_tag_count - Optional maximum number of tags an object can have
 * @property {[number]} limit - Maximum results to return (1-1000, default 100)
 * @property {[number]} offset - Results offset for pagination (0+, default 0)
 */
const TagsListByModuleSchema = z.object( {
	module: z.string(),
	tag_slugs: z.string().array().optional(),
	min_tag_count: z.coerce.number().optional().default( 0 ),
	max_tag_count: z.coerce.number().optional(),
	limit: z.coerce.number().optional().default( 100 ),
	offset: z.coerce.number().optional().default( 0 ),
} );

/** Parameters for tags_list_by_module */
export type TagsListByModuleParams = z.infer<typeof TagsListByModuleSchema>;

/*=== f2c_start tags_list_by_module_headers ===*/
import { avg, count, desc, inArray, sql, taggables, tags, tags_caller, tags_check_range } from './utils';
/*=== f2c_end tags_list_by_module_headers ===*/

/**
 * Retrieves objects from a specific module along with their tag counts, average relevance scores, and tag lists. Useful for getting an overview of how objects in a module are tagged.
 *
 * @permissions logged
 *
 * @param {LiWECtx} ctx - The request context (ctx.app for db/kv/cfg, ctx.user() for the current user)
 * @param {TagsListByModuleParams} params - Request parameters
 * @param {string} params.module - Module name to search within
 * @param {string[]} ?params.tag_slugs - Optional tag slugs to filter by
 * @param {number} ?params.min_tag_count - Minimum number of tags an object must have
 * @param {number} ?params.max_tag_count - Optional maximum number of tags an object can have
 * @param {number} ?params.limit - Maximum results to return (1-1000, default 100)
 * @param {number} ?params.offset - Results offset for pagination (0+, default 0)
 * @param {LiWESysParams} [sys] - System parameters for tracking and metadata
 *
 * @returns {Promise<LiWEResponse<TagListByModuleResult>>} Result object with success status and data or error details
 */
export const tags_list_by_module = async ( ctx : LiWECtx, params : TagsListByModuleParams, sys? : LiWESysParams ) : Promise<LiWEResponse<TagListByModuleResult>> => {
	const validation = paramsValidation<TagsListByModuleParams>( TagsListByModuleSchema as any, params );
	if ( !validation.success ) return validation.error;

	const { module, tag_slugs, min_tag_count, max_tag_count, limit, offset } = validation.data;

	/*=== f2c_start tags_list_by_module ===*/
	const err = tags_check_range( 'limit', limit, 1, 1000 )
		?? tags_check_range( 'offset', offset, 0, Number.MAX_SAFE_INTEGER )
		?? tags_check_range( 'min_tag_count', min_tag_count, 0, Number.MAX_SAFE_INTEGER )
		?? tags_check_range( 'max_tag_count', max_tag_count, 0, Number.MAX_SAFE_INTEGER );
	if ( err ) return responseError( err, 400, 'VALIDATION_ERROR' );

	const { domain } = await tags_caller( ctx );

	const conds = [ eq( tags.domain, domain ), eq( taggables.module, module ) ];
	if ( tag_slugs?.length ) conds.push( inArray( tags.slug, tag_slugs ) );

	const having = [];
	if ( min_tag_count > 0 ) having.push( sql`COUNT( ${taggables.tag_id} ) >= ${min_tag_count}` );
	if ( max_tag_count !== undefined ) having.push( sql`COUNT( ${taggables.tag_id} ) <= ${max_tag_count}` );

	const objects = await ctx.app.db
		.select( {
			id_object: taggables.id_object,
			tagCount: count( taggables.tag_id ),
			avgRelevance: avg( taggables.relevance_score ),
			tagList: sql<string>`GROUP_CONCAT( ${tags.name} )`,
			tagSlugs: sql<string>`GROUP_CONCAT( ${tags.slug} )`,
		} )
		.from( taggables )
		.innerJoin( tags, eq( taggables.tag_id, tags.id ) )
		.where( and( ...conds ) )
		.groupBy( taggables.id_object )
		.having( having.length ? and( ...having ) : undefined )
		.orderBy( desc( count( taggables.tag_id ) ), taggables.id_object )
		.limit( limit )
		.offset( offset )
		.all();

	return responseSuccess( { objects } );
	/*=== f2c_end tags_list_by_module ===*/
};
