import { beforeEach, describe, expect, it } from 'vitest';
import type { LiWECtx } from '@backend/liwe3';
import { eq } from 'drizzle-orm';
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
} from '../src/methods';
import { taggables, tags } from '../src/schema';
import { type TestDb, USER_A, USER_B, makeCtx, newDb } from './helpers';

let db : TestDb;
let ctx : LiWECtx;

/**
 * Creates a tag in the context domain and fails the test when it cannot.
 *
 * @param c - The context
 * @param name - The tag name (the slug is derived from it)
 * @param extra - Extra tag fields
 * @returns The created tag
 */
const addTag = async ( c : LiWECtx, name : string, extra : Record<string, unknown> = {} ) => {
	const res = await tags_tag_add( c, { name, ...extra } as any );
	if ( !res.ok ) throw new Error( `tag_add failed: ${res.message}` );

	return res.data!.tag;
};

/**
 * Tags an object and fails the test when it cannot.
 *
 * @param c - The context
 * @param tag_slug - The tag slug
 * @param module - The object module
 * @param id_object - The object id
 * @param extra - Extra assignment params (relevance, auto_tagged)
 */
const tagObj = async ( c : LiWECtx, tag_slug : string, module : string, id_object : string, extra : Record<string, unknown> = {} ) => {
	const res = await tags_obj_add( c, { tag_slug, module, id_object, ...extra } as any );
	if ( !res.ok ) throw new Error( `obj_add failed: ${res.message}` );
};

beforeEach( () => {
	db = newDb();
	ctx = makeCtx( db, USER_A );
} );

describe('tags_tag_add', () => {
	it('creates an active tag in the caller domain, with defaults and a generated slug', async () => {
		const res = await tags_tag_add( ctx, { name: 'Backend API!', color: '#FF8800', category: 'dev' } as any );

		expect( res.ok ).toBe( true );
		const tag = res.data!.tag;
		expect( tag.id ).toMatch( /^tag\./ );
		expect( tag.slug ).toBe( 'backend-api' );
		expect( tag.domain ).toBe( 'dom-a' );
		expect( tag.is_active ).toBe( true );
		expect( tag.weight ).toBe( 1 );
		expect( tag.updated_by ).toBe( 'user.a' );
	});

	it('keeps an explicit slug and weight', async () => {
		const tag = await addTag( ctx, 'JavaScript', { slug: 'js', weight: 5 } );

		expect( tag.slug ).toBe( 'js' );
		expect( tag.weight ).toBe( 5 );
	});

	it('rejects a missing or blank name, a bad color and an out of range weight with 400', async () => {
		expect( ( await tags_tag_add( ctx, {} as any ) ).status ).toBe( 400 );
		expect( ( await tags_tag_add( ctx, { name: '   ' } as any ) ).status ).toBe( 400 );
		expect( ( await tags_tag_add( ctx, { name: 'x', color: 'red' } as any ) ).status ).toBe( 400 );
		expect( ( await tags_tag_add( ctx, { name: 'x', weight: 11 } as any ) ).status ).toBe( 400 );
		expect( ( await tags_tag_add( ctx, { name: 'x', weight: -1 } as any ) ).status ).toBe( 400 );
		expect( ( await tags_tag_add( ctx, { name: '!!!' } as any ) ).status ).toBe( 400 );
	});

	it('coerces a string weight to a number', async () => {
		const tag = await addTag( ctx, 'Weighted', { weight: '2.5' } );

		expect( tag.weight ).toBe( 2.5 );
	});

	it('rejects a duplicate slug or name inside the same domain with 409', async () => {
		await addTag( ctx, 'Urgent' );

		const same_slug = await tags_tag_add( ctx, { name: 'Other', slug: 'urgent' } as any );
		const same_name = await tags_tag_add( ctx, { name: 'Urgent', slug: 'urgent-2' } as any );

		expect( same_slug.status ).toBe( 409 );
		expect( same_slug.error?.code ).toBe( 'DUPLICATE_TAG' );
		expect( same_name.status ).toBe( 409 );
	});

	it('allows the same slug in another domain', async () => {
		await addTag( ctx, 'Urgent' );
		const other = await tags_tag_add( makeCtx( db, USER_B ), { name: 'Urgent' } as any );

		expect( other.ok ).toBe( true );
		expect( other.data!.tag.domain ).toBe( 'dom-b' );
	});

	it('uses the "_" domain when there is no user', async () => {
		const tag = await addTag( makeCtx( db, null ), 'System' );

		expect( tag.domain ).toBe( '_' );
		expect( tag.updated_by ).toBeNull();
	});
});

