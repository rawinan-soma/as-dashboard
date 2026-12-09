import { describe, expect, it } from 'vitest';
import { appConfig, assertValidConfig } from './config';

describe('configuration check (NFR-12)', () => {
	it('accepts the shipped configuration', () => {
		expect(() => assertValidConfig(appConfig)).not.toThrow();
	});

	it('refuses a threshold that is not a positive number', () => {
		const bad = {
			...appConfig,
			thresholds: { ...appConfig.thresholds, water: { ...appConfig.thresholds.water, limit: 0 } }
		};
		expect(() => assertValidConfig(bad)).toThrow(/water\.limit/);
	});

	it('refuses a tile URL without tile coordinates', () => {
		const bad = {
			...appConfig,
			tiles: { ...appConfig.tiles, urlTemplate: 'https://example.org/tile.png' }
		};
		expect(() => assertValidConfig(bad)).toThrow(/urlTemplate/);
	});
});
