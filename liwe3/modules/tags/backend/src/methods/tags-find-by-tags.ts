import { LiWEApp, type LiWECtx, LiWEResponse, LiWESysParams, and, eq, isNull, like, or, responseError, responseSuccess, z, zodBoolean } from './utils';
import { ERR_PERMISSION_DENIED, ERR_UNAUTHORIZED, paramsValidation } from '@backend/liwe3';

import { TagFindByTagsResult } from '../types';

/**
 * Schema for Searches for objects within a target module that are tagged with the specified tags. Can match objects that have 'any' or 'all' of the provided tags, and calculates affinity scores based on tag weights and relevance scores.
 *
 * @property {string[]} tag_slugs - Array of tag slugs to search for (min 1 required) (required)
 * @property {string} target_module - Module to search within (required)
 * @property {[string]} match_type - Whether to match 'any' or 'all' tags
 * @property {[number]} min_affinity_score - Minimum affinity score for results (0+)
 * @property {[number]} limit - Maximum results to return (1-100)
 * @property {[string[]]} exclude_objects - Object IDs to exclude from results
 * @property {[boolean]} active_tags_only - Whether to consider only active tags
 */
const TagsFindByTagsSchema = z.object( {
	tag_slugs: z.string().array(),
	target_module: z.string(),
	match_type: z.string().optional().default( 'any' ),
	min_affinity_score: z.coerce.number().optional().default( 0.1 ),
	limit: z.coerce.number().optional().default( 20 ),
	exclude_objects: z.string().array().optional(),
	active_tags_only: zodBoolean.optional().default( true ),
} );

/** Parameters for tags_find_by_tags */
export type TagsFindByTagsParams = z.infer<typeof TagsFindByTagsSchema>;

/*=== f2c_start tags_find_by_tags_headers ===*/
import { count, desc, inArray, notInArray, sql, taggables, tags, tags_caller, tags_check_range, tags_get_by_slugs } from './utils';
/*=== f2c_end tags_find_by_tags_headers ===*/

/**
 * Searches for objects within a target module that are tagged with the specified tags. Can match objects that have 'any' or 'all' of the provided tags, and calculates affinity scores based on tag weights and relevance scores.
 *
 * @permissions logged
 *
 * @param {LiWECtx} ctx - The request context (ctx.app for db/kv/cfg, ctx.user() for the current user)
 * @param {TagsFindByTagsParams} params - Request parameters
 * @param {string[]} params.tag_slugs - Array of tag slugs to search for (min 1 required)
 * @param {string} params.target_module - Module to search within
 * @param {string} ?params.match_type - Whether to match 'any' or 'all' tags
 * @param {number} ?params.min_affinity_score - Minimum affinity score for results (0+)
 * @param {number} ?params.limit - Maximum results to return (1-100)
 * @param {string[]} ?params.exclude_objects - Object IDs to exclude from results
 * @param {boolean} ?params.active_tags_only - Whether to consider only active tags
 * @param {LiWESysParams} [sys] - System parameters for tracking and metadata
 *
 * @returns {Promise<LiWEResponse<TagFindByTagsResult>>} Result object with success status and data or error details
 */
export const tags_find_by_tags = async ( ctx : LiWECtx, params : TagsFindByTagsParams, sys? : LiWESysParams ) : Promise<LiWEResponse<TagFindByTagsResult>> => {
	const validation = paramsValidation<TagsFindByTagsParams>( TagsFindByTagsSchema as any, params );
	if ( !validation.success ) return validation.error;

	const { tag_slugs, target_module, match_type, min_affinity_score, limit, exclude_objects, active_tags_only } = validation.data;

	/*=== f2c_start tags_find_by_tags ===*/
	if ( !tag_slugs.length ) return responseError( 'At least one tag slug is required', 400, 'VALIDATION_ERROR' );
	if ( match_type !== 'any' && match_type !== 'all' ) return responseError( 'match_type must be any or all', 400, 'VALIDATION_ERROR' );

	const err = tags_check_range( 'limit', limit, 1, 100 ) ?? tags_check_range( 'min_affinity_score', min_affinity_score, 0, Number.MAX_VALUE );
	if ( err ) return responseError( err, 400, 'VALIDATION_ERROR' );

	const { domain } = await tags_caller( ctx );

	const target_tags = await tags_get_by_slugs( ctx, domain, tag_slugs, active_tags_only !== false );
	if ( !target_tags.length ) return responseError( 'No valid tags found', 404, 'NO_VALID_TAGS' );

	const conds = [ eq( taggables.module, target_module ), inArray( taggables.tag_id, target_tags.map( ( t ) => t.id ) ) ];
	if ( exclude_objects?.length ) conds.push( notInArray( taggables.id_object, exclude_objects ) );

	const score = sql<number>`SUM( COALESCE( ${taggables.relevance_score}, 1 ) * COALESCE( ${tags.weight}, 1 ) )`;

	const having = [];
	if ( match_type === 'all' ) having.push( sql`COUNT( DISTINCT ${tags.id} ) = ${target_tags.length}` );
	if ( min_affinity_score > 0 ) having.push( sql`${score} >= ${min_affinity_score}` );

	const objects = await ctx.app.db
		.select( {
			module: taggables.module,
			id_object: taggables.id_object,
			affinityScore: score,
			matchingTags: count( tags.id ),
			tagDetails: sql<string>`GROUP_CONCAT( ${tags.name} || ':' || COALESCE( ${taggables.relevance_score}, 1 ) )`,
		} )
		.from( taggables )
		.innerJoin( tags, eq( taggables.tag_id, tags.id ) )
		.where( and( ...conds ) )
		.groupBy( taggables.module, taggables.id_object )
		.having( having.length ? and( ...having ) : undefined )
		.orderBy( desc( score ), taggables.id_object )
		.limit( limit )
		.all();

	return responseSuccess( { objects } );
	/*=== f2c_end tags_find_by_tags ===*/
};
