import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { liwe_event_call } from '@backend/liwe3';
import { listeners_init } from '../src/listeners';
import { taggables, tags } from '../src/schema';
import { type TestDb, USER_A, USER_B, makeCtx, newDb } from './helpers';

/**
 * Inserts a tag of a domain and returns its id.
 *
 * @param db - The database
 * @param slug - The tag slug
 * @param is_active - Whether the tag is active
 * @param domain - The tag domain
 * @returns The tag id
 */
const addTag = async ( db : TestDb, slug : string, is_active = true, domain = 'dom-a' ) : Promise<string> => {
	const id = `tag.${domain}.${slug}`;
	await db.insert( tags ).values( { id, name: slug.toUpperCase(), slug, is_active, domain } ).run();

	return id;
};

/**
 * Attaches a tag to an object.
 *
 * @param db - The database
 * @param tag_id - The tag id
 * @param module - The object module
 * @param id_object - The object id
 */
const attach = async ( db : TestDb, tag_id : string, module : string, id_object : string ) => {
	await db.insert( taggables ).values( { id: `tgb.${tag_id}.${module}.${id_object}`, tag_id, module, id_object } ).run();
};

describe('tags call events', () => {
	let db : TestDb;

	beforeAll( () => {
		listeners_init( {} as any );
	} );

	beforeEach( () => {
		db = newDb();
	} );

	it('tags.call.list_by_objects returns active tags per id, [] for untagged ids, and omits inactive tags', async () => {
		const urgent = await addTag( db, 'urgent' );
		const old = await addTag( db, 'old', false );
		await attach( db, urgent, 'kanban', 'card1' );
		await attach( db, old, 'kanban', 'card1' );
		await attach( db, urgent, 'blog', 'card2' );

		const res = await liwe_event_call<{ tags : Record<string, { slug : string }[]> }>( makeCtx( db ), 'tags', 'list_by_objects', {
			module: 'kanban',
			ids: [ 'card1', 'card2' ],
		} );

		expect( res.ok ).toBe( true );
		expect( Object.keys( res.data!.tags ).sort() ).toEqual( [ 'card1', 'card2' ] );
		expect( res.data!.tags.card1.map( ( t ) => t.slug ) ).toEqual( [ 'urgent' ] );
		expect( res.data!.tags.card2 ).toEqual( [] );
	});

	it('tags.call.list_by_objects only returns the tags of the caller domain', async () => {
		await attach( db, await addTag( db, 'urgent' ), 'kanban', 'card1' );
		await attach( db, await addTag( db, 'urgent', true, 'dom-b' ), 'kanban', 'card1' );

		const res_a = await liwe_event_call<{ tags : Record<string, { domain : string }[]> }>( makeCtx( db, USER_A ), 'tags', 'list_by_objects', {
			module: 'kanban',
			ids: [ 'card1' ],
		} );
		const res_b = await liwe_event_call<{ tags : Record<string, { domain : string }[]> }>( makeCtx( db, USER_B ), 'tags', 'list_by_objects', {
			module: 'kanban',
			ids: [ 'card1' ],
		} );

		expect( res_a.data!.tags.card1.map( ( t ) => t.domain ) ).toEqual( [ 'dom-a' ] );
		expect( res_b.data!.tags.card1.map( ( t ) => t.domain ) ).toEqual( [ 'dom-b' ] );
	});

	it('tags.call.list_by_objects handles more ids than one query chunk', async () => {
		const urgent = await addTag( db, 'urgent' );
		const ids = Array.from( { length: 130 }, ( _, i ) => `card${i}` );
		for ( const id of ids ) await attach( db, urgent, 'kanban', id );

		const res = await liwe_event_call<{ tags : Record<string, unknown[]> }>( makeCtx( db ), 'tags', 'list_by_objects', { module: 'kanban', ids } );

		expect( Object.values( res.data!.tags ).every( ( t ) => t.length === 1 ) ).toBe( true );
		expect( Object.keys( res.data!.tags ) ).toHaveLength( 130 );
	});

	it('tags.call.list_by_objects rejects an invalid payload with 400', async () => {
		const res = await liwe_event_call( makeCtx( db ), 'tags', 'list_by_objects', { module: 'kanban' } );

		expect( res.ok ).toBe( false );
		expect( res.status ).toBe( 400 );
	});

	it('tags.call.find_objects_by_tag returns the ids tagged with an active tag in that module', async () => {
		const urgent = await addTag( db, 'urgent' );
		await attach( db, urgent, 'kanban', 'card1' );
		await attach( db, urgent, 'kanban', 'card2' );
		await attach( db, urgent, 'blog', 'post1' );

		const res = await liwe_event_call<{ ids : string[] }>( makeCtx( db ), 'tags', 'find_objects_by_tag', { module: 'kanban', tag_slug: 'urgent' } );

		expect( res.ok ).toBe( true );
		expect( res.data!.ids.sort() ).toEqual( [ 'card1', 'card2' ] );
	});

	it('tags.call.find_objects_by_tag looks the slug up in the caller domain only', async () => {
		await attach( db, await addTag( db, 'urgent' ), 'kanban', 'card1' );
		await attach( db, await addTag( db, 'urgent', true, 'dom-b' ), 'kanban', 'card2' );

		const res = await liwe_event_call<{ ids : string[] }>( makeCtx( db, USER_B ), 'tags', 'find_objects_by_tag', { module: 'kanban', tag_slug: 'urgent' } );

		expect( res.data!.ids ).toEqual( [ 'card2' ] );
	});

	it('tags.call.find_objects_by_tag returns no ids for an inactive or unknown tag', async () => {
		const old = await addTag( db, 'old', false );
		await attach( db, old, 'kanban', 'card1' );

		const inactive = await liwe_event_call( makeCtx( db ), 'tags', 'find_objects_by_tag', { module: 'kanban', tag_slug: 'old' } );
		const unknown = await liwe_event_call( makeCtx( db ), 'tags', 'find_objects_by_tag', { module: 'kanban', tag_slug: 'nope' } );

		expect( inactive.data ).toEqual( { ids: [] } );
		expect( unknown.data ).toEqual( { ids: [] } );
	});

	it('tags.call.tag_add creates a tag in the caller domain and rejects a duplicate with 409', async () => {
		const first = await liwe_event_call<{ tag : { slug : string; domain : string } }>( makeCtx( db ), 'tags', 'tag_add', { name: 'Backend API', slug: 'backend-api' } );
		const again = await liwe_event_call( makeCtx( db ), 'tags', 'tag_add', { name: 'Backend API', slug: 'backend-api' } );

		expect( first.ok ).toBe( true );
		expect( first.data!.tag.slug ).toBe( 'backend-api' );
		expect( first.data!.tag.domain ).toBe( 'dom-a' );
		expect( again.status ).toBe( 409 );
	});

	it('tags.call.obj_add tags an object, tags.call.obj_del removes the tag', async () => {
		await addTag( db, 'urgent' );

		const added = await liwe_event_call( makeCtx( db ), 'tags', 'obj_add', { tag_slug: 'urgent', module: 'kb', id_object: 'node1' } );
		const listed = await liwe_event_call<{ tags : Record<string, { slug : string }[]> }>( makeCtx( db ), 'tags', 'list_by_objects', { module: 'kb', ids: [ 'node1' ] } );
		const removed = await liwe_event_call( makeCtx( db ), 'tags', 'obj_del', { tag_slug: 'urgent', module: 'kb', id_object: 'node1' } );
		const after = await liwe_event_call<{ tags : Record<string, { slug : string }[]> }>( makeCtx( db ), 'tags', 'list_by_objects', { module: 'kb', ids: [ 'node1' ] } );

		expect( added.ok ).toBe( true );
		expect( listed.data!.tags.node1.map( ( t ) => t.slug ) ).toEqual( [ 'urgent' ] );
		expect( removed.ok ).toBe( true );
		expect( after.data!.tags.node1 ).toEqual( [] );
	});

	it('tags.call.obj_add answers 404 for an unknown tag and 400 for an invalid payload', async () => {
		const unknown = await liwe_event_call( makeCtx( db ), 'tags', 'obj_add', { tag_slug: 'nope', module: 'kb', id_object: 'node1' } );
		const invalid = await liwe_event_call( makeCtx( db ), 'tags', 'obj_add', { module: 'kb' } );

		expect( unknown.status ).toBe( 404 );
		expect( invalid.status ).toBe( 400 );
	});

	it('a forwarding call turns an unexpected exception into a 500', async () => {
		const broken = makeCtx( {} as TestDb );

		const res = await liwe_event_call( broken, 'tags', 'tag_add', { name: 'X' } );

		expect( res.status ).toBe( 500 );
		expect( res.error?.code ).toBe( 'ERROR_TAGS_CALL' );
	});
});
