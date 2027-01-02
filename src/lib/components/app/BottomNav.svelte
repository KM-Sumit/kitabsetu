<script lang="ts">
  import { page } from '$app/state';
  import { FolderOpen, Home, ScanLine, UserRound, Wallet } from 'lucide-svelte';
  const items = [
    { href: '/app/home', label: 'Home', icon: Home },
    { href: '/app/documents', label: 'Documents', icon: FolderOpen },
    { href: '/app/attendance', label: 'Scan', icon: ScanLine, scan: true },
    { href: '/app/fee', label: 'Fee', icon: Wallet },
    { href: '/app/profile', label: 'Profile', icon: UserRound },
  ];
  const current = $derived(page.url.pathname);
  const isActive = (href: string) => current === href || current.startsWith(`${href}/`);
</script>

<nav class="ks-bottom-nav" aria-label="Student app navigation">
  {#each items as item}
    <a class="ks-nav-item" class:active={isActive(item.href)} class:ks-nav-scan={item.scan} href={item.href} aria-current={isActive(item.href) ? 'page' : undefined}>
      <span class="ks-nav-icon"><item.icon size={item.scan ? 24 : 21} strokeWidth={isActive(item.href) ? 2.4 : 1.9} /></span>
      <span>{item.label}</span>
    </a>
  {/each}
</nav>
