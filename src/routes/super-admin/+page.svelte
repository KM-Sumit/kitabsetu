<script lang="ts">
  import { KeyRound, ShieldCheck } from 'lucide-svelte';
  let { data, form } = $props();
  let resetPasswords = $state<Record<string, string>>({});
  let errors = $state<Record<string, string>>({});
  let busy = $state<string | null>(null);

  async function resetAdmin(id: string, name: string) {
    if (!confirm(`Reset ${name}'s password? Their current sessions will end and they must choose a new password at next sign-in.`)) return;
    busy = id;
    errors[id] = '';
    resetPasswords[id] = '';
    try {
      const response = await fetch(`/api/super-admin/library-admins/${encodeURIComponent(id)}/reset-password`, { method: 'POST' });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || result?.error || 'Could not reset password.');
      if (!result?.temporaryPassword) throw new Error('Could not reset password.');
      resetPasswords[id] = result.temporaryPassword;
    } catch (cause) {
      errors[id] = cause instanceof Error ? cause.message : 'Could not reset password.';
    } finally {
      busy = null;
    }
  }
</script>

<svelte:head><title>Platform console · KitabSetu</title></svelte:head>
<main class="mx-auto max-w-5xl px-5 py-12 md:px-8">
  <p class="text-sm font-bold text-emerald-700">Platform console</p>
  <h1 class="mt-2 text-4xl font-black text-forest-950">Welcome, {data.user.name}</h1>
  <p class="mt-3 text-slate-600">Library account access is managed here. Existing passwords stay private; a reset creates a one-time temporary password.</p>
  {#if !data.serviceAvailable}
    <p role="alert" class="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">The platform console is temporarily unavailable because the database cannot be reached. Please try again shortly.</p>
  {:else}
  <section class="mt-8 rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div><p class="text-xs font-black uppercase tracking-[.16em] text-emerald-700">Homepage controls</p><h2 class="mt-1 text-xl font-extrabold text-forest-950">Slide requests</h2><p class="mt-1 text-sm text-slate-500">Libraries can request a promotion. Only you can approve, publish or remove it from the homepage.</p></div>
      <span class="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">{data.slideRequests.filter((slide) => slide.status === 'pending').length} awaiting review</span>
    </div>
    {#if form?.slideReviewError}<p role="alert" class="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{form.slideReviewError}</p>{/if}
    {#if form?.slideReviewSuccess}<p role="status" class="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{form.slideReviewSuccess}</p>{/if}
    <div class="mt-5 grid gap-4">
      {#if !data.slideRequestsAvailable}
        <p role="status" class="rounded-2xl bg-amber-50 p-5 text-sm text-amber-900">Apply the homepage slide migration to enable request reviews. Existing library and student data is not changed by this migration.</p>
      {:else}{#each data.slideRequests as slide}
        <article class="rounded-2xl border border-slate-200 p-4 sm:p-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div><p class="text-xs font-bold uppercase tracking-wide text-slate-500">{slide.libraryName}</p><h3 class="mt-1 text-lg font-extrabold text-forest-950">{slide.title}</h3></div>
            <span class="rounded-full px-3 py-1 text-xs font-bold {slide.isPublished ? 'bg-emerald-100 text-emerald-800' : slide.status === 'rejected' ? 'bg-red-100 text-red-800' : slide.status === 'approved' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-900'}">{slide.isPublished ? 'Published' : slide.status}</span>
          </div>
          <p class="mt-3 max-w-3xl text-sm leading-6 text-slate-600">{slide.body}</p>
          <div class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500"><span>Button: {slide.ctaLabel}</span><span>Link: {slide.ctaUrl}</span>{#if slide.imageUrl}<span>Image attached</span>{/if}</div>
          {#if slide.reviewNote}<p class="mt-2 text-sm text-slate-500">Review note: {slide.reviewNote}</p>{/if}
          <div class="mt-4 flex flex-wrap gap-2">
            {#if slide.status === 'pending'}
              <form method="POST" action="?/approveSlide"><input type="hidden" name="slideId" value={slide.id} /><button class="rounded-xl bg-forest-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-forest-800">Approve request</button></form>
              <form method="POST" action="?/rejectSlide" class="flex flex-wrap gap-2"><input type="hidden" name="slideId" value={slide.id} /><input name="reviewNote" maxlength="240" placeholder="Optional reason" aria-label="Reason for rejecting request" class="min-w-48 rounded-xl border border-slate-300 px-3 py-2 text-sm" /><button class="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-800 hover:bg-red-50">Reject</button></form>
            {:else if slide.status === 'approved' && slide.isPublished}
              <form method="POST" action="?/unpublishSlide"><input type="hidden" name="slideId" value={slide.id} /><button class="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">Remove from homepage</button></form>
            {:else if slide.status === 'approved'}
              <form method="POST" action="?/publishSlide"><input type="hidden" name="slideId" value={slide.id} /><button class="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">Publish on homepage</button></form>
            {/if}
          </div>
        </article>
      {:else}<p class="rounded-2xl bg-slate-50 p-5 text-sm text-slate-600">No slide requests yet. New requests will appear here for your review.</p>{/each}{/if}
    </div>
  </section>
  <section class="mt-8 rounded-3xl border border-emerald-950/10 bg-white p-6">
    <div class="flex items-center gap-3"><ShieldCheck class="text-emerald-700" size={22} /><h2 class="font-extrabold text-forest-950">Library accounts</h2></div>
    <div class="mt-5 grid gap-3">
      {#each data.admins as account}
        <article class="rounded-2xl border border-slate-200 p-4">
          <div class="flex flex-wrap items-start justify-between gap-4"><div><h3 class="font-bold text-forest-950">{account.name}</h3><p class="text-sm text-slate-600">{account.libraryName || 'Library not linked'} · {account.mobile || 'Mobile number not set'} · {account.active ? 'Active' : 'Inactive'}</p></div><button type="button" onclick={() => resetAdmin(account.id, account.name)} disabled={busy === account.id} class="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold disabled:opacity-60"><KeyRound size={16} />{busy === account.id ? 'Resetting…' : 'Reset password'}</button></div>
          {#if resetPasswords[account.id]}<p role="status" class="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950"><b>Temporary password (shown once):</b> <code class="select-all">{resetPasswords[account.id]}</code><br />Share it securely with the library team. Their old sessions are invalidated, and they must change it after signing in.</p>{/if}
          {#if errors[account.id]}<p role="alert" class="mt-3 text-sm text-red-700">{errors[account.id]}</p>{/if}
        </article>
      {:else}<p class="text-sm text-slate-500">No library accounts found.</p>{/each}
    </div>
  </section>
  {/if}
</main>