describe('tags_obj_add / tags_obj_del / tags_obj_list', () => {
	it('tags an object, lists its tags and untags it', async () => {
		await addTag( ctx, 'Urgent', { color: '#FF0000' } );
		await addTag( ctx, 'Later' );

		const added = await tags_obj_add( ctx, { tag_slug: 'urgent', module: 'kanban', id_object: 'card.1', relevance: 0.9 } as any );
		expect( added.ok ).toBe( true );
		expect( added.data!.taggable.id ).toMatch( /^tgb\./ );
		expect( added.data!.taggable.relevance_score ).toBe( 0.9 );
		expect( added.data!.taggable.auto_tagged ).toBe( false );
		expect( added.data!.taggable.updated_by ).toBe( 'user.a' );
		await tagObj( ctx, 'later', 'kanban', 'card.1', { relevance: 0.2, auto_tagged: 'true' } );

		const listed = await tags_obj_list( ctx, { module: 'kanban', id_object: 'card.1' } as any );
		expect( listed.ok ).toBe( true );
		// ordered by relevance, highest first
		expect( listed.data!.tags.map( ( t : any ) => t.tagSlug ) ).toEqual( [ 'urgent', 'later' ] );
		expect( listed.data!.tags[0].color ).toBe( '#FF0000' );
		expect( listed.data!.tags[1].auto_tagged ).toBe( true );

		const removed = await tags_obj_del( ctx, { tag_slug: 'urgent', module: 'kanban', id_object: 'card.1' } as any );
		expect( removed.data ).toEqual( { removed: true, message: 'Tag removed successfully' } );

		const after = await tags_obj_list( ctx, { module: 'kanban', id_object: 'card.1' } as any );
		expect( after.data!.tags.map( ( t : any ) => t.tagSlug ) ).toEqual( [ 'later' ] );
	});

	it('defaults the relevance to 1.0', async () => {
		await addTag( ctx, 'Urgent' );
		const added = await tags_obj_add( ctx, { tag_slug: 'urgent', module: 'kanban', id_object: 'card.1' } as any );

		expect( added.data!.taggable.relevance_score ).toBe( 1 );
	});

	it('answers 404 for an unknown tag, 409 for a duplicate assignment, 400 for invalid params', async () => {
		await addTag( ctx, 'Urgent' );
		await tagObj( ctx, 'urgent', 'kanban', 'card.1' );

		expect( ( await tags_obj_add( ctx, { tag_slug: 'nope', module: 'kanban', id_object: 'card.1' } as any ) ).status ).toBe( 404 );
		expect( ( await tags_obj_add( ctx, { tag_slug: 'urgent', module: 'kanban', id_object: 'card.1' } as any ) ).status ).toBe( 409 );
		expect( ( await tags_obj_add( ctx, { tag_slug: 'urgent', module: 'kanban' } as any ) ).status ).toBe( 400 );
		expect( ( await tags_obj_add( ctx, { tag_slug: 'urgent', module: 'kanban', id_object: 'c', relevance: 2 } as any ) ).status ).toBe( 400 );
	});

	it('obj_del reports an unassigned tag and answers 404 for an unknown tag', async () => {
		await addTag( ctx, 'Urgent' );

		const not_assigned = await tags_obj_del( ctx, { tag_slug: 'urgent', module: 'kanban', id_object: 'card.1' } as any );
		expect( not_assigned.data ).toEqual( { removed: false, message: 'Tag was not assigned to this object' } );

		expect( ( await tags_obj_del( ctx, { tag_slug: 'nope', module: 'kanban', id_object: 'card.1' } as any ) ).status ).toBe( 404 );
	});

	it('obj_list hides inactive tags unless active_only is false', async () => {
		await addTag( ctx, 'Old' );
		await tagObj( ctx, 'old', 'kanban', 'card.1' );
		await db.update( tags ).set( { is_active: false } ).where( eq( tags.slug, 'old' ) ).run();

		const active = await tags_obj_list( ctx, { module: 'kanban', id_object: 'card.1' } as any );
		const all = await tags_obj_list( ctx, { module: 'kanban', id_object: 'card.1', active_only: 'false' } as any );

		expect( active.data!.tags ).toEqual( [] );
		expect( all.data!.tags.map( ( t : any ) => t.tagSlug ) ).toEqual( [ 'old' ] );
	});
});

