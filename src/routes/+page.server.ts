import { appConfig } from '$lib/config';
import { loadMapData } from '$lib/server/map-data';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	mapData: loadMapData(),
	thresholds: appConfig.thresholds,
	tiles: appConfig.tiles
});
