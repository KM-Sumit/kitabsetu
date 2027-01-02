<script lang="ts">
  import {
    BellRing, Building2, CalendarDays, CheckCircle2, CircleAlert, CreditCard, GraduationCap,
    Image, IndianRupee, KeyRound, LayoutDashboard, LibraryBig, MapPin, Megaphone, Plus,
    RefreshCw, Search, ShieldCheck, Trash2, UserRound, UsersRound, Wallet,
  } from 'lucide-svelte';
  import { feeMonthLabel, formatCurrency, formatDate } from '$lib/format';
  import LoginActivity from '$lib/components/app/LoginActivity.svelte';

  let { data, form } = $props();

  let activeTab = $derived(form?.tab ?? data.tab);

  let resetPasswords = $state<Record<string, string>>({});
  let resetErrors = $state<Record<string, string>>({});
  let resetBusy = $state<string | null>(null);

  const subscriptionDefaultLibrary = $derived(
    data.libraries.find((library) => library.id === (data.selectedSubscriptionLibrary || data.libraries[0]?.id)) ?? null,
  );
  const expiringLibraries = $derived(
    data.libraries.filter((library) => library.expiryDate && library.expiryDate <= data.soonDate),
  );
  const actionLibraries = $derived(
    data.libraries.filter((library) => library.status === 'pending' || library.status === 'suspended' || library.status === 'rejected'),
  );
  const pendingSlideCount = $derived(data.slideRequests.filter((slide) => slide.status === 'pending').length);

  function statusBadge(status: string) {
    if (status === 'approved' || status === 'active' || status === 'paid') return 'bg-emerald-100 text-emerald-800';
    if (status === 'pending') return 'bg-amber-100 text-amber-900';
    if (status === 'expired' || status === 'rejected' || status === 'deleted') return 'bg-red-100 text-red-800';
    if (status === 'suspended') return 'bg-slate-200 text-slate-800';
    return 'bg-slate-100 text-slate-700';
  }

  function seatShiftLabel(shift: string) {
    if (shift === 'first_half') return 'First half';
    if (shift === 'second_half') return 'Second half';
    return 'Full day';
  }

  async function resetAdminPassword(id: string, name: string) {
    if (!confirm(`Reset ${name}'s password? Their current sessions will end and they must choose a new password at next sign-in.`)) return;
    resetBusy = id;
    resetErrors[id] = '';
    resetPasswords[id] = '';
    try {
      const response = await fetch(`/api/super-admin/library-admins/${encodeURIComponent(id)}/reset-password`, { method: 'POST' });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || result?.error || 'Could not reset password.');
      if (!result?.temporaryPassword) throw new Error('Could not reset password.');
      resetPasswords[id] = result.temporaryPassword;
    } catch (cause) {
      resetErrors[id] = cause instanceof Error ? cause.message : 'Could not reset password.';
    } finally {
      resetBusy = null;
    }
  }
</script>

