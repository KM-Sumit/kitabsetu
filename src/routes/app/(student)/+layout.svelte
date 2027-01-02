<script lang="ts">
  import BottomNav from '$lib/components/app/BottomNav.svelte';
  let { children } = $props();
</script>

{@render children()}
<BottomNav />
