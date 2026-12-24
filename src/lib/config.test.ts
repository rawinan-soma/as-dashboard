import { describe, expect, it } from 'vitest';
import { appConfig, assertValidConfig } from './config';
import { PRODUCE_GROUPS } from './domain/model';

describe('configuration check (NFR-12)', () => {
	it('accepts the shipped configuration', () => {
		expect(() => assertValidConfig(appConfig)).not.toThrow();
	});

	it.each(['water', 'water_supply', 'drinking_water'] as const)(
		'refuses a %s threshold that is not a positive number',
		(kind) => {
			const { thresholds } = appConfig;
			const bad = {
				...appConfig,
				thresholds: { ...thresholds, [kind]: { ...thresholds[kind], limit: 0 } }
			};
			expect(() => assertValidConfig(bad)).toThrow(`${kind}.limit`);
		}
	);

	it.each(PRODUCE_GROUPS)('refuses a %s limit that is not a positive number', (group) => {
		const { thresholds } = appConfig;
		const { agricultural_produce: produce } = thresholds;
		const groups = { ...produce.groups, [group]: { ...produce.groups[group], limit: Number.NaN } };
		const bad = {
			...appConfig,
			thresholds: { ...thresholds, agricultural_produce: { ...produce, groups } }
		};
		expect(() => assertValidConfig(bad)).toThrow(`agricultural_produce.${group}.limit`);
	});

	it('refuses a tile URL without tile coordinates', () => {
		const bad = {
			...appConfig,
			tiles: { ...appConfig.tiles, urlTemplate: 'https://example.org/tile.png' }
		};
		expect(() => assertValidConfig(bad)).toThrow(/urlTemplate/);
	});
});
