import { describe, expect, it } from 'vitest';
import { formatEuro, formatNumberIt } from '../format';

describe('formatEuro', () => {
	it('groups 4 digit amounts', () => expect( formatEuro( 149429 ) ).toBe( '1.494,29 €' ));
	it('handles small amounts', () => expect( formatEuro( 5 ) ).toBe( '0,05 €' ));
	it('handles millions', () => expect( formatEuro( 123456789 ) ).toBe( '1.234.567,89 €' ));
	it('handles negatives', () => expect( formatEuro( -123456 ) ).toBe( '-1.234,56 €' ));
	it('can omit the symbol', () => expect( formatEuro( 100000, false ) ).toBe( '1.000,00' ));
	it('returns a dash for missing values', () => {
		expect( formatEuro( null ) ).toBe( '-' );
		expect( formatEuro( undefined ) ).toBe( '-' );
		expect( formatEuro( Number.NaN ) ).toBe( '-' );
	});
});

describe('formatNumberIt', () => {
	it('respects decimals', () => expect( formatNumberIt( 1234.5, 0 ) ).toBe( '1.235' ));
});
