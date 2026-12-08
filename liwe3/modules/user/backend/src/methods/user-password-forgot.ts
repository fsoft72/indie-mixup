import { LiWEApp, type LiWECtx, LiWEResponse, LiWESysParams, and, eq, isNull, like, or, responseError, responseSuccess, z, zodBoolean } from './utils';
import { ERR_PERMISSION_DENIED, ERR_UNAUTHORIZED, paramsValidation } from '@backend/liwe3';

/**
 * Schema for Sends a password reset link to the email, if a user with that address exists. Always answers success, so the endpoint does not reveal which emails are registered. Replaces any previous unused password_reset token of the user and generates a fresh one valid for 1 hour. At most one email every 5 minutes per user (silently ignored otherwise). Unauthenticated endpoint that triggers an outbound email, so it is rate limited per IP (RL_AUTH).
 *
 * @property {string} email - Email address of the account (required)
 */
const UserPasswordForgotSchema = z.object( {
	email: z.string(),
} );

/** Parameters for user_password_forgot */
export type UserPasswordForgotParams = z.infer<typeof UserPasswordForgotSchema>;

/*=== f2c_start user_password_forgot_headers ===*/
import { user_verification_tokens, users } from '../schema';
import { type AwsCredentials, ERR_EXTERNAL_SERVICE, mkid, sendMail } from '@backend/liwe3';
import { getPasswordResetEmail } from '@backend/liwe3/src/email-templates';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour
const RESET_MIN_INTERVAL_MS = 5 * 60 * 1000; // at most one email every 5 minutes per user
const RESET_PAGE_PATH = '/login';

/*=== f2c_end user_password_forgot_headers ===*/

/**
 * Sends a password reset link to the email, if a user with that address exists. Always answers success, so the endpoint does not reveal which emails are registered. Replaces any previous unused password_reset token of the user and generates a fresh one valid for 1 hour. At most one email every 5 minutes per user (silently ignored otherwise). Unauthenticated endpoint that triggers an outbound email, so it is rate limited per IP (RL_AUTH).
 *
 * @param {LiWECtx} ctx - The request context (ctx.app for db/kv/cfg, ctx.user() for the current user)
 * @param {UserPasswordForgotParams} params - Request parameters
 * @param {string} params.email - Email address of the account
 * @param {LiWESysParams} [sys] - System parameters for tracking and metadata
 *
 * @returns {Promise<LiWEResponse<boolean>>} Result object with success status and data or error details
 */
export const user_password_forgot = async ( ctx : LiWECtx, params : UserPasswordForgotParams, sys? : LiWESysParams ) : Promise<LiWEResponse<boolean>> => {
	const validation = paramsValidation<UserPasswordForgotParams>( UserPasswordForgotSchema as any, params );
	if ( !validation.success ) return validation.error;

	const { email } = validation.data;

	/*=== f2c_start user_password_forgot ===*/

	try {
		const user = await ctx.app.db.select().from( users ).where( eq( users.email, email.trim() ) ).get();

		// Same answer for known and unknown emails: do not reveal who is registered
		if ( !user || !user.enabled ) return responseSuccess( true );

		// Throttle per user: silently ignore a request made too soon after the previous one
		const last = await ctx.app.db.select()
			.from( user_verification_tokens )
			.where( and( eq( user_verification_tokens.id_user, user.id! ), eq( user_verification_tokens.type, 'password_reset' ) ) )
			.orderBy( user_verification_tokens.created )
			.get();
		if ( last && new Date( last.created ).getTime() > Date.now() - RESET_MIN_INTERVAL_MS ) return responseSuccess( true );

		// Only the latest link works
		await ctx.app.db.delete( user_verification_tokens )
			.where( and( eq( user_verification_tokens.id_user, user.id! ), eq( user_verification_tokens.type, 'password_reset' ) ) )
			.run();

		const tokenId = mkid( 'pwdr' );
		await ctx.app.db.insert( user_verification_tokens ).values( {
			id: tokenId,
			domain: user.domain ?? '_',
			id_user: user.id!,
			token: tokenId,
			type: 'password_reset',
			expires_at: Date.now() + RESET_TOKEN_TTL_MS,
			used_at: null,
		} as any ).run();

		// The reset form lives in the login page, on the same origin of the verification link
		const resetUrl = `${new URL( ctx.app.cfg.ses.verificationUrl ).origin}${RESET_PAGE_PATH}?reset_token=${tokenId}`;
		const emailTemplate = getPasswordResetEmail( user.name || user.username, resetUrl, ctx.app.cfg.site.name );

		const sesCredentials : AwsCredentials = {
			access_key: ctx.app.cfg.ses.access_key,
			secret_key: ctx.app.cfg.ses.secret_key,
			region: ctx.app.cfg.ses.region,
		};

		const mailResult = await sendMail( sesCredentials, {
			fromEmailAddress: `${ctx.app.cfg.ses.fromName} <${ctx.app.cfg.ses.fromEmail}>`,
			toAddresses: [ user.email! ],
			subject: emailTemplate.subject,
			textBody: emailTemplate.textBody,
			htmlBody: emailTemplate.htmlBody,
		} );

		// Logged, not returned: the answer must not depend on the email existing
		if ( !mailResult.ok ) ctx.app.log.warn( 'Password reset email failed', { userId: user.id } );
		else ctx.app.log.info( 'Password reset email sent', { userId: user.id } );

		return responseSuccess( true );
	} catch ( error ) {
		ctx.app.log.warn( 'Password forgot failed', { error: error instanceof Error ? error.message : String( error ) } );
		return responseSuccess( true );
	}

	/*=== f2c_end user_password_forgot ===*/
};
