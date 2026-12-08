import { z } from 'zod';
import { zodBoolean } from '@backend/liwe3';

/*=== f2c_start __types ===*/

// Add custom imports or types here
/*=== f2c_end __types ===*/

/**
 * Schema for Tag
 *
 * @property {[str]} id - Unique tag id (mkid "tag") (max 64 chars)
 * @property {str} name - Tag name (required, max 100 chars)
 * @property {str} slug - URL-friendly slug, unique inside the domain (required, max 100 chars)
 * @property {[str]} description - Tag description
 * @property {[str]} color - Hex color code for visual representation (max 7 chars)
 * @property {[str]} category - Tag category for organization (max 50 chars)
 * @property {[float]} weight - Tag weight for relevance calculations (set to 1.0 on creation when missing)
 * @property {bool} is_active - Whether the tag is active (set to true on creation) (required)
 * @property {[datetime]} created - Creation timestamp
 * @property {[datetime]} updated - Last update timestamp
 * @property {[str]} updated_by - User ID who last updated the tag (max 64 chars)
 * @property {str} domain - Domain the tag belongs to: slugs are unique per domain (required, max 64 chars)
 */
const ZTag = z.object( {
	id: z.string().max( 64, 'Id must be at most 64 characters' ).optional(),
	name: z.string().max( 100, 'Name must be at most 100 characters' ),
	slug: z.string().max( 100, 'Slug must be at most 100 characters' ),
	description: z.string().optional(),
	color: z.string().max( 7, 'Color must be at most 7 characters' ).optional(),
	category: z.string().max( 50, 'Category must be at most 50 characters' ).optional(),
	weight: z.coerce.number().optional().default( 1.0 ),
	is_active: zodBoolean.default( false ),
	created: z.coerce.date().optional(),
	updated: z.coerce.date().optional(),
	updated_by: z.string().max( 64, 'Updated_by must be at most 64 characters' ).optional(),
	domain: z.string().max( 64, 'Domain must be at most 64 characters' ),
} );

export type Tag = z.infer<typeof ZTag>;
export { ZTag };

/**
 * Schema for Taggable
 *
 * @property {[str]} id - Unique assignment id (mkid "tgb") (max 64 chars)
 * @property {str} tag_id - Id of the assigned tag (tags.id). The domain of an assignment is the domain of its tag (required, max 64 chars)
 * @property {str} module - Module name that owns the tagged object (required, max 50 chars)
 * @property {str} id_object - Object ID within the module (required, max 64 chars)
 * @property {[float]} relevance_score - Relevance score of the tag to the object (0-1, set to 1.0 on creation when missing)
 * @property {[datetime]} created - Assignment creation timestamp
 * @property {[datetime]} updated - Last update timestamp
 * @property {[str]} updated_by - User ID who last updated the assignment (max 64 chars)
 * @property {[bool]} auto_tagged - Whether the tag was automatically assigned
 */
const ZTaggable = z.object( {
	id: z.string().max( 64, 'Id must be at most 64 characters' ).optional(),
	tag_id: z.string().max( 64, 'Tag_id must be at most 64 characters' ),
	module: z.string().max( 50, 'Module must be at most 50 characters' ),
	id_object: z.string().max( 64, 'Id_object must be at most 64 characters' ),
	relevance_score: z.coerce.number().optional(),
	created: z.coerce.date().optional(),
	updated: z.coerce.date().optional(),
	updated_by: z.string().max( 64, 'Updated_by must be at most 64 characters' ).optional(),
	auto_tagged: zodBoolean.optional().default( false ),
} );

export type Taggable = z.infer<typeof ZTaggable>;
export { ZTaggable };

/**
 * Schema for TagListResult
 *
 * @property {Tag[]} tags - Array of tags (required)
 * @property {num} total - Total count of tags matching filters (required)
 */
const ZTagListResult = z.object( {
	tags: z.any().array(),
	total: z.coerce.number(),
} );

export type TagListResult = z.infer<typeof ZTagListResult>;
export { ZTagListResult };

/**
 * Schema for TagAddResult
 *
 * @property {Tag} tag - The created tag (required)
 */
const ZTagAddResult = z.object( {
	tag: z.any(),
} );

export type TagAddResult = z.infer<typeof ZTagAddResult>;
export { ZTagAddResult };

/**
 * Schema for TagObjectResult
 *
 * @property {Taggable} taggable - The created tag assignment (required)
 */
const ZTagObjectResult = z.object( {
	taggable: z.any(),
} );

export type TagObjectResult = z.infer<typeof ZTagObjectResult>;
export { ZTagObjectResult };

