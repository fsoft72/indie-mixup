/**
 * Formats a number with the Italian convention: `.` as thousands separator and `,` as decimal separator.
 * Unlike `Intl` with `it-IT`, the thousands separator is always present, also on 4 digit numbers (1.494,29).
 * @param value - the number to format
 * @param decimals - the number of decimals (default 2)
 * @returns for example `1.494,29`, or '-' when the value is not a finite number
 */
export const formatNumberIt = ( value : number | null | undefined, decimals = 2 ) : string => {
	if ( typeof value !== 'number' || !Number.isFinite( value ) ) return '-';

	const [ interi, decimali ] = Math.abs( value ).toFixed( decimals ).split( '.' );
	const segno = value < 0 && Number( Math.abs( value ).toFixed( decimals ) ) !== 0 ? '-' : '';
	const gruppi = interi.replace( /\B(?=(\d{3})+(?!\d))/g, '.' );

	return decimali ? `${segno}${gruppi},${decimali}` : `${segno}${gruppi}`;
};

/**
 * GLOBAL euro formatter: use it for every euro amount shown in the frontend.
 * @param cents - the amount in integer cents
 * @param withSymbol - when true (default) appends ` €` (non breaking space)
 * @returns for example `1.494,29 €`, or '-' when the amount is not a finite number
 */
export const formatEuro = ( cents : number | null | undefined, withSymbol = true ) : string => {
	if ( typeof cents !== 'number' || !Number.isFinite( cents ) ) return '-';

	const text = formatNumberIt( cents / 100, 2 );

	return withSymbol ? `${text} €` : text;
};
