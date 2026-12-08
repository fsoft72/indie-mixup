import { afterEach, describe, expect, it, vi } from 'vitest';
import { permissions_list_full, permissions_register } from '../src/permissions';

describe('permissions_register', () => {
	afterEach( () => vi.restoreAllMocks() );

	it('registers the permissions of a module', () => {
		vi.spyOn( console, 'log' ).mockImplementation( () => {} );

		const ok = permissions_register( { module: 'mod_with_perms', perms: [ { name: 'mod_with_perms.read', description: 'Can read' } ] } );

		expect( ok ).toBe( true );
		expect( permissions_list_full()['mod_with_perms'] ).toEqual( [ { name: 'mod_with_perms.read', description: 'Can read' } ] );
	});

	it('accepts a module with no permissions of its own, without logging an error', () => {
		const error = vi.spyOn( console, 'error' ).mockImplementation( () => {} );

		const ok = permissions_register( { module: 'mod_logged_only', perms: [] } );

		expect( ok ).toBe( true );
		expect( error ).not.toHaveBeenCalled();
		expect( permissions_list_full()['mod_logged_only'] ).toBeUndefined();
	});

	it('still refuses a malformed permission, logging the error', () => {
		const error = vi.spyOn( console, 'error' ).mockImplementation( () => {} );

		const ok = permissions_register( { module: 'mod_bad', perms: [ { name: 'x', description: 'y' } ] } );

		expect( ok ).toBe( false );
		expect( error ).toHaveBeenCalledTimes( 1 );
	});
});
