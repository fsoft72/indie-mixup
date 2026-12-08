import { LOGGED, type LiWEApp, PUBLIC, permissions_register, routeBody, routeGet } from '@backend/liwe3';
import {
	tags_bulk_add,
	tags_bulk_del,
	tags_find_by_affinity,
	tags_find_by_tags,
	tags_list,
	tags_list_by_module,
	tags_merge,
	tags_obj_add,
	tags_obj_del,
	tags_obj_list,
	tags_relevance_update,
	tags_search,
	tags_stats,
	tags_tag_add,
} from './methods';
import { TAGS_PERMISSIONS, TAGS_PERM_ADMIN, TAGS_PERM_UPDATE } from './perms';

/*=== f2c_start _module ===*/
import { listeners_init } from './listeners';
/*=== f2c_end _module ===*/

// Module initialization function
export const module_init = async ( app : LiWEApp ) => {
	console.log( '=== Module: tags' );

	/*=== f2c_start module_init ===*/
	listeners_init( app );
	/*=== f2c_end module_init ===*/

	app.hono.get( '/api/tags/list', routeGet( tags_list, { perms: LOGGED } ) );

	app.hono.post( '/api/tags/tag/add', routeBody( tags_tag_add, { perms: LOGGED } ) );

	app.hono.post( '/api/tags/obj/add', routeBody( tags_obj_add, { perms: LOGGED } ) );

	app.hono.delete( '/api/tags/obj/del', routeBody( tags_obj_del, { perms: LOGGED } ) );

	app.hono.get( '/api/tags/obj/list', routeGet( tags_obj_list, { perms: LOGGED } ) );

	app.hono.post( '/api/tags/find/by/tags', routeBody( tags_find_by_tags, { perms: LOGGED } ) );

	app.hono.post( '/api/tags/find/by/affinity', routeBody( tags_find_by_affinity, { perms: LOGGED } ) );

	app.hono.post( '/api/tags/search', routeBody( tags_search, { perms: LOGGED } ) );

	app.hono.patch( '/api/tags/relevance/update', routeBody( tags_relevance_update, { perms: [ TAGS_PERM_UPDATE, TAGS_PERM_ADMIN ] } ) );

	app.hono.post( '/api/tags/stats', routeBody( tags_stats, { perms: LOGGED } ) );

	app.hono.post( '/api/tags/bulk/add', routeBody( tags_bulk_add, { perms: [ TAGS_PERM_ADMIN ] } ) );

	app.hono.delete( '/api/tags/bulk/del', routeBody( tags_bulk_del, { perms: [ TAGS_PERM_ADMIN ] } ) );

	app.hono.post( '/api/tags/list/by/module', routeBody( tags_list_by_module, { perms: LOGGED } ) );

	app.hono.patch( '/api/tags/merge', routeBody( tags_merge, { perms: [ TAGS_PERM_ADMIN ] } ) );

	// Register tags module permissions
	permissions_register( {
		module: 'tags',
		perms: TAGS_PERMISSIONS,
	} );
};
