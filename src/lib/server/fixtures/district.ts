/**
 * Made-up data for development (NFR-06). Places sit along the real lower Kok River in Chiang Rai
 * and carry the real subdistrict, district and province they fall in; every village name, site
 * name, code, moo number and result is invented, and codes start with 99. Rows mirror the Backend
 * Schema tables so the loader can later read the database instead.
 */
import type { AquaticTissue, ArsenicForm, ProduceGroup, SampleMedium } from '$lib/domain/model';
import type {
	EnvironmentalSampleRow,
	SamplingSiteRow,
	VillageRow,
	VillageScreeningRow
} from '../rows';

const PROVINCE = 'เชียงราย';

const v = (
	villageCode: string,
	villageName: string,
	moo: number | null,
	subdistrict: string,
	district: string,
	lat: number,
	lon: number
): VillageRow => ({
	villageCode,
	villageName,
	moo,
	subdistrict,
	district,
	province: PROVINCE,
	lat,
	lon
});

export const villages: VillageRow[] = [
	v('99010101', 'บ้านท่าทรายคำ', 4, 'ท่าข้าวเปลือก', 'แม่จัน', 20.1737, 100.0755),
	v('99010102', 'บ้านสันเหียงงาม', 5, 'ท่าข้าวเปลือก', 'แม่จัน', 20.1831, 100.0593),
	v('99010103', 'บ้านดอนแก้วเหนือ', 6, 'ท่าข้าวเปลือก', 'แม่จัน', 20.1968, 100.086),
	v('99010104', 'บ้านหัวฝายทอง', 4, 'ปงน้อย', 'ดอยหลวง', 20.1507, 100.0646),
	v('99010105', 'บ้านกิ่วคำ', 3, 'ท่าข้าวเปลือก', 'แม่จัน', 20.142, 100.0467),
	v('99010201', 'บ้านแม่คำปานใต้', 2, 'ท่าข้าวเปลือก', 'แม่จัน', 20.1354, 100.0377),
	v('99010202', 'บ้านทุ่งฟ้าฮ่าม', 2, 'ปงน้อย', 'ดอยหลวง', 20.1223, 100.0457),
	v('99010203', 'บ้านหนองเขียวพัฒนา', 3, 'ปงน้อย', 'ดอยหลวง', 20.1417, 100.0711),
	v('99010204', 'บ้านห้วยตองคำ', 1, 'ท่าข้าวเปลือก', 'แม่จัน', 20.113, 100.0194),
	v('99010205', 'บ้านสบเกี๋ยง', 1, 'ปงน้อย', 'ดอยหลวง', 20.1018, 100.0205),
	v('99010301', 'บ้านท่าข้ามทอง', 2, 'เวียง', 'เชียงแสน', 20.2091, 100.097),
	v('99010302', 'บ้านดอนชัยงาม', 3, 'เวียง', 'เชียงแสน', 20.2223, 100.107),
	v('99010303', 'บ้านป่าคาใต้', 1, 'เวียง', 'เชียงแสน', 20.2144, 100.0981),
	v('99010304', 'บ้านเวียงพานคำ', 4, 'เวียง', 'เชียงแสน', 20.2266, 100.1152),
	v('99010305', 'บ้านโป่งคำใหม่', null, 'เวียง', 'เชียงแสน', 20.2127, 100.077)
];

const s = (
	villageCode: string,
	screeningDate: string,
	testedCount: number,
	highCount: number
): VillageScreeningRow => ({ villageCode, screeningDate, testedCount, highCount });

