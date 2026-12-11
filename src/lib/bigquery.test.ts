/// <reference types="jest" />

import { BigQuery } from '@google-cloud/bigquery';
import type { BaseExternalAccountClient } from 'google-auth-library';
import { runQuery } from './bigquery';
import type { MoneyTickerConfig } from './models';

jest.mock('@google-cloud/bigquery', () => ({
	BigQuery: jest.fn().mockImplementation(() => ({
		query: jest.fn().mockResolvedValue([[{ amount: 0 }]]),
	})),
}));

const netAmountField = 'first_payment_net_amount_transaction_currency';
const unitPriceField = 'initial_rate_plan_unit_price_transaction_currency';

const mockedBigQuery = BigQuery as unknown as {
	mockClear: () => void;
	mock: {
		results: Array<{
			value: {
				query: {
					mock: {
						calls: Array<[string]>;
					};
				};
			};
		}>;
	};
};

const queryFor = async (countryCode: 'US' | 'AU'): Promise<string> => {
	const config: MoneyTickerConfig = {
		type: 'Money',
		StartDate: '2026-12-01',
		EndDate: '2027-01-01',
		CountryCode: countryCode,
		Currency: countryCode === 'US' ? 'USD' : 'AUD',
		InitialAmount: 0,
		GoalAmount: 100,
	};

	await runQuery({} as BaseExternalAccountClient, 'CODE', config);

	const query = mockedBigQuery.mock.results[0].value.query.mock.calls[0][0];
	return query;
};

describe('money ticker query', () => {
	beforeEach(() => {
		jest.spyOn(console, 'log').mockImplementation(() => {});
		mockedBigQuery.mockClear();
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	it('uses net amount for the US once-payment holding total', async () => {
		const query = await queryFor('US');

		expect(query).toContain(`SELECT SUM(${netAmountField}) AS amount`);
		expect(query).not.toContain(unitPriceField);
	});

	it('uses net amount for the US twice-payment holding total', async () => {
		const query = await queryFor('US');

		expect(query).toContain(`SELECT SUM(${netAmountField})*2 AS amount`);
		expect(query).not.toContain(unitPriceField);
	});

	it('retains unit price for the Australia once-payment holding total', async () => {
		const query = await queryFor('AU');

		expect(query).toContain(`SELECT SUM(${unitPriceField}) AS amount`);
		expect(query).not.toContain(netAmountField);
	});

	it('retains unit price for the Australia twice-payment holding total', async () => {
		const query = await queryFor('AU');

		expect(query).toContain(`SELECT SUM(${unitPriceField})*2 AS amount`);
		expect(query).not.toContain(netAmountField);
	});
});