describe('domain isolation', () => {
	it('a domain cannot see, use or remove the tags of another domain', async () => {
		const ctx_b = makeCtx( db, USER_B );
		await addTag( ctx, 'Urgent' );
		await tagObj( ctx, 'urgent', 'kanban', 'card.1' );

		expect( ( await tags_list( ctx_b, {} as any ) ).data ).toEqual( { tags: [], total: 0 } );
		expect( ( await tags_search( ctx_b, { query: 'urg' } as any ) ).data!.tags ).toEqual( [] );
		expect( ( await tags_obj_list( ctx_b, { module: 'kanban', id_object: 'card.1' } as any ) ).data!.tags ).toEqual( [] );
		expect( ( await tags_obj_add( ctx_b, { tag_slug: 'urgent', module: 'kanban', id_object: 'card.2' } as any ) ).status ).toBe( 404 );
		expect( ( await tags_obj_del( ctx_b, { tag_slug: 'urgent', module: 'kanban', id_object: 'card.1' } as any ) ).status ).toBe( 404 );
		expect( ( await tags_find_by_tags( ctx_b, { tag_slugs: [ 'urgent' ], target_module: 'kanban' } as any ) ).status ).toBe( 404 );
		expect( ( await tags_stats( ctx_b, {} as any ) ).data!.stats ).toEqual( [] );
		expect( ( await tags_list_by_module( ctx_b, { module: 'kanban' } as any ) ).data!.objects ).toEqual( [] );
		expect( ( await tags_merge( ctx_b, { source_tag_slug: 'urgent', target_tag_slug: 'x' } as any ) ).status ).toBe( 404 );

		// the tag of dom-a is untouched
		expect( ( await tags_obj_list( ctx, { module: 'kanban', id_object: 'card.1' } as any ) ).data!.tags ).toHaveLength( 1 );
	});

	it('the same object id can carry same-slug tags of two domains independently', async () => {
		const ctx_b = makeCtx( db, USER_B );
		await addTag( ctx, 'Urgent' );
		await addTag( ctx_b, 'Urgent' );
		await tagObj( ctx, 'urgent', 'kanban', 'card.1' );
		await tagObj( ctx_b, 'urgent', 'kanban', 'card.1' );

		await tags_bulk_add( ctx_b, { tag_slugs: [ 'urgent' ], module: 'kanban', id_object: 'card.1', overwrite_existing: true } as any );
		await tags_obj_del( ctx_b, { tag_slug: 'urgent', module: 'kanban', id_object: 'card.1' } as any );

		expect( ( await tags_obj_list( ctx, { module: 'kanban', id_object: 'card.1' } as any ) ).data!.tags ).toHaveLength( 1 );
		expect( ( await tags_obj_list( ctx_b, { module: 'kanban', id_object: 'card.1' } as any ) ).data!.tags ).toEqual( [] );
	});
});

