import { relations, sql } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/**
 * Tag table schema for Drizzle ORM
 */
export const tags = sqliteTable( 'tags', {
	// Unique tag id (mkid "tag")
	id: text( 'id', { length: 64 } ).primaryKey().$defaultFn( () => '' ),

	// Tag name
	name: text( 'name', { length: 100 } ).notNull(),

	// URL-friendly slug, unique inside the domain
	slug: text( 'slug', { length: 100 } ).notNull(),

	// Tag description
	description: text( 'description' ),

	// Hex color code for visual representation
	color: text( 'color', { length: 7 } ),

	// Tag category for organization
	category: text( 'category', { length: 50 } ),

	// Tag weight for relevance calculations (set to 1.0 on creation when missing)
	weight: real( 'weight' ),

	// Whether the tag is active (set to true on creation)
	is_active: integer( 'is_active', { mode: 'boolean' } ).notNull().default( false ),

	// Creation timestamp
	created: integer( 'created' ).$type<Date>().default( sql`(CURRENT_TIMESTAMP)` ),

	// Last update timestamp
	updated: integer( 'updated' ).$type<Date>().default( sql`(CURRENT_TIMESTAMP)` ),

	// User ID who last updated the tag
	updated_by: text( 'updated_by', { length: 64 } ),

	// Domain the tag belongs to: slugs are unique per domain
	domain: text( 'domain', { length: 64 } ).notNull(),
}, ( table : any ) => [
	// Index on name field for efficient name-based queries
	index( 'idx_tags_name' ).on( table.name ),

	// Index on slug field for efficient slug-based queries
	index( 'idx_tags_slug' ).on( table.slug ),

	// Index on category field for efficient category-based queries
	index( 'idx_tags_category' ).on( table.category ),

	// Index on weight field for efficient weight-based queries
	index( 'idx_tags_weight' ).on( table.weight ),

	// Index on is_active field for efficient is_active-based queries
	index( 'idx_tags_is_active' ).on( table.is_active ),

	// Index on updated field for sorting by update date
	index( 'idx_tags_updated' ).on( table.updated ),

	// Index on updated_by field for efficient updated_by-based queries
	index( 'idx_tags_updated_by' ).on( table.updated_by ),

	// Index on domain field for efficient domain-based queries
	index( 'idx_tags_domain' ).on( table.domain ),
] );

/**
 * Type inference for Tag table select operations
 */
export type TagDB = typeof tags.$inferSelect;

/**
 * Taggable table schema for Drizzle ORM
 */
export const taggables = sqliteTable( 'taggables', {
	// Unique assignment id (mkid "tgb")
	id: text( 'id', { length: 64 } ).primaryKey().$defaultFn( () => '' ),

	// Id of the assigned tag (tags.id). The domain of an assignment is the domain of its tag
	tag_id: text( 'tag_id', { length: 64 } ).notNull(),

	// Module name that owns the tagged object
	module: text( 'module', { length: 50 } ).notNull(),

	// Object ID within the module
	id_object: text( 'id_object', { length: 64 } ).notNull(),

	// Relevance score of the tag to the object (0-1, set to 1.0 on creation when missing)
	relevance_score: real( 'relevance_score' ),

	// Assignment creation timestamp
	created: integer( 'created' ).$type<Date>().default( sql`(CURRENT_TIMESTAMP)` ),

	// Last update timestamp
	updated: integer( 'updated' ).$type<Date>().default( sql`(CURRENT_TIMESTAMP)` ),

	// User ID who last updated the assignment
	updated_by: text( 'updated_by', { length: 64 } ),

	// Whether the tag was automatically assigned
	auto_tagged: integer( 'auto_tagged', { mode: 'boolean' } ).default( false ),
}, ( table : any ) => [
	// Index on tag_id field for efficient tag_id-based queries
	index( 'idx_taggables_tag_id' ).on( table.tag_id ),

	// Index on module field for efficient module-based queries
	index( 'idx_taggables_module' ).on( table.module ),

	// Index on id_object field for efficient id_object-based queries
	index( 'idx_taggables_id_object' ).on( table.id_object ),

	// Index on relevance_score field for efficient relevance_score-based queries
	index( 'idx_taggables_relevance_score' ).on( table.relevance_score ),

	// Index on created field for sorting by creation date
	index( 'idx_taggables_created' ).on( table.created ),

	// Index on updated field for sorting by update date
	index( 'idx_taggables_updated' ).on( table.updated ),

	// Index on updated_by field for efficient updated_by-based queries
	index( 'idx_taggables_updated_by' ).on( table.updated_by ),

	// Index on auto_tagged field for efficient auto_tagged-based queries
	index( 'idx_taggables_auto_tagged' ).on( table.auto_tagged ),
] );

/**
 * Type inference for Taggable table select operations
 */
export type TaggableDB = typeof taggables.$inferSelect;
