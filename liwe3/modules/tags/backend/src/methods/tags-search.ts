import { LiWEApp, type LiWECtx, LiWEResponse, LiWESysParams, and, eq, isNull, like, or, responseError, responseSuccess, z, zodBoolean } from './utils';
import { ERR_PERMISSION_DENIED, ERR_UNAUTHORIZED, paramsValidation } from '@backend/liwe3';

import { TagSearchResult } from '../types';

/**
 * Schema for Performs a text search across tag names, slugs, and descriptions. Results can be filtered by category and active status, with pagination support.
 *
 * @property {[string]} query - Optional search query (searches name, slug, description)
 * @property {[string]} category - Optional category filter
 * @property {[boolean]} active_only - Whether to include only active tags
 * @property {[number]} limit - Maximum results to return (1-100, default 20)
 * @property {[number]} offset - Results offset for pagination (0+, default 0)
 */
const TagsSearchSchema = z.object( {
	query: z.string().optional(),
	category: z.string().optional(),
	active_only: zodBoolean.optional().default( true ),
	limit: z.coerce.number().optional().default( 20 ),
	offset: z.coerce.number().optional().default( 0 ),
} );

/** Parameters for tags_search */
export type TagsSearchParams = z.infer<typeof TagsSearchSchema>;

/*=== f2c_start tags_search_headers ===*/
import { TAG_FIELDS, asc, tags, tags_caller, tags_check_range } from './utils';
/*=== f2c_end tags_search_headers ===*/

/**
 * Performs a text search across tag names, slugs, and descriptions. Results can be filtered by category and active status, with pagination support.
 *
 * @permissions logged
 *
 * @param {LiWECtx} ctx - The request context (ctx.app for db/kv/cfg, ctx.user() for the current user)
 * @param {TagsSearchParams} params - Request parameters
 * @param {string} ?params.query - Optional search query (searches name, slug, description)
 * @param {string} ?params.category - Optional category filter
 * @param {boolean} ?params.active_only - Whether to include only active tags
 * @param {number} ?params.limit - Maximum results to return (1-100, default 20)
 * @param {number} ?params.offset - Results offset for pagination (0+, default 0)
 * @param {LiWESysParams} [sys] - System parameters for tracking and metadata
 *
 * @returns {Promise<LiWEResponse<TagSearchResult>>} Result object with success status and data or error details
 */
export const tags_search = async ( ctx : LiWECtx, params : TagsSearchParams, sys? : LiWESysParams ) : Promise<LiWEResponse<TagSearchResult>> => {
	const validation = paramsValidation<TagsSearchParams>( TagsSearchSchema as any, params );
	if ( !validation.success ) return validation.error;

	const { query, category, active_only, limit, offset } = validation.data;

	/*=== f2c_start tags_search ===*/
	const err = tags_check_range( 'limit', limit, 1, 100 ) ?? tags_check_range( 'offset', offset, 0, Number.MAX_SAFE_INTEGER );
	if ( err ) return responseError( err, 400, 'VALIDATION_ERROR' );

	const { domain } = await tags_caller( ctx );

	const conds = [ eq( tags.domain, domain ) ];
	if ( active_only ) conds.push( eq( tags.is_active, true ) );
	if ( category ) conds.push( eq( tags.category, category ) );
	if ( query ) {
		const pattern = `%${query}%`;
		conds.push( or( like( tags.name, pattern ), like( tags.slug, pattern ), like( tags.description, pattern ) )! );
	}

	const rows = await ctx.app.db
		.select( TAG_FIELDS )
		.from( tags )
		.where( and( ...conds ) )
		.orderBy( asc( tags.name ) )
		.limit( limit )
		.offset( offset )
		.all();

	return responseSuccess( { tags: rows } );
	/*=== f2c_end tags_search ===*/
};