export const villageScreenings: VillageScreeningRow[] = [
	s('99010101', '2024-02-14', 52, 4),
	s('99010101', '2025-02-19', 48, 3),
	s('99010101', '2026-03-11', 55, 5),
	s('99010102', '2024-02-15', 40, 1),
	s('99010102', '2025-09-03', 44, 0),
	s('99010103', '2024-08-21', 96, 3),
	s('99010103', '2026-09-16', 101, 2),
	s('99010104', '2025-02-20', 35, 0),
	s('99010104', '2026-03-12', 38, 0),
	s('99010105', '2024-02-16', 148, 12),
	s('99010105', '2025-02-21', 140, 9),
	s('99010105', '2026-09-17', 151, 7),
	s('99010201', '2024-08-22', 62, 0),
	s('99010201', '2026-03-18', 60, 1),
	s('99010202', '2025-09-10', 30, 0),
	s('99010203', '2024-08-23', 45, 2),
	s('99010203', '2025-09-11', 47, 0),
	s('99010203', '2026-09-23', 43, 0),
	s('99010204', '2026-03-19', 28, 0),
	s('99010205', '2024-02-20', 70, 0),
	s('99010205', '2025-02-26', 66, 0),
	s('99010301', '2024-08-27', 88, 5),
	s('99010301', '2025-09-17', 90, 4),
	s('99010301', '2026-09-24', 85, 6),
	s('99010302', '2025-02-27', 33, 0),
	s('99010302', '2026-09-25', 36, 1),
	s('99010303', '2024-02-21', 50, 0),
	s('99010303', '2026-03-25', 52, 0),
	// Screened only in 2024: not screened in any range that starts in 2025.
	s('99010304', '2024-02-22', 41, 2)
	// 99010305 has never been screened.
];

const site = (
	medium: SampleMedium,
	siteCode: string,
	siteName: string,
	lat: number,
	lon: number
): SamplingSiteRow => ({ medium, siteCode, siteName, lat, lon });