<svelte:head><title>Platform console · KitabSetu</title></svelte:head>
<main class="mx-auto max-w-7xl px-5 py-10 md:px-8">
  <header class="flex flex-wrap items-end justify-between gap-4">
    <div>
      <p class="text-sm font-bold text-emerald-700">Platform console</p>
      <h1 class="mt-2 text-4xl font-black text-forest-950">Welcome, {data.user.name}</h1>
      <p class="mt-3 max-w-3xl text-slate-600">Create libraries, manage library contact accounts, record subscriptions, review homepage slides and monitor platform records from one place.</p>
    </div>
    <div class="flex flex-wrap gap-2">
      <a href="?tab=libraries#create-library" class="inline-flex items-center gap-2 rounded-xl bg-forest-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-forest-800"><Plus size={16} /> New library</a>
      <a href="?tab=students" class="inline-flex items-center gap-2 rounded-xl border border-emerald-950/15 px-4 py-2.5 text-sm font-bold text-forest-900 hover:bg-emerald-50"><UsersRound size={16} /> Students</a>
    </div>
  </header>

  <nav class="mt-8 flex gap-2 overflow-x-auto border-b border-emerald-950/10 pb-2" aria-label="Platform console sections">
    <a href="?tab=overview" aria-current={activeTab === 'overview' ? 'page' : undefined} class="inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold {activeTab === 'overview' ? 'bg-forest-900 text-white' : 'text-slate-600 hover:bg-emerald-50'}"><LayoutDashboard size={17} /> Overview</a>
    <a href="?tab=libraries" aria-current={activeTab === 'libraries' ? 'page' : undefined} class="inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold {activeTab === 'libraries' ? 'bg-forest-900 text-white' : 'text-slate-600 hover:bg-emerald-50'}"><LibraryBig size={17} /> Libraries</a>
    <a href="?tab=accounts" aria-current={activeTab === 'accounts' ? 'page' : undefined} class="inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold {activeTab === 'accounts' ? 'bg-forest-900 text-white' : 'text-slate-600 hover:bg-emerald-50'}"><ShieldCheck size={17} /> Contacts</a>
    <a href="?tab=students" aria-current={activeTab === 'students' ? 'page' : undefined} class="inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold {activeTab === 'students' ? 'bg-forest-900 text-white' : 'text-slate-600 hover:bg-emerald-50'}"><GraduationCap size={17} /> Students</a>
    <a href="?tab=subscriptions" aria-current={activeTab === 'subscriptions' ? 'page' : undefined} class="inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold {activeTab === 'subscriptions' ? 'bg-forest-900 text-white' : 'text-slate-600 hover:bg-emerald-50'}"><CreditCard size={17} /> Subscriptions</a>
    <a href="?tab=slides" aria-current={activeTab === 'slides' ? 'page' : undefined} class="inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold {activeTab === 'slides' ? 'bg-forest-900 text-white' : 'text-slate-600 hover:bg-emerald-50'}"><Megaphone size={17} /> Slides</a>
    <a href="?tab=profile" aria-current={activeTab === 'profile' ? 'page' : undefined} class="inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold {activeTab === 'profile' ? 'bg-forest-900 text-white' : 'text-slate-600 hover:bg-emerald-50'}"><UserRound size={17} /> Profile</a>
  </nav>

  {#if !data.serviceAvailable}
    <p role="alert" class="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">The platform console is temporarily unavailable because the database cannot be reached. Please try again shortly.</p>
  {:else}
    {#if form?.error}<p role="alert" class="mt-6 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{form.error}</p>{/if}
    {#if form?.success}<p role="status" class="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{form.success}</p>{/if}
    {#if form?.createdContact}
      <section class="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
        <p class="font-extrabold">New library contact sign-in</p>
        <dl class="mt-3 grid gap-2 sm:grid-cols-[auto_1fr] sm:gap-x-4">
          <dt class="font-bold">Contact</dt><dd>{form.createdContact.name}</dd>
          <dt class="font-bold">Sign-in ID</dt><dd><code class="select-all break-all">{form.createdContact.identifier}</code></dd>
          <dt class="font-bold">Temporary password</dt><dd><code class="select-all break-all rounded-lg bg-white/70 px-2 py-1 font-mono">{form.createdContact.password}</code></dd>
        </dl>
        <p class="mt-3 text-xs leading-5">Share these details securely with the library contact. The temporary password stays visible to the platform team in the Contacts tab until the contact chooses a new password.</p>
      </section>
    {/if}

    {#if activeTab === 'overview'}
      <section class="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <article class="rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm">
          <div class="flex items-center gap-2 text-emerald-700"><Building2 size={19} /><p class="text-xs font-black uppercase tracking-[.14em]">Libraries</p></div>
          <p class="mt-3 text-3xl font-black text-forest-950">{data.stats.totalLibraries}</p>
          <p class="mt-1 text-sm text-slate-500">{data.stats.approvedLibraries} approved · {data.stats.pendingLibraries} pending · {data.stats.suspendedLibraries} suspended</p>
        </article>
        <article class="rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm">
          <div class="flex items-center gap-2 text-emerald-700"><ShieldCheck size={19} /><p class="text-xs font-black uppercase tracking-[.14em]">Library contacts</p></div>
          <p class="mt-3 text-3xl font-black text-forest-950">{data.stats.libraryAccounts}</p>
          <p class="mt-1 text-sm text-slate-500">{data.stats.activeLibraryAccounts} active sign-in accounts</p>
        </article>
        <article class="rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm">
          <div class="flex items-center gap-2 text-emerald-700"><GraduationCap size={19} /><p class="text-xs font-black uppercase tracking-[.14em]">Students</p></div>
          <p class="mt-3 text-3xl font-black text-forest-950">{data.stats.totalStudents}</p>
          <p class="mt-1 text-sm text-slate-500">{data.stats.activeStudents} active · {data.stats.pendingStudents} waiting for approval</p>
        </article>
        <article class="rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm">
          <div class="flex items-center gap-2 text-emerald-700"><Wallet size={19} /><p class="text-xs font-black uppercase tracking-[.14em]">Fees · {feeMonthLabel(data.feeMonth)}</p></div>
          <p class="mt-3 text-3xl font-black text-forest-950">{formatCurrency(data.stats.feeRevenueThisMonth)}</p>
          <p class="mt-1 text-sm text-slate-500">Member fee payments recorded this month</p>
        </article>
        <article class="rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm">
          <div class="flex items-center gap-2 text-emerald-700"><CreditCard size={19} /><p class="text-xs font-black uppercase tracking-[.14em]">Subscriptions</p></div>
          <p class="mt-3 text-3xl font-black text-forest-950">{data.stats.activeSubscriptions}</p>
          <p class="mt-1 text-sm text-slate-500">{data.stats.expiringSoon} expiring in 7 days · {data.stats.expiredSubscriptions} expired</p>
        </article>
        <article class="rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm">
          <div class="flex items-center gap-2 text-emerald-700"><IndianRupee size={19} /><p class="text-xs font-black uppercase tracking-[.14em]">Subscription revenue</p></div>
          <p class="mt-3 text-3xl font-black text-forest-950">{formatCurrency(data.stats.paidSubscriptionRevenue)}</p>
          <p class="mt-1 text-sm text-slate-500">Total paid subscription records</p>
        </article>
      </section>

      <LoginActivity />

      <div class="mt-6 grid gap-6 lg:grid-cols-2">
        <section class="rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm">
          <div class="flex items-center gap-2"><CircleAlert class="text-amber-600" size={20} /><h2 class="text-lg font-extrabold text-forest-950">Needs attention</h2></div>
          <div class="mt-4 grid gap-3">
            <div class="rounded-2xl bg-slate-50 p-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div><p class="font-bold text-forest-950">Library approvals and access</p><p class="text-sm text-slate-500">{data.stats.pendingLibraries} pending · {data.stats.suspendedLibraries} suspended</p></div>
                <a href="?tab=libraries" class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">Open libraries</a>
              </div>
              {#if actionLibraries.length}
                <ul class="mt-3 grid gap-1 text-sm text-slate-600">
                  {#each actionLibraries.slice(0, 5) as library}<li class="flex flex-wrap items-center justify-between gap-2"><span>{library.name} · <span class="font-semibold capitalize">{library.status}</span></span><a class="font-bold text-emerald-800 hover:underline" href={`?tab=subscriptions&libraryId=${encodeURIComponent(library.id)}#record-subscription`}>Record subscription</a></li>{/each}
                </ul>
              {/if}
            </div>
            <div class="rounded-2xl bg-slate-50 p-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div><p class="font-bold text-forest-950">Homepage slide requests</p><p class="text-sm text-slate-500">{pendingSlideCount} awaiting review</p></div>
                <a href="?tab=slides" class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">Open slides</a>
              </div>
            </div>
            <div class="rounded-2xl bg-slate-50 p-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div><p class="font-bold text-forest-950">Subscription expiry watch</p><p class="text-sm text-slate-500">{expiringLibraries.length} expired or ending within 7 days</p></div>
                <a href="?tab=subscriptions" class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">Open subscriptions</a>
              </div>
              {#if expiringLibraries.length}
                <ul class="mt-3 grid gap-1 text-sm text-slate-600">
                  {#each expiringLibraries.slice(0, 6) as library}
                    <li class="flex flex-wrap items-center justify-between gap-2">
                      <span>{library.name} · ends {formatDate(library.expiryDate)}</span>
                      <span class="rounded-full px-2 py-0.5 text-xs font-bold {statusBadge(library.subscriptionStatus)}">{library.subscriptionStatus}</span>
                    </li>
                  {/each}
                </ul>
              {/if}
            </div>
          </div>
        </section>

        <section class="rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-2"><BellRing class="text-emerald-700" size={20} /><h2 class="text-lg font-extrabold text-forest-950">Platform alerts</h2></div>
            {#if data.alertsAvailable}<span class="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">{data.stats.unreadAlerts} unread</span>{/if}
          </div>
          {#if !data.alertsAvailable}
            <p class="mt-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">Alerts are temporarily unavailable.</p>
          {:else if data.alerts.length}
            <div class="mt-4 grid gap-3">
              {#each data.alerts as alert}
                <article class="rounded-2xl border border-slate-200 p-4 {alert.readAt ? 'bg-white' : 'bg-emerald-50/40'}">
                  <div class="flex flex-wrap items-start justify-between gap-2">
                    <h3 class="font-bold text-forest-950">{alert.title}</h3>
                    <span class="text-xs text-slate-500">{formatDate(alert.createdAt)}</span>
                  </div>
                  <p class="mt-1 text-sm leading-6 text-slate-600">{alert.body}</p>
                  {#if !alert.readAt}
                    <form method="POST" action="?tab=overview&/markAlertRead" class="mt-3">
                      <input type="hidden" name="alertId" value={alert.id} />
                      <button class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">Mark as read</button>
                    </form>
                  {/if}
                </article>
              {/each}
            </div>
          {:else}
            <p class="mt-4 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">No platform alerts yet. Subscription and payment notifications will appear here.</p>
          {/if}
        </section>
      </div>

    {:else if activeTab === 'libraries'}
      <section class="mt-6 rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm" id="create-library">
        <details open={data.libraries.length === 0}>
          <summary class="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <span class="grid size-10 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><Plus size={20} /></span>
              <div><h2 class="text-lg font-extrabold text-forest-950">Create library and contact account</h2><p class="text-sm text-slate-500">Set up a library, its sign-in contact and an initial subscription in one step.</p></div>
            </div>
            <span class="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">Open form</span>
          </summary>
          <form method="POST" action="?tab=libraries&/createLibrary" class="mt-6 grid gap-6 border-t border-slate-100 pt-6">
            <div>
              <h3 class="text-sm font-black uppercase tracking-[.12em] text-emerald-700">Library details</h3>
              <div class="mt-3 grid gap-4 md:grid-cols-3">
                <label class="grid gap-1.5 text-sm font-bold">Library name<input name="libraryName" maxlength="120" minlength="2" required placeholder="Sharma Study Library" class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
                <label class="grid gap-1.5 text-sm font-bold">City / location<input name="place" maxlength="160" minlength="2" required placeholder="Bhopal, Madhya Pradesh" class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
                <label class="grid gap-1.5 text-sm font-bold">Seat capacity<input name="seatCount" type="number" min="1" max="5000" value="20" required class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
              </div>
            </div>

            <div>
              <h3 class="text-sm font-black uppercase tracking-[.12em] text-emerald-700">Library contact sign-in</h3>
              <p class="mt-1 text-xs text-slate-500">Add at least one of email, mobile number or username. The contact must replace this temporary password at first sign-in.</p>
              <div class="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <label class="grid gap-1.5 text-sm font-bold">Contact name<input name="adminName" maxlength="100" minlength="2" required placeholder="Library owner or manager" class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
                <label class="grid gap-1.5 text-sm font-bold">Email <span class="font-normal text-slate-500">Optional</span><input name="adminEmail" type="email" maxlength="254" placeholder="owner@example.com" class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
                <label class="grid gap-1.5 text-sm font-bold">Mobile <span class="font-normal text-slate-500">Optional</span><input name="adminMobile" type="tel" maxlength="20" placeholder="9876543210" class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
                <label class="grid gap-1.5 text-sm font-bold">Username <span class="font-normal text-slate-500">Optional</span><input name="adminUsername" maxlength="64" minlength="3" placeholder="library-owner" class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
              </div>
              <div class="mt-4 grid gap-4 md:grid-cols-2">
                <label class="grid gap-1.5 text-sm font-bold">Temporary password<input name="adminPassword" type="text" minlength="8" maxlength="128" autocomplete="off" spellcheck="false" required placeholder="At least 8 characters" class="rounded-xl border border-slate-300 px-4 py-3 font-mono font-normal" /></label>
                <p class="self-end rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">Share this password with the library contact securely. They will choose their own password as soon as they sign in.</p>
              </div>
            </div>

            <div>
              <h3 class="text-sm font-black uppercase tracking-[.12em] text-emerald-700">Initial subscription</h3>
              <div class="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <label class="grid gap-1.5 text-sm font-bold">Plan name<input name="subscriptionPlan" maxlength="80" required value="Basic" class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
                <label class="grid gap-1.5 text-sm font-bold">Amount (₹)<input name="subscriptionAmount" type="number" min="0" step="0.01" required value={data.defaultSubscriptionAmount} class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
                <label class="grid gap-1.5 text-sm font-bold">Term (months)<input name="subscriptionMonths" type="number" min="1" max="36" value="1" required class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
                <label class="grid gap-1.5 text-sm font-bold">Payment status<select name="paymentStatus" class="rounded-xl border border-slate-300 bg-white px-3 py-3 font-normal"><option value="paid" selected>Paid — activate now</option><option value="pending">Pending — keep library pending</option></select></label>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-3">
              <button class="rounded-xl bg-forest-900 px-5 py-3 font-bold text-white hover:bg-forest-800">Create library</button>
              <span class="text-xs text-slate-500">A paid subscription activates the library immediately and lists it publicly once it is approved.</span>
            </div>
          </form>
        </details>
      </section>

      <section class="mt-8">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div><p class="text-xs font-black uppercase tracking-[.16em] text-emerald-700">Library portfolio</p><h2 class="mt-1 text-2xl font-extrabold text-forest-950">All libraries</h2></div>
          <span class="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">{data.libraries.length} total</span>
        </div>
        <div class="mt-5 grid gap-4">
          {#each data.libraries as library}
            <article class="rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm">
              <div class="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div class="flex flex-wrap items-center gap-2">
                    <h3 class="text-xl font-extrabold text-forest-950">{library.name}</h3>
                    <span class="rounded-full px-2.5 py-1 text-xs font-bold capitalize {statusBadge(library.status)}">{library.status}</span>
                    <span class="rounded-full px-2.5 py-1 text-xs font-bold capitalize {statusBadge(library.subscriptionStatus)}">{library.subscriptionStatus}</span>
                  </div>
                  <p class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600"><span class="inline-flex items-center gap-1"><MapPin size={14} /> {library.place}</span><span>Code: {library.publicCode || '—'}</span></p>
                </div>
                <div class="flex flex-wrap gap-2">
                  {#if library.status === 'pending'}
                    <form method="POST" action="?tab=libraries&/setLibraryStatus"><input type="hidden" name="libraryId" value={library.id} /><input type="hidden" name="status" value="approved" /><button class="rounded-xl bg-forest-900 px-4 py-2 text-sm font-bold text-white hover:bg-forest-800">Approve</button></form>
                    <form method="POST" action="?tab=libraries&/setLibraryStatus" onsubmit={(event) => { if (!confirm(`Reject ${library.name}?`)) event.preventDefault(); }}><input type="hidden" name="libraryId" value={library.id} /><input type="hidden" name="status" value="rejected" /><button class="rounded-xl border border-red-200 px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50">Reject</button></form>
                  {:else if library.status === 'approved'}
                    <form method="POST" action="?tab=libraries&/setLibraryStatus" onsubmit={(event) => { if (!confirm(`Suspend ${library.name}? Its contact account will be disabled.`)) event.preventDefault(); }}><input type="hidden" name="libraryId" value={library.id} /><input type="hidden" name="status" value="suspended" /><button class="rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">Suspend</button></form>
                  {:else if library.status === 'deleted'}
                    <span class="rounded-xl bg-red-50 px-4 py-2 text-sm font-bold text-red-800">Deleted · records retained</span>
                  {:else}
                    <form method="POST" action="?tab=libraries&/setLibraryStatus"><input type="hidden" name="libraryId" value={library.id} /><input type="hidden" name="status" value="approved" /><button class="rounded-xl bg-forest-900 px-4 py-2 text-sm font-bold text-white hover:bg-forest-800">Restore access</button></form>
                  {/if}
                  <a href={`?tab=subscriptions&libraryId=${encodeURIComponent(library.id)}#record-subscription`} class="rounded-xl border border-emerald-950/15 px-4 py-2 text-sm font-bold text-forest-900 hover:bg-emerald-50">Record subscription</a>
                  {#if library.status !== 'deleted'}<form method="POST" action="?tab=libraries&/deleteLibrary" onsubmit={(event) => { if (!confirm(`Delete ${library.name} and deactivate its admin and student accounts? Existing fee, student and subscription records will be kept.`)) event.preventDefault(); }}><input type="hidden" name="libraryId" value={library.id} /><button class="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50"><Trash2 size={15} /> Delete library</button></form>{/if}
                </div>
              </div>

              <div class="mt-4 grid gap-4 rounded-2xl bg-slate-50 p-4 md:grid-cols-2 xl:grid-cols-4">
                <div>
                  <p class="text-xs font-bold uppercase tracking-wide text-slate-500">Library contact</p>
                  <p class="mt-1 font-bold text-forest-950">{library.adminName} <span class="text-xs font-semibold {library.adminActive ? 'text-emerald-700' : 'text-red-700'}">({library.adminActive ? 'active' : 'inactive'})</span></p>
                  <p class="mt-1 break-words text-xs text-slate-500">{[library.adminEmail, library.adminMobile, library.adminUsername].filter(Boolean).join(' · ') || 'No sign-in identifier'}</p>
                  <div class="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-950">
                    {#if resetPasswords[library.adminId]}
                      <p><b>Temporary password:</b> <code class="select-all break-all">{resetPasswords[library.adminId]}</code></p>
                    {:else if library.adminTemporaryPassword}
                      <p><b>Temporary password:</b> <code class="select-all break-all">{library.adminTemporaryPassword}</code></p>
                    {:else}
                      <p>The admin changed their password; it can’t be viewed. Reset to issue a new temporary password.</p>
                    {/if}
                    <button type="button" onclick={() => resetAdminPassword(library.adminId, library.adminName)} disabled={resetBusy === library.adminId} class="mt-2 inline-flex items-center gap-1 font-bold underline disabled:opacity-60">{resetBusy === library.adminId ? 'Resetting…' : 'Reset & show temporary password'}</button>
                    {#if resetErrors[library.adminId]}<p role="alert" class="mt-1 text-red-700">{resetErrors[library.adminId]}</p>{/if}
                  </div>
                </div>
                <div>
                  <p class="text-xs font-bold uppercase tracking-wide text-slate-500">Membership</p>
                  <p class="mt-1 text-sm text-slate-700">{library.activeMembers} active · {library.pendingStudents} pending</p>
                  <p class="text-xs text-slate-500">{library.occupiedSeats} occupied of {library.seatCount} seats · {library.floorCount} floor{library.floorCount === 1 ? '' : 's'}</p>
                </div>
                <div>
                  <p class="text-xs font-bold uppercase tracking-wide text-slate-500">Fees · {feeMonthLabel(data.feeMonth)}</p>
                  <p class="mt-1 font-bold text-forest-950">{formatCurrency(library.revenueThisMonth)}</p>
                  <p class="text-xs text-slate-500">Latest subscription: {library.subscription ? `${library.subscription.plan} · ${formatCurrency(library.subscription.amount)} · ${library.subscription.paymentStatus}` : 'none recorded'}</p>
                </div>
                <div>
                  <p class="text-xs font-bold uppercase tracking-wide text-slate-500">Subscription expiry</p>
                  <p class="mt-1 font-bold text-forest-950">{library.expiryDate ? formatDate(library.expiryDate) : 'Not set'}</p>
                  {#if library.subscription}<p class="text-xs text-slate-500">{formatDate(library.subscription.startsOn)} → {formatDate(library.subscription.endsOn)}</p>{/if}
                </div>
              </div>

              <div class="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-slate-100 pt-4">
                {#if library.floorCount <= 1}
                  <form method="POST" action="?tab=libraries&/updateLibrarySeats" class="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="libraryId" value={library.id} />
                    <label class="grid gap-1 text-xs font-bold">Seat capacity<input name="seatCount" type="number" min="1" max="5000" value={library.seatCount} required class="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" /></label>
                    <button class="rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">Update seats</button>
                  </form>
                {:else}
                  <p class="text-xs text-slate-500">Seat capacity is managed by the library team in its floor layout.</p>
                {/if}
                <p class="text-xs text-slate-500">Created {formatDate(library.submittedAt)}{library.reviewedAt ? ` · Reviewed ${formatDate(library.reviewedAt)}` : ''}</p>
              </div>
            </article>
          {:else}
            <div class="rounded-3xl border border-dashed border-emerald-950/20 bg-white p-10 text-center">
              <Building2 class="mx-auto text-emerald-700" size={30} />
              <h3 class="mt-3 text-lg font-extrabold text-forest-950">No libraries yet</h3>
              <p class="mx-auto mt-1 max-w-md text-sm leading-6 text-slate-500">Create the first library and its contact account above. Once active, the library appears on the public libraries page and students can register with it.</p>
            </div>
          {/each}
        </div>
      </section>

    {:else if activeTab === 'accounts'}
      <section class="mt-6 rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3"><span class="grid size-10 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><ShieldCheck size={20} /></span><div><h2 class="text-lg font-extrabold text-forest-950">Library contact accounts</h2><p class="text-sm text-slate-500">Reset passwords and enable or disable library contact sign-in.</p></div></div>
          <span class="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">{data.admins.length} accounts</span>
        </div>
        <div class="mt-5 grid gap-3">
          {#each data.admins as account}
            <article class="rounded-2xl border border-slate-200 p-4">
              <div class="flex flex-wrap items-start justify-between gap-4">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <h3 class="font-bold text-forest-950">{account.name}</h3>
                    <span class="rounded-full px-2.5 py-0.5 text-xs font-bold {account.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}">{account.active ? 'Active' : 'Inactive'}</span>
                  </div>
                  <p class="mt-1 break-words text-sm text-slate-600">{[account.email, account.mobile, account.username].filter(Boolean).join(' · ') || 'No login identifier set'}</p>
                  <p class="mt-1 text-xs text-slate-500">{account.libraryName ? `${account.libraryName} · library ${account.libraryStatus}` : 'No library linked'} · created {formatDate(account.createdAt)}</p>
                </div>
                <div class="flex flex-wrap gap-2">
                  <button type="button" onclick={() => resetAdminPassword(account.id, account.name)} disabled={resetBusy === account.id} class="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold disabled:opacity-60"><KeyRound size={16} />{resetBusy === account.id ? 'Resetting…' : 'Reset password'}</button>
                  <form method="POST" action="?tab=accounts&/setAccountActive">
                    <input type="hidden" name="accountId" value={account.id} />
                    <input type="hidden" name="active" value={account.active ? 'false' : 'true'} />
                    <button class="rounded-xl border px-4 py-2 text-sm font-bold {account.active ? 'border-red-200 text-red-700 hover:bg-red-50' : 'border-emerald-200 text-emerald-800 hover:bg-emerald-50'}">{account.active ? 'Disable account' : 'Enable account'}</button>
                  </form>
                </div>
              </div>
              {#if resetPasswords[account.id]}
                <p role="status" class="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950"><b>Temporary password:</b> <code class="select-all">{resetPasswords[account.id]}</code><br />Share it securely with the library team. Their old sessions are invalidated, and they must change it after signing in. It stays visible here until they choose a new password.</p>
              {:else if account.temporaryPassword}
                <p class="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950"><b>Temporary password:</b> <code class="select-all">{account.temporaryPassword}</code><br />Visible to the platform team until the library contact chooses a new password.</p>
              {/if}
              {#if resetErrors[account.id]}<p role="alert" class="mt-3 text-sm text-red-700">{resetErrors[account.id]}</p>{/if}
            </article>
          {:else}
            <p class="rounded-2xl bg-slate-50 p-5 text-sm text-slate-600">No library contact accounts found. Create a library to add its first contact account.</p>
          {/each}
        </div>
      </section>

      <section class="mt-6 rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm">
        <div class="flex items-center gap-3"><span class="grid size-10 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><UserRound size={20} /></span><div><h2 class="text-lg font-extrabold text-forest-950">Platform team accounts</h2><p class="text-sm text-slate-500">Accounts with full platform console access.</p></div></div>
        <div class="mt-5 grid gap-3">
          {#each data.platformAccounts as account}
            <article class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4">
              <div>
                <h3 class="font-bold text-forest-950">{account.name}</h3>
                <p class="text-sm text-slate-600">{[account.email, account.mobile, account.username].filter(Boolean).join(' · ') || 'No sign-in identifier set'}</p>
                <p class="text-xs text-slate-500">Created {formatDate(account.createdAt)}</p>
              </div>
              <span class="rounded-full px-2.5 py-1 text-xs font-bold {account.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}">{account.active ? 'Active' : 'Inactive'}</span>
            </article>
          {:else}
            <p class="rounded-2xl bg-slate-50 p-5 text-sm text-slate-600">No platform team accounts found.</p>
          {/each}
        </div>
      </section>

    {:else if activeTab === 'students'}
      <section class="mt-6 rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div><p class="text-xs font-black uppercase tracking-[.16em] text-emerald-700">Student records</p><h2 class="mt-1 text-2xl font-extrabold text-forest-950">Students across libraries</h2><p class="mt-1 text-sm text-slate-500">View memberships, seat assignments, monthly fees and this month’s payment status.</p></div>
          <span class="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">{data.students.length} shown</span>
        </div>
        <form method="GET" action="/super-admin" class="mt-5 grid gap-3 sm:grid-cols-[1fr_1.4fr_auto_auto] sm:items-end">
          <input type="hidden" name="tab" value="students" />
          <label class="grid gap-1.5 text-xs font-bold">Library<select name="library" class="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal"><option value="">All libraries</option>{#each data.libraries as library}<option value={library.id} selected={data.libraryFilter === library.id}>{library.name}</option>{/each}</select></label>
          <label class="grid gap-1.5 text-xs font-bold">Search<input name="q" value={data.search} maxlength="100" placeholder="Name, mobile number or email" class="rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-normal" /></label>
          <button class="inline-flex items-center justify-center gap-2 rounded-xl bg-forest-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-forest-800"><Search size={16} /> Apply</button>
          <a href="?tab=students" class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"><RefreshCw size={16} /> Clear</a>
        </form>
        {#if !data.studentsAvailable}
          <p class="mt-5 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">Student records are temporarily unavailable. Please try again shortly.</p>
        {:else if data.students.length}
          <div class="mt-5 overflow-x-auto rounded-2xl border border-slate-200">
            <table class="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th class="px-4 py-3 font-bold">Student</th>
                  <th class="px-4 py-3 font-bold">Library</th>
                  <th class="px-4 py-3 font-bold">Status</th>
                  <th class="px-4 py-3 font-bold">Seat</th>
                  <th class="px-4 py-3 font-bold">Monthly fee (₹)</th>
                  <th class="px-4 py-3 font-bold">{feeMonthLabel(data.feeMonth)}</th>
                  <th class="px-4 py-3 font-bold">Valid till</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                {#each data.students as student}
                  <tr class="align-top">
                    <td class="px-4 py-3">
                      <p class="font-bold text-forest-950">{student.name}</p>
                      <p class="text-xs text-slate-500">{[student.mobile, student.email].filter(Boolean).join(' · ') || 'No contact info'}</p>
                    </td>
                    <td class="px-4 py-3 text-slate-700">{student.libraryName}</td>
                    <td class="px-4 py-3">
                      <span class="rounded-full px-2.5 py-0.5 text-xs font-bold capitalize {statusBadge(student.status)}">{student.status}</span>
                      {#if !student.accountActive}<p class="mt-1 text-xs text-slate-500">Sign-in inactive</p>{/if}
                    </td>
                    <td class="px-4 py-3 text-slate-700">
                      {#if student.seatNumber}<span>Floor {student.floorNumber} · Seat {student.seatNumber}</span><p class="text-xs text-slate-500">{seatShiftLabel(student.seatShift)}</p>{:else}<span class="text-slate-500">Not assigned</span>{/if}
                    </td>
                    <td class="px-4 py-3">
                      <form method="POST" action="?tab=students&/updateStudentFee" class="flex items-center gap-2">
                        <input type="hidden" name="libraryId" value={student.libraryId} />
                        <input type="hidden" name="studentId" value={student.id} />
                        <input name="monthlyFee" type="number" min="0" step="0.01" value={Number(student.fee) || 0} aria-label={`Monthly fee for ${student.name}`} class="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-sm" />
                        <button class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">Save</button>
                      </form>
                    </td>
                    <td class="px-4 py-3">
                      <span class="rounded-full px-2.5 py-0.5 text-xs font-bold {student.feePaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}">{student.feePaid ? 'Paid' : 'Due'}</span>
                    </td>
                    <td class="px-4 py-3 text-slate-700">{student.membershipValidTill ? formatDate(student.membershipValidTill) : 'Not set'}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          {#if data.students.length >= 250}<p class="mt-3 text-xs text-slate-500">Showing up to 250 matching students. Use the filters to narrow the list.</p>{/if}
        {:else}
          <p class="mt-5 rounded-2xl bg-slate-50 p-5 text-sm text-slate-600">{data.libraryFilter || data.search ? 'No students match these filters.' : 'No students are registered on the platform yet.'}</p>
        {/if}
      </section>

    {:else if activeTab === 'subscriptions'}
      <section class="mt-6 grid gap-4 sm:grid-cols-3">
        <article class="rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm"><p class="text-xs font-black uppercase tracking-[.14em] text-emerald-700">Active</p><p class="mt-2 text-3xl font-black text-forest-950">{data.stats.activeSubscriptions}</p></article>
        <article class="rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm"><p class="text-xs font-black uppercase tracking-[.14em] text-amber-700">Ending in 7 days</p><p class="mt-2 text-3xl font-black text-forest-950">{data.stats.expiringSoon}</p></article>
        <article class="rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm"><p class="text-xs font-black uppercase tracking-[.14em] text-red-700">Expired</p><p class="mt-2 text-3xl font-black text-forest-950">{data.stats.expiredSubscriptions}</p></article>
      </section>

      <section class="mt-6 rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm" id="record-subscription">
        <div class="flex items-center gap-3"><span class="grid size-10 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><CreditCard size={20} /></span><div><h2 class="text-lg font-extrabold text-forest-950">Record or renew a subscription</h2><p class="text-sm text-slate-500">The end date is calculated from the start date and term. A paid, current subscription activates the library.</p></div></div>
        {#if data.libraries.length}
          <form method="POST" action="?tab=subscriptions&/recordSubscription" class="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-6 xl:items-end">
            <label class="grid gap-1.5 text-xs font-bold xl:col-span-2">Library<select name="libraryId" required class="rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm font-normal">{#each data.libraries as library}<option value={library.id} selected={library.id === (data.selectedSubscriptionLibrary || data.libraries[0]?.id)}>{library.name} ({library.status})</option>{/each}</select></label>
            <label class="grid gap-1.5 text-xs font-bold">Plan<input name="plan" maxlength="80" required value={subscriptionDefaultLibrary?.subscription?.plan ?? 'Basic'} class="rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal" /></label>
            <label class="grid gap-1.5 text-xs font-bold">Amount (₹)<input name="amount" type="number" min="0" step="0.01" required value={subscriptionDefaultLibrary?.subscription ? Number(subscriptionDefaultLibrary.subscription.amount) : data.defaultSubscriptionAmount} class="rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal" /></label>
            <label class="grid gap-1.5 text-xs font-bold">Start date<input name="startsOn" type="date" required value={data.today} class="rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal" /></label>
            <label class="grid gap-1.5 text-xs font-bold">Term (months)<input name="months" type="number" min="1" max="36" value="1" required class="rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal" /></label>
            <label class="grid gap-1.5 text-xs font-bold md:col-span-2 xl:col-span-2">Payment status<select name="paymentStatus" class="rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm font-normal"><option value="paid" selected>Paid</option><option value="pending">Pending</option></select></label>
            <div class="md:col-span-2 xl:col-span-4 xl:justify-self-end"><button class="rounded-xl bg-forest-900 px-5 py-3 font-bold text-white hover:bg-forest-800">Record subscription</button></div>
          </form>
        {:else}
          <p class="mt-4 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">Create a library first, then record its subscription here.</p>
        {/if}
      </section>

      <section class="mt-6 rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm">
        <div class="flex flex-wrap items-end justify-between gap-3"><div><p class="text-xs font-black uppercase tracking-[.16em] text-emerald-700">Billing history</p><h2 class="mt-1 text-xl font-extrabold text-forest-950">All subscription records</h2></div><span class="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">{data.subscriptions.length} records</span></div>
        {#if data.subscriptions.length}
          <div class="mt-5 overflow-x-auto rounded-2xl border border-slate-200">
            <table class="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr><th class="px-4 py-3 font-bold">Library</th><th class="px-4 py-3 font-bold">Plan</th><th class="px-4 py-3 font-bold">Amount</th><th class="px-4 py-3 font-bold">Payment</th><th class="px-4 py-3 font-bold">Term</th><th class="px-4 py-3 font-bold">Recorded by</th></tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                {#each data.subscriptions as subscription}
                  <tr class="align-top">
                    <td class="px-4 py-3 font-semibold text-forest-950">{subscription.libraryName}</td>
                    <td class="px-4 py-3 text-slate-700">{subscription.plan}</td>
                    <td class="px-4 py-3 text-slate-700">{formatCurrency(subscription.amount)}</td>
                    <td class="px-4 py-3"><span class="rounded-full px-2.5 py-0.5 text-xs font-bold {statusBadge(subscription.paymentStatus)}">{subscription.paymentStatus}</span></td>
                    <td class="px-4 py-3 text-slate-700">{formatDate(subscription.startsOn)} → {formatDate(subscription.endsOn)}</td>
                    <td class="px-4 py-3 text-slate-700">{subscription.recordedByName}<p class="text-xs text-slate-500">{formatDate(subscription.createdAt)}</p></td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {:else}
          <p class="mt-5 rounded-2xl bg-slate-50 p-5 text-sm text-slate-600">No subscription records yet. Create a library or record a subscription above.</p>
        {/if}
      </section>

    {:else if activeTab === 'slides'}
      <section class="mt-6 rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div><p class="text-xs font-black uppercase tracking-[.16em] text-emerald-700">Homepage controls</p><h2 class="mt-1 text-xl font-extrabold text-forest-950">Slide requests</h2><p class="mt-1 text-sm text-slate-500">Libraries can request a promotion. Only you can approve, publish or remove it from the homepage.</p></div>
          <span class="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">{pendingSlideCount} awaiting review</span>
        </div>
        <div class="mt-5 grid gap-4">
          {#if !data.slideRequestsAvailable}
            <p role="status" class="rounded-2xl bg-amber-50 p-5 text-sm text-amber-900">Apply the homepage slide migration to enable request reviews. Existing library and student data is not changed by this migration.</p>
          {:else}{#each data.slideRequests as slide}
            <article class="rounded-2xl border border-slate-200 p-4 sm:p-5">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div><p class="text-xs font-bold uppercase tracking-wide text-slate-500">{slide.libraryName}</p><h3 class="mt-1 text-lg font-extrabold text-forest-950">{slide.title}</h3></div>
                <span class="rounded-full px-3 py-1 text-xs font-bold {slide.isPublished ? 'bg-emerald-100 text-emerald-800' : statusBadge(slide.status)}">{slide.isPublished ? 'Published' : slide.status}</span>
              </div>
              <p class="mt-3 max-w-3xl text-sm leading-6 text-slate-600">{slide.body}</p>
              <div class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500"><span>Button: {slide.ctaLabel}</span><span>Link: {slide.ctaUrl}</span>{#if slide.imageUrl}<span>Image attached</span>{/if}</div>
              {#if slide.reviewNote}<p class="mt-2 text-sm text-slate-500">Review note: {slide.reviewNote}</p>{/if}
              <div class="mt-4 flex flex-wrap gap-2">
                {#if slide.status === 'pending'}
                  <form method="POST" action="?tab=slides&/approveSlide"><input type="hidden" name="slideId" value={slide.id} /><button class="rounded-xl bg-forest-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-forest-800">Approve request</button></form>
                  <form method="POST" action="?tab=slides&/rejectSlide" class="flex flex-wrap gap-2"><input type="hidden" name="slideId" value={slide.id} /><input name="reviewNote" maxlength="240" placeholder="Optional reason" aria-label="Reason for rejecting request" class="min-w-48 rounded-xl border border-slate-300 px-3 py-2 text-sm" /><button class="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-800 hover:bg-red-50">Reject</button></form>
                {:else if slide.status === 'approved' && slide.isPublished}
                  <form method="POST" action="?tab=slides&/unpublishSlide"><input type="hidden" name="slideId" value={slide.id} /><button class="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">Remove from homepage</button></form>
                {:else if slide.status === 'approved'}
                  <form method="POST" action="?tab=slides&/publishSlide"><input type="hidden" name="slideId" value={slide.id} /><button class="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">Publish on homepage</button></form>
                {/if}
              </div>
            </article>
          {:else}<p class="rounded-2xl bg-slate-50 p-5 text-sm text-slate-600">No slide requests yet. New requests will appear here for your review.</p>{/each}{/if}
        </div>
      </section>

    {:else if activeTab === 'profile'}
      <section class="mt-6 grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
        <div class="rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm">
          <div class="flex items-center gap-4">
            <span class="grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><UserRound size={26} /></span>
            <div><h2 class="text-2xl font-extrabold text-forest-950">{data.profile.name}</h2><p class="text-sm font-semibold text-emerald-700">Platform team · Full console access</p></div>
          </div>
          <dl class="mt-6 grid gap-4 sm:grid-cols-2">
            <div class="rounded-2xl bg-slate-50 p-4"><dt class="text-xs font-bold uppercase tracking-wide text-slate-500">Email</dt><dd class="mt-1 break-words font-semibold text-forest-950">{data.profile.email || 'Not set'}</dd></div>
            <div class="rounded-2xl bg-slate-50 p-4"><dt class="text-xs font-bold uppercase tracking-wide text-slate-500">Mobile</dt><dd class="mt-1 font-semibold text-forest-950">{data.profile.mobile || 'Not set'}</dd></div>
            <div class="rounded-2xl bg-slate-50 p-4"><dt class="text-xs font-bold uppercase tracking-wide text-slate-500">Username</dt><dd class="mt-1 break-words font-semibold text-forest-950">{data.profile.username || 'Not set'}</dd></div>
            <div class="rounded-2xl bg-slate-50 p-4"><dt class="text-xs font-bold uppercase tracking-wide text-slate-500">Account created</dt><dd class="mt-1 font-semibold text-forest-950">{formatDate(data.profile.createdAt)}</dd></div>
          </dl>
          <div class="mt-6 flex flex-wrap gap-2">
            <a href="/change-password" class="inline-flex items-center gap-2 rounded-xl bg-forest-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-forest-800"><KeyRound size={16} /> Change password</a>
            <form method="POST" action="/api/logout"><button class="rounded-xl border border-emerald-950/15 px-4 py-2.5 text-sm font-bold text-forest-900 hover:bg-emerald-50">Sign out</button></form>
          </div>
        </div>
        <div class="rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm">
          <div class="flex items-center gap-2"><CheckCircle2 class="text-emerald-700" size={21} /><h2 class="text-lg font-extrabold text-forest-950">What you can manage</h2></div>
          <ul class="mt-4 grid gap-3 text-sm leading-6 text-slate-600">
            <li class="flex gap-2"><LibraryBig class="mt-0.5 shrink-0 text-emerald-700" size={17} /> Create libraries with their contact accounts and manage approvals or access.</li>
            <li class="flex gap-2"><CreditCard class="mt-0.5 shrink-0 text-emerald-700" size={17} /> Record new subscriptions, renewals and pending payments.</li>
            <li class="flex gap-2"><UsersRound class="mt-0.5 shrink-0 text-emerald-700" size={17} /> View students, memberships and fees across all libraries.</li>
            <li class="flex gap-2"><Megaphone class="mt-0.5 shrink-0 text-emerald-700" size={17} /> Review, approve and publish homepage slide requests.</li>
            <li class="flex gap-2"><CalendarDays class="mt-0.5 shrink-0 text-emerald-700" size={17} /> Track subscription expiry and platform alerts.</li>
          </ul>
        </div>
      </section>
    {/if}
  {/if}
</main>
