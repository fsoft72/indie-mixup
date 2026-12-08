import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LiWEApp, type LiWECtx } from '@backend/liwe3';
import { hashPassword, verifyPassword } from '@backend/liwe3/src/crypto';

const mockSendMail = vi.fn();

vi.mock( '@backend/liwe3', async ( importOriginal ) => {
	const orig = await importOriginal<Record<string, unknown>>();
	return { ...orig, sendMail: ( ...args : unknown[] ) => mockSendMail( ...args ) };
} );

import { user_password_forgot } from '../src/methods/user-password-forgot';
import { user_password_reset } from '../src/methods/user-password-reset';

const randomPassword = () => `pw-${crypto.randomUUID()}`;
const OLD_PASSWORD = randomPassword();
const NEW_PASSWORD = randomPassword();
const HOUR_MS = 3600000;

// Rows returned by the successive `.get()` calls, in order
let gets : unknown[] = [];
const mockValues = vi.fn();
const mockSet = vi.fn();
const mockDeleteRun = vi.fn();
let updateChanges = 1;

const db = {
	select: () => ( { from: () => ( { where: () => ( { get: async () => gets.shift(), orderBy: () => ( { get: async () => gets.shift() } ) } ) } ) } ),
	insert: () => ( { values: ( v : unknown ) => ( mockValues( v ), { run: async () => ( {} ) } ) } ),
	delete: () => ( { where: () => ( { run: mockDeleteRun } ) } ),
	update: () => ( { set: ( v : unknown ) => ( mockSet( v ), { where: () => ( { run: async () => ( { meta: { changes: updateChanges } } ) } ) } ) } ),
};

const createCtx = () : LiWECtx => {
	const app = new LiWEApp( 'test' );
	const cfg = {
		system: {},
		ses: { verificationUrl: 'https://app.example.com/user/verify', access_key: 'a', secret_key: 'b', region: 'c', fromName: 'App', fromEmail: 'no@example.com' },
		site: { name: 'App' },
	};
	Object.defineProperty( app, 'db', { get: () => db } );
	Object.defineProperty( app, 'cfg', { get: () => cfg } );
	return { app, c: null, sessionId: null, session: async () => null, user: async () => null };
};

const dbUser = async ( over : Record<string, unknown> = {} ) => ( {
	id: 'user_1',
	username: 'jdoe',
	email: 'jdoe@example.com',
	name: 'John',
	password: await hashPassword( OLD_PASSWORD ),
	domain: 'acme',
	enabled: true,
	password_expired: true,
	token_version: 3,
	...over,
} );

const tokenRow = ( over : Record<string, unknown> = {} ) => ( {
	id: 'tok_1',
	id_user: 'user_1',
	token: 'tok_1',
	type: 'password_reset',
	expires_at: Date.now() + HOUR_MS,
	used_at: null,
	...over,
} );

beforeEach( () => {
	vi.clearAllMocks();
	gets = [];
	updateChanges = 1;
	mockSendMail.mockResolvedValue( { ok: true } );
} );

describe('user_password_forgot', () => {
	it('sends a reset link pointing to the login page', async () => {
		gets = [ await dbUser(), undefined ];
		const res = await user_password_forgot( createCtx(), { email: 'jdoe@example.com' } );

		expect( res.ok ).toBe( true );
		expect( mockValues ).toHaveBeenCalledWith( expect.objectContaining( { type: 'password_reset', id_user: 'user_1', domain: 'acme' } ) );
		const mail = mockSendMail.mock.calls[0][1];
		expect( mail.toAddresses ).toEqual( [ 'jdoe@example.com' ] );
		expect( mail.textBody ).toContain( 'https://app.example.com/login?reset_token=pwdr.' );
	});

	it('answers success without sending anything for an unknown email', async () => {
		gets = [ undefined ];
		const res = await user_password_forgot( createCtx(), { email: 'nobody@example.com' } );

		expect( res.ok ).toBe( true );
		expect( mockSendMail ).not.toHaveBeenCalled();
	});

	it('ignores a request made right after the previous one', async () => {
		gets = [ await dbUser(), { created: new Date() } ];
		const res = await user_password_forgot( createCtx(), { email: 'jdoe@example.com' } );

		expect( res.ok ).toBe( true );
		expect( mockSendMail ).not.toHaveBeenCalled();
	});

	it('does not leak a mail failure', async () => {
		gets = [ await dbUser(), undefined ];
		mockSendMail.mockResolvedValue( { ok: false } );
		const res = await user_password_forgot( createCtx(), { email: 'jdoe@example.com' } );

		expect( res.ok ).toBe( true );
	});
});

describe('user_password_reset', () => {
	it('sets the password, clears the expired flag and bumps token_version', async () => {
		gets = [ tokenRow(), await dbUser() ];
		const res = await user_password_reset( createCtx(), { token: 'tok_1', password: NEW_PASSWORD } );

		expect( res.ok ).toBe( true );
		const set = mockSet.mock.calls.find( ( c ) => c[0].password )![0];
		expect( await verifyPassword( NEW_PASSWORD, set.password ) ).toBe( true );
		expect( set.password_expired ).toBe( false );
		expect( set.token_version ).toBe( 4 );
	});

	it('rejects a short password', async () => {
		const res = await user_password_reset( createCtx(), { token: 'tok_1', password: 'short' } );
		expect( res.ok ).toBe( false );
		expect( res.error?.code ).toBe( 'PASSWORD_TOO_SHORT' );
	});

	it.each( [
		[ 'unknown', undefined ],
		[ 'expired', tokenRow( { expires_at: Date.now() - 1 } ) ],
		[ 'already used', tokenRow( { used_at: Date.now() } ) ],
	] )( 'rejects a %s token', async ( _name, row ) => {
		gets = [ row ];
		const res = await user_password_reset( createCtx(), { token: 'tok_1', password: NEW_PASSWORD } );

		expect( res.ok ).toBe( false );
		expect( res.error?.code ).toBe( 'INVALID_RESET_TOKEN' );
		expect( mockSet ).not.toHaveBeenCalled();
	} );

	it('loses the race when the token was claimed meanwhile', async () => {
		gets = [ tokenRow(), await dbUser() ];
		updateChanges = 0;
		const res = await user_password_reset( createCtx(), { token: 'tok_1', password: NEW_PASSWORD } );

		expect( res.ok ).toBe( false );
		expect( res.error?.code ).toBe( 'INVALID_RESET_TOKEN' );
	});

	it('refuses a disabled account', async () => {
		gets = [ tokenRow(), await dbUser( { enabled: false } ) ];
		const res = await user_password_reset( createCtx(), { token: 'tok_1', password: NEW_PASSWORD } );

		expect( res.error?.code ).toBe( 'ACCOUNT_DISABLED' );
	});
});