/**
 * Schema for TagRemoveResult
 *
 * @property {bool} removed - Whether the tag was successfully removed (required)
 * @property {str} message - Result message (required)
 */
const ZTagRemoveResult = z.object( {
	removed: zodBoolean.default( false ),
	message: z.string(),
} );

export type TagRemoveResult = z.infer<typeof ZTagRemoveResult>;
export { ZTagRemoveResult };

/**
 * Schema for TagListByObjectResult
 *
 * @property {TagWithAssignmentInfo[]} tags - Array of tags with assignment metadata (required)
 */
const ZTagListByObjectResult = z.object( {
	tags: z.any().array(),
} );

export type TagListByObjectResult = z.infer<typeof ZTagListByObjectResult>;
export { ZTagListByObjectResult };

/**
 * Schema for TagWithAssignmentInfo
 *
 * @property {str} tagId - Tag ID (required)
 * @property {str} tagName - Tag name (required)
 * @property {str} tagSlug - Tag slug (required)
 * @property {[str]} category - Tag category
 * @property {[str]} color - Tag color
 * @property {[float]} weight - Tag weight
 * @property {[float]} relevanceScore - Relevance score of assignment
 * @property {[datetime]} created - Assignment creation date
 * @property {[datetime]} updated - Assignment update date
 * @property {[str]} updated_by - User who updated assignment
 * @property {[bool]} auto_tagged - Whether auto-tagged
 */
const ZTagWithAssignmentInfo = z.object( {
	tagId: z.string(),
	tagName: z.string(),
	tagSlug: z.string(),
	category: z.string().optional(),
	color: z.string().optional(),
	weight: z.coerce.number().optional().default( 1.0 ),
	relevanceScore: z.coerce.number().optional(),
	created: z.coerce.date().optional(),
	updated: z.coerce.date().optional(),
	updated_by: z.string().optional(),
	auto_tagged: zodBoolean.optional().default( false ),
} );

export type TagWithAssignmentInfo = z.infer<typeof ZTagWithAssignmentInfo>;
export { ZTagWithAssignmentInfo };

/**
 * Schema for TagFindByTagsResult
 *
 * @property {ObjectWithAffinity[]} objects - Array of objects with affinity scores (required)
 */
const ZTagFindByTagsResult = z.object( {
	objects: z.any().array(),
} );

export type TagFindByTagsResult = z.infer<typeof ZTagFindByTagsResult>;
export { ZTagFindByTagsResult };

/**
 * Schema for ObjectWithAffinity
 *
 * @property {str} module - Module name (required)
 * @property {str} id_object - Object ID (required)
 * @property {float} affinityScore - Calculated affinity score (required)
 * @property {num} matchingTags - Number of matching tags (required)
 * @property {str} tagDetails - Comma-separated tag details (required)
 */
const ZObjectWithAffinity = z.object( {
	module: z.string(),
	id_object: z.string(),
	affinityScore: z.coerce.number(),
	matchingTags: z.coerce.number(),
	tagDetails: z.string(),
} );

export type ObjectWithAffinity = z.infer<typeof ZObjectWithAffinity>;
export { ZObjectWithAffinity };

/**
 * Schema for TagFindByAffinityResult
 *
 * @property {ObjectWithAffinityScore[]} objects - Array of objects with affinity scores (required)
 */
const ZTagFindByAffinityResult = z.object( {
	objects: z.any().array(),
} );

export type TagFindByAffinityResult = z.infer<typeof ZTagFindByAffinityResult>;
export { ZTagFindByAffinityResult };

/**
 * Schema for ObjectWithAffinityScore
 *
 * @property {str} module - Module name (required)
 * @property {str} id_object - Object ID (required)
 * @property {float} affinityScore - Calculated affinity score (required)
 * @property {num} matchingTags - Number of matching tags (required)
 * @property {str} tagDetails - Comma-separated tag details (required)
 */
const ZObjectWithAffinityScore = z.object( {
	module: z.string(),
	id_object: z.string(),
	affinityScore: z.coerce.number(),
	matchingTags: z.coerce.number(),
	tagDetails: z.string(),
} );

export type ObjectWithAffinityScore = z.infer<typeof ZObjectWithAffinityScore>;
export { ZObjectWithAffinityScore };

/**
 * Schema for TagSearchResult
 *
 * @property {Tag[]} tags - Array of matching tags (required)
 */
const ZTagSearchResult = z.object( {
	tags: z.any().array(),
} );

export type TagSearchResult = z.infer<typeof ZTagSearchResult>;
export { ZTagSearchResult };

