<script lang="ts">
	let { children } = $props();
</script>

<main class="grid min-h-full place-items-center bg-panel px-4 py-12">
	{@render children()}
</main>
