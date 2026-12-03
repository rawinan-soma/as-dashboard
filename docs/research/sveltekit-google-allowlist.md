# Google login แบบรายชื่ออนุญาตบน SvelteKit

วิจัยสำหรับ [issue #3](https://github.com/rawinan-soma/as-dashboard/issues/3) ตรวจแหล่งข้อมูลเมื่อ 2026-12-03 ทั้งหมดมาจากการอ่านเอกสารและ source code **ยังไม่ได้ทดลองรันจริง** เอกสารนี้ไม่ตัดสินเรื่องบทบาทผู้ใช้

เครื่องหมาย: **[อนุมาน]** = ผู้วิจัยสรุปเองจากแหล่งที่อ้าง, **[ยังไม่ยืนยัน]** = ไม่พบแหล่งปฐมภูมิที่ตอบตรง ต้องทดลองหรือถามเพิ่ม

## ข้อสรุป

ใช้ **Better Auth แบบตั้งค่าน้อยที่สุด** (Google อย่างเดียว ไม่มี plugin นอกจากตัวจัดการ cookie) เก็บ **session ในฐานข้อมูลและปิด cookie cache** แล้วให้ **ตาราง allowlist ของเราเอง** เป็นผู้ตัดสินสิทธิ์ ทั้งตอน sign-in และทุก request

- ใช้อีเมลเพื่อ "เชิญ" ครั้งแรกเท่านั้น หลังจากนั้นผูกกับ Google `sub`
- ตรวจสิทธิ์แบบ deny by default ใน `hooks.server.ts` และตรวจซ้ำในชั้นที่อ่านข้อมูล
- ห้าม prerender หรือวางข้อมูลจริงใน `static/`
- ฝั่ง Google ใช้ External + In production ขอแค่ `openid email profile`
- ที่ติดตั้งต้องมีชื่อโดเมนจริงและ HTTPS ต่อให้เปิดใช้เฉพาะ intranet ก็ตาม

ทางสำรองคือ `openid-client` กับ session ที่เขียนเอง เหมาะกว่าถ้าผู้ดูแลรับจังหวะอัปเดตของ Better Auth ไม่ไหว

## 1. Library

| ตัวเลือก | รุ่นล่าสุด (วันที่ออก) | สถานะ | เหมาะกับงานนี้ |
|---|---|---|---|
| [Better Auth](https://github.com/better-auth/better-auth/releases) | [1.7.29](https://www.npmjs.com/package/better-auth) (2026-11-28) | ดูแลต่อเนื่อง รองรับ SvelteKit 2 และ 3 (peer dependency) [Svelte CLI ติดตั้งให้ได้](https://svelte.dev/docs/kit/auth#Libraries) | แนะนำ |
| [openid-client](https://github.com/panva/openid-client) | [6.9.1](https://www.npmjs.com/package/openid-client) (2026-11-20) | ดูแลต่อเนื่อง ผ่าน OpenID Certification ไม่มี advisory ที่เผยแพร่ในรายการของ repo | ทางสำรอง ต้องเขียน session เอง |
| [Auth.js `@auth/sveltekit`](https://authjs.dev/reference/sveltekit) | [1.11.3](https://www.npmjs.com/package/@auth/sveltekit) (2026-07-20) | เอกสารยังระบุว่า experimental, peer dependency ครอบคลุมแค่ SvelteKit 1–2, [README แนะนำให้งานใหม่ใช้ Better Auth](https://github.com/nextauthjs/next-auth#readme) และ[ทีม Better Auth รับช่วงดูแล patch ความปลอดภัย](https://better-auth.com/blog/authjs-joins-better-auth) | ไม่แนะนำ |
| [Arctic](https://github.com/pilcrowonpaper/arctic) | 3.7.0 (2025-05-21) | [เลิกดูแลตั้งแต่ ก.ค. 2026](https://pilcrowonpaper.com/blog/18) | ห้ามใช้ |
| [Lucia](https://www.npmjs.com/package/lucia) | 3.2.2 (2024-10-20) | package เลิกดูแลแล้ว เหลือเป็นเอกสารและโค้ดตัวอย่าง | ใช้อ่านประกอบเท่านั้น |

บทเรียนเก่าจำนวนมากที่แนะนำ Arctic หรือ Lucia จึงล้าสมัยแล้ว

**ข้อแลกเปลี่ยนหลัก**

- **Better Auth**: ได้ state, PKCE, cookie และ session สำเร็จรูป แต่โค้ดใหญ่และมี [security advisory บ่อยมาก](https://github.com/better-auth/better-auth/security/advisories) (40 รายการในช่วง 12 เดือนถึง 2026-12-03 นับทุก package ใน repo) หลายรายการอยู่ใน plugin ที่เราไม่ใช้ แต่บางรายการกระทบ core เช่น [OAuth account linking](https://github.com/better-auth/better-auth/security/advisories/GHSA-g38m-r43w-p2q7), [การตีความ `email_verified`](https://github.com/better-auth/better-auth/security/advisories/GHSA-9hm7-xhfp-cx58) และ [session ที่ถอนแล้วยังใช้ได้เมื่อเปิด cookie cache หรือ secondary storage](https://github.com/better-auth/better-auth/security/advisories/GHSA-fvxx-76fc-893x) สองรายการหลังแก้ใน 1.7.16 ต้องมีระบบแจ้งและลง patch เร็ว
- **openid-client**: พื้นที่โจมตีเล็ก เข้าใจได้ทั้งหมด แต่เราต้องรับผิดชอบการสร้าง/hash token, อายุ session, การหมุน session, logout และ test เองทั้งหมด มี [Auth Book](https://auth.pilcrowonpaper.com/) ที่ SvelteKit อ้างถึงเป็นแนวทาง

ถ้า allowlist และ `requireUser()` เป็นโค้ดของเราเอง การสลับ library ภายหลังจะกระทบวงแคบ **[อนุมาน]**

**รุ่น SvelteKit:** ล่าสุดคือ [3.4.1](https://github.com/sveltejs/kit/releases) และ adapter-node 6.0.6 (2026-11-25) งานใหม่ควรเริ่มที่ ≥ 3.4.1 เพราะ [advisory วันเดียวกัน](https://github.com/sveltejs/kit/security/advisories) ระบุรุ่นที่แก้แล้วเป็น 3.4.1 (มีสาย 2.70.4 อยู่ แต่ advisory ไม่ได้ระบุว่าแก้ในสาย 2) SvelteKit 3 ต้องใช้ [Node ≥ 22.17](https://svelte.dev/docs/kit/migrating-to-sveltekit-3)

## 2. Allowlist และการถอนสิทธิ์ทันที

| แบบ | ถอนสิทธิ์ทันทีได้หรือไม่ |
|---|---|
| Session ในฐานข้อมูล | ได้ แลกกับ query ทุก request ([SvelteKit](https://svelte.dev/docs/kit/auth#Sessions-vs-tokens)) |
| JWT / stateless | โดยทั่วไปไม่ได้จนกว่า token หมดอายุ ([SvelteKit](https://svelte.dev/docs/kit/auth#Sessions-vs-tokens)) |
| Better Auth + `cookieCache` | ไม่ทันที session ที่ถอนแล้วใช้ต่อได้ถึง `maxAge` ([เอกสาร](https://better-auth.com/docs/concepts/session-management#cookie-cache)) |

ระบบเล็กรับ query เพิ่มต่อ request ได้สบาย **[อนุมาน]** จึงควรทำดังนี้

1. **ตอน sign-in:** ใช้ [`user.validateUserInfo`](https://better-auth.com/docs/concepts/users-accounts#callbacks) ซึ่งทำงานก่อนสร้างผู้ใช้ ก่อนผูกบัญชี และทุกครั้งที่ผู้ใช้ OAuth เดิมกลับมา sign-in รองรับ async (ดู[ชนิดข้อมูลใน 1.7.29](https://github.com/better-auth/better-auth/blob/v1.7.29/packages/core/src/types/init-options.ts)) จึง query ฐานข้อมูลได้
2. **ทุก request:** อ่าน session จากฐานข้อมูล แล้วตรวจแถว allowlist ว่ายัง active การตรวจนี้เป็นด่านหลักของการถอนสิทธิ์ เพราะ `validateUserInfo` ไม่ทำงานในแต่ละ request
3. **เมื่อ admin ถอนสิทธิ์:** ปิดแถว allowlist และลบ session ของผู้ใช้ใน transaction เดียว ถ้าลบ session พลาด การตรวจข้อ 2 ยังกันได้
4. ฐานข้อมูลล่มต้องปฏิเสธ (fail closed)

ตั้งค่าที่ต้องมี: ไม่เปิด `cookieCache`, ไม่ใช้ `secondaryStorage`, ไม่เปิด email/password, ตั้ง `disableImplicitLinking: true` ([เอกสาร](https://better-auth.com/docs/concepts/users-accounts#disable-implicit-linking)), ตั้ง `baseURL` ตายตัว และไม่ขอ refresh token ส่วน telemetry [ปิดเป็นค่าเริ่มต้น](https://better-auth.com/docs/reference/telemetry)

**ขอบเขตของคำว่า "ทันที":** request ถัดไปถูกปฏิเสธ แต่ข้อมูลที่อยู่บนหน้าจอหรือดาวน์โหลดไปแล้วเรียกคืนไม่ได้ ควรส่ง `Cache-Control: no-store` กับข้อมูลที่ต้อง login และไม่ให้ service worker cache ข้อมูล ถ้ามีการเชื่อมต่อค้าง (SSE หรือ `query.live`) ต้องตรวจสิทธิ์ซ้ำระหว่างทาง **[อนุมาน]** การถอนสิทธิ์ใน Google เองก็ไม่ปิด session ของเรา เว้นแต่ต่อ [Cross-Account Protection](https://developers.google.com/identity/protocols/risc) เพิ่ม ซึ่งยังไม่จำเป็นในรุ่นแรก

รายชื่ออีเมลต้องอยู่ในฐานข้อมูล ไม่อยู่ใน repo ส่วน admin คนแรกให้ตั้งผ่าน secret หรือคำสั่งตอนติดตั้ง

## 3. จับคู่ด้วย `sub` หรืออีเมล

- Google สั่งให้ใช้ `sub` เป็นตัวระบุผู้ใช้ และไม่ใช้อีเมล เพราะ[อีเมลเปลี่ยนได้และอาจไม่ unique](https://developers.google.com/identity/openid-connect/openid-connect#an-id-tokens-payload)
- Google เป็นเจ้าของอีเมลอย่างเชื่อถือได้เฉพาะเมื่อ (ก) ลงท้าย `@gmail.com` หรือ (ข) `email_verified` เป็นจริงและมี `hd` กรณีอื่น `email_verified` อาจเป็นจริงแม้[อีเมลเปลี่ยนมือแล้ว](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token) บัญชี Google ที่สมัครด้วยอีเมลหน่วยงานหรือผู้ให้บริการอื่นอยู่ในกลุ่มนี้
- Better Auth จำบัญชีด้วย [`(providerId, accountId)`](https://better-auth.com/docs/concepts/oauth#handling-providers-without-email) และ Google provider [ใช้ `profile.sub`](https://github.com/better-auth/better-auth/blob/v1.7.29/packages/core/src/social-providers/google.ts) แต่ถ้าไม่พบบัญชี จะ[ค้นผู้ใช้เดิมด้วยอีเมล](https://github.com/better-auth/better-auth/blob/v1.7.29/packages/better-auth/src/oauth2/link-account.ts) จึงต้องปิด implicit linking

ขั้นตอนที่แนะนำ **[ออกแบบโดยผู้วิจัย]**

1. Admin เพิ่มอีเมล (trim และทำเป็นตัวพิมพ์เล็ก ไม่ตัดจุดหรือ `+tag` เอง) แถวยังไม่มี `google_sub`
2. Sign-in: ค้นด้วย `sub` ก่อน ถ้าพบและ active ให้ผ่าน แม้อีเมลเปลี่ยน แต่แจ้ง admin
3. ถ้าไม่พบ ให้ค้นด้วยอีเมลเฉพาะแถวที่ยังไม่ผูก และต้องมี `email_verified === true` แล้วผูก `sub` แบบ atomic โดย `google_sub` เป็น unique
4. อีเมลที่ผูกกับ `sub` อื่นแล้วให้ปฏิเสธ admin ต้องยกเลิกการผูกเองก่อน
5. อีเมลนอกกลุ่ม (ก)/(ข) ให้ admin ยืนยันตัวบุคคลนอกระบบก่อนผูกครั้งแรก หรือไม่รับกลุ่มนี้เลย ทางเลือกนี้ต้องให้คนตัดสิน

`hd` ใช้จำกัดโดเมนไม่ได้ในงานนี้ เพราะรับบัญชีส่วนตัว

## 4. ป้องกันทุกช่องทางของ SvelteKit

| ช่องทาง | `handle` คุมหรือไม่ | สิ่งที่ต้องทำ |
|---|---|---|
| หน้าเว็บ, server `load`, data request | คุม | deny by default ใน `handle` และตรวจใน `+page.server.ts` ไม่พึ่ง `+layout.server.ts` เพราะ [layout load ไม่ได้รันทุก request และรันพร้อม page load](https://svelte.dev/docs/kit/load#Implications-for-authentication) |
| Universal `load` (`+page.ts`) | รันใน browser ได้ | ห้ามถือเป็นด่านสิทธิ์ ให้ข้อมูลมาจาก server เท่านั้น |
| Form actions | คุม | ตรวจ `requireUser()` ใน action ด้วย |
| `+server.ts` | คุม | ตรวจในทุก method และตอบ 401/403 ไม่พึ่ง layout |
| Remote functions | รันผ่าน `handle` แต่ `route`, `params`, `url` [client ปลอมได้](https://svelte.dev/docs/kit/hooks#handle) | [ต้องตรวจในตัวฟังก์ชัน](https://svelte.dev/docs/kit/remote-functions#Implications-for-authentication) ยังเป็น experimental และมี advisory ต่อเนื่อง **แนะนำไม่เปิดใช้ในรุ่นแรก** |
| หน้าที่ prerender และ `static/` | **ไม่คุม** [ถูกส่งโดยไม่ผ่าน `handle`](https://svelte.dev/docs/kit/auth#Integration-points-Protecting-multiple-routes) | ห้ามมีข้อมูลจริง รวมถึง GeoJSON, CSV, ไฟล์ที่ `import` เข้า bundle และ [remote `prerender`](https://svelte.dev/docs/kit/remote-functions#prerender) |
| ไฟล์ที่ admin อัปโหลดและไฟล์ export | ขึ้นกับที่เก็บ | เก็บนอก `static/` และส่งผ่าน `+server.ts` ที่ตรวจสิทธิ์ |

ข้อควรระวัง

- ตรวจ route ด้วย `event.route.id` ไม่ใช่ `url.pathname` เพราะ [`/%61dmin` เลี่ยงการเทียบข้อความได้](https://svelte.dev/docs/kit/auth#Integration-points-Protecting-multiple-routes) ยกเว้น remote request ที่ `route.id` เชื่อไม่ได้ ให้ใช้ [`event.isRemoteRequest`](https://svelte.dev/docs/kit/@sveltejs-kit#RequestEvent) ประกอบ
- `svelteKitHandler` ของ Better Auth [ไม่เติม `event.locals` และไม่ได้กัน route ให้](https://better-auth.com/docs/integrations/svelte-kit) ต้องเขียนเอง
- การเรียก `auth.api` ตรง ๆ [ข้ามการตรวจ CSRF/origin ของ Better Auth](https://better-auth.com/docs/reference/security) ให้ใช้ form action ซึ่ง SvelteKit ตรวจ CSRF อยู่แล้ว
- หลัง reverse proxy ให้ตั้ง [`paths.origin` หรือ `ORIGIN`](https://svelte.dev/docs/kit/adapter-node) และ `BETTER_AUTH_URL` ให้ตรงกัน ใช้ `ORIGIN` ตอน runtime จะย้าย image ไปโดเมนอื่นได้โดยไม่ต้อง build ใหม่ เชื่อ header `x-forwarded-*` เฉพาะเมื่ออยู่หลัง proxy ที่ไว้ใจได้

โครงตัวอย่าง (ยังไม่ได้รัน) สมมติ mount Better Auth ที่ `src/routes/api/auth/[...all]/+server.ts` ผ่าน `toSvelteKitHandler`

```ts
// src/hooks.server.ts
const PUBLIC = new Set(['/login', '/api/auth/[...all]']);

export async function handle({ event, resolve }) {
	if (building) return resolve(event);

	const session = await auth.api.getSession({ headers: event.request.headers });
	// อ่านฐานข้อมูลทุกครั้ง: คืน null ถ้าแถว allowlist ไม่ active
	event.locals.user = session ? await findActiveMember(session.user.id) : null;

	const isPublic = !event.isRemoteRequest && PUBLIC.has(event.route.id ?? '');
	if (!event.locals.user && !isPublic) {
		const isPage = event.request.method === 'GET' && !event.route.id?.startsWith('/api/');
		if (isPage && !event.isRemoteRequest) redirect(303, '/login');
		return new Response('Unauthorized', { status: 401 });
	}

	const response = await resolve(event);
	if (!isPublic) response.headers.set('cache-control', 'no-store');
	return response;
}
```

ควรมี test ที่ไล่ทุก route และทุก method โดยไม่มี session, ใช้ session ของผู้ที่เพิ่งถูกถอน และตรวจว่าโฟลเดอร์ build ไม่มีข้อมูลจริง

## 5. Google OAuth consent screen

**User type:** ต้องเป็น **External** เพราะ [Internal รับเฉพาะสมาชิกองค์กร และ Personal รับเฉพาะบัญชีผู้สร้าง](https://support.google.com/cloud/answer/15549945) Personal เลือกแล้วเปลี่ยนไม่ได้

| | Testing | In production |
|---|---|---|
| ผู้ใช้ | test user ไม่เกิน 100 คน | ทุกบัญชี Google |
| อายุการอนุญาต | 7 วัน | ไม่มีข้อจำกัด 7 วันของ Testing |
| ถ้าขอแค่ `openid email profile` | **ยกเว้นทั้งหมด**: ไม่ต้องอยู่ในรายชื่อ test user, ไม่มีคำเตือน, ไม่หมดอายุใน 7 วัน | ไม่ต้องผ่าน app verification |

แหล่ง: [Manage App Audience](https://support.google.com/cloud/answer/15549945), [App verification FAQ](https://support.google.com/cloud/answer/13463073)

- **รายชื่อ test user ใช้แทน allowlist ไม่ได้** เพราะ scope พื้นฐานได้รับยกเว้น บัญชี Google ใดก็ผ่านหน้า Google มาถึงเราได้
- เพดาน 100 คนของแอปที่ยังไม่ verify [นับเมื่อขอ scope แบบ sensitive/restricted](https://support.google.com/cloud/answer/15549945) ที่ยังไม่อนุมัติ จึงไม่ควรกระทบงานนี้ **[อนุมาน]** หน้า [When is verification not needed](https://support.google.com/cloud/answer/13464323) เขียนกว้างกว่าและไม่แยก scope
- **Brand verification:** External + In production ต้องผ่านก่อน จึงจะ[แสดงชื่อแอปและโลโก้](https://support.google.com/cloud/answer/15549049) ถ้าไม่ทำ ผู้ใช้จะเห็นแค่โดเมน การทำต้องมีหน้าแรกที่ไม่ใช่แค่หน้า login, privacy policy และ[ยืนยันความเป็นเจ้าของโดเมนใน Search Console](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification)
- [นโยบาย Google](https://developers.google.com/identity/protocols/oauth2/policies) กำหนดให้แอป "production" มีหน้าแรกที่เข้าถึงจากสาธารณะบนโดเมนที่ยืนยันแล้ว และให้แยก project ระหว่าง dev/staging/production นิยามยกเว้นแอปที่ใช้ไม่ถึง 100 คนซึ่งเจ้าของรู้จักทุกคนเป็นการส่วนตัว งานนี้เข้าข่ายหรือไม่ **[ยังไม่ยืนยัน]** ทางที่ปลอดภัยคือทำหน้าสาธารณะสั้น ๆ ที่ไม่มีข้อมูลผลตรวจ จะ host แยกจากตัว dashboard ก็ได้ **[อนุมาน]**
- Client ที่[ไม่ใช้งาน 6 เดือนจะถูกลบอัตโนมัติ](https://support.google.com/cloud/answer/15549257) และ client secret ดูได้ครั้งเดียวตอนสร้าง ควรให้ project มีผู้ดูแลมากกว่าหนึ่งคน

## 6. Redirect URI และเครื่องที่อยู่ใน intranet

กฎจาก [Google](https://developers.google.com/identity/protocols/oauth2/web-server#uri-validation) (หน้าอัปเดต 2026-11-19)

| แบบ | ใช้ได้หรือไม่ |
|---|---|
| `https://dashboard.example.go.th/api/auth/callback/google` | ได้ |
| `http://localhost:5173/...`, `http://127.0.0.1:...` | ได้ เฉพาะเครื่องพัฒนา |
| `http://` บนโดเมนอื่น | ไม่ได้ |
| IP ตรง ๆ รวม private IP เช่น `https://10.0.0.5/...` | ไม่ได้ ห้าม raw IP ทุกชนิดยกเว้น localhost |
| `https://dashboard.local`, `.lan`, `.internal` หรือชื่อเครื่องเปล่า | ไม่ได้ TLD ต้องอยู่ใน [Public Suffix List](https://publicsuffix.org/list/public_suffix_list.dat) (ตรวจรุ่น 2026-12-03: ไม่มีทั้งสามชื่อ แต่มี `go.th`, `or.th`, `in.th`) |
| wildcard, fragment, userinfo, path traversal | ไม่ได้ |

URI ต้อง[ตรงทุกตัวอักษร](https://developers.google.com/identity/protocols/oauth2/web-server#creatingclient) ทั้ง scheme, ตัวพิมพ์ และ `/` ท้าย การแก้ค่าใช้เวลา [5 นาทีถึงหลายชั่วโมง](https://support.google.com/cloud/answer/15549257) และต้องเป็น[โดเมนที่เราเป็นเจ้าของหรือได้รับอนุญาต](https://developers.google.com/identity/protocols/oauth2/policies)

**Intranet-only ทำได้โดยหลักการ [อนุมาน]** เพราะ browser เป็นผู้ถูก redirect กลับมา Google ไม่ได้เชื่อมต่อเข้าเครื่องเรา แต่ต้องมีครบทุกข้อ

1. ชื่อโดเมนจริงที่ได้รับอนุญาตให้ใช้ DNS ภายในชี้ไป private IP ได้
2. ใบรับรอง TLS ที่ browser ของผู้ใช้เชื่อถือ ใช้ [DNS-01](https://letsencrypt.org/docs/challenge-types/#dns-01-challenge) ขอได้โดยไม่เปิดเครื่องสู่อินเทอร์เน็ต หรือใช้ CA ขององค์กร
3. Server ออก HTTPS ไป `oauth2.googleapis.com` และ `www.googleapis.com` ได้ (ถ้าใช้ openid-client discovery ต้องออก `accounts.google.com` ด้วย)
4. Browser ของผู้ใช้เข้า Google ได้
5. ผู้ใช้เข้าด้วยชื่อโดเมนเดียวกับที่ลงทะเบียน ไม่ใช่ IP

**ถ้าเครือข่ายปิดจากอินเทอร์เน็ตทั้งหมด Google login ใช้ไม่ได้** ต้องเปลี่ยนวิธี login

นโยบาย Google ยังระบุว่า[อาจปฏิเสธ request ที่ไม่ได้มาจากหรือไม่ resolve ไป secure context](https://developers.google.com/identity/protocols/oauth2/policies) ผลกับโดเมนจริงที่ชี้ private IP และใช้ HTTPS ถูกต้อง **[ยังไม่ยืนยัน]** ควรทดลองทันทีที่รู้ที่ติดตั้ง

## 7. สิ่งที่ยังไม่รู้

- ยังไม่ได้ทดลอง Better Auth 1.7.29 กับ SvelteKit 3.4.1 จริง รวมทั้งโครงตัวอย่างข้างบน
- ลำดับการผูก `sub` ใน `validateUserInfo` ซึ่งทำงานก่อนสร้างผู้ใช้ ต้องทดสอบกรณีที่สร้างผู้ใช้ล้มเหลวหลังผูก และกรณี sign-in พร้อมกัน
- Google บังคับเรื่องหน้าแรกสาธารณะกับแอปภายในขนาดเล็กที่ไม่ทำ brand verification จริงหรือไม่
- การเพิ่ม Authorized domain โดยยังไม่ยืนยันใน Search Console ใช้ production ได้หรือไม่ เอกสารเขียนไม่ชัด ถ้าใช้ subdomain ของหน่วยงาน การยืนยันต้องทำที่ [top private domain](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification) จึงอาจต้องขอผู้ดูแลโดเมนของหน่วยงาน
- ไม่ได้ตรวจข้อกำหนดของหน่วยงานหรือกฎหมายไทยเรื่องใช้บัญชี Google ส่วนตัวเข้าถึงข้อมูลสุขภาพ

## 8. คำถามที่ต้องให้คนตัดสินต่อ

1. ที่ติดตั้งมีโดเมน, HTTPS และทางออกอินเทอร์เน็ตไป Google หรือไม่ ใครเป็นเจ้าของโดเมนและ Google Cloud project
2. จะรับบัญชี Google ที่ใช้อีเมลนอก Gmail และ Workspace หรือไม่ และยืนยันตัวบุคคลอย่างไร
3. จะบังคับ 2-Step Verification หรือไม่ บัญชีส่วนตัวไม่มีองค์กรคุมให้
4. ใครรับผิดชอบลง security patch และภายในกี่วัน ถ้าตอบไม่ได้ ให้พิจารณา `openid-client`
5. อายุ session และเวลา idle timeout
