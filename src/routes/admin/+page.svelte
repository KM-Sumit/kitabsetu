<script lang="ts">
  import { BookOpenCheck, FileText, MessageCircle, UsersRound } from 'lucide-svelte';
  import { formatCurrency, formatDate, formatFileSize } from '$lib/format';
  let { data, form } = $props();
  let docsByStudent = $derived.by(() => {
    const map: Record<string, (typeof data.studentDocs)[number][]> = {};
    for (const doc of data.studentDocs) (map[doc.studentId] ??= []).push(doc);
    return map;
  });
  let feeMonth = $state(new Date().toISOString().slice(0, 7));
  let reminderBusy = $state(false);
  let reminderResult = $state('');
  let temporaryPins = $state<Record<string, string>>({});
  let pinErrors = $state<Record<string, string>>({});
  let pinBusy = $state<string | null>(null);

  async function resetStudentPin(id: string, name: string) {
    if (!confirm(`Reset ${name}'s PIN? Their current sessions will end.`)) return;
    pinBusy = id;
    pinErrors[id] = '';
    temporaryPins[id] = '';
    try {
      const response = await fetch(`/api/admin/students/${encodeURIComponent(id)}/reset-pin`, { method: 'POST' });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || result?.error || 'Could not reset student PIN.');
      if (!result?.temporaryPin) throw new Error('Could not reset student PIN.');
      temporaryPins[id] = result.temporaryPin;
    } catch (cause) {
      pinErrors[id] = cause instanceof Error ? cause.message : 'Could not reset student PIN.';
    } finally {
      pinBusy = null;
    }
  }

  async function sendReminders() {
    if (!confirm(`Send WhatsApp fee reminders for ${feeMonth} to students who opted in and still have a balance?`)) return;
    reminderBusy = true;
    reminderResult = '';
    try {
      const response = await fetch('/api/admin/fees/whatsapp-reminders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ feeMonth }) });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || result?.error || 'Could not send reminders.');
      if (!result || typeof result.sent !== 'number') throw new Error('Could not send reminders.');
      reminderResult = `Sent ${result.sent}; failed ${result.failed}; opted-in students due: ${result.eligible}.`;
    } catch (cause) {
      reminderResult = cause instanceof Error ? cause.message : 'Could not send reminders.';
    } finally {
      reminderBusy = false;
    }
  }
</script>

<svelte:head><title>Library dashboard · KitabSetu</title></svelte:head>
<main class="mx-auto max-w-7xl px-5 py-12 md:px-8">
  <p class="text-sm font-bold text-emerald-700">Library workspace</p>
  <h1 class="mt-2 text-4xl font-black text-forest-950">Welcome, {data.user.name}</h1>
  {#if form?.error}<p role="alert" class="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{form.error}</p>{/if}
  {#if form?.success}<p role="status" class="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{form.success}</p>{/if}
  {#if !data.serviceAvailable}
    <p role="alert" class="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">The library workspace is temporarily unavailable because the database cannot be reached. Please try again shortly.</p>
  {:else if data.library}
    <p class="mt-3 text-slate-600">{data.library.name} · {data.library.place}</p>
    <section id="homepage-slide-request" class="mt-8 overflow-hidden rounded-3xl border border-emerald-950/10 bg-white shadow-sm">
      <div class="bg-gradient-to-r from-forest-950 to-emerald-800 px-6 py-5 text-white">
        <p class="text-xs font-black uppercase tracking-[.16em] text-emerald-100">Homepage promotion</p>
        <h2 class="mt-1 text-xl font-extrabold">Request a homepage slide</h2>
        <p class="mt-1 text-sm text-emerald-50/80">Send your library’s promotion for review. It appears publicly only after approval and publishing.</p>
      </div>
      <div class="grid gap-6 p-6 lg:grid-cols-[1fr_.9fr]">
        <form method="POST" action="?/requestHomepageSlide" class="grid gap-4">
          {#if form?.slideRequestError}<p role="alert" class="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{form.slideRequestError}</p>{/if}
          {#if form?.slideRequestSuccess}<p role="status" class="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{form.slideRequestSuccess}</p>{/if}
          <label class="grid gap-1.5 text-sm font-bold">Slide title<input name="title" maxlength="80" minlength="4" required placeholder="A quiet place to focus and grow" class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
          <label class="grid gap-1.5 text-sm font-bold">Short description<textarea name="body" maxlength="320" minlength="12" rows="3" required placeholder="Tell students what makes your library a good place to study." class="resize-y rounded-xl border border-slate-300 px-4 py-3 font-normal"></textarea></label>
          <label class="grid gap-1.5 text-sm font-bold">Image URL <span class="font-normal text-slate-500">Optional · HTTPS image link</span><input name="imageUrl" type="url" maxlength="2048" placeholder="https://…" class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="grid gap-1.5 text-sm font-bold">Button label<input name="ctaLabel" maxlength="32" minlength="2" required value="Explore library" class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
            <label class="grid gap-1.5 text-sm font-bold">Button link<input name="ctaUrl" maxlength="2048" required value="/libraries" class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
          </div>
          <button class="justify-self-start rounded-xl bg-forest-900 px-5 py-3 font-bold text-white hover:bg-forest-800">Send for review</button>
        </form>
        <div class="rounded-2xl bg-slate-50 p-4 sm:p-5">
          <h3 class="font-extrabold text-forest-950">Your recent requests</h3>
          {#if !data.slideRequestsAvailable}
            <p role="status" class="mt-3 text-sm leading-6 text-amber-800">Slide requests need the homepage slide migration before they can be used.</p>
          {:else if data.slideRequests.length}
            <div class="mt-3 grid gap-3">
              {#each data.slideRequests as slide}
                <article class="rounded-xl border border-slate-200 bg-white p-4">
                  <div class="flex flex-wrap items-start justify-between gap-2"><h4 class="font-bold text-forest-950">{slide.title}</h4><span class="rounded-full px-2.5 py-1 text-xs font-bold {slide.isPublished ? 'bg-emerald-100 text-emerald-800' : slide.status === 'rejected' ? 'bg-red-100 text-red-800' : slide.status === 'approved' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-900'}">{slide.isPublished ? 'Published' : slide.status}</span></div>
                  <p class="mt-2 text-sm leading-6 text-slate-600">{slide.body}</p>
                  {#if slide.reviewNote}<p class="mt-2 text-sm text-slate-500">Review note: {slide.reviewNote}</p>{/if}
                </article>
              {/each}
            </div>
          {:else}<p class="mt-3 text-sm leading-6 text-slate-500">No slide requests yet. Your request will stay private until it is approved and published.</p>{/if}
        </div>
      </div>
    </section>
    <section class="mt-8 rounded-3xl border border-emerald-950/10 bg-white p-6">
      <div class="flex items-center gap-3"><BookOpenCheck class="text-emerald-700" size={23} /><div><h2 class="font-extrabold text-forest-950">Floors and seats</h2><p class="text-sm text-slate-500">Each floor has its own seat numbers and capacity.</p></div></div>
      <form method="POST" action="?/saveFloors" class="mt-5 grid gap-4 sm:grid-cols-[180px_1fr_auto] sm:items-end">
        <label class="grid gap-2 text-sm font-bold">Number of floors<input name="floorCount" type="number" min="1" max="20" value={data.floors.length || data.library.floorCount} required class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
        <label class="grid gap-2 text-sm font-bold">Seat capacity on each floor<input name="seatCounts" value={data.floors.map((floor) => floor.seatCount).join(',') || data.library.seatCount} required class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /><small class="font-normal text-slate-500">Comma-separated by floor, e.g. 20, 24, 18.</small></label>
        <button class="rounded-xl bg-forest-900 px-5 py-3 font-bold text-white">Save layout</button>
      </form>
      <div class="mt-5 flex flex-wrap gap-2">{#each data.floors as floor}<span class="rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-900">{floor.floorName}: {floor.seatCount} seats</span>{/each}</div>
    </section>

    <section class="mt-6 rounded-3xl border border-emerald-950/10 bg-white p-6">
      <div class="flex items-center gap-3"><FileText class="text-emerald-700" size={23} /><div><h2 class="font-extrabold text-forest-950">Library documents</h2><p class="text-sm text-slate-500">Upload notes, books and other files for students to download in the mobile app.</p></div></div>
      <form method="POST" action="?/uploadDocument" enctype="multipart/form-data" class="mt-5 grid gap-4 md:grid-cols-[1fr_170px_1fr_auto] md:items-end">
        <label class="grid gap-1.5 text-sm font-bold">Title<input name="title" maxlength="120" minlength="2" required placeholder="Compiler Design Notes" class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
        <label class="grid gap-1.5 text-sm font-bold">Category<select name="category" class="rounded-xl border border-slate-300 bg-white px-3 py-3 font-normal"><option value="notes">Notes</option><option value="books">Books</option><option value="others">Others</option></select></label>
        <label class="grid gap-1.5 text-sm font-bold">File <span class="font-normal text-slate-500">PDF, JPG or PNG up to 12 MB</span><input name="file" type="file" accept=".pdf,application/pdf,image/jpeg,image/png" required class="rounded-xl border border-slate-300 px-3 py-2.5 font-normal" /></label>
        <button class="rounded-xl bg-forest-900 px-5 py-3 font-bold text-white hover:bg-forest-800">Upload document</button>
      </form>
      {#if data.documents.length}
        <div class="mt-5 grid gap-3">
          {#each data.documents as doc}
            <article class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2"><h3 class="font-bold text-forest-950">{doc.title}</h3><span class="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold capitalize text-emerald-800">{doc.category}</span></div>
                <p class="mt-1 text-xs text-slate-500">{doc.originalName} · {formatFileSize(doc.sizeBytes)} · {formatDate(doc.createdAt)}</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <a href={`/api/library/documents/${doc.id}`} target="_blank" rel="noopener" class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">View</a>
                <a href={`/api/library/documents/${doc.id}?download=1`} class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">Download</a>
                <form method="POST" action="?/deleteDocument" onsubmit={(event) => { if (!confirm(`Remove “${doc.title}” from student documents?`)) event.preventDefault(); }}>
                  <input type="hidden" name="documentId" value={doc.id} />
                  <button class="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50">Remove</button>
                </form>
              </div>
            </article>
          {/each}
        </div>
      {:else}<p class="mt-5 text-sm text-slate-500">No library documents uploaded yet. Add the first file above and it will appear in the student app.</p>{/if}
    </section>

    <section class="mt-6 rounded-3xl border border-emerald-950/10 bg-white p-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div class="flex items-center gap-3"><MessageCircle class="text-emerald-700" size={23} /><div><h2 class="font-extrabold text-forest-950">Unpaid fee reminders</h2><p class="text-sm text-slate-500">Sends individual WhatsApp reminders only to students who opted in.</p></div></div>
        <div class="flex flex-wrap items-end gap-3"><label class="grid gap-1 text-sm font-bold">Fee month<input type="month" bind:value={feeMonth} class="rounded-xl border border-slate-300 px-3 py-2 font-normal" /></label><button type="button" onclick={sendReminders} disabled={reminderBusy} class="rounded-xl bg-forest-900 px-5 py-3 font-bold text-white disabled:opacity-60">{reminderBusy ? 'Sending…' : 'Send reminders'}</button></div>
      </div>
      {#if reminderResult}<p role="status" class="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{reminderResult}</p>{/if}
    </section>

    <section class="mt-6 rounded-3xl border border-emerald-950/10 bg-white p-6">
      <div class="flex items-center gap-3"><UsersRound class="text-emerald-700" size={23} /><div><h2 class="font-extrabold text-forest-950">Student seats</h2><p class="text-sm text-slate-500">Assign or update a student’s floor and seat. Aadhaar is encrypted; only its last four digits appear here.</p></div></div>
      {#if data.members.length}
        <div class="mt-5 grid gap-3">
          {#each data.members as member}
            <article class="rounded-2xl border border-slate-200 p-4">
              <div class="flex flex-wrap justify-between gap-2"><div><h3 class="font-bold text-forest-950">{member.name}</h3><p class="text-sm text-slate-600">{member.mobile || 'No mobile'} · Aadhaar ending {member.aadhaarLast4 || 'not provided'}</p><p class="text-xs text-slate-500">Parent {member.parentMobile || '—'} · Emergency {member.emergencyMobile || '—'} · {member.status} · Student ID {member.membershipCode || '—'} · Fee {formatCurrency(member.fee)} · Valid till {member.membershipValidTill ? formatDate(member.membershipValidTill) : '—'}</p>
                {#if (docsByStudent[member.id] || []).length}
                  <div class="mt-2 flex flex-wrap items-center gap-2"><span class="text-xs font-bold text-slate-500">Student documents:</span>{#each docsByStudent[member.id] as doc}<a class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-emerald-50" href={`/api/library/student-documents/${doc.id}`} target="_blank" rel="noopener">{doc.kind === 'aadhaar_front' ? 'Aadhaar front' : doc.kind === 'aadhaar_back' ? 'Aadhaar back' : 'Photo'} · {formatFileSize(doc.sizeBytes)}</a>{/each}</div>
                {/if}
              </div></div>
              <form method="POST" action="?/assignSeat" class="mt-3 flex flex-wrap items-end gap-3">
                <input type="hidden" name="studentId" value={member.id} />
                <label class="grid gap-1 text-xs font-bold">Floor<select name="floorNumber" required class="rounded-lg border border-slate-300 px-3 py-2 text-sm">{#each data.floors as floor}<option value={floor.floorNumber} selected={member.floorNumber === floor.floorNumber}>{floor.floorName} ({floor.seatCount})</option>{/each}</select></label>
                <label class="grid gap-1 text-xs font-bold">Seat<input name="seatNumber" type="number" min="1" max={Math.max(...data.floors.map((floor) => floor.seatCount), 1)} value={member.seatNumber || ''} required class="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
                <button disabled={!data.floors.length} class="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Assign seat</button>
                <button type="button" onclick={() => resetStudentPin(member.id, member.name)} disabled={pinBusy === member.id} class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold disabled:opacity-50">{pinBusy === member.id ? 'Resetting…' : 'Reset student PIN'}</button>
              </form>
              <form method="POST" action="?/recordFee" class="mt-3 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-3">
                <input type="hidden" name="studentId" value={member.id} />
                <label class="grid gap-1 text-xs font-bold">Fee amount (₹)<input name="amount" type="number" min="1" step="1" value={Number(member.fee) || 499} required class="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>
                <button class="rounded-lg bg-forest-900 px-4 py-2 text-sm font-bold text-white hover:bg-forest-800">Record fee &amp; activate</button>
                <span class="text-xs text-slate-500">Records this month’s fee, activates membership and sets valid till one month.</span>
              </form>
              {#if temporaryPins[member.id]}<p role="status" class="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950"><b>Temporary PIN (shown once):</b> <code class="select-all">{temporaryPins[member.id]}</code>. Give it to the student securely; they must change it after sign-in.</p>{/if}
              {#if pinErrors[member.id]}<p role="alert" class="mt-2 text-sm text-red-700">{pinErrors[member.id]}</p>{/if}
            </article>
          {/each}
        </div>
      {:else}<p class="mt-5 text-sm text-slate-500">No student accounts are registered yet.</p>{/if}
    </section>
  {:else}
    <p class="mt-6 rounded-2xl bg-amber-50 p-5 text-sm text-amber-900">No library is linked to this account yet.</p>
  {/if}
</main>
