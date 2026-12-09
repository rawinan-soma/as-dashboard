export type ErrorCopy = { title: string; detail: string };

/** Our own messages are Thai; SvelteKit's defaults ("Not Found", "Internal Error") are English. */
const ownMessage = (message: string | undefined) =>
	message && /[฀-๿]/.test(message) ? message : undefined;

/** What the error page says for a status (SC-08 and the rest of the error set). */
export function errorCopy(status: number, message: string | undefined): ErrorCopy {
	if (status === 403) {
		return {
			title: 'หน้านี้สำหรับผู้ดูแลเท่านั้น',
			detail: 'บัญชีของคุณเป็นผู้ดู ถ้าต้องใช้หน้านี้ ติดต่อผู้ดูแล'
		};
	}
	if (status === 404) {
		return {
			title: ownMessage(message) ?? 'ไม่พบหน้านี้',
			detail: 'ลิงก์อาจพิมพ์ผิด หรือหน้านี้ไม่มีแล้ว'
		};
	}
	if (status >= 500) {
		return {
			title: 'ระบบขัดข้อง',
			detail: 'ลองโหลดหน้าใหม่อีกครั้ง ถ้ายังเป็นอยู่ แจ้งผู้ดูแล'
		};
	}
	return {
		title: ownMessage(message) ?? 'คำขอนี้ใช้ไม่ได้',
		detail: 'กลับไปที่แผนที่แล้วลองใหม่อีกครั้ง'
	};
}
