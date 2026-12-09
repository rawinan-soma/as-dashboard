/**
 * Runs the in-memory user store's changes one at a time, in call order. A change reads the state,
 * awaits its audit insert, then swaps; without this, a second change could read the same old state
 * during that await and its swap would drop the first change while both audit entries stay (OQ-26).
 */
export function oneAtATime(): <T>(change: () => Promise<T>) => Promise<T> {
	let last: Promise<unknown> = Promise.resolve();
	return (change) => {
		const run = last.then(change);
		last = run.catch(() => undefined);
		return run;
	};
}