describe('tags_list', () => {
	beforeEach( async () => {
		await addTag( ctx, 'Charlie', { category: 'b', weight: 1 } );
		await addTag( ctx, 'Alpha', { category: 'a', weight: 3 } );
		await addTag( ctx, 'Bravo', { category: 'a', weight: 2 } );
		await addTag( ctx, 'Delta', { category: 'a' } );
		await db.update( tags ).set( { is_active: false } ).where( eq( tags.slug, 'delta' ) ).run();
	} );

	it('lists the active tags sorted by name with the total', async () => {
		const res = await tags_list( ctx, {} as any );

		expect( res.data!.total ).toBe( 3 );
		expect( res.data!.tags.map( ( t : any ) => t.slug ) ).toEqual( [ 'alpha', 'bravo', 'charlie' ] );
	});

	it('paginates, filters by category, includes inactive tags and sorts by weight', async () => {
		const page = await tags_list( ctx, { limit: '1', offset: '1' } as any );
		expect( page.data!.total ).toBe( 3 );
		expect( page.data!.tags.map( ( t : any ) => t.slug ) ).toEqual( [ 'bravo' ] );

		const cat = await tags_list( ctx, { category: 'a' } as any );
		expect( cat.data!.tags.map( ( t : any ) => t.slug ) ).toEqual( [ 'alpha', 'bravo' ] );

		const all = await tags_list( ctx, { active_only: 'false' } as any );
		expect( all.data!.total ).toBe( 4 );

		const by_weight = await tags_list( ctx, { order_by: 'weight', order_direction: 'desc' } as any );
		expect( by_weight.data!.tags.map( ( t : any ) => t.slug ) ).toEqual( [ 'alpha', 'bravo', 'charlie' ] );
	});

	it('rejects invalid limit, offset, order_by and order_direction with 400', async () => {
		expect( ( await tags_list( ctx, { limit: 0 } as any ) ).status ).toBe( 400 );
		expect( ( await tags_list( ctx, { limit: 101 } as any ) ).status ).toBe( 400 );
		expect( ( await tags_list( ctx, { offset: -1 } as any ) ).status ).toBe( 400 );
		expect( ( await tags_list( ctx, { order_by: 'domain' } as any ) ).status ).toBe( 400 );
		expect( ( await tags_list( ctx, { order_by: 'toString' } as any ) ).status ).toBe( 400 );
		expect( ( await tags_list( ctx, { order_direction: 'up' } as any ) ).status ).toBe( 400 );
	});

	it('returns an empty page on an empty database', async () => {
		const res = await tags_list( makeCtx( newDb() ), {} as any );

		expect( res.data ).toEqual( { tags: [], total: 0 } );
	});
});

describe('tags_search', () => {
	it('searches name, slug and description, filters by category, paginates', async () => {
		await addTag( ctx, 'JavaScript', { category: 'lang' } );
		await addTag( ctx, 'Java', { category: 'lang' } );
		await addTag( ctx, 'Frontend', { description: 'Uses javascript', category: 'area' } );

		const hits = await tags_search( ctx, { query: 'java' } as any );
		expect( hits.data!.tags.map( ( t : any ) => t.slug ) ).toEqual( [ 'frontend', 'java', 'javascript' ] );

		const in_cat = await tags_search( ctx, { query: 'java', category: 'lang', limit: 1, offset: 1 } as any );
		expect( in_cat.data!.tags.map( ( t : any ) => t.slug ) ).toEqual( [ 'javascript' ] );

		expect( ( await tags_search( ctx, { query: 'cobol' } as any ) ).data!.tags ).toEqual( [] );
		expect( ( await tags_search( ctx, { limit: 1000 } as any ) ).status ).toBe( 400 );
	});
});

describe('tags_relevance_update', () => {
	it('updates the relevance of an assignment', async () => {
		await addTag( ctx, 'Urgent' );
		await tagObj( ctx, 'urgent', 'kanban', 'card.1' );

		const res = await tags_relevance_update( ctx, { tag_slug: 'urgent', module: 'kanban', id_object: 'card.1', relevance: 0.4 } as any );

		expect( res.ok ).toBe( true );
		expect( res.data!.updated.relevance_score ).toBe( 0.4 );
		expect( res.data!.updated.updated_by ).toBe( 'user.a' );
	});

	it('answers 404 for an unknown tag or assignment and 400 out of range', async () => {
		await addTag( ctx, 'Urgent' );

		expect( ( await tags_relevance_update( ctx, { tag_slug: 'nope', module: 'kanban', id_object: 'c', relevance: 0.5 } as any ) ).status ).toBe( 404 );
		const no_assignment = await tags_relevance_update( ctx, { tag_slug: 'urgent', module: 'kanban', id_object: 'c', relevance: 0.5 } as any );
		expect( no_assignment.status ).toBe( 404 );
		expect( no_assignment.error?.code ).toBe( 'TAG_ASSIGNMENT_NOT_FOUND' );
		expect( ( await tags_relevance_update( ctx, { tag_slug: 'urgent', module: 'kanban', id_object: 'c', relevance: 1.5 } as any ) ).status ).toBe( 400 );
		expect( ( await tags_relevance_update( ctx, { tag_slug: 'urgent', module: 'kanban', id_object: 'c' } as any ) ).status ).toBe( 400 );
	});
});

