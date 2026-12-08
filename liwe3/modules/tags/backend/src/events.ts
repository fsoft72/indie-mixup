// List the active tags of many objects at once (callable by other modules). Payload: { module: string, ids: string[] }. Returns { tags: Record<string, Tag[]> }, one entry per requested id (empty array when the object has no active tags). Only the tags of the caller domain are returned
export const TAGS_CALL_LIST_BY_OBJECTS = 'tags.call.list_by_objects';

// Find the objects of a module carrying an active tag (callable by other modules). Payload: { module: string, tag_slug: string }. Returns { ids: string[] }. The tag is looked up in the caller domain
export const TAGS_CALL_FIND_OBJECTS_BY_TAG = 'tags.call.find_objects_by_tag';

// Callable by other modules: forwards the payload (same params as tags_tag_add) to the tags_tag_add method and returns its response untouched
export const TAGS_CALL_TAG_ADD = 'tags.call.tag_add';

// Callable by other modules: forwards the payload (same params as tags_obj_add) to the tags_obj_add method and returns its response untouched
export const TAGS_CALL_OBJ_ADD = 'tags.call.obj_add';

// Callable by other modules: forwards the payload (same params as tags_obj_del) to the tags_obj_del method and returns its response untouched
export const TAGS_CALL_OBJ_DEL = 'tags.call.obj_del';
