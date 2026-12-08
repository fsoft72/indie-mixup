<script lang="ts">
import { Input } from '@frontend/liwe3';
import { onMount } from 'svelte';
import { type LoginTexts, fillText, loginTexts } from '../login-texts';
import storeUser from '../store.svelte';
import type { UserLogin } from '../types';

// Must match the backend rule in user_password_change_expired
const PASSWORD_MIN_LENGTH = 8;

interface Props {
	onsuccess? : () => void;
	onerror? : ( message : string ) => void;
	verificationError? : boolean;
	userEmail? : string;
	/** Texts to change (e.g. `LOGIN_TEXTS_IT`), missing keys keep the English default */
	texts? : Partial<LoginTexts>;
}

let { onsuccess, onerror, verificationError = false, userEmail = '', texts } : Props = $props();

const t = $derived( loginTexts( texts ) );

let username = $state( '' );
let password = $state( '' );
let code = $state( '' );
let step : 'login' | 'domain' | '2fa' | 'change_password' | 'forgot' | 'reset' = $state( 'login' );
let domains : string[] = $state( [] );
let pendingToken = $state( '' );
let newPassword = $state( '' );
let newPasswordConfirm = $state( '' );
let changeReason : 'flag' | 'age' = $state( 'flag' );
let loading = $state( false );
let loginError = $state( '' );
let resendLoading = $state( false );
let resendSuccess = $state( false );
let resendError = $state( '' );

let forgotEmail = $state( '' );
let forgotSent = $state( false );
let resetToken = $state( '' );
let resetDone = $state( false );

// The link in the reset email opens the login page with ?reset_token=...
onMount( () => {
	const token = new URLSearchParams( window.location.search ).get( 'reset_token' );
	if ( !token ) return;

	resetToken = token;
	newPassword = '';
	newPasswordConfirm = '';
	step = 'reset';
} );

/** Asks the backend to email a reset link. The answer is the same for unknown emails */
const doForgot = async () => {
	if ( !forgotEmail.trim() ) return fail( t.forgot_email_missing );

	const res = await storeUser.forgotPassword( forgotEmail.trim() );
	if ( !res.ok ) return fail( res.error?.message || t.forgot_send_failed );

	forgotSent = true;
};

/** Validates the new password and sets it with the emailed token */
const doReset = async () => {
	if ( newPassword.length < PASSWORD_MIN_LENGTH ) return fail( fillText( t.password_too_short, { min: PASSWORD_MIN_LENGTH } ) );
	if ( newPassword !== newPasswordConfirm ) return fail( t.passwords_mismatch );

	const res = await storeUser.resetPassword( resetToken, newPassword );
	if ( !res.ok ) return fail( res.error?.message || t.reset_failed );

	resetDone = true;
};

const fail = ( message : string ) => {
	if ( onerror ) return onerror( message );
	loginError = message;
};

/**
 * Moves to the "choose a new password" step. The backend answers with a short lived
 * token instead of a session when the password is expired: the token is sent back,
 * together with the new password, to complete the login.
 *
 * @param data - The login answer with `requires_password_change` set
 */
const startPasswordChange = ( data : UserLogin ) => {
	pendingToken = data.pending_token ?? '';
	changeReason = data.password_change_reason === 'age' ? 'age' : 'flag';
	newPassword = '';
	newPasswordConfirm = '';
	step = 'change_password';
};

/** Goes back to the login form, forgetting the domains and the password kept for the domain choice */
const backToLogin = () => {
	if ( resetToken ) window.history.replaceState( {}, '', window.location.pathname );
	resetToken = '';
	forgotSent = false;
	loginError = '';
	step = 'login';
	domains = [];
	password = '';
};

/** Validates the new password and completes the login with it */
const doChangePassword = async () => {
	if ( newPassword.length < PASSWORD_MIN_LENGTH ) return fail( fillText( t.password_too_short, { min: PASSWORD_MIN_LENGTH } ) );
	if ( newPassword !== newPasswordConfirm ) return fail( t.passwords_mismatch );

	const res = await storeUser.changeExpiredPassword( pendingToken, newPassword );
	if ( !res.ok ) {
		// 401: the 5 minutes of the token are over, the user has to log in again
		if ( res.status === 401 ) {
			step = 'login';
			password = '';
			return fail( t.session_expired );
		}

		return fail( res.error?.message || t.change_password_failed );
	}

	onsuccess?.();
};

/**
 * Logs in. When the credentials open accounts in more than one domain the backend asks
 * which one to use: the user picks it and the login is repeated with that domain.
 *
 * @param e - The submit event, if any
 * @param domain - The domain chosen by the user, when the backend asked for it
 */
