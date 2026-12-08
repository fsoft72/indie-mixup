import { LiWEApp, type LiWECtx, LiWEResponse, LiWESysParams, and, eq, isNull, like, or, responseError, responseSuccess, z, zodBoolean } from './utils';
import { ERR_PERMISSION_DENIED, ERR_UNAUTHORIZED, paramsValidation } from '@backend/liwe3';

import { TagAddResult } from '../types';

/**
 * Schema for Creates a new tag with the provided information. If no slug is provided, it will be auto-generated from the tag name by converting to lowercase, replacing spaces with dashes, and removing non-alphanumeric characters.
 *
 * @property {string} name - Required tag name (min 1 character) (required)
 * @property {[string]} slug - Optional URL-friendly slug (auto-generated if not provided)
 * @property {[string]} description - Optional tag description
 * @property {[string]} color - Optional hex color code (must be valid 6-digit hex)
 * @property {[string]} category - Optional tag category for organization
 * @property {[number]} weight - Tag weight for relevance calculations (0-10, default 1.0)
 */
const TagsTagAddSchema = z.object( {
	name: z.string(),
	slug: z.string().optional(),
	description: z.string().optional(),
	color: z.string().optional(),
	category: z.string().optional(),
	weight: z.coerce.number().optional().default( 1.0 ),
} );

/** Parameters for tags_tag_add */
export type TagsTagAddParams = z.infer<typeof TagsTagAddSchema>;

/*=== f2c_start tags_tag_add_headers ===*/
import { mkid, slugify, tags, tags_caller, tags_check_range } from './utils';

/** A valid color is a 6 digits hex code, e.g. #FF8800 */
const COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
/*=== f2c_end tags_tag_add_headers ===*/

/**
 * Creates a new tag with the provided information. If no slug is provided, it will be auto-generated from the tag name by converting to lowercase, replacing spaces with dashes, and removing non-alphanumeric characters.
 *
 * @permissions logged
 *
 * @param {LiWECtx} ctx - The request context (ctx.app for db/kv/cfg, ctx.user() for the current user)
 * @param {TagsTagAddParams} params - Request parameters
 * @param {string} params.name - Required tag name (min 1 character)
 * @param {string} ?params.slug - Optional URL-friendly slug (auto-generated if not provided)
 * @param {string} ?params.description - Optional tag description
 * @param {string} ?params.color - Optional hex color code (must be valid 6-digit hex)
 * @param {string} ?params.category - Optional tag category for organization
 * @param {number} ?params.weight - Tag weight for relevance calculations (0-10, default 1.0)
 * @param {LiWESysParams} [sys] - System parameters for tracking and metadata
 *
 * @returns {Promise<LiWEResponse<TagAddResult>>} Result object with success status and data or error details
 */
export const tags_tag_add = async ( ctx : LiWECtx, params : TagsTagAddParams, sys? : LiWESysParams ) : Promise<LiWEResponse<TagAddResult>> => {
	const validation = paramsValidation<TagsTagAddParams>( TagsTagAddSchema as any, params );
	if ( !validation.success ) return validation.error;

	const { name, slug, description, color, category, weight } = validation.data;

	/*=== f2c_start tags_tag_add ===*/
	if ( !name.trim() ) return responseError( 'Tag name is required', 400, 'VALIDATION_ERROR' );
	if ( color && !COLOR_RE.test( color ) ) return responseError( 'Color must be a valid hex code', 400, 'VALIDATION_ERROR' );

	const err = tags_check_range( 'weight', weight, 0, 10 );
	if ( err ) return responseError( err, 400, 'VALIDATION_ERROR' );

	const final_slug = slug || slugify( name );
	if ( !final_slug ) return responseError( 'The tag slug is empty', 400, 'VALIDATION_ERROR' );

	const { domain, id_user } = await tags_caller( ctx );

	// slug and name are unique per domain (the generated schema has no composite unique index)
	const dup = await ctx.app.db
		.select( { id: tags.id } )
		.from( tags )
		.where( and( eq( tags.domain, domain ), or( eq( tags.slug, final_slug ), eq( tags.name, name ) ) ) )
		.get();
	if ( dup ) return responseError( 'Tag name or slug already exists', 409, 'DUPLICATE_TAG' );

	const id = mkid( 'tag' );
	await ctx.app.db.insert( tags ).values( {
		id,
		name,
		slug: final_slug,
		description,
		color,
		category,
		weight: weight ?? 1.0,
		is_active: true,
		updated_by: id_user,
		domain,
	} ).run();

	const tag = await ctx.app.db.select().from( tags ).where( eq( tags.id, id ) ).get();
	if ( !tag ) return responseError( 'Could not create the tag', 500, 'DATABASE_ERROR' );

	return responseSuccess( { tag } );
	/*=== f2c_end tags_tag_add ===*/
};
