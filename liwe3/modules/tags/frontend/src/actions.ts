import { type LiWEResponse, apiClient } from '@frontend/liwe3';

import type { LiWEActionOptions } from '@frontend/liwe3';
import type {
	TagAddResult,
	TagBulkAddResult,
	TagBulkRemoveResult,
	TagFindByAffinityResult,
	TagFindByTagsResult,
	TagListByModuleResult,
	TagListByObjectResult,
	TagListResult,
	TagMergeResult,
	TagObjectResult,
	TagRemoveResult,
	TagSearchResult,
	TagStatsResult,
	TagUpdateRelevanceResult,
} from './types';

/*=== f2c_start actions ===*/

// Add custom imports here
/*=== f2c_end actions ===*/

/**
 * Internal helper function to handle API calls with optional hooks
 * @param method - The API client method to call (e.g., apiClient.get, apiClient.post)
 * @param url - The API endpoint URL
 * @param params - Optional parameters to send with the request
 * @param options - Optional hooks (beforeSend, afterSend, errorHandling)
 * @returns Promise resolving to LiWEResponse
 */
const _internalCall = async <P, R>(
	method : ( url : string, data? : any ) => Promise<any>,
	url : string,
	params? : P,
	options? : LiWEActionOptions,
) : Promise<LiWEResponse<R>> => {
	// Call beforeSend if defined
	let processedParams = params;

	if ( options?.beforeSend && params !== undefined ) {
		processedParams = await options.beforeSend( params );
	}

	// Make API call
	let res : LiWEResponse<R> = await method( url, processedParams );

	// Check for errors
	if ( !res.ok && options?.errorHandling ) {
		options.errorHandling( res );
		return res;
	}

	// Call afterSend if defined
	if ( options?.afterSend ) {
		res = await options.afterSend( res );
		// Check for errors after afterSend
		if ( !res.ok && options?.errorHandling ) {
			options.errorHandling( res );
			return res;
		}
	}

	return res;
};

export const tags_list = async ( params : {
	limit? : number;
	offset? : number;
	category? : string;
	active_only? : boolean;
	order_by? : string;
	order_direction? : string;
}, options? : LiWEActionOptions ) : Promise<LiWEResponse<TagListResult>> => {
	const res = await _internalCall<typeof params, TagListResult>( apiClient.get, '/api/tags/list', params, options );

	/*=== f2c_start tags_list ===*/

	// Add custom code here
	/*=== f2c_end tags_list ===*/

	return res;
};

export const tags_tag_add = async ( params : {
	name : string;
	slug? : string;
	description? : string;
	color? : string;
	category? : string;
	weight? : number;
}, options? : LiWEActionOptions ) : Promise<LiWEResponse<TagAddResult>> => {
	const res = await _internalCall<typeof params, TagAddResult>( apiClient.post, '/api/tags/tag/add', params, options );

	/*=== f2c_start tags_tag_add ===*/

	// Add custom code here
	/*=== f2c_end tags_tag_add ===*/

	return res;
};

export const tags_obj_add = async ( params : {
	tag_slug : string;
	id_object : string;
	module : string;
	relevance? : number;
	auto_tagged? : boolean;
}, options? : LiWEActionOptions ) : Promise<LiWEResponse<TagObjectResult>> => {
	const res = await _internalCall<typeof params, TagObjectResult>( apiClient.post, '/api/tags/obj/add', params, options );

	/*=== f2c_start tags_obj_add ===*/

	// Add custom code here
	/*=== f2c_end tags_obj_add ===*/

	return res;
};

export const tags_obj_del = async ( params : {
	tag_slug : string;
	id_object : string;
	module : string;
}, options? : LiWEActionOptions ) : Promise<LiWEResponse<TagRemoveResult>> => {
	const res = await _internalCall<typeof params, TagRemoveResult>( apiClient.delete, '/api/tags/obj/del', params, options );

	/*=== f2c_start tags_obj_del ===*/

	// Add custom code here
	/*=== f2c_end tags_obj_del ===*/

	return res;
};

export const tags_obj_list = async ( params : {
	id_object : string;
	module : string;
	active_only? : boolean;
}, options? : LiWEActionOptions ) : Promise<LiWEResponse<TagListByObjectResult>> => {
	const res = await _internalCall<typeof params, TagListByObjectResult>( apiClient.get, '/api/tags/obj/list', params, options );

	/*=== f2c_start tags_obj_list ===*/

	// Add custom code here
	/*=== f2c_end tags_obj_list ===*/

	return res;
};

