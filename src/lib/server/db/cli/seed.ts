/**
 * `pnpm db:seed`: loads the made-up district into a development database. Production never seeds.
 */
import { connect } from '../client.ts';
import { district, seedDistrict } from '../seed.ts';

if (process.env.NODE_ENV === 'production') {
	console.error('Refusing to seed: NODE_ENV is production');
	process.exit(1);
}
const url = process.env.DATABASE_URL;
if (!url) {
	console.error('Set DATABASE_URL');
	process.exit(2);
}

const { client, db } = connect(url, { max: 1 });
try {
	await seedDistrict(db);
	const sites =
		district.water.places.length +
		district.aquatic_animal.places.length +
		district.sediment.places.length;
	console.log(`Seeded ${district.village.places.length} villages and ${sites} sampling sites`);
} catch (cause) {
	console.error('Seed failed', cause);
	process.exitCode = 1;
} finally {
	await client.end();
}
