<script lang="ts">
	import type { AccessContact } from '$lib/auth/contract';

	let { phone, email }: Pick<AccessContact, 'phone' | 'email'> = $props();
</script>

{#if phone || email}
	<p class="tabular mt-1 flex flex-wrap gap-x-4 gap-y-0.5">
		{#if phone}
			<a
				href="tel:{phone.replace(/[^\d+]/g, '')}"
				class="font-medium text-accent-strong underline-offset-3 hover:underline"
			>
				{phone}
			</a>
		{/if}
		{#if email}
			<a
				href="mailto:{email}"
				class="font-medium [overflow-wrap:anywhere] text-accent-strong underline-offset-3 hover:underline"
			>
				{email}
			</a>
		{/if}
	</p>
{/if}
