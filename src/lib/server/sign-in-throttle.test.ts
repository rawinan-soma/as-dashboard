import { describe, expect, it } from 'vitest';
import { MINUTE_MS, pairKey, SignInThrottle } from './sign-in-throttle';

const T = new Date('2026-03-01T02:00:00.000Z').getTime();
const at = (ms: number) => new Date(T + ms);
const wrong = async () => null;

describe('SignInThrottle', () => {
	it('forgets a key once its failures leave the window and its block ends', async () => {
		const throttle = new SignInThrottle();
		await throttle.attempt('a@x.example', '192.0.2.1', at(0), wrong);
		for (let i = 0; i < 5; i += 1) await throttle.attempt('b@x.example', '192.0.2.2', at(0), wrong);
		expect(Object.keys(throttle.counts().pairs)).toHaveLength(2);

		await throttle.attempt('c@x.example', '192.0.2.3', at(15 * MINUTE_MS), wrong);
		expect(throttle.counts()).toEqual({
			pairs: {
				[pairKey('c@x.example', '192.0.2.3')]: { failures: [T + 15 * MINUTE_MS], blockedUntil: 0 }
			},
			ips: { '192.0.2.3': { failures: [T + 15 * MINUTE_MS], blockedUntil: 0 } }
		});
	});

	it('gives the longer wait when both the pair and the IP are blocked', async () => {
		const throttle = new SignInThrottle();
		for (let i = 0; i < 5; i += 1) {
			await throttle.attempt('a@x.example', '192.0.2.1', at(10 * MINUTE_MS), wrong);
		}
		for (let i = 0; i < 15; i += 1) {
			await throttle.attempt(`g${i}@x.example`, '192.0.2.1', at(12 * MINUTE_MS), wrong);
		}
		const blocked = throttle.counts();
		expect(blocked.pairs[pairKey('a@x.example', '192.0.2.1')].blockedUntil).toBe(
			T + 25 * MINUTE_MS
		);
		expect(blocked.ips['192.0.2.1'].blockedUntil).toBe(T + 27 * MINUTE_MS);
		expect(await throttle.attempt('A@x.example', '192.0.2.1', at(13 * MINUTE_MS), wrong)).toEqual({
			kind: 'throttled',
			waitMinutes: 14
		});
	});

	it('counts nothing for an attempt whose password check throws', async () => {
		const throttle = new SignInThrottle();
		const down = () => Promise.reject(new Error('database down'));
		await expect(throttle.attempt('a@x.example', '192.0.2.1', at(0), down)).rejects.toThrow();
		expect(await throttle.attempt('a@x.example', '192.0.2.1', at(0), wrong)).toEqual({
			kind: 'refused'
		});
		expect(throttle.counts().pairs[pairKey('a@x.example', '192.0.2.1')].failures).toHaveLength(1);
	});
});
