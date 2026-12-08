import { LiWEApp, type LiWECtx, LiWEResponse, LiWESysParams, and, eq, isNull, like, or, responseError, responseSuccess, z, zodBoolean } from './utils';
import { ERR_PERMISSION_DENIED, ERR_UNAUTHORIZED, paramsValidation } from '@backend/liwe3';

import { TagMergeResult } from '../types';

/**
 * Schema for Consolidates two tags by moving all object assignments from the source tag to the target tag, then deactivating the source tag. Handles duplicate assignments gracefully by removing them instead of failing.
 *
 * @property {string} source_tag_slug - Tag slug to merge from (will be deactivated) (required)
 * @property {string} target_tag_slug - Tag slug to merge to (receives all assignments) (required)
 */
const TagsMergeSchema = z.object( {
	source_tag_slug: z.string(),
	target_tag_slug: z.string(),
} );

/** Parameters for tags_merge */
export type TagsMergeParams = z.infer<typeof TagsMergeSchema>;

/*=== f2c_start tags_merge_headers ===*/
import { taggables, tags, tags_caller, tags_get_assignment, tags_get_by_slug, tags_now } from './utils';
/*=== f2c_end tags_merge_headers ===*/

/**
 * Consolidates two tags by moving all object assignments from the source tag to the target tag, then deactivating the source tag. Handles duplicate assignments gracefully by removing them instead of failing.
 *
 * @permissions tags.admin
 *
 * @param {LiWECtx} ctx - The request context (ctx.app for db/kv/cfg, ctx.user() for the current user)
 * @param {TagsMergeParams} params - Request parameters
 * @param {string} params.source_tag_slug - Tag slug to merge from (will be deactivated)
 * @param {string} params.target_tag_slug - Tag slug to merge to (receives all assignments)
 * @param {LiWESysParams} [sys] - System parameters for tracking and metadata
 *
 * @returns {Promise<LiWEResponse<TagMergeResult>>} Result object with success status and data or error details
 */
export const tags_merge = async ( ctx : LiWECtx, params : TagsMergeParams, sys? : LiWESysParams ) : Promise<LiWEResponse<TagMergeResult>> => {
	const validation = paramsValidation<TagsMergeParams>( TagsMergeSchema as any, params );
	if ( !validation.success ) return validation.error;

	const { source_tag_slug, target_tag_slug } = validation.data;

	/*=== f2c_start tags_merge ===*/
	if ( source_tag_slug === target_tag_slug ) return responseError( 'Source and target tags cannot be the same', 400, 'INVALID_MERGE_REQUEST' );

	const { domain, id_user } = await tags_caller( ctx );

	const source_tag = await tags_get_by_slug( ctx, domain, source_tag_slug );
	if ( !source_tag ) return responseError( `Source tag '${source_tag_slug}' not found`, 404, 'SOURCE_TAG_NOT_FOUND' );

	const target_tag = await tags_get_by_slug( ctx, domain, target_tag_slug );
	if ( !target_tag ) return responseError( `Target tag '${target_tag_slug}' not found`, 404, 'TARGET_TAG_NOT_FOUND' );

	const assignments = await ctx.app.db.select().from( taggables ).where( eq( taggables.tag_id, source_tag.id ) ).all();

	let merged_count = 0;
	let skipped_count = 0;

	for ( const a of assignments ) {
		// the object already carries the target tag: the source assignment is a duplicate, drop it
		if ( await tags_get_assignment( ctx, target_tag.id, a.module, a.id_object ) ) {
			await ctx.app.db.delete( taggables ).where( eq( taggables.id, a.id ) ).run();
			skipped_count++;
			continue;
		}

		await ctx.app.db.update( taggables ).set( { tag_id: target_tag.id, updated: tags_now(), updated_by: id_user } ).where( eq( taggables.id, a.id ) ).run();
		merged_count++;
	}

	await ctx.app.db.update( tags ).set( { is_active: false, updated: tags_now(), updated_by: id_user } ).where( eq( tags.id, source_tag.id ) ).run();

	return responseSuccess( {
		merged_count,
		skipped_count,
		message: `Merged ${merged_count} assignments, skipped ${skipped_count} duplicates. Source tag deactivated.`,
	} );
	/*=== f2c_end tags_merge ===*/
};
