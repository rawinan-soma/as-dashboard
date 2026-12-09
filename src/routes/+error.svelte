<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
</script>

<div class="grid h-full place-items-center bg-panel p-6">
	<div class="w-full max-w-md rounded-[10px] border border-line bg-surface px-6 py-5">
		<p class="tabular text-sm text-ink-subtle">{page.status}</p>
		<h1 class="mt-1 text-lg font-semibold">{page.error?.message ?? 'เกิดข้อผิดพลาด'}</h1>
		<a
			href={resolve('/')}
			class="mt-4 inline-flex rounded-md bg-accent px-3.5 py-2 text-sm font-medium text-white transition-colors duration-(--duration-state) hover:bg-accent-strong"
		>
			กลับไปที่แผนที่
		</a>
	</div>
</div>
