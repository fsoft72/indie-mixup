import { LiWEApp, type LiWECtx, LiWEResponse, LiWESysParams, and, eq, isNull, like, or, responseError, responseSuccess, z, zodBoolean } from './utils';
import { ERR_PERMISSION_DENIED, ERR_UNAUTHORIZED, paramsValidation } from '@backend/liwe3';

import { TagListResult } from '../types';

/**
 * Schema for Retrieves a paginated list of tags from the database. Results can be filtered by category and active status, and ordered by various fields.
 *
 * @property {[number]} limit - Maximum number of tags to return (1-100, default 20)
 * @property {[number]} offset - Starting row for pagination (0+, default 0)
 * @property {[string]} category - Optional category filter
 * @property {[boolean]} active_only - Whether to include only active tags
 * @property {[string]} order_by - Field to order by: name, created, updated, weight
 * @property {[string]} order_direction - Sort direction: asc or desc
 */
const TagsListSchema = z.object( {
	limit: z.coerce.number().optional().default( 20 ),
	offset: z.coerce.number().optional().default( 0 ),
	category: z.string().optional(),
	active_only: zodBoolean.optional().default( true ),
	order_by: z.string().optional().default( 'name' ),
	order_direction: z.string().optional().default( 'asc' ),
} );

/** Parameters for tags_list */
export type TagsListParams = z.infer<typeof TagsListSchema>;

/*=== f2c_start tags_list_headers ===*/
import { TAG_FIELDS, asc, count, desc, tags, tags_caller, tags_check_range } from './utils';

/** Columns `order_by` can sort on */
const ORDER_FIELDS = {
	name: tags.name,
	created: tags.created,
	updated: tags.updated,
	weight: tags.weight,
};
/*=== f2c_end tags_list_headers ===*/

/**
 * Retrieves a paginated list of tags from the database. Results can be filtered by category and active status, and ordered by various fields.
 *
 * @permissions logged
 *
 * @param {LiWECtx} ctx - The request context (ctx.app for db/kv/cfg, ctx.user() for the current user)
 * @param {TagsListParams} params - Request parameters
 * @param {number} ?params.limit - Maximum number of tags to return (1-100, default 20)
 * @param {number} ?params.offset - Starting row for pagination (0+, default 0)
 * @param {string} ?params.category - Optional category filter
 * @param {boolean} ?params.active_only - Whether to include only active tags
 * @param {string} ?params.order_by - Field to order by: name, created, updated, weight
 * @param {string} ?params.order_direction - Sort direction: asc or desc
 * @param {LiWESysParams} [sys] - System parameters for tracking and metadata
 *
 * @returns {Promise<LiWEResponse<TagListResult>>} Result object with success status and data or error details
 */
export const tags_list = async ( ctx : LiWECtx, params : TagsListParams, sys? : LiWESysParams ) : Promise<LiWEResponse<TagListResult>> => {
	const validation = paramsValidation<TagsListParams>( TagsListSchema as any, params );
	if ( !validation.success ) return validation.error;

	const { limit, offset, category, active_only, order_by, order_direction } = validation.data;

	/*=== f2c_start tags_list ===*/
	const err = tags_check_range( 'limit', limit, 1, 100 ) ?? tags_check_range( 'offset', offset, 0, Number.MAX_SAFE_INTEGER );
	if ( err ) return responseError( err, 400, 'VALIDATION_ERROR' );
	if ( !Object.hasOwn( ORDER_FIELDS, order_by ) ) return responseError( 'order_by must be one of: name, created, updated, weight', 400, 'VALIDATION_ERROR' );
	if ( order_direction !== 'asc' && order_direction !== 'desc' ) return responseError( 'order_direction must be asc or desc', 400, 'VALIDATION_ERROR' );

	const { domain } = await tags_caller( ctx );

	const conds = [ eq( tags.domain, domain ) ];
	if ( active_only ) conds.push( eq( tags.is_active, true ) );
	if ( category ) conds.push( eq( tags.category, category ) );
	const where = and( ...conds );

	const total = await ctx.app.db.select( { total: count() } ).from( tags ).where( where ).get();

	const order_fn = order_direction === 'desc' ? desc : asc;
	const rows = await ctx.app.db
		.select( TAG_FIELDS )
		.from( tags )
		.where( where )
		.orderBy( order_fn( ORDER_FIELDS[order_by as keyof typeof ORDER_FIELDS] ) )
		.limit( limit )
		.offset( offset )
		.all();

	return responseSuccess( { tags: rows, total: total?.total ?? 0 } );
	/*=== f2c_end tags_list ===*/
};