describe('tags_bulk_add / tags_bulk_del', () => {
	beforeEach( async () => {
		await addTag( ctx, 'A' );
		await addTag( ctx, 'B' );
		await addTag( ctx, 'C' );
	} );

	it('adds many tags, reporting the ones already assigned', async () => {
		await tagObj( ctx, 'a', 'kanban', 'card.1' );

		const res = await tags_bulk_add( ctx, { tag_slugs: [ 'a', 'b', 'c' ], module: 'kanban', id_object: 'card.1', relevance: 0.5 } as any );

		expect( res.ok ).toBe( true );
		expect( res.data!.tagged.map( ( t : any ) => t.tag_slug ).sort() ).toEqual( [ 'b', 'c' ] );
		expect( res.data!.tagged[0].result.relevance_score ).toBe( 0.5 );
		expect( res.data!.errors ).toEqual( [ { tag_slug: 'a', error: 'Already tagged' } ] );
		expect( res.data!.summary ).toBe( '2 tags added, 1 errors' );
	});

	it('overwrite_existing replaces the tags of the object', async () => {
		await tagObj( ctx, 'a', 'kanban', 'card.1' );

		const res = await tags_bulk_add( ctx, { tag_slugs: [ 'b' ], module: 'kanban', id_object: 'card.1', overwrite_existing: true } as any );
		expect( res.data!.errors ).toEqual( [] );

		const listed = await tags_obj_list( ctx, { module: 'kanban', id_object: 'card.1' } as any );
		expect( listed.data!.tags.map( ( t : any ) => t.tagSlug ) ).toEqual( [ 'b' ] );
	});

	it('bulk_add fails with 404 listing the missing slugs, 400 for an empty list', async () => {
		const res = await tags_bulk_add( ctx, { tag_slugs: [ 'a', 'x', 'y' ], module: 'kanban', id_object: 'card.1' } as any );

		expect( res.status ).toBe( 404 );
		expect( res.message ).toContain( 'x, y' );
		expect( ( await tags_bulk_add( ctx, { tag_slugs: [], module: 'kanban', id_object: 'card.1' } as any ) ).status ).toBe( 400 );
		expect( ( await tags_bulk_add( ctx, { tag_slugs: 'a', module: 'kanban', id_object: 'card.1' } as any ) ).status ).toBe( 400 );
	});

	it('handles a long list of slugs (chunked queries)', async () => {
		const slugs : string[] = [];
		for ( let i = 0; i < 120; i++ ) {
			await addTag( ctx, `Tag ${i}` );
			slugs.push( `tag-${i}` );
		}

		const res = await tags_bulk_add( ctx, { tag_slugs: slugs, module: 'kanban', id_object: 'card.1' } as any );

		expect( res.data!.tagged ).toHaveLength( 120 );
	});

	it('bulk_del removes only the listed tags', async () => {
		await tags_bulk_add( ctx, { tag_slugs: [ 'a', 'b', 'c' ], module: 'kanban', id_object: 'card.1' } as any );

		const res = await tags_bulk_del( ctx, { tag_slugs: [ 'a', 'b', 'unknown' ], module: 'kanban', id_object: 'card.1' } as any );

		expect( res.data ).toEqual( { removed_count: 2, message: 'Removed 2 tags from kanban:card.1' } );
		const listed = await tags_obj_list( ctx, { module: 'kanban', id_object: 'card.1' } as any );
		expect( listed.data!.tags.map( ( t : any ) => t.tagSlug ) ).toEqual( [ 'c' ] );
	});

	it('bulk_del answers 404 when no slug is known', async () => {
		const res = await tags_bulk_del( ctx, { tag_slugs: [ 'x' ], module: 'kanban', id_object: 'card.1' } as any );

		expect( res.status ).toBe( 404 );
		expect( res.error?.code ).toBe( 'NO_VALID_TAGS' );
	});
});

