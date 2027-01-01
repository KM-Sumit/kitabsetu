<script lang="ts">
  let { children } = $props();
</script>

<svelte:head>
  <meta name="theme-color" content="#064225" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="format-detection" content="telephone=no" />
</svelte:head>

<div class="ks-app">
  {@render children()}
</div>