const doLogin = async ( e? : Event, domain? : string ) => {
	if ( e ) e.preventDefault();
	if ( loading ) return;

	loading = true;
	loginError = '';

	try {
		if ( step === 'change_password' ) return await doChangePassword();
		if ( step === 'forgot' ) return await doForgot();
		if ( step === 'reset' ) return await doReset();

		if ( step === '2fa' ) {
			const res = await storeUser.verify2fa( pendingToken, code.trim() );
			if ( !res.ok ) return fail( res.error?.message || t.tfa_invalid );
			if ( res.data?.requires_password_change ) return startPasswordChange( res.data );
			onsuccess?.();
			return;
		}

		const res = await storeUser.login( username, password, domain );
		if ( !res.ok ) return fail( res.error?.message || t.login_failed );

		if ( res.data?.requires_domain_choice ) {
			domains = res.data.domains ?? [];
			step = 'domain';
			return;
		}

		if ( res.data?.requires_2fa ) {
			pendingToken = res.data.pending_token ?? '';
			step = '2fa';
			code = '';
			return;
		}

		if ( res.data?.requires_password_change ) return startPasswordChange( res.data );

		onsuccess?.();
	} finally {
		loading = false;
	}
};

const forgotPassword = ( e : Event ) => {
	e.preventDefault();
	e.stopPropagation();
	forgotEmail = username.includes( '@' ) ? username : '';
	forgotSent = false;
	loginError = '';
	step = 'forgot';
};

const resendVerification = async ( e : Event ) => {
	e.preventDefault();
	e.stopPropagation();

	const emailToResend = userEmail || username;
	if ( !emailToResend ) {
		resendError = t.resend_email_missing;
		return;
	}

	resendLoading = true;
	resendError = '';
	resendSuccess = false;

	try {
		const response = await fetch( '/api/user/email/resend', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify( { email: emailToResend } ),
		} );

		const result = await response.json();

		if ( result.success ) {
			resendSuccess = true;
		} else {
			resendError = result.error || t.resend_failed;
		}
	} catch ( error ) {
		resendError = t.network_error;
	} finally {
		resendLoading = false;
	}
};
</script>

