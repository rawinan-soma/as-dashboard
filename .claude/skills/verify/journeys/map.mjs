import { expect } from '@playwright/test';

export const role = 'viewer';

export async function run({ page, open, step, note }) {
	await open('/');
	await expect(page.locator('[aria-label="แผนที่"]')).toBeVisible();
	const markers = page.locator('.place-marker');
	await expect(markers.first()).toBeAttached();
	const before = await markers.count();
	note('markersAtStart', before);
	await step('dashboard');

	const layers = page.locator(
		'section[aria-labelledby="layers-heading"] li input[type="checkbox"]'
	);
	const on = layers.and(page.locator(':checked')).first();
	const label = (await on.locator('xpath=..').innerText()).trim();
	await on.uncheck();
	await expect.poll(() => markers.count()).toBeLessThan(before);
	note('layerTurnedOff', label);
	note('markersAfterLayerOff', await markers.count());
	await step('layer-off');
}
