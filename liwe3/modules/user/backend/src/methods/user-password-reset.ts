import { LiWEApp, type LiWECtx, LiWEResponse, LiWESysParams, and, eq, isNull, like, or, responseError, responseSuccess, z, zodBoolean } from './utils';
import { ERR_PERMISSION_DENIED, ERR_UNAUTHORIZED, paramsValidation } from '@backend/liwe3';

/**
 * Schema for Completes the forgot password flow. Takes the token received by email and the new password (min 8 characters). The token is single use. On success stores the password, clears the expired flag and invalidates every existing session of the user (token_version bump). Unauthenticated, so it is rate limited per IP (RL_AUTH).
 *
 * @property {string} token - Token received by email (required)
 * @property {string} password - The new password (min 8 characters) (required)
 */
const UserPasswordResetSchema = z.object( {
	token: z.string(),
	password: z.string(),
} );

/** Parameters for user_password_reset */
export type UserPasswordResetParams = z.infer<typeof UserPasswordResetSchema>;

/*=== f2c_start user_password_reset_headers ===*/
import { user_verification_tokens, users } from '../schema';
import { ERR_DB_ERROR } from '@backend/liwe3';
import { hashPassword } from '@backend/liwe3/src/crypto';

const MIN_PASSWORD_LENGTH = 8;

/*=== f2c_end user_password_reset_headers ===*/

/**
 * Completes the forgot password flow. Takes the token received by email and the new password (min 8 characters). The token is single use. On success stores the password, clears the expired flag and invalidates every existing session of the user (token_version bump). Unauthenticated, so it is rate limited per IP (RL_AUTH).
 *
 * @param {LiWECtx} ctx - The request context (ctx.app for db/kv/cfg, ctx.user() for the current user)
 * @param {UserPasswordResetParams} params - Request parameters
 * @param {string} params.token - Token received by email
 * @param {string} params.password - The new password (min 8 characters)
 * @param {LiWESysParams} [sys] - System parameters for tracking and metadata
 *
 * @returns {Promise<LiWEResponse<boolean>>} Result object with success status and data or error details
 */
export const user_password_reset = async ( ctx : LiWECtx, params : UserPasswordResetParams, sys? : LiWESysParams ) : Promise<LiWEResponse<boolean>> => {
	const validation = paramsValidation<UserPasswordResetParams>( UserPasswordResetSchema as any, params );
	if ( !validation.success ) return validation.error;

	const { token, password } = validation.data;

	/*=== f2c_start user_password_reset ===*/

	try {
		if ( password.length < MIN_PASSWORD_LENGTH ) return responseError( `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`, 400, 'PASSWORD_TOO_SHORT' );

		const row = await ctx.app.db.select()
			.from( user_verification_tokens )
			.where( and( eq( user_verification_tokens.token, token ), eq( user_verification_tokens.type, 'password_reset' ) ) )
			.get();

		if ( !row || row.used_at || ( row.expires_at ?? 0 ) < Date.now() ) return responseError( 'Invalid or expired reset link', 400, 'INVALID_RESET_TOKEN' );

		const user = await ctx.app.db.select().from( users ).where( eq( users.id, row.id_user ) ).get();
		if ( !user ) return responseError( 'Invalid or expired reset link', 400, 'INVALID_RESET_TOKEN' );
		if ( !user.enabled ) return responseError( 'This account has been disabled. Contact an administrator for assistance.', 403, 'ACCOUNT_DISABLED' );

		// Single use: claim the token before touching the password, so a double submit cannot win twice
		const claimed = await ctx.app.db.update( user_verification_tokens )
			.set( { used_at: Date.now() } )
			.where( and( eq( user_verification_tokens.id, row.id ), isNull( user_verification_tokens.used_at ) ) )
			.run();
		if ( !claimed.meta?.changes ) return responseError( 'Invalid or expired reset link', 400, 'INVALID_RESET_TOKEN' );

		// Every session of the old password dies with the token_version bump
		await ctx.app.db.update( users )
			.set( {
				password: await hashPassword( password ),
				password_expired: false,
				password_changed_at: Date.now(),
				token_version: ( user.token_version ?? 0 ) + 1,
			} )
			.where( eq( users.id, user.id! ) )
			.run();

		return responseSuccess( true );
	} catch ( error ) {
		if ( error instanceof Error ) return responseError( `Database error: ${error.message}`, 500, ERR_DB_ERROR );
		return responseError( 'Unknown error occurred', 500 );
	}

	/*=== f2c_end user_password_reset ===*/
};
