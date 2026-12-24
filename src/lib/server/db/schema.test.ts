import { describe, expect, it } from 'vitest';
import { useTestDatabase } from './test-database';

const database = useTestDatabase();

type SampleColumns = Record<
	'species' | 'tissue' | 'arsenic_form' | 'produce_group' | 'produce_name',
	string | null
>;

const PLAIN: SampleColumns = {
	species: null,
	tissue: null,
	arsenic_form: null,
	produce_group: null,
	produce_name: null
};
const FISH = { ...PLAIN, species: 'ปลานิล', tissue: 'เนื้อ', arsenic_form: 'total' };
const RICE = {
	...PLAIN,
	arsenic_form: 'total',
	produce_group: 'husked_rice',
	produce_name: 'ข้าวกล้องหอมนิล'
};
const CROP = { ...RICE, produce_group: 'other_crop', produce_name: 'ผักบุ้ง' };

const store = (medium: string, columns: SampleColumns) =>
	database.asOwner(async (sql) => {
		await sql`INSERT INTO sampling_sites VALUES (${medium}, 'X-1', 'จุดทดสอบ', 15, 101)`;
		const row = {
			medium,
			site_code: 'X-1',
			sample_date: '2026-04-06',
			result: 0.1,
			below_detection: false,
			...columns
		};
		return (await sql`INSERT INTO environmental_samples ${sql(row)}`).count;
	});

describe('the columns only some sample types have (#65)', () => {
	it.each([
		['rice tested as total', 'agricultural_produce', RICE],
		['rice tested as inorganic', 'agricultural_produce', { ...RICE, arsenic_form: 'inorganic' }],
		['another crop tested as total', 'agricultural_produce', CROP],
		['an aquatic animal', 'aquatic_animal', FISH],
		['a water sample', 'water', PLAIN]
	])('stores %s', async (_, medium, columns) => {
		expect(await store(medium, columns)).toBe(1);
	});

	it.each([
		['no produce group', { ...RICE, produce_group: null }],
		['no crop name', { ...RICE, produce_name: null }],
		['no arsenic form', { ...RICE, arsenic_form: null }],
		['a species', { ...RICE, species: 'ปลานิล' }],
		['a tissue', { ...RICE, tissue: 'เนื้อ' }]
	])('refuses a produce sample with %s', async (_, columns) => {
		await expect(store('agricultural_produce', columns)).rejects.toMatchObject({
			constraint_name: 'environmental_samples_produce_columns_check'
		});
	});

	it('refuses an inorganic result of another crop', async () => {
		await expect(
			store('agricultural_produce', { ...CROP, arsenic_form: 'inorganic' })
		).rejects.toMatchObject({ constraint_name: 'environmental_samples_other_crop_total_check' });
	});

	it.each([
		['water', PLAIN],
		['water_supply', PLAIN],
		['drinking_water', PLAIN],
		['aquatic_animal', FISH],
		['sediment', PLAIN]
	])('refuses a produce group, a crop name, or both on a %s sample', async (medium, columns) => {
		for (const produce of [
			{ produce_group: 'husked_rice' },
			{ produce_name: 'ข้าว' },
			{ produce_group: 'husked_rice', produce_name: 'ข้าว' }
		]) {
			await expect(store(medium, { ...columns, ...produce })).rejects.toMatchObject({
				constraint_name: 'environmental_samples_produce_columns_check'
			});
			await database.asOwner((sql) => sql`DELETE FROM sampling_sites`);
		}
	});

	it('still refuses an aquatic animal with no species', async () => {
		await expect(store('aquatic_animal', { ...FISH, species: null })).rejects.toMatchObject({
			constraint_name: 'environmental_samples_aquatic_columns_check'
		});
	});
});