export const tags_find_by_tags = async ( params : {
	tag_slugs : string[];
	target_module : string;
	match_type? : string;
	min_affinity_score? : number;
	limit? : number;
	exclude_objects? : string[];
	active_tags_only? : boolean;
}, options? : LiWEActionOptions ) : Promise<LiWEResponse<TagFindByTagsResult>> => {
	const res = await _internalCall<typeof params, TagFindByTagsResult>( apiClient.post, '/api/tags/find/by/tags', params, options );

	/*=== f2c_start tags_find_by_tags ===*/

	// Add custom code here
	/*=== f2c_end tags_find_by_tags ===*/

	return res;
};

export const tags_find_by_affinity = async ( params : {
	source_id_object : string;
	source_module : string;
	target_module : string;
	min_affinity_score? : number;
	limit? : number;
	exclude_objects? : string[];
}, options? : LiWEActionOptions ) : Promise<LiWEResponse<TagFindByAffinityResult>> => {
	const res = await _internalCall<typeof params, TagFindByAffinityResult>( apiClient.post, '/api/tags/find/by/affinity', params, options );

	/*=== f2c_start tags_find_by_affinity ===*/

	// Add custom code here
	/*=== f2c_end tags_find_by_affinity ===*/

	return res;
};

export const tags_search = async ( params : {
	query? : string;
	category? : string;
	active_only? : boolean;
	limit? : number;
	offset? : number;
}, options? : LiWEActionOptions ) : Promise<LiWEResponse<TagSearchResult>> => {
	const res = await _internalCall<typeof params, TagSearchResult>( apiClient.post, '/api/tags/search', params, options );

	/*=== f2c_start tags_search ===*/

	// Add custom code here
	/*=== f2c_end tags_search ===*/

	return res;
};

export const tags_relevance_update = async ( params : {
	tag_slug : string;
	id_object : string;
	module : string;
	relevance : number;
}, options? : LiWEActionOptions ) : Promise<LiWEResponse<TagUpdateRelevanceResult>> => {
	const res = await _internalCall<typeof params, TagUpdateRelevanceResult>( apiClient.patch, '/api/tags/relevance/update', params, options );

	/*=== f2c_start tags_relevance_update ===*/

	// Add custom code here
	/*=== f2c_end tags_relevance_update ===*/

	return res;
};

export const tags_stats = async ( params : {
	tag_slug? : string;
	category? : string;
	module? : string;
	include_inactive? : boolean;
	limit? : number;
}, options? : LiWEActionOptions ) : Promise<LiWEResponse<TagStatsResult>> => {
	const res = await _internalCall<typeof params, TagStatsResult>( apiClient.post, '/api/tags/stats', params, options );

	/*=== f2c_start tags_stats ===*/

	// Add custom code here
	/*=== f2c_end tags_stats ===*/

	return res;
};

export const tags_bulk_add = async ( params : {
	tag_slugs : string[];
	id_object : string;
	module : string;
	relevance? : number;
	auto_tagged? : boolean;
	overwrite_existing? : boolean;
}, options? : LiWEActionOptions ) : Promise<LiWEResponse<TagBulkAddResult>> => {
	const res = await _internalCall<typeof params, TagBulkAddResult>( apiClient.post, '/api/tags/bulk/add', params, options );

	/*=== f2c_start tags_bulk_add ===*/

	// Add custom code here
	/*=== f2c_end tags_bulk_add ===*/

	return res;
};

export const tags_bulk_del = async ( params : {
	tag_slugs : string[];
	id_object : string;
	module : string;
}, options? : LiWEActionOptions ) : Promise<LiWEResponse<TagBulkRemoveResult>> => {
	const res = await _internalCall<typeof params, TagBulkRemoveResult>( apiClient.delete, '/api/tags/bulk/del', params, options );

	/*=== f2c_start tags_bulk_del ===*/

	// Add custom code here
	/*=== f2c_end tags_bulk_del ===*/

	return res;
};

export const tags_list_by_module = async ( params : {
	module : string;
	tag_slugs? : string[];
	min_tag_count? : number;
	max_tag_count? : number;
	limit? : number;
	offset? : number;
}, options? : LiWEActionOptions ) : Promise<LiWEResponse<TagListByModuleResult>> => {
	const res = await _internalCall<typeof params, TagListByModuleResult>( apiClient.post, '/api/tags/list/by/module', params, options );

	/*=== f2c_start tags_list_by_module ===*/

	// Add custom code here
	/*=== f2c_end tags_list_by_module ===*/

	return res;
};

export const tags_merge = async ( params : {
	source_tag_slug : string;
	target_tag_slug : string;
}, options? : LiWEActionOptions ) : Promise<LiWEResponse<TagMergeResult>> => {
	const res = await _internalCall<typeof params, TagMergeResult>( apiClient.patch, '/api/tags/merge', params, options );

	/*=== f2c_start tags_merge ===*/

	// Add custom code here
	/*=== f2c_end tags_merge ===*/

	return res;
};

/*=== f2c_start __actions ===*/

// Add custom actions here
/*=== f2c_end __actions ===*/