export const samplingSites: SamplingSiteRow[] = [
	site('water', '99-001', 'แม่น้ำกก หน้าบ้านกิ่วคำ', 20.1512, 100.056),
	site('water', '99-002', 'แม่น้ำกก หน้าบ้านหัวฝายทอง', 20.1532, 100.0719),
	site('water', '99-003', 'แม่น้ำกก หน้าบ้านทุ่งฟ้าฮ่าม', 20.1255, 100.0347),
	site('water', '99-004', 'แม่น้ำกก หน้าบ้านกิ่วคำ จุดที่ 2', 20.1425, 100.0582),
	site('water', '99-005', 'แม่น้ำกก หน้าบ้านหนองเขียวพัฒนา', 20.1404, 100.0591),
	site('water', '99-006', 'แม่น้ำกก หน้าบ้านห้วยตองคำ', 20.1106, 100.0264),
	site('water', '99-007', 'แม่น้ำกก หน้าบ้านท่าข้ามทอง', 20.204, 100.0974),
	site('water', '99-008', 'แม่น้ำกก หน้าบ้านเวียงพานคำ', 20.218, 100.1174),
	site('water', '99-009', 'แม่น้ำกก หน้าบ้านห้วยตองคำ จุดที่ 2', 20.119, 100.0234),
	site('water', '99-010', 'แม่น้ำกก หน้าบ้านโป่งคำใหม่', 20.2038, 100.0853),
	site('water_supply', '99-001', 'ระบบประปาบ้านกิ่วคำ', 20.1438, 100.0489),
	site('water_supply', '99-002', 'ระบบประปาบ้านหัวฝายทอง', 20.1489, 100.0668),
	site('water_supply', '99-003', 'ระบบประปาบ้านทุ่งฟ้าฮ่าม', 20.1204, 100.0438),
	site('water_supply', '99-004', 'ระบบประปาบ้านท่าข้ามทอง', 20.2109, 100.0948),
	site('water_supply', '99-011', 'ระบบประปาบ้านดอนชัยงาม', 20.2241, 100.1048),
	site('water_supply', '99-012', 'ระบบประปาบ้านสบเกี๋ยง', 20.1036, 100.0227),
	site('drinking_water', '99-001', 'ตู้น้ำหยอดเหรียญบ้านกิ่วคำ', 20.1395, 100.0452),
	site('drinking_water', '99-002', 'เครื่องกรองน้ำบ้านหัวฝายทอง', 20.1462, 100.0705),
	site('drinking_water', '99-003', 'น้ำบรรจุขวดร้านค้าบ้านทุ่งฟ้าฮ่าม', 20.1168, 100.0478),
	site('drinking_water', '99-004', 'ตู้น้ำหยอดเหรียญบ้านท่าข้ามทอง', 20.2142, 100.0912),
	site('drinking_water', '99-013', 'เครื่องกรองน้ำบ้านดอนชัยงาม', 20.2275, 100.1012),
	site('drinking_water', '99-014', 'ตู้น้ำหยอดเหรียญบ้านสบเกี๋ยง', 20.1002, 100.0262),
	site('aquatic_animal', '99-001', 'ริมน้ำกก บ้านกิ่วคำ', 20.1548, 100.0544),
	site('aquatic_animal', '99-002', 'ริมน้ำกก บ้านทุ่งฟ้าฮ่าม', 20.1238, 100.0319),
	site('aquatic_animal', '99-003', 'ริมน้ำกก บ้านสบเกี๋ยง', 20.1103, 100.0201),
	site('aquatic_animal', '99-004', 'ริมน้ำกก บ้านกิ่วคำ จุดที่ 2', 20.1505, 100.0581),
	site('aquatic_animal', '99-005', 'ริมน้ำกก บ้านห้วยตองคำ', 20.1237, 100.0205),
	site('aquatic_animal', '99-006', 'ริมน้ำกก บ้านท่าทรายคำ', 20.1607, 100.0813),
	site('aquatic_animal', '99-007', 'ริมน้ำกก บ้านท่าข้ามทอง', 20.2033, 100.1014),
	site('aquatic_animal', '99-008', 'ริมน้ำกก บ้านโป่งคำใหม่', 20.1994, 100.0789),
	site('sediment', '99-001', 'แม่น้ำกก หน้าบ้านกิ่วคำ', 20.1481, 100.0563),
	site('sediment', '99-002', 'แม่น้ำกก หน้าบ้านทุ่งฟ้าฮ่าม', 20.1298, 100.04),
	site('sediment', '99-003', 'แม่น้ำกก หน้าบ้านห้วยตองคำ', 20.1152, 100.0249),
	site('sediment', '99-004', 'แม่น้ำกก หน้าบ้านป่าคาใต้', 20.2067, 100.0914),
	site('sediment', '99-005', 'แม่น้ำกก หน้าบ้านห้วยตองคำ จุดที่ 2', 20.1138, 100.0261),
	site('sediment', '99-006', 'แม่น้ำกก หน้าบ้านเวียงพานคำ', 20.2244, 100.1208),
	site('sediment', '99-007', 'แม่น้ำกก หน้าบ้านโป่งคำใหม่', 20.1966, 100.0798),
	site('sediment', '99-008', 'แม่น้ำกก หน้าบ้านเวียงพานคำ จุดที่ 2', 20.2229, 100.1214),
	// Listed in the site sheet but never sampled: the loader must drop it (OQ-17).
	site('sediment', '99-009', 'แม่น้ำกก หน้าบ้านเวียงพานคำ จุดที่ 3', 20.2281, 100.1233),
	site('agricultural_produce', '99-001', 'ตลาดบ้านกิ่วคำ', 20.1366, 100.0641),
	site('agricultural_produce', '99-002', 'โรงสีบ้านหัวฝายทอง', 20.1571, 100.0774),
	site('agricultural_produce', '99-003', 'แผงผักบ้านทุ่งฟ้าฮ่าม', 20.1291, 100.0496),
	site('agricultural_produce', '99-004', 'ตลาดบ้านท่าข้ามทอง', 20.2078, 100.1052),
	site('agricultural_produce', '99-015', 'โรงสีบ้านดอนชัยงาม', 20.2204, 100.1093),
	site('agricultural_produce', '99-016', 'แผงผักบ้านสบเกี๋ยง', 20.1071, 100.0331)
];

const ND = null;

const plain =
	(medium: Exclude<SampleMedium, 'aquatic_animal' | 'agricultural_produce'>) =>
	(siteCode: string, sampleDate: string, result: number | null): EnvironmentalSampleRow => ({
		medium,
		siteCode,
		sampleDate,
		result,
		belowDetection: result === null,
		species: null,
		tissue: null,
		arsenicForm: null,
		produceGroup: null,
		produceName: null
	});