describe('tags_find_by_tags', () => {
	beforeEach( async () => {
		await addTag( ctx, 'React', { weight: 2 } );
		await addTag( ctx, 'Vue' );
		await addTag( ctx, 'Old' );
		await tagObj( ctx, 'react', 'projects', 'p1' );
		await tagObj( ctx, 'vue', 'projects', 'p1' );
		await tagObj( ctx, 'react', 'projects', 'p2', { relevance: 0.5 } );
		await tagObj( ctx, 'vue', 'projects', 'p3', { relevance: 0.1 } );
		await tagObj( ctx, 'react', 'blog', 'b1' );
		await tagObj( ctx, 'old', 'projects', 'p4' );
		await db.update( tags ).set( { is_active: false } ).where( eq( tags.slug, 'old' ) ).run();
	} );

	it('match any: scores by relevance * weight, sorted by score', async () => {
		const res = await tags_find_by_tags( ctx, { tag_slugs: [ 'react', 'vue' ], target_module: 'projects', min_affinity_score: 0 } as any );

		expect( res.ok ).toBe( true );
		const objs = res.data!.objects;
		expect( objs.map( ( o : any ) => o.id_object ) ).toEqual( [ 'p1', 'p2', 'p3' ] );
		expect( objs[0].affinityScore ).toBe( 3 );
		expect( objs[0].matchingTags ).toBe( 2 );
		expect( objs[1].affinityScore ).toBe( 1 );
		expect( objs[0].module ).toBe( 'projects' );
	});

	it('match all requires every tag', async () => {
		const res = await tags_find_by_tags( ctx, { tag_slugs: [ 'react', 'vue' ], target_module: 'projects', match_type: 'all' } as any );

		expect( res.data!.objects.map( ( o : any ) => o.id_object ) ).toEqual( [ 'p1' ] );
	});

	it('filters by min affinity score and excluded objects', async () => {
		const min = await tags_find_by_tags( ctx, { tag_slugs: [ 'react', 'vue' ], target_module: 'projects', min_affinity_score: 0.5 } as any );
		expect( min.data!.objects.map( ( o : any ) => o.id_object ) ).toEqual( [ 'p1', 'p2' ] );

		const excl = await tags_find_by_tags( ctx, { tag_slugs: [ 'react', 'vue' ], target_module: 'projects', exclude_objects: [ 'p1', "p2' OR 1=1 --" ] } as any );
		// p3 scores exactly the default min score (0.1); the injection-like id is just an id
		expect( excl.data!.objects.map( ( o : any ) => o.id_object ) ).toEqual( [ 'p2', 'p3' ] );
	});

	it('ignores inactive tags unless active_tags_only is false', async () => {
		const active = await tags_find_by_tags( ctx, { tag_slugs: [ 'old' ], target_module: 'projects' } as any );
		const all = await tags_find_by_tags( ctx, { tag_slugs: [ 'old' ], target_module: 'projects', active_tags_only: false } as any );

		expect( active.status ).toBe( 404 );
		expect( all.data!.objects.map( ( o : any ) => o.id_object ) ).toEqual( [ 'p4' ] );
	});

	it('validates match_type, limit and the slug list', async () => {
		expect( ( await tags_find_by_tags( ctx, { tag_slugs: [ 'react' ], target_module: 'projects', match_type: 'some' } as any ) ).status ).toBe( 400 );
		expect( ( await tags_find_by_tags( ctx, { tag_slugs: [ 'react' ], target_module: 'projects', limit: 0 } as any ) ).status ).toBe( 400 );
		expect( ( await tags_find_by_tags( ctx, { tag_slugs: [], target_module: 'projects' } as any ) ).status ).toBe( 400 );
	});
});

describe('tags_find_by_affinity', () => {
	beforeEach( async () => {
		await addTag( ctx, 'React', { weight: 2 } );
		await addTag( ctx, 'Vue' );
		await addTag( ctx, 'Go' );
		// source object
		await tagObj( ctx, 'react', 'projects', 'src', { relevance: 0.5 } );
		await tagObj( ctx, 'vue', 'projects', 'src' );
		// candidates
		await tagObj( ctx, 'react', 'projects', 'p1' );
		await tagObj( ctx, 'vue', 'projects', 'p1' );
		await tagObj( ctx, 'vue', 'projects', 'p2', { relevance: 0.2 } );
		await tagObj( ctx, 'go', 'projects', 'p3' );
		await tagObj( ctx, 'react', 'articles', 'a1' );
	} );

	it('scores objects sharing tags with the source and never returns the source itself', async () => {
		const res = await tags_find_by_affinity( ctx, { source_id_object: 'src', source_module: 'projects', target_module: 'projects', min_affinity_score: 0 } as any );

		expect( res.ok ).toBe( true );
		const objs = res.data!.objects;
		expect( objs.map( ( o : any ) => o.id_object ) ).toEqual( [ 'p1', 'p2' ] );
		// p1: 0.5 * 1 * 2 (react) + 1 * 1 * 1 (vue)
		expect( objs[0].affinityScore ).toBe( 2 );
		expect( objs[0].matchingTags ).toBe( 2 );
		expect( objs[1].affinityScore ).toBeCloseTo( 0.2 );
	});

	it('applies the min score (default 0.3), excluded objects and a target module', async () => {
		const def = await tags_find_by_affinity( ctx, { source_id_object: 'src', source_module: 'projects', target_module: 'projects' } as any );
		expect( def.data!.objects.map( ( o : any ) => o.id_object ) ).toEqual( [ 'p1' ] );

		const excl = await tags_find_by_affinity(
			ctx,
			{ source_id_object: 'src', source_module: 'projects', target_module: 'projects', min_affinity_score: 0, exclude_objects: [ 'p1' ] } as any,
		);
		expect( excl.data!.objects.map( ( o : any ) => o.id_object ) ).toEqual( [ 'p2' ] );

		const other = await tags_find_by_affinity( ctx, { source_id_object: 'src', source_module: 'projects', target_module: 'articles' } as any );
		expect( other.data!.objects.map( ( o : any ) => o.id_object ) ).toEqual( [ 'a1' ] );
	});

	it('validates limit', async () => {
		expect( ( await tags_find_by_affinity( ctx, { source_id_object: 'src', source_module: 'projects', target_module: 'projects', limit: 500 } as any ) ).status ).toBe( 400 );
	});
});

