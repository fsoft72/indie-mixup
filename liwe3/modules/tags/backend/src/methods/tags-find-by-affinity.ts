import { LiWEApp, type LiWECtx, LiWEResponse, LiWESysParams, and, eq, isNull, like, or, responseError, responseSuccess, z, zodBoolean } from './utils';
import { ERR_PERMISSION_DENIED, ERR_UNAUTHORIZED, paramsValidation } from '@backend/liwe3';

import { TagFindByAffinityResult } from '../types';

/**
 * Schema for Finds objects in the target module that share tags with the source object, calculating affinity scores based on shared tag relevance and weights. Useful for finding similar or related objects.
 *
 * @property {string} source_id_object - Source object ID to find similar objects for (required)
 * @property {string} source_module - Module containing the source object (required)
 * @property {string} target_module - Module to search for similar objects in (required)
 * @property {[number]} min_affinity_score - Minimum affinity score (0+, default 0.3)
 * @property {[number]} limit - Maximum results to return (1-100, default 10)
 * @property {[string[]]} exclude_objects - Object IDs to exclude from results
 */
const TagsFindByAffinitySchema = z.object( {
	source_id_object: z.string(),
	source_module: z.string(),
	target_module: z.string(),
	min_affinity_score: z.coerce.number().optional().default( 0.3 ),
	limit: z.coerce.number().optional().default( 10 ),
	exclude_objects: z.string().array().optional(),
} );

/** Parameters for tags_find_by_affinity */
export type TagsFindByAffinityParams = z.infer<typeof TagsFindByAffinitySchema>;

/*=== f2c_start tags_find_by_affinity_headers ===*/
import { alias } from 'drizzle-orm/sqlite-core';
import { count, desc, ne, notInArray, sql, taggables, tags, tags_caller, tags_check_range } from './utils';
/*=== f2c_end tags_find_by_affinity_headers ===*/

/**
 * Finds objects in the target module that share tags with the source object, calculating affinity scores based on shared tag relevance and weights. Useful for finding similar or related objects.
 *
 * @permissions logged
 *
 * @param {LiWECtx} ctx - The request context (ctx.app for db/kv/cfg, ctx.user() for the current user)
 * @param {TagsFindByAffinityParams} params - Request parameters
 * @param {string} params.source_id_object - Source object ID to find similar objects for
 * @param {string} params.source_module - Module containing the source object
 * @param {string} params.target_module - Module to search for similar objects in
 * @param {number} ?params.min_affinity_score - Minimum affinity score (0+, default 0.3)
 * @param {number} ?params.limit - Maximum results to return (1-100, default 10)
 * @param {string[]} ?params.exclude_objects - Object IDs to exclude from results
 * @param {LiWESysParams} [sys] - System parameters for tracking and metadata
 *
 * @returns {Promise<LiWEResponse<TagFindByAffinityResult>>} Result object with success status and data or error details
 */
export const tags_find_by_affinity = async ( ctx : LiWECtx, params : TagsFindByAffinityParams, sys? : LiWESysParams ) : Promise<LiWEResponse<TagFindByAffinityResult>> => {
	const validation = paramsValidation<TagsFindByAffinityParams>( TagsFindByAffinitySchema as any, params );
	if ( !validation.success ) return validation.error;

	const { source_id_object, source_module, target_module, min_affinity_score, limit, exclude_objects } = validation.data;

	/*=== f2c_start tags_find_by_affinity ===*/
	const err = tags_check_range( 'limit', limit, 1, 100 ) ?? tags_check_range( 'min_affinity_score', min_affinity_score, 0, Number.MAX_VALUE );
	if ( err ) return responseError( err, 400, 'VALIDATION_ERROR' );

	const { domain } = await tags_caller( ctx );

	const source = alias( taggables, 'source_tags' );
	const target = alias( taggables, 'target_tags' );

	const conds = [ eq( tags.domain, domain ), eq( tags.is_active, true ), eq( target.module, target_module ) ];
	// the source object never matches itself
	if ( target_module === source_module ) conds.push( ne( target.id_object, source_id_object ) );
	if ( exclude_objects?.length ) conds.push( notInArray( target.id_object, exclude_objects ) );

	const score = sql<number>`SUM( COALESCE( ${source.relevance_score}, 1 ) * COALESCE( ${target.relevance_score}, 1 ) * COALESCE( ${tags.weight}, 1 ) )`;

	const objects = await ctx.app.db
		.select( {
			module: target.module,
			id_object: target.id_object,
			affinityScore: score,
			matchingTags: count( tags.id ),
			tagDetails: sql<string>`GROUP_CONCAT( ${tags.name} || ':' || COALESCE( ${target.relevance_score}, 1 ) )`,
		} )
		.from( target )
		.innerJoin( tags, eq( target.tag_id, tags.id ) )
		.innerJoin( source, and( eq( source.tag_id, tags.id ), eq( source.module, source_module ), eq( source.id_object, source_id_object ) ) )
		.where( and( ...conds ) )
		.groupBy( target.module, target.id_object )
		.having( sql`${score} >= ${min_affinity_score}` )
		.orderBy( desc( score ), target.id_object )
		.limit( limit )
		.all();

	return responseSuccess( { objects } );
	/*=== f2c_end tags_find_by_affinity ===*/
};
