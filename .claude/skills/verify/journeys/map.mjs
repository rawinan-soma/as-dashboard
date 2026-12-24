import { expect } from '@playwright/test';

export const role = 'viewer';

// Each place is seed site 99-004 of its kind, which has three results.
const LAYERS = [
	{
		kind: 'water_supply',
		label: 'ระบบประปา',
		fact: 'waterSupply',
		place: 'ระบบประปาบ้านท่าข้ามทอง',
		rules: ['เกินเกณฑ์ เมื่อ ≥ 0.01 mg/L'],
		source: 'ประกาศกรมอนามัย เรื่อง เกณฑ์คุณภาพน้ำประปาดื่มได้ กรมอนามัย พ.ศ. 2569'
	},
	{
		kind: 'drinking_water',
		label: 'น้ำดื่ม',
		fact: 'drinkingWater',
		place: 'ตู้น้ำหยอดเหรียญบ้านท่าข้ามทอง',
		rules: ['เกินเกณฑ์ เมื่อ ≥ 0.01 mg/L'],
		source: 'ประกาศกระทรวงสาธารณสุข (ฉบับที่ 462) พ.ศ. 2568 เรื่อง น้ำบริโภคในภาชนะบรรจุที่ปิดสนิท'
	},
	{
		kind: 'agricultural_produce',
		label: 'ผลิตผลทางการเกษตร',
		fact: 'produce',
		place: 'ตลาดบ้านท่าข้ามทอง',
		rules: [
			'ข้าวขัดสี inorganic ≥ 0.2 mg/kg',
			'ข้าวกล้อง inorganic ≥ 0.35 mg/kg',
			'พืชอื่น total ≥ 2 mg/kg',
			'เกณฑ์ ข้าวขัดสี 0.2 · ข้าวกล้อง 0.35',
			'เกณฑ์ พืชอื่น 2',
			'ข้าวขัดสี · ข้าวขาวเจ๊กเชย · total',
			'ข้าวกล้อง · ข้าวกล้องหอมมะลิ · total',
			'พืชอื่น · คะน้า · total'
		],
		source: 'ประกาศกระทรวงสาธารณสุข (ฉบับที่ 414) พ.ศ. 2563 เรื่อง มาตรฐานอาหารที่มีสารปนเปื้อน'
	}
];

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

	for (const { kind, label, fact, place, rules, source } of LAYERS) {
		const layer = layers.and(page.getByRole('checkbox', { name: label }));
		for (const other of await layers.all()) await other.setChecked(false);
		await expect(markers).toHaveCount(0);
		await layer.check();
		await expect(markers.first()).toBeAttached();
		note(`${fact}Markers`, await markers.count());
		await step(`${kind}-only`);

		await page.locator(`#list-${kind}`).getByRole('button', { name: place }).click();
		const history = page.locator('section[aria-labelledby="history-heading"]');
		await expect(history.getByRole('heading', { name: place })).toBeVisible();
		for (const rule of rules) await expect(history).toContainText(rule);
		await expect(history).toContainText(`ที่มา: ${source}`);
		await expect(history.locator('tbody tr')).toHaveCount(3);
		note(`${fact}History`, await history.locator('tbody tr').allInnerTexts());
		await step(`${kind}-place`);
	}
}