describe('tags_stats', () => {
	beforeEach( async () => {
		await addTag( ctx, 'Hot', { category: 'temp' } );
		await addTag( ctx, 'Cold', { category: 'temp' } );
		await addTag( ctx, 'Unused', { category: 'other' } );
		await tagObj( ctx, 'hot', 'kanban', 'c1', { relevance: 0.5 } );
		await tagObj( ctx, 'hot', 'kanban', 'c2', { auto_tagged: true } );
		await tagObj( ctx, 'hot', 'blog', 'b1' );
		await tagObj( ctx, 'cold', 'kanban', 'c1' );
	} );

	it('reports usage, relevance, module breakdown and auto/manual counts', async () => {
		const res = await tags_stats( ctx, {} as any );

		expect( res.ok ).toBe( true );
		const stats = res.data!.stats;
		expect( stats.map( ( s : any ) => s.tagSlug ) ).toEqual( [ 'hot', 'cold', 'unused' ] );

		const hot = stats[0];
		expect( hot.totalUsage ).toBe( 3 );
		expect( Number( hot.avgRelevance ) ).toBeCloseTo( 2.5 / 3 );
		expect( hot.moduleBreakdown ).toBe( 'blog:1,kanban:2' );
		expect( hot.autoTaggedCount ).toBe( 1 );
		expect( hot.manualTaggedCount ).toBe( 2 );
		expect( hot.lastUsed ).toBeTruthy();

		const unused = stats[2];
		expect( unused.totalUsage ).toBe( 0 );
		expect( unused.moduleBreakdown ).toBe( '' );
		expect( unused.manualTaggedCount ).toBe( 0 );
		expect( unused.lastUsed ).toBeNull();
	});

	it('filters by tag, category and module', async () => {
		const one = await tags_stats( ctx, { tag_slug: 'cold' } as any );
		expect( one.data!.stats.map( ( s : any ) => s.tagSlug ) ).toEqual( [ 'cold' ] );

		const cat = await tags_stats( ctx, { category: 'other' } as any );
		expect( cat.data!.stats.map( ( s : any ) => s.tagSlug ) ).toEqual( [ 'unused' ] );

		const mod = await tags_stats( ctx, { module: 'blog' } as any );
		expect( mod.data!.stats[0].tagSlug ).toBe( 'hot' );
		expect( mod.data!.stats[0].totalUsage ).toBe( 1 );
		expect( mod.data!.stats[0].moduleBreakdown ).toBe( 'blog:1' );
	});

	it('hides inactive tags unless include_inactive is true', async () => {
		await db.update( tags ).set( { is_active: false } ).where( eq( tags.slug, 'unused' ) ).run();

		expect( ( await tags_stats( ctx, {} as any ) ).data!.stats ).toHaveLength( 2 );
		expect( ( await tags_stats( ctx, { include_inactive: true } as any ) ).data!.stats ).toHaveLength( 3 );
	});
});

