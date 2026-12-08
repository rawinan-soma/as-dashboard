<script>let { data, form } = $props();</script>
<h1>ตั้งรหัสผ่านสำหรับ {data.email}</h1>
{#if form?.problem}<p>{form.problem}</p>{/if}
<form method="POST"><input name="password" type="password" minlength="12" /><button>ตั้งรหัสผ่าน</button></form>