/**
 * Schema for TagUpdateRelevanceResult
 *
 * @property {Taggable} updated - The updated tag assignment (required)
 */
const ZTagUpdateRelevanceResult = z.object( {
	updated: z.any(),
} );

export type TagUpdateRelevanceResult = z.infer<typeof ZTagUpdateRelevanceResult>;
export { ZTagUpdateRelevanceResult };

/**
 * Schema for TagStatsResult
 *
 * @property {TagUsageStats[]} stats - Array of tag usage statistics (required)
 */
const ZTagStatsResult = z.object( {
	stats: z.any().array(),
} );

export type TagStatsResult = z.infer<typeof ZTagStatsResult>;
export { ZTagStatsResult };

/**
 * Schema for TagUsageStats
 *
 * @property {str} tagId - Tag ID (required)
 * @property {str} tagName - Tag name (required)
 * @property {str} tagSlug - Tag slug (required)
 * @property {[str]} category - Tag category
 * @property {[float]} weight - Tag weight
 * @property {num} totalUsage - Total number of times tag is used (required)
 * @property {[str]} avgRelevance - Average relevance score
 * @property {str} moduleBreakdown - Comma-separated module usage breakdown (required)
 * @property {num} autoTaggedCount - Number of auto-tagged assignments (required)
 * @property {num} manualTaggedCount - Number of manually tagged assignments (required)
 * @property {str} lastUsed - Creation timestamp of the most recent assignment (null when the tag is unused) (required)
 */
const ZTagUsageStats = z.object( {
	tagId: z.string(),
	tagName: z.string(),
	tagSlug: z.string(),
	category: z.string().optional(),
	weight: z.coerce.number().optional().default( 1.0 ),
	totalUsage: z.coerce.number(),
	avgRelevance: z.string().optional(),
	moduleBreakdown: z.string(),
	autoTaggedCount: z.coerce.number(),
	manualTaggedCount: z.coerce.number(),
	lastUsed: z.string(),
} );

export type TagUsageStats = z.infer<typeof ZTagUsageStats>;
export { ZTagUsageStats };

/**
 * Schema for TagBulkAddResult
 *
 * @property {none[]} tagged - Array of successfully tagged objects (required)
 * @property {none[]} errors - Array of errors that occurred (required)
 * @property {str} summary - Summary message (required)
 */
const ZTagBulkAddResult = z.object( {
	tagged: z.any().array(),
	errors: z.any().array(),
	summary: z.string(),
} );

export type TagBulkAddResult = z.infer<typeof ZTagBulkAddResult>;
export { ZTagBulkAddResult };

/**
 * Schema for TagBulkRemoveResult
 *
 * @property {num} removed_count - Number of tags removed (required)
 * @property {str} message - Result message (required)
 */
const ZTagBulkRemoveResult = z.object( {
	removed_count: z.coerce.number(),
	message: z.string(),
} );

export type TagBulkRemoveResult = z.infer<typeof ZTagBulkRemoveResult>;
export { ZTagBulkRemoveResult };

/**
 * Schema for TagListByModuleResult
 *
 * @property {ObjectWithTagInfo[]} objects - Array of objects with tag information (required)
 */
const ZTagListByModuleResult = z.object( {
	objects: z.any().array(),
} );

export type TagListByModuleResult = z.infer<typeof ZTagListByModuleResult>;
export { ZTagListByModuleResult };

/**
 * Schema for ObjectWithTagInfo
 *
 * @property {str} id_object - Object ID (required)
 * @property {num} tagCount - Number of tags (required)
 * @property {[str]} avgRelevance - Average relevance score
 * @property {str} tagList - Comma-separated tag names (required)
 * @property {str} tagSlugs - Comma-separated tag slugs (required)
 */
const ZObjectWithTagInfo = z.object( {
	id_object: z.string(),
	tagCount: z.coerce.number(),
	avgRelevance: z.string().optional(),
	tagList: z.string(),
	tagSlugs: z.string(),
} );

export type ObjectWithTagInfo = z.infer<typeof ZObjectWithTagInfo>;
export { ZObjectWithTagInfo };

/**
 * Schema for TagMergeResult
 *
 * @property {num} merged_count - Number of assignments merged (required)
 * @property {num} skipped_count - Number of duplicate assignments skipped (required)
 * @property {str} message - Result message (required)
 */
const ZTagMergeResult = z.object( {
	merged_count: z.coerce.number(),
	skipped_count: z.coerce.number(),
	message: z.string(),
} );

export type TagMergeResult = z.infer<typeof ZTagMergeResult>;
export { ZTagMergeResult };