<div class="login-cnt form-container">
	{#if step === 'forgot'}
		{#if forgotSent}
			<p class="success-message">{t.forgot_sent}</p>
			<div class="btns">
				<button type="button" class="back-btn" onclick={backToLogin}>{t.back_to_login}</button>
			</div>
		{:else}
			<p class="tfa-message">{t.forgot_intro}</p>
			{#if loginError}
				<p class="error-message">{loginError}</p>
			{/if}
			<Input
				name="forgot_email"
				label={t.email_label}
				type="text"
				required={true}
				bind:value={forgotEmail}
			/>
			<div class="btns">
				<button type="button" class="back-btn" onclick={backToLogin} disabled={loading}>{t.back}</button>
				<button type="submit" disabled={loading} onclick={doLogin}>{loading ? t.sending : t.send_link}</button>
			</div>
		{/if}
	{:else if step === 'reset'}
		{#if resetDone}
			<p class="success-message">{t.reset_done}</p>
			<div class="btns">
				<button type="button" class="back-btn" onclick={backToLogin}>{t.go_to_login}</button>
			</div>
		{:else}
			<p class="tfa-message">{t.reset_intro}</p>
			{#if loginError}
				<p class="error-message">{loginError}</p>
			{/if}
			<Input
				name="reset_password"
				label={t.new_password_label}
				type="password"
				required={true}
				bind:value={newPassword}
			/>
			<Input
				name="reset_password_confirm"
				label={t.confirm_password_label}
				type="password"
				required={true}
				bind:value={newPasswordConfirm}
			/>
			<div class="btns">
				<button type="button" class="back-btn" onclick={backToLogin} disabled={loading}>{t.cancel}</button>
				<button type="submit" disabled={loading} onclick={doLogin}>{loading ? t.saving : t.set_new_password}</button>
			</div>
		{/if}
	{:else if step === 'change_password'}
		<p class="tfa-message">
			{#if changeReason === 'age'}
				{t.password_expired}
			{:else}
				{t.password_change_required}
			{/if}
		</p>
		{#if loginError}
			<p class="error-message">{loginError}</p>
		{/if}
		<Input
			name="new_password"
			label={t.new_password_label}
			type="password"
			required={true}
			bind:value={newPassword}
		/>
		<Input
			name="new_password_confirm"
			label={t.confirm_password_label}
			type="password"
			required={true}
			bind:value={newPasswordConfirm}
		/>
		<div class="btns">
			<button type="button" class="back-btn" onclick={() => ( step = 'login' )} disabled={loading}>{t.back}</button>
			<button type="submit" disabled={loading} onclick={doLogin}>{loading ? t.saving : t.change_password}</button>
		</div>
	{:else if step === 'domain'}
		<p class="tfa-message">
			{t.domain_intro}
		</p>
		{#if loginError}
			<p class="error-message">{loginError}</p>
		{/if}
		<ul class="domains">
			{#each domains as domain (domain)}
				<li>
					<button type="button" class="domain-btn" disabled={loading} onclick={() => doLogin( undefined, domain )}>{domain}</button>
				</li>
			{/each}
		</ul>
		<div class="btns">
			<button type="button" class="back-btn" onclick={backToLogin} disabled={loading}>{t.back}</button>
		</div>
	{:else if step === '2fa'}
		<p class="tfa-message">
			{t.tfa_intro}
		</p>
		{#if loginError}
			<p class="error-message">{loginError}</p>
		{/if}
		<Input
			name="code"
			label={t.tfa_label}
			type="text"
			required={true}
			bind:value={code}
		/>
		<div class="btns">
			<button type="button" class="back-btn" onclick={() => ( step = 'login' )} disabled={loading}>{t.back}</button>
			<button type="submit" disabled={loading} onclick={doLogin}>{loading ? t.verifying : t.verify}</button>
		</div>
	{:else}
		{#if verificationError}
			<div class="verification-alert">
				<p class="alert-message">
					{t.verify_email_alert}
				</p>
				{#if resendSuccess}
					<p class="success-message">{t.verification_sent}</p>
				{:else if resendError}
					<p class="error-message">{resendError}</p>
				{:else}
					<button
						type="button"
						class="resend-btn"
						onclick={resendVerification}
						disabled={resendLoading}
					>
						{resendLoading ? t.sending : t.resend_verification}
					</button>
				{/if}
			</div>
		{/if}

		{#if loginError}
			<p class="error-message">{loginError}</p>
		{/if}
		<Input
			name="username"
			label={t.username_label}
			type="text"
			required={true}
			bind:value={username}
		/>
		<Input
			name="password"
			label={t.password_label}
			type="password"
			required={true}
			bind:value={password}
		/>
		<div class="btns">
			<a href="/user/forgot" onclick={forgotPassword}>{t.forgot_password_link}</a>
			<button type="submit" disabled={loading} onclick={doLogin}>{loading ? t.logging_in : t.login}</button>
		</div>
	{/if}
</div>

<style>
.login-cnt {
	min-width: 500px;
}

.btns {
	display: flex;
	flex-direction: row;
	justify-content: space-between;

	padding-top: 0.5rem;
}

.tfa-message {
	font-size: 14px;
	margin: 0;
	line-height: 1.5;
}

.verification-alert {
	background-color: var(--liwe3-warning-subtle);
	border: 1px solid var(--liwe3-warning);
	border-radius: 6px;
	padding: 1rem;
	margin-bottom: 1rem;
}

.alert-message {
	color: var(--liwe3-text-on-warning);
	font-size: 14px;
	margin: 0 0 0.75rem;
	line-height: 1.5;
}

.success-message {
	color: var(--liwe3-text-on-success);
	background-color: var(--liwe3-success-subtle);
	border: 1px solid var(--liwe3-success);
	border-radius: 4px;
	padding: 0.5rem;
	font-size: 14px;
	margin: 0.5rem 0 0;
}

.error-message {
	color: var(--liwe3-text-on-error);
	background-color: var(--liwe3-error-subtle);
	border: 1px solid var(--liwe3-error);
	border-radius: 4px;
	padding: 0.5rem;
	font-size: 14px;
	margin: 0.5rem 0 0;
}

.domains {
	list-style: none;
	margin: 0.5rem 0 0;
	padding: 0;
	display: flex;
	flex-direction: column;
	gap: 0.5rem;
}

.domain-btn {
	width: 100%;
	padding: 0.9rem 1rem;
	font-size: 1.1rem;
	text-align: left;
	cursor: pointer;
}

.back-btn {
	background: none;
	border: none;
	cursor: pointer;
	font-size: 14px;
	padding: 0;
}

.resend-btn {
	background-color: var(--liwe3-primary);
	color: var(--liwe3-text-on-primary);
	border: none;
	border-radius: 4px;
	padding: 0.5rem 1rem;
	font-size: 14px;
	cursor: pointer;
	transition: background-color 0.2s;
}

.resend-btn:hover:not(:disabled) {
	background-color: var(--liwe3-primary-hover);
}

.resend-btn:disabled {
	opacity: 0.6;
	cursor: not-allowed;
}
</style>
