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

	const supply = layers.and(page.getByRole('checkbox', { name: 'ระบบประปา' }));
	for (const layer of await layers.all()) await layer.setChecked(false);
	await expect(markers).toHaveCount(0);
	await supply.check();
	await expect(markers.first()).toBeAttached();
	note('waterSupplyMarkers', await markers.count());
	await step('water-supply-only');

	// Seed system 99-004 has three results, two of them on its latest date.
	const list = page.locator('#list-water_supply');
	await list.getByRole('button', { name: 'ระบบประปาบ้านท่าข้ามทอง' }).click();
	const history = page.locator('section[aria-labelledby="history-heading"]');
	await expect(history.getByRole('heading', { name: 'ระบบประปาบ้านท่าข้ามทอง' })).toBeVisible();
	await expect(history).toContainText('เกินเกณฑ์ เมื่อ ≥ 0.01 mg/L');
	await expect(history).toContainText(
		'ที่มา: ประกาศกรมอนามัย เรื่อง เกณฑ์คุณภาพน้ำประปาดื่มได้ กรมอนามัย พ.ศ. 2569'
	);
	await expect(history.locator('tbody tr')).toHaveCount(3);
	note('waterSupplyHistory', await history.locator('tbody tr').allInnerTexts());
	await step('water-supply-system');
}
