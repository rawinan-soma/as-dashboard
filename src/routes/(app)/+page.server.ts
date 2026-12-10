import { appConfig } from '$lib/config';
import { loadMapData } from '$lib/server/map-data';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({
	mapData: await loadMapData(),
	thresholds: appConfig.thresholds,
	tiles: appConfig.tiles
});
