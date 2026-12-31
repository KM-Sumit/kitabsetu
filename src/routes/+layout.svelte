<script lang="ts">
  import '../app.css';
  import { BookOpenCheck, Menu, X } from 'lucide-svelte';
  let { children } = $props();
  let menuOpen = $state(false);
  const closeMenu = () => { menuOpen = false; };
</script>

<svelte:head>
  <title>KitabSetu — Your library, connected</title>
  <meta name="description" content="Connected library memberships, seats, attendance and fee records for students and library teams." />
  <meta name="theme-color" content="#103c25" />
</svelte:head>

<header class="border-b border-emerald-950/10 bg-white/90">
  <div class="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 md:px-8">
    <a href="/" class="flex items-center gap-3 no-underline" onclick={closeMenu}>
      <span class="grid size-11 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><BookOpenCheck size={24} strokeWidth={2.2} /></span>
      <span><strong class="block text-lg tracking-tight text-forest-950">KitabSetu</strong><small class="block text-[10px] font-bold uppercase tracking-[.18em] text-slate-500">Library Management</small></span>
    </a>
    <nav class="hidden items-center gap-7 text-sm font-semibold text-slate-600 md:flex">
      <a class="hover:text-emerald-800" href="/#features">Features</a>
      <a class="hover:text-emerald-800" href="/libraries">Libraries</a>
      <a class="hover:text-emerald-800" href="/privacy">Privacy</a>
      <a class="rounded-xl bg-forest-900 px-5 py-3 text-white hover:bg-forest-800" href="/login">Sign in</a>
    </nav>
    <button type="button" class="grid size-10 place-items-center rounded-xl bg-emerald-50 text-forest-900 md:hidden" onclick={() => (menuOpen = !menuOpen)} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} aria-controls="mobile-menu">
      {#if menuOpen}<X size={22} />{:else}<Menu size={21} />{/if}
    </button>
  </div>
  {#if menuOpen}
    <nav id="mobile-menu" class="border-t border-emerald-950/10 bg-white px-5 py-4 md:hidden" aria-label="Mobile navigation">
      <div class="grid gap-1 text-sm font-semibold text-slate-700">
        <a class="rounded-xl px-3 py-3 hover:bg-emerald-50" href="/#features" onclick={closeMenu}>Features</a>
        <a class="rounded-xl px-3 py-3 hover:bg-emerald-50" href="/libraries" onclick={closeMenu}>Libraries</a>
        <a class="rounded-xl px-3 py-3 hover:bg-emerald-50" href="/privacy" onclick={closeMenu}>Privacy</a>
        <a class="rounded-xl px-3 py-3 hover:bg-emerald-50" href="/register" onclick={closeMenu}>Create student account</a>
        <a class="mt-2 rounded-xl bg-forest-900 px-4 py-3 text-center text-white hover:bg-forest-800" href="/login" onclick={closeMenu}>Sign in</a>
      </div>
    </nav>
  {/if}
</header>

{@render children()}

<footer class="border-t border-emerald-950/10 bg-white">
  <div class="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-8 text-sm text-slate-500 md:flex-row md:items-center md:justify-between md:px-8">
    <span>© {new Date().getFullYear()} KitabSetu</span>
    <div class="flex gap-5"><a href="/libraries">Libraries</a><a href="/register">Create account</a><a href="/privacy">Privacy policy</a><a href="/login">Sign in</a></div>
  </div>
</footer>
