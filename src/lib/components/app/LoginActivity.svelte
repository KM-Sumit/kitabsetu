<script lang="ts">
  import { onMount } from 'svelte';
  import { Download, History, RefreshCw } from 'lucide-svelte';

  type LoginRecord = {
    id: string; userName: string; role: string; loginIdentifier: string | null; loggedAt: string;
    ipAddress: string | null; userAgent: string | null; libraryName: string | null;
  };
  let from = $state('');
  let to = $state('');
  let records = $state<LoginRecord[]>([]);
  let loading = $state(true);
  let error = $state('');
  let loaded = $state(false);

  function localDate(date: Date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  async function refresh() {
    loading = true;
    error = '';
    try {
      const response = await fetch(`/api/login-activity?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not load login history.');
      records = Array.isArray(data.records) ? data.records : [];
      loaded = true;
      if (data.truncated) error = 'Showing the latest 5,000 matching sign-ins. Narrow the date range to export fewer rows.';
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not load login history.';
    } finally { loading = false; }
  }

  function displayTime(value: string) {
    return new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
  }

  function displayRole(role: string) {
    return role === 'super_admin' ? 'Super admin' : role === 'library_admin' ? 'Library admin' : 'Student';
  }

  const downloadUrl = $derived(`/api/login-activity?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&format=csv`);

  onMount(() => {
    const now = new Date();
    const start = new Date(now);
    start.setDate(now.getDate() - 29);
    from = localDate(start);
    to = localDate(now);
    void refresh();
  });
</script>

<section class="mt-8 overflow-hidden rounded-3xl border border-emerald-950/10 bg-white shadow-sm">
  <header class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-7">
    <div><p class="text-xs font-black uppercase tracking-[.16em] text-emerald-700">Account security</p><h2 class="mt-1 flex items-center gap-2 text-xl font-black text-forest-950"><History size={21} class="text-emerald-700" />Login activity</h2><p class="mt-1 text-sm text-slate-500">Successful sign-ins, shown in India time. IP and browser details are included.</p></div>
    <div class="flex flex-wrap items-end gap-2">
      <label class="grid gap-1 text-xs font-bold text-slate-600">From<input type="date" bind:value={from} class="rounded-lg border border-slate-300 px-2.5 py-2 text-sm" /></label>
      <label class="grid gap-1 text-xs font-bold text-slate-600">To<input type="date" bind:value={to} class="rounded-lg border border-slate-300 px-2.5 py-2 text-sm" /></label>
      <button type="button" onclick={() => void refresh()} disabled={loading} class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"><RefreshCw size={15} />Filter</button>
      <a href={downloadUrl} class="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-3 py-2 text-sm font-bold text-white hover:bg-emerald-900"><Download size={15} />CSV</a>
    </div>
  </header>
  <div class="p-5 sm:px-7">
    {#if error}<p role="alert" class="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>{/if}
    {#if loading && !loaded}
      <p class="py-5 text-sm text-slate-500">Loading sign-ins…</p>
    {:else if records.length}
      <p class="mb-3 text-xs font-semibold text-slate-500">{records.length} sign-ins · {from} to {to}</p>
      <div class="overflow-x-auto rounded-xl border border-slate-200">
        <table class="w-full min-w-[720px] text-left text-sm">
          <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th class="px-3 py-2.5">When</th><th class="px-3 py-2.5">Account</th><th class="px-3 py-2.5">Library</th><th class="px-3 py-2.5">IP</th><th class="px-3 py-2.5">Browser / device</th></tr></thead>
          <tbody class="divide-y divide-slate-100">
            {#each records as record (record.id)}
              <tr class="align-top"><td class="whitespace-nowrap px-3 py-3 font-semibold text-slate-700">{displayTime(record.loggedAt)}</td><td class="px-3 py-3"><p class="font-bold text-forest-950">{record.userName}</p><p class="text-xs text-slate-500">{displayRole(record.role)} · {record.loginIdentifier || '—'}</p></td><td class="px-3 py-3 text-slate-600">{record.libraryName || 'Platform'}</td><td class="px-3 py-3 font-mono text-xs text-slate-600">{record.ipAddress || '—'}</td><td class="max-w-64 px-3 py-3 text-xs leading-5 text-slate-600" title={record.userAgent || ''}>{record.userAgent || '—'}</td></tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else if !loading}
      <p class="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">{loaded ? 'No successful sign-ins in this date range. Sign-ins are recorded from the time this feature is deployed.' : 'No login history available.'}</p>
    {/if}
  </div>
</section>
