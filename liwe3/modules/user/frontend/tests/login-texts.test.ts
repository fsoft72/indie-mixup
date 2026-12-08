import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LOGIN_TEXTS_EN, LOGIN_TEXTS_IT, fillText, loginTexts } from '../src/login-texts';

const LOGIN_SVELTE = resolve( dirname( fileURLToPath( import.meta.url ) ), '../src/components/Login.svelte' );

describe('loginTexts', () => {
	it('returns the English defaults without overrides', () => {
		expect( loginTexts() ).toEqual( LOGIN_TEXTS_EN );
	});

	it('overrides only the given keys', () => {
		const t = loginTexts( { login: 'Entra' } );

		expect( t.login ).toBe( 'Entra' );
		expect( t.password_label ).toBe( LOGIN_TEXTS_EN.password_label );
	});

	it('the Italian set has every key, none empty', () => {
		expect( Object.keys( LOGIN_TEXTS_IT ).sort() ).toEqual( Object.keys( LOGIN_TEXTS_EN ).sort() );
		for ( const value of Object.values( LOGIN_TEXTS_IT ) ) expect( value.trim() ).not.toBe( '' );
	});

	it('Login.svelte uses only existing keys', () => {
		const source = readFileSync( LOGIN_SVELTE, 'utf8' );
		const used = [ ...source.matchAll( /\bt\.(\w+)/g ) ].map( ( m ) => m[1] );

		expect( used.length ).toBeGreaterThan( 0 );
		for ( const key of used ) expect( LOGIN_TEXTS_EN ).toHaveProperty( key );
	});
});

describe('fillText', () => {
	it('replaces the placeholders', () => {
		expect( fillText( LOGIN_TEXTS_IT.password_too_short, { min: 8 } ) ).toBe( 'La password deve avere almeno 8 caratteri' );
	});

	it('leaves unknown placeholders as they are', () => {
		expect( fillText( 'a {x} b {y}', { x: 1 } ) ).toBe( 'a 1 b {y}' );
	});
});