const w = plain('water');
const ws = plain('water_supply');
const dw = plain('drinking_water');
const sd = plain('sediment');
const a = (
	siteCode: string,
	sampleDate: string,
	result: number | null,
	species: string,
	tissue: AquaticTissue,
	arsenicForm: ArsenicForm
): EnvironmentalSampleRow => ({
	medium: 'aquatic_animal',
	siteCode,
	sampleDate,
	result,
	belowDetection: result === null,
	species,
	tissue,
	arsenicForm,
	produceGroup: null,
	produceName: null
});
const ap = (
	siteCode: string,
	sampleDate: string,
	result: number | null,
	produceGroup: ProduceGroup,
	produceName: string,
	arsenicForm: ArsenicForm
): EnvironmentalSampleRow => ({
	medium: 'agricultural_produce',
	siteCode,
	sampleDate,
	result,
	belowDetection: result === null,
	species: null,
	tissue: null,
	arsenicForm,
	produceGroup,
	produceName
});

export const environmentalSamples: EnvironmentalSampleRow[] = [
	w('99-001', '2024-03-12', 0.006),
	w('99-001', '2025-01-15', 0.009),
	w('99-001', '2025-07-08', 0.012),
	w('99-001', '2026-06-10', 0.018),
	w('99-002', '2024-06-18', 0.011),
	w('99-002', '2025-10-07', 0.01),
	w('99-002', '2026-02-17', 0.012),
	w('99-003', '2024-03-13', ND),
	w('99-003', '2025-07-09', 0.004),
	w('99-003', '2026-10-06', ND),
	w('99-004', '2024-11-05', 0.002),
	w('99-004', '2026-06-11', 0.003),
	w('99-005', '2024-06-19', 0.021),
	w('99-005', '2024-11-06', 0.017),
	w('99-005', '2026-02-18', 0.008),
	w('99-005', '2026-02-18', 0.015),
	w('99-006', '2025-01-16', 0.005),
	w('99-006', '2026-10-07', 0.007),
	// Results only in 2024: no samples in any range that starts in 2025.
	w('99-007', '2024-03-14', 0.014),
	w('99-007', '2024-11-07', 0.009),
	w('99-008', '2025-07-10', ND),
	w('99-008', '2026-06-12', ND),
	w('99-009', '2025-10-08', 0.006),
	w('99-010', '2024-06-20', 0.031),
	w('99-010', '2026-02-19', 0.026),

	ws('99-001', '2024-06-18', 0.008),
	ws('99-001', '2025-07-08', 0.011),
	ws('99-001', '2026-06-10', 0.014),
	// Exceeded in 2024 and 2025, back under the limit at the latest date.
	ws('99-002', '2024-11-05', 0.013),
	ws('99-002', '2025-10-07', 0.016),
	ws('99-002', '2026-02-17', 0.004),
	ws('99-003', '2025-01-15', 0.002),
	ws('99-003', '2026-06-11', ND),
	// Two samples of one system on its latest date: the worse one decides.
	ws('99-004', '2024-03-13', 0.005),
	ws('99-004', '2026-10-06', 0.003),
	ws('99-004', '2026-10-06', 0.012),
	// Results only in 2024: no samples in any range that starts in 2025.
	ws('99-011', '2024-06-19', 0.012),
	ws('99-011', '2024-11-06', 0.007),
	ws('99-012', '2025-07-09', 0.006),
	ws('99-012', '2026-10-07', 0.005),

	dw('99-001', '2025-01-16', 0.007),
	dw('99-001', '2026-06-12', 0.01),
	// Exceeded in 2025, back under the limit at the latest date.
	dw('99-002', '2025-07-10', 0.015),
	dw('99-002', '2026-02-18', 0.003),
	dw('99-003', '2025-10-08', 0.002),
	dw('99-003', '2026-06-12', ND),
	// Two samples of one site on its latest date: the worse one decides.
	dw('99-004', '2024-06-20', 0.004),
	dw('99-004', '2026-10-08', 0.002),
	dw('99-004', '2026-10-08', 0.017),
	// Results only in 2024: no samples in any range that starts in 2025.
	dw('99-013', '2024-03-14', 0.011),
	dw('99-013', '2024-11-07', 0.005),
	dw('99-014', '2026-02-19', ND),

	a('99-001', '2024-06-18', 1.2, 'ปลาช่อน', 'เนื้อ', 'total'),
	a('99-001', '2026-06-10', 3.4, 'ปลาช่อน', 'เนื้อ', 'total'),
	a('99-002', '2024-11-05', 1.1, 'หอยขม', 'ทั้งตัว', 'total'),
	a('99-002', '2026-02-17', 2.6, 'ปลานิล', 'เนื้อ', 'total'),
	a('99-002', '2026-02-17', 0.4, 'ปลานิล', 'เนื้อ', 'inorganic'),
	a('99-003', '2025-01-16', 4.8, 'หอยขม', 'ทั้งตัว', 'total'),
	a('99-003', '2025-10-07', 2.3, 'หอยขม', 'ทั้งตัว', 'inorganic'),
	a('99-004', '2024-03-13', 0.6, 'ปลานิล', 'เนื้อ', 'total'),
	a('99-004', '2026-10-06', 0.9, 'ปลานิล', 'เนื้อ', 'total'),
	a('99-005', '2025-07-09', ND, 'กุ้งฝอย', 'ทั้งตัว', 'total'),
	a('99-005', '2026-06-11', 0.5, 'กุ้งฝอย', 'ทั้งตัว', 'total'),
	a('99-006', '2024-11-06', 2.1, 'ปูนา', 'อื่นๆ', 'total'),
	a('99-007', '2025-10-08', 0.7, 'ปลาตะเพียน', 'เนื้อ', 'inorganic'),
	a('99-007', '2026-10-07', 1.4, 'ปลาตะเพียน', 'เนื้อ', 'total'),
	a('99-008', '2024-06-19', 5.2, 'ปลาหมอ', 'เนื้อ', 'total'),
	a('99-008', '2024-06-19', 2.8, 'ปลาหมอ', 'เนื้อ', 'inorganic'),

	sd('99-001', '2024-03-12', 18.5),
	sd('99-001', '2025-07-08', 27),
	sd('99-001', '2026-06-10', 41.3),
	sd('99-002', '2024-06-18', 6.2),
	sd('99-002', '2026-02-17', 8.4),
	sd('99-003', '2025-01-15', 12.1),
	sd('99-003', '2025-10-07', 9.6),
	sd('99-004', '2024-11-07', 35),
	sd('99-004', '2026-10-06', 14.8),
	sd('99-005', '2025-07-09', ND),
	sd('99-005', '2026-06-11', 3.1),
	sd('99-006', '2024-03-14', 10),
	sd('99-007', '2026-02-18', 22.4),
	sd('99-008', '2025-10-08', 4.4),

	ap('99-001', '2025-01-16', 0.16, 'polished_rice', 'ข้าวหอมมะลิ', 'inorganic'),
	ap('99-001', '2026-06-11', 0.24, 'polished_rice', 'ข้าวหอมมะลิ', 'inorganic'),
	// The total result reached the limit in 2024; the inorganic one that followed did not.
	ap('99-002', '2024-11-06', 0.42, 'husked_rice', 'ข้าวกล้องหอมนิล', 'total'),
	ap('99-002', '2025-07-10', 0.21, 'husked_rice', 'ข้าวกล้องหอมนิล', 'inorganic'),
	ap('99-003', '2025-10-08', 0.6, 'other_crop', 'ผักบุ้ง', 'total'),
	ap('99-003', '2026-06-12', ND, 'other_crop', 'ผักกาดเขียว', 'total'),
	// One total value in three groups on the latest date: only polished rice reaches its limit.
	ap('99-004', '2026-10-08', 0.25, 'polished_rice', 'ข้าวขาวเจ๊กเชย', 'total'),
	ap('99-004', '2026-10-08', 0.25, 'husked_rice', 'ข้าวกล้องหอมมะลิ', 'total'),
	ap('99-004', '2026-10-08', 0.25, 'other_crop', 'คะน้า', 'total'),
	// Results only in 2024: no samples in any range that starts in 2025.
	ap('99-015', '2024-03-14', 0.38, 'husked_rice', 'ข้าวกล้องสังข์หยด', 'inorganic'),
	ap('99-015', '2024-11-07', 0.09, 'polished_rice', 'ข้าวสังข์หยด', 'inorganic'),
	ap('99-016', '2025-01-15', 1.4, 'other_crop', 'ผักชีฝรั่ง', 'total'),
	ap('99-016', '2026-02-19', 2.3, 'other_crop', 'ผักชีฝรั่ง', 'total')
];
