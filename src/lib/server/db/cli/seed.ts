/**
 * `pnpm db:seed`: loads the made-up district and authorized users into a development database,
 * replacing what is there. Production never seeds.
 */
import { SAMPLE_MEDIA } from '../../../domain/model.ts';
import { connect } from '../client.ts';
import { district, madeUpUsers, seedDistrict, seedUsers } from '../seed.ts';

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
	await seedUsers(db, new Date());
	const sites = SAMPLE_MEDIA.reduce((sum, medium) => sum + district[medium].places.length, 0);
	console.log(
		`Seeded ${district.village.places.length} villages, ${sites} sampling sites and ${madeUpUsers.length} users`
	);
} catch (cause) {
	console.error('Seed failed', cause);
	process.exitCode = 1;
} finally {
	await client.end();
}
