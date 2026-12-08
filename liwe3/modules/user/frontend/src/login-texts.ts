/**
 * Texts shown by the `Login` component. Pass a partial object in the `texts` prop to change
 * some of them, or a whole set (e.g. `LOGIN_TEXTS_IT`) to translate the component.
 * `{min}` in `password_too_short` is replaced with the minimum password length.
 */
export type LoginTexts = {
	// login form
	username_label : string;
	password_label : string;
	forgot_password_link : string;
	login : string;
	logging_in : string;
	login_failed : string;

	// email verification
	verify_email_alert : string;
	verification_sent : string;
	resend_verification : string;
	resend_email_missing : string;
	resend_failed : string;
	network_error : string;

	// forgot password
	forgot_intro : string;
	email_label : string;
	send_link : string;
	forgot_sent : string;
	forgot_email_missing : string;
	forgot_send_failed : string;

	// reset password (link from the email)
	reset_intro : string;
	set_new_password : string;
	reset_done : string;
	reset_failed : string;
	go_to_login : string;

	// password change at login (expired or flagged)
	password_expired : string;
	password_change_required : string;
	change_password : string;
	change_password_failed : string;
	session_expired : string;

	// new password fields, shared by reset and change
	new_password_label : string;
	confirm_password_label : string;
	password_too_short : string;
	passwords_mismatch : string;

	// domain choice
	domain_intro : string;

	// 2FA
	tfa_intro : string;
	tfa_label : string;
	verify : string;
	verifying : string;
	tfa_invalid : string;

	// shared buttons and states
	back : string;
	back_to_login : string;
	cancel : string;
	sending : string;
	saving : string;
};

/** English texts, the default of the `Login` component */
export const LOGIN_TEXTS_EN : LoginTexts = {
	username_label: 'Username / Email',
	password_label: 'Password',
	forgot_password_link: 'Forgot password?',
	login: 'Login',
	logging_in: 'Logging in...',
	login_failed: 'Login failed',

	verify_email_alert: '⚠️ Please verify your email address before logging in. Check your inbox for the verification link.',
	verification_sent: '✓ Verification email sent! Please check your inbox.',
	resend_verification: 'Resend Verification Email',
	resend_email_missing: 'Please enter your email address',
	resend_failed: 'Failed to resend verification email',
	network_error: 'Network error. Please try again later.',

	forgot_intro: 'Enter your email address: we will send you a link to choose a new password.',
	email_label: 'Email',
	send_link: 'Send the link',
	forgot_sent: 'If an account exists with this email, we sent you a link to reset the password. Check your inbox.',
	forgot_email_missing: 'Enter your email address',
	forgot_send_failed: 'Unable to send the reset email',

	reset_intro: 'Choose a new password.',
	set_new_password: 'Set the new password',
	reset_done: 'Password changed. You can now log in with the new one.',
	reset_failed: 'Unable to reset the password',
	go_to_login: 'Go to login',

	password_expired: 'Your password has expired. Choose a new one to continue.',
	password_change_required: 'You must choose a new password before you can continue.',
	change_password: 'Change password',
	change_password_failed: 'Could not change the password',
	session_expired: 'Your session has expired, please log in again',

	new_password_label: 'New password',
	confirm_password_label: 'Confirm new password',
	password_too_short: 'The password must be at least {min} characters long',
	passwords_mismatch: 'The two passwords do not match',

	domain_intro: 'These credentials are valid in more than one domain. Choose where to log in.',

	tfa_intro: 'Enter the 6-digit code from your authenticator app, or one of your recovery codes.',
	tfa_label: '2FA Code',
	verify: 'Verify',
	verifying: 'Verifying...',
	tfa_invalid: 'Invalid 2FA code',

	back: 'Back',
	back_to_login: 'Back to login',
	cancel: 'Cancel',
	sending: 'Sending...',
	saving: 'Saving...',
};

/** Italian texts, ready to pass to `<Login texts={LOGIN_TEXTS_IT} />` */
export const LOGIN_TEXTS_IT : LoginTexts = {
	username_label: 'Nome utente / Email',
	password_label: 'Password',
	forgot_password_link: 'Password dimenticata?',
	login: 'Accedi',
	logging_in: 'Accesso in corso...',
	login_failed: 'Accesso non riuscito',

	verify_email_alert: 'Verifica il tuo indirizzo email prima di accedere. Controlla la posta per il link di verifica.',
	verification_sent: 'Email di verifica inviata! Controlla la posta.',
	resend_verification: "Invia di nuovo l'email di verifica",
	resend_email_missing: 'Inserisci il tuo indirizzo email',
	resend_failed: "Invio dell'email di verifica non riuscito",
	network_error: 'Errore di rete. Riprova più tardi.',

	forgot_intro: 'Inserisci il tuo indirizzo email: ti invieremo un link per scegliere una nuova password.',
	email_label: 'Email',
	send_link: 'Invia il link',
	forgot_sent: 'Se esiste un account con questa email, ti abbiamo inviato un link per reimpostare la password. Controlla la posta.',
	forgot_email_missing: 'Inserisci il tuo indirizzo email',
	forgot_send_failed: "Impossibile inviare l'email di reimpostazione",

	reset_intro: 'Scegli una nuova password.',
	set_new_password: 'Imposta la nuova password',
	reset_done: 'Password cambiata. Ora puoi accedere con quella nuova.',
	reset_failed: 'Impossibile reimpostare la password',
	go_to_login: 'Vai al login',

	password_expired: 'La tua password è scaduta. Scegline una nuova per continuare.',
	password_change_required: 'Devi scegliere una nuova password prima di continuare.',
	change_password: 'Cambia password',
	change_password_failed: 'Impossibile cambiare la password',
	session_expired: 'La sessione è scaduta, accedi di nuovo',

	new_password_label: 'Nuova password',
	confirm_password_label: 'Conferma nuova password',
	password_too_short: 'La password deve avere almeno {min} caratteri',
	passwords_mismatch: 'Le due password non coincidono',

	domain_intro: 'Queste credenziali valgono in più di un dominio. Scegli dove accedere.',

	tfa_intro: 'Inserisci il codice a 6 cifre della tua app di autenticazione, oppure uno dei codici di recupero.',
	tfa_label: 'Codice 2FA',
	verify: 'Verifica',
	verifying: 'Verifica in corso...',
	tfa_invalid: 'Codice 2FA non valido',

	back: 'Indietro',
	back_to_login: 'Torna al login',
	cancel: 'Annulla',
	sending: 'Invio in corso...',
	saving: 'Salvataggio...',
};

/**
 * Builds the full set of texts of the `Login` component: the English defaults, overridden by the given ones.
 *
 * @param overrides - The texts to change, missing keys keep the English default
 * @returns The complete set of texts
 */
export const loginTexts = ( overrides? : Partial<LoginTexts> ) : LoginTexts => ( { ...LOGIN_TEXTS_EN, ...overrides } );

/**
 * Replaces the `{name}` placeholders of a text with the given values. Unknown placeholders are left as they are.
 *
 * @param text - The text with the placeholders
 * @param values - The values, by placeholder name
 * @returns The text with the placeholders replaced
 */
export const fillText = ( text : string, values : Record<string, string | number> ) : string =>
	text.replace( /\{(\w+)\}/g, ( match, name : string ) => ( name in values ? String( values[name] ) : match ) );
