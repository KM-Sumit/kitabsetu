<script lang="ts">
  import { page } from '$app/state';
  import BottomNav from '$lib/components/app/BottomNav.svelte';
  let { children } = $props();
  const showNav = $derived(page.url.pathname === '/app/home');
</script>

{@render children()}
{#if showNav}
  <BottomNav />
{/if}
