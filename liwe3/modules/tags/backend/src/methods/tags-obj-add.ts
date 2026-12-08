import { LiWEApp, type LiWECtx, LiWEResponse, LiWESysParams, and, eq, isNull, like, or, responseError, responseSuccess, z, zodBoolean } from './utils';
import { ERR_PERMISSION_DENIED, ERR_UNAUTHORIZED, paramsValidation } from '@backend/liwe3';

import { TagObjectResult } from '../types';

/**
 * Schema for Creates a tag assignment relationship between a tag (identified by slug) and an object (identified by module and object ID). The assignment includes a relevance score and metadata about who created it and when.
 *
 * @property {string} tag_slug - Required tag slug to identify the tag (required)
 * @property {string} id_object - Required object identifier (required)
 * @property {string} module - Required module name that owns the object (required)
 * @property {[number]} relevance - Relevance score between 0 and 1 (default 1.0)
 * @property {[boolean]} auto_tagged - Whether tag was auto-assigned (default false)
 */
const TagsObjAddSchema = z.object( {
	tag_slug: z.string(),
	id_object: z.string(),
	module: z.string(),
	relevance: z.coerce.number().optional().default( 1.0 ),
	auto_tagged: zodBoolean.optional().default( false ),
} );

/** Parameters for tags_obj_add */
export type TagsObjAddParams = z.infer<typeof TagsObjAddSchema>;

/*=== f2c_start tags_obj_add_headers ===*/
import { mkid, taggables, tags_caller, tags_check_range, tags_get_assignment, tags_get_by_slug } from './utils';
/*=== f2c_end tags_obj_add_headers ===*/

/**
 * Creates a tag assignment relationship between a tag (identified by slug) and an object (identified by module and object ID). The assignment includes a relevance score and metadata about who created it and when.
 *
 * @permissions logged
 *
 * @param {LiWECtx} ctx - The request context (ctx.app for db/kv/cfg, ctx.user() for the current user)
 * @param {TagsObjAddParams} params - Request parameters
 * @param {string} params.tag_slug - Required tag slug to identify the tag
 * @param {string} params.id_object - Required object identifier
 * @param {string} params.module - Required module name that owns the object
 * @param {number} ?params.relevance - Relevance score between 0 and 1 (default 1.0)
 * @param {boolean} ?params.auto_tagged - Whether tag was auto-assigned (default false)
 * @param {LiWESysParams} [sys] - System parameters for tracking and metadata
 *
 * @returns {Promise<LiWEResponse<TagObjectResult>>} Result object with success status and data or error details
 */
export const tags_obj_add = async ( ctx : LiWECtx, params : TagsObjAddParams, sys? : LiWESysParams ) : Promise<LiWEResponse<TagObjectResult>> => {
	const validation = paramsValidation<TagsObjAddParams>( TagsObjAddSchema as any, params );
	if ( !validation.success ) return validation.error;

	const { tag_slug, id_object, module, relevance, auto_tagged } = validation.data;

	/*=== f2c_start tags_obj_add ===*/
	const err = tags_check_range( 'relevance', relevance, 0, 1 );
	if ( err ) return responseError( err, 400, 'VALIDATION_ERROR' );

	const { domain, id_user } = await tags_caller( ctx );

	const tag = await tags_get_by_slug( ctx, domain, tag_slug );
	if ( !tag ) return responseError( `Tag with slug '${tag_slug}' not found`, 404, 'TAG_NOT_FOUND' );

	const existing = await tags_get_assignment( ctx, tag.id, module, id_object );
	if ( existing ) return responseError( 'Object already has this tag', 409, 'DUPLICATE_TAG_ASSIGNMENT' );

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

	const taggable = await ctx.app.db.select().from( taggables ).where( eq( taggables.id, id ) ).get();
	if ( !taggable ) return responseError( 'Could not tag the object', 500, 'DATABASE_ERROR' );

	return responseSuccess( { taggable } );
	/*=== f2c_end tags_obj_add ===*/
};
