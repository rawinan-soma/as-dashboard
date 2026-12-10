import { afterEach, describe, expect, it, vi } from 'vitest';
import { ipKey, MINUTE_MS, pairKey, QUEUE_RULE, SignInThrottle } from './sign-in-throttle';

const T = new Date('2026-03-01T02:00:00.000Z').getTime();
const at = (ms: number) => new Date(T + ms);
const wrong = async () => null;

describe('ipKey', () => {
	it('gives every spelling of addresses in one IPv6 /64 the same key', () => {
		const spellings = [
			'2001:db8:1:2::5',
			'2001:DB8:1:2:0:0:0:9',
			'2001:0db8:0001:0002:ffff::1',
			'2001:db8:1:2:aaaa:bbbb:cccc:dddd',
			'2001:db8:1:2::1.2.3.4',
			'2001:db8:1:2::5%eth0'
		];
		expect(spellings.map(ipKey)).toEqual(spellings.map(() => '2001:db8:1:2::/64'));
	});

	it('keeps different /64s apart, down to the last bit of the prefix', () => {
		expect(ipKey('2001:db8:1:3::5')).toBe('2001:db8:1:3::/64');
		expect(ipKey('2001:db8:1:2::5')).not.toBe(ipKey('2001:db8:1:3::5'));
		expect(ipKey('::1')).toBe('0:0:0:0::/64');
		expect(ipKey('fe80::1%eth0')).toBe('fe80:0:0:0::/64');
	});

	it('keys an IPv4 address, and an IPv4-mapped IPv6 address, by the IPv4 address', () => {
		expect(ipKey('198.51.100.7')).toBe('198.51.100.7');
		expect(ipKey('::ffff:198.51.100.7')).toBe('198.51.100.7');
		expect(ipKey('::FFFF:198.51.100.7')).toBe('198.51.100.7');
		expect(ipKey('0:0:0:0:0:ffff:c633:6407')).toBe('198.51.100.7');
		expect(ipKey('::ffff:0:198.51.100.7')).toBe('0:0:0:0::/64');
	});

	it('uses anything that is not an IP address as it is', () => {
		for (const raw of ['', 'unknown', '010.1.1.1', '[2001:db8::1]', '2001:db8::1::2', '%']) {
			expect(ipKey(raw)).toBe(raw);
		}
	});

	it('puts the pair key on the same IP key', () => {
		expect(pairKey(' Malee@X.example ', '2001:DB8:1:2::9')).toBe(
			pairKey('malee@x.example', '2001:db8:1:2::5')
		);
		expect(pairKey('a@x.example', '2001:db8:1:2::9')).not.toBe(
			pairKey('a@x.example', '2001:db8:1:3::9')
		);
	});
});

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

	describe('the per-IP queue', () => {
		afterEach(() => {
			vi.useRealTimers();
		});

		/** A password check that answers only when its `answer` is called. */
		const held = () => {
			let answer: (value: string | null) => void = () => {};
			const check = () => new Promise<string | null>((resolve) => (answer = resolve));
			return { check, answer: (value: string | null) => answer(value) };
		};

		const queue = (throttle: SignInThrottle, ip: string, count: number, ran: number[]) =>
			Array.from({ length: count }, (_, i) =>
				throttle.attempt(`w${i}@x.example`, ip, at(0), async () => {
					ran.push(i);
					return null;
				})
			);

		it('turns away the 11th waiting attempt from one IP at once, and not one from another IP', async () => {
			expect(QUEUE_RULE).toEqual({ limit: 10, waitMs: 30_000 });
			const throttle = new SignInThrottle();
			const first = held();
			const inProgress = throttle.attempt('a@x.example', '192.0.2.1', at(0), first.check);
			const ran: number[] = [];
			const waiting = queue(throttle, '192.0.2.1', 10, ran);

			let checked = false;
			const eleventh = await throttle.attempt('b@x.example', '192.0.2.1', at(0), async () => {
				checked = true;
				return null;
			});
			expect(eleventh).toEqual({ kind: 'throttled', waitMinutes: 1 });
			expect(checked, 'the turned-away attempt never reaches the password check').toBe(false);
			expect(throttle.counts(), 'and counts nothing').toEqual({ pairs: {}, ips: {} });

			expect(
				await throttle.attempt('b@x.example', '192.0.2.2', at(0), async () => 'session'),
				'another IP signs in while IP 192.0.2.1 is full'
			).toEqual({ kind: 'signed-in', value: 'session' });

			first.answer(null);
			expect(await inProgress).toEqual({ kind: 'refused' });
			expect(await Promise.all(waiting)).toEqual(Array(10).fill({ kind: 'refused' }));
			expect(ran, 'the waiting attempts ran one after another in order').toEqual([
				0, 1, 2, 3, 4, 5, 6, 7, 8, 9
			]);
			expect(throttle.counts().ips['192.0.2.1'].failures).toHaveLength(11);
		});

		it('turns away an attempt that waits 30 seconds, and runs the ones after it in order', async () => {
			vi.useFakeTimers();
			const throttle = new SignInThrottle();
			const first = held();
			const inProgress = throttle.attempt('a@x.example', '192.0.2.1', at(0), first.check);
			const ran: number[] = [];
			let checked = false;
			const late = throttle.attempt('b@x.example', '192.0.2.1', at(0), async () => {
				checked = true;
				return null;
			});

			await vi.advanceTimersByTimeAsync(QUEUE_RULE.waitMs - 1);
			const after = queue(throttle, '192.0.2.1', 3, ran);
			await vi.advanceTimersByTimeAsync(1);
			expect(await late).toEqual({ kind: 'throttled', waitMinutes: 1 });
			expect(checked, 'the timed-out attempt never reaches the password check').toBe(false);
			expect(throttle.counts(), 'and counts nothing').toEqual({ pairs: {}, ips: {} });

			first.answer(null);
			expect(await inProgress).toEqual({ kind: 'refused' });
			expect(await Promise.all(after)).toEqual(Array(3).fill({ kind: 'refused' }));
			expect(ran, 'the attempts after it ran one after another in order').toEqual([0, 1, 2]);
			expect(vi.getTimerCount(), 'an attempt that got its turn left no timer behind').toBe(0);
		});

		it('queues the addresses of one IPv6 /64 together, apart from the next /64', async () => {
			const throttle = new SignInThrottle({ ...QUEUE_RULE, limit: 1 });
			const first = held();
			const inProgress = throttle.attempt('a@x.example', '2001:db8:1:2::1', at(0), first.check);
			const ran: number[] = [];
			const waiting = queue(throttle, '2001:DB8:1:2::2', 1, ran);
			expect(
				await throttle.attempt('b@x.example', '2001:db8:1:2:ffff::3', at(0), async () => null),
				'a third address in the /64 finds its queue full'
			).toEqual({ kind: 'throttled', waitMinutes: 1 });
			expect(
				await throttle.attempt('b@x.example', '2001:db8:1:3::1', at(0), async () => 'session'),
				'the next /64 has a queue of its own'
			).toEqual({ kind: 'signed-in', value: 'session' });
			expect(ran, 'the waiting address in the /64 waits for the one in progress').toEqual([]);

			first.answer(null);
			expect(await inProgress).toEqual({ kind: 'refused' });
			expect(await Promise.all(waiting)).toEqual([{ kind: 'refused' }]);
			expect(throttle.counts().ips['2001:db8:1:2::/64'].failures).toHaveLength(2);
		});

		it('sets no time limit on a password check that has started', async () => {
			vi.useFakeTimers();
			const throttle = new SignInThrottle();
			const first = held();
			const inProgress = throttle.attempt('a@x.example', '192.0.2.1', at(0), first.check);
			await vi.advanceTimersByTimeAsync(10 * MINUTE_MS);
			first.answer('session');
			expect(await inProgress).toEqual({ kind: 'signed-in', value: 'session' });
		});
	});
});
