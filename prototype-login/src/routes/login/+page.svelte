<script>let { form } = $props();</script>
<h1>เข้าสู่ระบบ (PROTOTYPE)</h1>
{#if form?.reason}<p>ไม่สำเร็จ: {form.reason}</p>{/if}
<form method="POST"><input name="email" placeholder="อีเมล" /><input name="password" type="password" placeholder="รหัสผ่าน" /><button>เข้าสู่ระบบ</button></form>