describe('tags_list_by_module', () => {
	beforeEach( async () => {
		await addTag( ctx, 'A' );
		await addTag( ctx, 'B' );
		await addTag( ctx, 'C' );
		await tags_bulk_add( ctx, { tag_slugs: [ 'a', 'b', 'c' ], module: 'kanban', id_object: 'c1' } as any );
		await tags_bulk_add( ctx, { tag_slugs: [ 'a' ], module: 'kanban', id_object: 'c2' } as any );
		await tags_bulk_add( ctx, { tag_slugs: [ 'b', 'c' ], module: 'kanban', id_object: 'c3' } as any );
		await tags_bulk_add( ctx, { tag_slugs: [ 'a' ], module: 'blog', id_object: 'b1' } as any );
	} );

	it('lists the objects of a module with their tags, most tagged first', async () => {
		const res = await tags_list_by_module( ctx, { module: 'kanban' } as any );

		const objs = res.data!.objects;
		expect( objs.map( ( o : any ) => [ o.id_object, o.tagCount ] ) ).toEqual( [ [ 'c1', 3 ], [ 'c3', 2 ], [ 'c2', 1 ] ] );
		expect( objs[0].tagSlugs.split( ',' ).sort() ).toEqual( [ 'a', 'b', 'c' ] );
		expect( objs[0].tagList.split( ',' ).sort() ).toEqual( [ 'A', 'B', 'C' ] );
	});

	it('filters by slugs and tag counts, paginates', async () => {
		const by_slug = await tags_list_by_module( ctx, { module: 'kanban', tag_slugs: [ 'a' ] } as any );
		expect( by_slug.data!.objects.map( ( o : any ) => o.id_object ) ).toEqual( [ 'c1', 'c2' ] );

		const counts = await tags_list_by_module( ctx, { module: 'kanban', min_tag_count: 2, max_tag_count: 2 } as any );
		expect( counts.data!.objects.map( ( o : any ) => o.id_object ) ).toEqual( [ 'c3' ] );

		const page = await tags_list_by_module( ctx, { module: 'kanban', limit: 1, offset: 1 } as any );
		expect( page.data!.objects.map( ( o : any ) => o.id_object ) ).toEqual( [ 'c3' ] );

		expect( ( await tags_list_by_module( ctx, { module: 'kanban', limit: 5000 } as any ) ).status ).toBe( 400 );
	});
});

describe('tags_merge', () => {
	it('moves the assignments to the target, drops duplicates and deactivates the source', async () => {
		await addTag( ctx, 'JS' );
		await addTag( ctx, 'JavaScript' );
		await tagObj( ctx, 'js', 'projects', 'p1' );
		await tagObj( ctx, 'js', 'projects', 'p2' );
		await tagObj( ctx, 'javascript', 'projects', 'p2' );

		const res = await tags_merge( ctx, { source_tag_slug: 'js', target_tag_slug: 'javascript' } as any );

		expect( res.data ).toEqual( {
			merged_count: 1,
			skipped_count: 1,
			message: 'Merged 1 assignments, skipped 1 duplicates. Source tag deactivated.',
		} );

		const source = await db.select().from( tags ).where( eq( tags.slug, 'js' ) ).get();
		expect( source!.is_active ).toBe( false );
		expect( source!.updated_by ).toBe( 'user.a' );

		const rows = await db.select().from( taggables ).all();
		expect( rows ).toHaveLength( 2 );
		expect( new Set( rows.map( ( r ) => r.tag_id ) ) ).toEqual( new Set( [ ( await db.select().from( tags ).where( eq( tags.slug, 'javascript' ) ).get() )!.id ] ) );
	});

	it('rejects same source and target with 400, unknown tags with 404', async () => {
		await addTag( ctx, 'JS' );

		expect( ( await tags_merge( ctx, { source_tag_slug: 'js', target_tag_slug: 'js' } as any ) ).status ).toBe( 400 );
		expect( ( await tags_merge( ctx, { source_tag_slug: 'nope', target_tag_slug: 'js' } as any ) ).error?.code ).toBe( 'SOURCE_TAG_NOT_FOUND' );
		expect( ( await tags_merge( ctx, { source_tag_slug: 'js', target_tag_slug: 'nope' } as any ) ).error?.code ).toBe( 'TARGET_TAG_NOT_FOUND' );
		expect( ( await tags_merge( ctx, { source_tag_slug: 'js' } as any ) ).status ).toBe( 400 );
	});
});
