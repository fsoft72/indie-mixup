import { LiWEApp, type LiWECtx, LiWEResponse, LiWESysParams, and, eq, isNull, like, or, responseError, responseSuccess, z, zodBoolean } from './utils';
import { ERR_PERMISSION_DENIED, ERR_UNAUTHORIZED, paramsValidation } from '@backend/liwe3';

import { TagRemoveResult } from '../types';

/**
 * Schema for Deletes the relationship between a tag and an object, effectively untagging the object. The tag itself remains in the system.
 *
 * @property {string} tag_slug - Required tag slug to identify the tag to remove (required)
 * @property {string} id_object - Required object identifier (required)
 * @property {string} module - Required module name that owns the object (required)
 */
const TagsObjDelSchema = z.object( {
	tag_slug: z.string(),
	id_object: z.string(),
	module: z.string(),
} );

/** Parameters for tags_obj_del */
export type TagsObjDelParams = z.infer<typeof TagsObjDelSchema>;

/*=== f2c_start tags_obj_del_headers ===*/
import { taggables, tags_caller, tags_get_assignment, tags_get_by_slug } from './utils';
/*=== f2c_end tags_obj_del_headers ===*/

/**
 * Deletes the relationship between a tag and an object, effectively untagging the object. The tag itself remains in the system.
 *
 * @permissions logged
 *
 * @param {LiWECtx} ctx - The request context (ctx.app for db/kv/cfg, ctx.user() for the current user)
 * @param {TagsObjDelParams} params - Request parameters
 * @param {string} params.tag_slug - Required tag slug to identify the tag to remove
 * @param {string} params.id_object - Required object identifier
 * @param {string} params.module - Required module name that owns the object
 * @param {LiWESysParams} [sys] - System parameters for tracking and metadata
 *
 * @returns {Promise<LiWEResponse<TagRemoveResult>>} Result object with success status and data or error details
 */
export const tags_obj_del = async ( ctx : LiWECtx, params : TagsObjDelParams, sys? : LiWESysParams ) : Promise<LiWEResponse<TagRemoveResult>> => {
	const validation = paramsValidation<TagsObjDelParams>( TagsObjDelSchema as any, params );
	if ( !validation.success ) return validation.error;

	const { tag_slug, id_object, module } = validation.data;

	/*=== f2c_start tags_obj_del ===*/
	const { domain } = await tags_caller( ctx );

	const tag = await tags_get_by_slug( ctx, domain, tag_slug );
	if ( !tag ) return responseError( `Tag with slug '${tag_slug}' not found`, 404, 'TAG_NOT_FOUND' );

	const assignment = await tags_get_assignment( ctx, tag.id, module, id_object );
	if ( !assignment ) return responseSuccess( { removed: false, message: 'Tag was not assigned to this object' } );

	await ctx.app.db.delete( taggables ).where( eq( taggables.id, assignment.id ) ).run();

	return responseSuccess( { removed: true, message: 'Tag removed successfully' } );
	/*=== f2c_end tags_obj_del ===*/
};
