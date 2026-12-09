declare const isoDateBrand: unique symbol;
declare const yearMonthBrand: unique symbol;

/** A calendar date `YYYY-MM-DD` (Gregorian, no time zone). */
export type IsoDate = string & { readonly [isoDateBrand]: true };
/** A calendar month `YYYY-MM` (Gregorian). */
export type YearMonth = string & { readonly [yearMonthBrand]: true };

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const YEAR_MONTH = /^(\d{4})-(\d{2})$/;

export function parseIsoDate(text: string): IsoDate {
	const m = ISO_DATE.exec(text);
	if (!m) throw new Error(`Not an ISO date: ${text}`);
	const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
	const probe = new Date(Date.UTC(y, mo - 1, d));
	if (probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d) {
		throw new Error(`Not a calendar date: ${text}`);
	}
	return text as IsoDate;
}

export function parseYearMonth(text: string): YearMonth {
	const m = YEAR_MONTH.exec(text);
	if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) throw new Error(`Not a year-month: ${text}`);
	return text as YearMonth;
}

export function monthOf(date: IsoDate): YearMonth {
	return date.slice(0, 7) as YearMonth;
}

export function addMonths(month: YearMonth, n: number): YearMonth {
	const [y, m] = month.split('-').map(Number);
	const total = y * 12 + (m - 1) + n;
	const year = Math.floor(total / 12);
	return `${String(year).padStart(4, '0')}-${String((total % 12) + 1).padStart(2, '0')}` as YearMonth;
}

/** Every month from `from` to `to`, both included. */
export function monthsBetween(from: YearMonth, to: YearMonth): YearMonth[] {
	const months: YearMonth[] = [];
	for (let m = from; m <= to; m = addMonths(m, 1)) months.push(m);
	return months;
}

const THAI_MONTHS_SHORT = [
	'ม.ค.',
	'ก.พ.',
	'มี.ค.',
	'เม.ย.',
	'พ.ค.',
	'มิ.ย.',
	'ก.ค.',
	'ส.ค.',
	'ก.ย.',
	'ต.ค.',
	'พ.ย.',
	'ธ.ค.'
] as const;

const THAI_MONTHS_LONG = [
	'มกราคม',
	'กุมภาพันธ์',
	'มีนาคม',
	'เมษายน',
	'พฤษภาคม',
	'มิถุนายน',
	'กรกฎาคม',
	'สิงหาคม',
	'กันยายน',
	'ตุลาคม',
	'พฤศจิกายน',
	'ธันวาคม'
] as const;

const BUDDHIST_ERA_OFFSET = 543;

/** `2026-12-09` → `9 ธ.ค. 2569`. Sample dates carry no time, so no zone conversion applies. */
export function formatThaiDate(date: IsoDate): string {
	const [y, m, d] = date.split('-').map(Number);
	return `${d} ${THAI_MONTHS_SHORT[m - 1]} ${y + BUDDHIST_ERA_OFFSET}`;
}

/** `2026-12` → `ธ.ค. 2569`, or `ธันวาคม 2569` in full for a screen reader. */
export function formatThaiMonth(month: YearMonth, style: 'short' | 'long' = 'short'): string {
	const [y, m] = month.split('-').map(Number);
	const names = style === 'long' ? THAI_MONTHS_LONG : THAI_MONTHS_SHORT;
	return `${names[m - 1]} ${y + BUDDHIST_ERA_OFFSET}`;
}

const bangkokParts = new Intl.DateTimeFormat('en-US', {
	timeZone: 'Asia/Bangkok',
	calendar: 'gregory',
	year: 'numeric',
	month: 'numeric',
	day: 'numeric',
	hour: '2-digit',
	minute: '2-digit',
	hourCycle: 'h23'
});

/** A stored UTC instant shown in Asia/Bangkok time with a Buddhist-era year (NFR-16). */
export function formatThaiDateTime(instant: Date): string {
	const part = (type: Intl.DateTimeFormatPartTypes) =>
		bangkokParts.formatToParts(instant).find((p) => p.type === type)?.value ?? '';
	const year = Number(part('year')) + BUDDHIST_ERA_OFFSET;
	const month = THAI_MONTHS_SHORT[Number(part('month')) - 1];
	return `${Number(part('day'))} ${month} ${year} ${part('hour')}:${part('minute')}`;
}

const bangkokDay = new Intl.DateTimeFormat('en-CA', {
	timeZone: 'Asia/Bangkok',
	calendar: 'gregory',
	year: 'numeric',
	month: '2-digit',
	day: '2-digit'
});

/** The calendar date in Asia/Bangkok at `instant`: UTC 2026-12-08T17:30Z is 2026-12-09. */
export function bangkokDate(instant: Date): IsoDate {
	return parseIsoDate(bangkokDay.format(instant));
}
