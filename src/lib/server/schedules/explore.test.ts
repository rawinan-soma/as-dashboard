/**
 * The explorer in `explore.ts` refuses runs it cannot order. The in-memory sign-in throttle goes
 * through it (`throttle.schedules.test.ts`). See `.claude/skills/store-schedules/SKILL.md`.
 */
import { describe, expect, it } from 'vitest';
import { exploreSchedules, Gates, type Op } from './explore';

const gates = new Gates();

describe('the explorer refuses a run it cannot order', () => {
	it('fails on async work outside a gate', async () => {
		const timer: Op = {
			label: 'wait on a timer',
			run: () => new Promise((resolve) => setTimeout(resolve, 1))
		};
		const scenario = { name: 'ungated', ops: [timer], reset: () => {}, observe: async () => null };
		await expect(exploreSchedules(scenario, gates, async () => {})).rejects.toThrow(
			/ungated async work: "wait on a timer" \(Timeout\)/
		);
	});

	it('fails when a replay settles a call that is not held', () => {
		gates.begin();
		expect(() => gates.settle(0, 'ok')).toThrow(/replay diverged/);
	});
});
