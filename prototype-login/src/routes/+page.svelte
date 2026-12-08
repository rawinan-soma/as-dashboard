<script>let { data, form } = $props();</script>
<h1>PROTOTYPE: เข้าระบบแล้วในชื่อ {data.user.email} ({data.user.role})</h1>
{#if form?.link}<p>ลิงก์ตั้งรหัสผ่าน: <code>{form.link}</code></p>{/if}
{#if form?.problem}<p>{form.problem}</p>{/if}
{#if data.user.role === 'admin'}
  <form method="POST" action="?/addUser"><input name="email" /><select name="role"><option>viewer</option><option>admin</option></select><button>เพิ่มผู้ใช้</button></form>
  <table>{#each data.users as u}<tr><td>{u.email}</td><td>{u.role}</td><td>{u.has_password ? 'ตั้งรหัสแล้ว' : '-'}</td>
    <td><form method="POST" action="?/issueLink"><input type="hidden" name="id" value={u.id} /><button>ออกลิงก์</button></form></td>
    <td><form method="POST" action="?/deleteUser"><input type="hidden" name="id" value={u.id} /><button>ลบ</button></form></td></tr>{/each}</table>
{/if}
