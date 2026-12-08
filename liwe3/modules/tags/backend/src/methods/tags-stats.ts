import { LiWEApp, type LiWECtx, LiWEResponse, LiWESysParams, and, eq, isNull, like, or, responseError, responseSuccess, z, zodBoolean } from './utils';
import { ERR_PERMISSION_DENIED, ERR_UNAUTHORIZED, paramsValidation } from '@backend/liwe3';

import { TagStatsResult } from '../types';

/**
 * Schema for Provides detailed statistics about tag usage including total usage counts, average relevance scores, module breakdown, and auto vs manual tagging ratios.
 *
 * @property {[string]} tag_slug - Optional specific tag slug to get stats for
 * @property {[string]} category - Optional category filter
 * @property {[string]} module - Optional module filter
 * @property {[boolean]} include_inactive - Whether to include inactive tags
 * @property {[number]} limit - Maximum results to return (1-100, default 20)
 */
const TagsStatsSchema = z.object( {
	tag_slug: z.string().optional(),
	category: z.string().optional(),
	module: z.string().optional(),
	include_inactive: zodBoolean.optional().default( false ),
	limit: z.coerce.number().optional().default( 20 ),
} );

/** Parameters for tags_stats */
export type TagsStatsParams = z.infer<typeof TagsStatsSchema>;

/*=== f2c_start tags_stats_headers ===*/
import { TAGS_IDS_CHUNK_SIZE, avg, count, desc, inArray, sql, taggables, tags, tags_caller, tags_check_range, tags_chunk } from './utils';
/*=== f2c_end tags_stats_headers ===*/

/**
 * Provides detailed statistics about tag usage including total usage counts, average relevance scores, module breakdown, and auto vs manual tagging ratios.
 *
 * @permissions logged
 *
 * @param {LiWECtx} ctx - The request context (ctx.app for db/kv/cfg, ctx.user() for the current user)
 * @param {TagsStatsParams} params - Request parameters
 * @param {string} ?params.tag_slug - Optional specific tag slug to get stats for
 * @param {string} ?params.category - Optional category filter
 * @param {string} ?params.module - Optional module filter
 * @param {boolean} ?params.include_inactive - Whether to include inactive tags
 * @param {number} ?params.limit - Maximum results to return (1-100, default 20)
 * @param {LiWESysParams} [sys] - System parameters for tracking and metadata
 *
 * @returns {Promise<LiWEResponse<TagStatsResult>>} Result object with success status and data or error details
 */
export const tags_stats = async ( ctx : LiWECtx, params : TagsStatsParams, sys? : LiWESysParams ) : Promise<LiWEResponse<TagStatsResult>> => {
	const validation = paramsValidation<TagsStatsParams>( TagsStatsSchema as any, params );
	if ( !validation.success ) return validation.error;

	const { tag_slug, category, module, include_inactive, limit } = validation.data;

	/*=== f2c_start tags_stats ===*/
	const err = tags_check_range( 'limit', limit, 1, 100 );
	if ( err ) return responseError( err, 400, 'VALIDATION_ERROR' );

	const { domain } = await tags_caller( ctx );

	const conds = [ eq( tags.domain, domain ) ];
	if ( !include_inactive ) conds.push( eq( tags.is_active, true ) );
	if ( category ) conds.push( eq( tags.category, category ) );
	if ( tag_slug ) conds.push( eq( tags.slug, tag_slug ) );

	// the module filter belongs to the join: tags never used in that module still appear with 0 usage
	const join_on = module ? and( eq( tags.id, taggables.tag_id ), eq( taggables.module, module ) ) : eq( tags.id, taggables.tag_id );

	const rows = await ctx.app.db
		.select( {
			tagId: tags.id,
			tagName: tags.name,
			tagSlug: tags.slug,
			category: tags.category,
			weight: tags.weight,
			totalUsage: count( taggables.id ),
			avgRelevance: avg( taggables.relevance_score ),
			autoTaggedCount: sql<number>`COALESCE( SUM( CASE WHEN ${taggables.auto_tagged} = 1 THEN 1 ELSE 0 END ), 0 )`,
			manualTaggedCount: sql<number>`COALESCE( SUM( CASE WHEN ${taggables.id} IS NOT NULL AND COALESCE( ${taggables.auto_tagged}, 0 ) = 0 THEN 1 ELSE 0 END ), 0 )`,
			lastUsed: sql<string | null>`MAX( ${taggables.created} )`,
		} )
		.from( tags )
		.leftJoin( taggables, join_on )
		.where( and( ...conds ) )
		.groupBy( tags.id )
		.orderBy( desc( count( taggables.id ) ), tags.name )
		.limit( limit )
		.all();

	// module breakdown ("module:count,...") of the returned tags, computed apart: SQLite cannot nest aggregates
	const breakdown : Record<string, string[]> = {};
	for ( const ids of tags_chunk( rows.map( ( r ) => r.tagId ), TAGS_IDS_CHUNK_SIZE ) ) {
		const mod_conds = [ inArray( taggables.tag_id, ids ) ];
		if ( module ) mod_conds.push( eq( taggables.module, module ) );

		const per_module = await ctx.app.db
			.select( { tag_id: taggables.tag_id, module: taggables.module, total: count() } )
			.from( taggables )
			.where( and( ...mod_conds ) )
			.groupBy( taggables.tag_id, taggables.module )
			.orderBy( taggables.module )
			.all();

		per_module.forEach( ( m ) => ( breakdown[m.tag_id] ??= [] ).push( `${m.module}:${m.total}` ) );
	}

	const stats = rows.map( ( r ) => ( { ...r, moduleBreakdown: ( breakdown[r.tagId] ?? [] ).join( ',' ) } ) );

	return responseSuccess( { stats } );
	/*=== f2c_end tags_stats ===*/
};
