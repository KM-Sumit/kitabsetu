<script lang="ts">
  import { onMount } from 'svelte';
  import { Armchair, BookOpenCheck, Building2, CalendarCheck2, Clock3, FileText, IndianRupee, LayoutGrid, MessageCircle, Plus, RefreshCw, Trash2, UsersRound, Wallet } from 'lucide-svelte';
  import LoginActivity from '$lib/components/app/LoginActivity.svelte';
  import { dateInIndia, formatCurrency, formatDate, formatFileSize } from '$lib/format';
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
  let activeFloorId = $state('');
  let floorSection = $state<'columns' | 'common'>('columns');
  let selectedColumnId = $state('');
  let newFloorName = $state('');
  let attendanceQr = $state<{ qrDataUrl: string; publicCode: string | null; libraryName: string } | null>(null);
  let attendanceRows = $state<Array<{ id: string; name: string; mobile: string | null; seatNumber: number | null; floorNumber: number; checkInAt: string; checkOutAt: string | null }>>([]);
  let attendanceError = $state('');
  let attendanceLoading = $state(true);
  let attendanceDate = $state(dateInIndia());
  let studentSearch = $state('');
  let studentDocumentSearch = $state('');
  let selectedSeatStudentId = $state<string | null>(null);
  let selectedSeatStudent = $derived(data.members.find((member) => member.id === selectedSeatStudentId) ?? null);
  let visibleMembers = $derived(data.members.filter((member) => `${member.name} ${member.mobile || ''} ${member.membershipCode || ''}`.toLowerCase().includes(studentSearch.trim().toLowerCase())));
  let visibleStudentDocs = $derived(data.studentDocs.filter((doc) => {
    const student = data.members.find((member) => member.id === doc.studentId);
    return student && `${student.name} ${student.mobile || ''} ${student.membershipCode || ''} ${doc.originalName} ${doc.kind}`.toLowerCase().includes(studentDocumentSearch.trim().toLowerCase());
  }).map((doc) => ({ ...doc, student: data.members.find((member) => member.id === doc.studentId)! })));
  let selectedFloor = $derived(data.floors.find((floor) => floor.id === activeFloorId) ?? data.floors[0]);
  let selectedColumns = $derived(data.floorColumns.filter((column) => column.floorId === selectedFloor?.id && column.columnNumber > 0).sort((a, b) => a.columnNumber - b.columnNumber));
  let selectedColumn = $derived(selectedColumns.find((column) => column.id === selectedColumnId) ?? selectedColumns[0]);
  let commonSeatCount = $derived(data.floorColumns.find((column) => column.floorId === selectedFloor?.id && column.columnNumber === 0)?.seatCount ?? 0);
  let floorCapacity = $derived((selectedFloor?.seatCount ?? 0) + commonSeatCount);
  let totalCommonSeats = $derived(data.floorColumns.filter((column) => column.columnNumber === 0).reduce((sum, column) => sum + column.seatCount, 0));

  async function refreshAttendance() {
    try {
      const [qrResponse, rowsResponse] = await Promise.all([fetch('/api/admin/attendance/qr'), fetch(`/api/admin/attendance?date=${encodeURIComponent(attendanceDate)}`)]);
      const qr = await qrResponse.json().catch(() => ({}));
      const rows = await rowsResponse.json().catch(() => ({}));
      if (!qrResponse.ok) throw new Error(qr.message || 'Attendance QR could not be loaded.');
      if (!rowsResponse.ok) throw new Error(rows.message || 'Attendance could not be loaded.');
      attendanceQr = qr;
      attendanceRows = Array.isArray(rows.records) ? rows.records : [];
      attendanceError = '';
    } catch (cause) {
      attendanceError = cause instanceof Error ? cause.message : 'Attendance is temporarily unavailable.';
    } finally { attendanceLoading = false; }
  }

  function attendanceTime(value: string | null) {
    return value ? new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }).format(new Date(value)) : 'Checked in';
  }

  function downloadAttendanceCsv() {
    const quote = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const lines = [
      ['Date', 'Student', 'Mobile', 'Floor', 'Seat', 'Check-in', 'Check-out', 'Status'].map(quote).join(','),
      ...attendanceRows.map((row) => [attendanceDate, row.name, row.mobile, row.floorNumber, row.seatNumber, attendanceTime(row.checkInAt), row.checkOutAt ? attendanceTime(row.checkOutAt) : '', row.checkOutAt ? 'Checked out' : 'Inside now'].map(quote).join(',')),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = `attendance-${attendanceDate}.csv`; link.click();
    URL.revokeObjectURL(url);
  }

  function downloadAttendancePdf() {
    const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
    const popup = window.open('', '_blank', 'width=900,height=700');
    if (!popup) { attendanceError = 'Allow pop-ups to print or save the attendance PDF.'; return; }
    popup.opener = null;
    const rows = attendanceRows.map((row) => `<tr><td>${escape(row.name)}</td><td>${escape(row.mobile || '—')}</td><td>${escape(row.floorNumber)}</td><td>${escape(row.seatNumber ?? '—')}</td><td>${escape(attendanceTime(row.checkInAt))}</td><td>${escape(row.checkOutAt ? attendanceTime(row.checkOutAt) : 'Inside now')}</td></tr>`).join('');
    popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Attendance ${escape(attendanceDate)}</title><style>body{font:14px Arial,sans-serif;color:#173c26;padding:28px}h1{margin:0 0 6px}p{color:#52675a}table{width:100%;border-collapse:collapse;margin-top:22px}th,td{text-align:left;border:1px solid #d5e0d8;padding:9px}th{background:#eff8f1}@media print{body{padding:0}}</style></head><body><h1>${escape(data.library?.name || 'Library')} · Attendance</h1><p>Date: ${escape(attendanceDate)} · ${attendanceRows.length} visits</p><table><thead><tr><th>Student</th><th>Mobile</th><th>Floor</th><th>Seat</th><th>Check-in</th><th>Check-out</th></tr></thead><tbody>${rows || '<tr><td colspan="6">No attendance records</td></tr>'}</tbody></table><script>window.onload=()=>window.print()<\/script></body></html>`);
    popup.document.close();
  }

  onMount(() => {
    void refreshAttendance();
    const timer = window.setInterval(() => void refreshAttendance(), 30_000);
    return () => window.clearInterval(timer);
  });

  function columnSeatStart(columnNumber: number) {
    return selectedColumns.filter((column) => column.columnNumber < columnNumber).reduce((sum, column) => sum + column.seatCount, 0);
  }

  function assignedStudent(columnNumber: number, localSeat: number) {
    const seatNumber = columnSeatStart(columnNumber) + localSeat;
    return data.members.find((member) => member.floorNumber === selectedFloor?.floorNumber && member.seatNumber === seatNumber && member.status === 'approved');
  }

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
<main id="admin-home" class="mx-auto max-w-7xl px-5 pt-12 pb-32 md:px-8">
  <p class="text-sm font-bold text-emerald-700">Library workspace</p>
  <h1 class="mt-2 text-4xl font-black text-forest-950">Welcome, {data.user.name}</h1>
  {#if form?.error}<p role="alert" class="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{form.error}</p>{/if}
  {#if form?.success}<p role="status" class="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{form.success}</p>{/if}
  {#if !data.serviceAvailable}
    <p role="alert" class="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">The library workspace is temporarily unavailable because the database cannot be reached. Please try again shortly.</p>
  {:else if data.library}
    <p class="mt-3 text-slate-600">{data.library.name} · {data.library.place}</p>
    <section class="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Library revenue summary">
      <article class="rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm"><p class="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-emerald-800"><IndianRupee size={15} />This month collected</p><strong class="mt-2 block text-2xl font-black text-forest-950">{formatCurrency(data.monthlyRevenue)}</strong><p class="mt-1 text-xs text-slate-500">{new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(new Date(`${feeMonth}-01T12:00:00`))}</p></article>
      <article class="rounded-2xl border border-blue-100 bg-white p-4 shadow-sm"><p class="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-blue-800"><Clock3 size={15} />Collected today</p><strong class="mt-2 block text-2xl font-black text-forest-950">{formatCurrency(data.todayRevenue)}</strong><p class="mt-1 text-xs text-slate-500">Recorded payments for today</p></article>
      <article class="rounded-2xl border border-amber-100 bg-white p-4 shadow-sm"><p class="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-amber-800"><Wallet size={15} />Pending fees</p><strong class="mt-2 block text-2xl font-black text-forest-950">{formatCurrency(data.pendingRevenue)}</strong><p class="mt-1 text-xs text-slate-500">{data.pendingStudents} students have a balance</p></article>
      <article class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p class="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-600"><UsersRound size={15} />Active members</p><strong class="mt-2 block text-2xl font-black text-forest-950">{data.members.filter((member) => member.status === 'approved').length}</strong><p class="mt-1 text-xs text-slate-500">In this library</p></article>
    </section>
    <section id="admin-attendance" class="mt-8 scroll-mt-5 grid gap-5 rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm sm:p-7 lg:grid-cols-[minmax(230px,.7fr)_minmax(0,1.3fr)]">
      <div class="flex flex-col items-center rounded-2xl bg-emerald-50 p-5 text-center">
        <p class="text-xs font-black uppercase tracking-[.16em] text-emerald-800">{data.library.publicCode ?? 'Library entrance'}</p>
        <h2 class="mt-2 text-xl font-black text-forest-950">Permanent attendance QR</h2>
        {#if attendanceQr}
          <img src={attendanceQr.qrDataUrl} alt="Permanent attendance QR for this library" class="mt-3 size-52 rounded-xl bg-white p-2" />
          <a href={attendanceQr.qrDataUrl} download={`${data.library.publicCode ?? 'library'}-attendance-qr.png`} class="mt-3 rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-900">Download entrance QR</a>
          <p class="mt-3 max-w-xs text-xs leading-5 text-emerald-950/75">Display or print this code at your entrance. Students scan it on arrival and again when leaving.</p>
        {:else if attendanceLoading}
          <div class="mt-8 grid size-52 place-items-center rounded-xl border border-emerald-100 bg-white text-sm text-slate-500">Preparing QR…</div>
        {:else}
          <div class="mt-8 grid size-52 place-items-center rounded-xl border border-amber-200 bg-white p-4 text-sm text-amber-900">Attendance QR unavailable</div>
        {/if}
      </div>
      <div class="min-w-0">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div><p class="text-xs font-black uppercase tracking-[.16em] text-emerald-700">Live desk</p><h2 class="mt-1 flex items-center gap-2 text-xl font-black text-forest-950"><CalendarCheck2 size={21} class="text-emerald-700" />Attendance · {formatDate(attendanceDate)}</h2><p class="mt-1 text-sm text-slate-500">Choose a day, then export its check-in and check-out list.</p></div>
          <div class="flex flex-wrap items-center gap-2"><label class="grid gap-1 text-[11px] font-bold text-slate-600">Date<input type="date" bind:value={attendanceDate} onchange={() => void refreshAttendance()} class="rounded-lg border border-slate-300 px-2 py-1.5 text-xs" /></label><button type="button" onclick={() => void refreshAttendance()} class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700"><RefreshCw size={14} /> Refresh</button><button type="button" onclick={downloadAttendanceCsv} class="rounded-xl border border-emerald-700 px-3 py-2 text-xs font-bold text-emerald-900">Download CSV</button><button type="button" onclick={downloadAttendancePdf} class="rounded-xl bg-emerald-800 px-3 py-2 text-xs font-bold text-white">Print / Save PDF</button></div>
        </div>
        {#if attendanceError}<p role="alert" class="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{attendanceError}</p>{/if}
        <div class="mt-4 flex flex-wrap gap-2"><span class="rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-900">{attendanceRows.length} visits</span><span class="rounded-full bg-blue-50 px-3 py-1 text-sm font-bold text-blue-900">{attendanceRows.filter((row) => !row.checkOutAt).length} inside now</span></div>
        {#if attendanceLoading && !attendanceRows.length}
          <p class="mt-6 text-sm text-slate-500">Loading today’s visits…</p>
        {:else if attendanceRows.length}
          <div class="mt-4 grid max-h-[450px] gap-2 overflow-y-auto pr-1">
            {#each [...attendanceRows].reverse() as row (row.id)}
              <article class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 px-3 py-3 sm:px-4">
                <div class="min-w-0"><p class="truncate font-bold text-forest-950">{row.name}</p><p class="mt-0.5 text-xs text-slate-500">{row.floorNumber ? `Floor ${row.floorNumber} · ` : ''}{row.seatNumber ? `Seat ${row.seatNumber} · ` : ''}{attendanceTime(row.checkInAt)} in</p></div>
                <div class="flex items-center gap-2 text-right"><Clock3 size={15} class={row.checkOutAt ? 'text-slate-400' : 'text-emerald-700'} /><div><p class="text-sm font-bold {row.checkOutAt ? 'text-slate-700' : 'text-emerald-800'}">{row.checkOutAt ? attendanceTime(row.checkOutAt) : 'Inside now'}</p><p class="text-[11px] text-slate-500">{row.checkOutAt ? 'Checked out' : 'Not checked out'}</p></div></div>
              </article>
            {/each}
          </div>
        {:else}
          <div class="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center"><UsersRound size={24} class="mx-auto text-slate-400" /><p class="mt-2 font-bold text-slate-700">No student check-ins today</p><p class="mt-1 text-sm text-slate-500">Keep the QR visible at the library entrance.</p></div>
        {/if}
      </div>
    </section>
    <div id="admin-login-activity"><LoginActivity /></div>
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
    <section id="admin-floor-setup" class="mt-8 scroll-mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      {#if !data.floorColumnsAvailable}<p role="status" class="border-b border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-900 sm:px-7">Column and common-seat setup will be available after the library floor columns migration is applied.</p>{/if}
      <header class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-7">
        <div class="flex items-center gap-3"><span class="grid size-11 place-items-center rounded-2xl bg-emerald-50 text-emerald-800"><Building2 size={23} /></span><div><h2 class="text-xl font-black text-forest-950">Library Floor Setup</h2><p class="mt-1 text-sm text-slate-500">Create floors, add columns and seats, and manage total capacity.</p></div></div>
        <form method="POST" action="?/createFloor" class="flex flex-wrap items-center gap-2">
          <input bind:value={newFloorName} name="floorName" maxlength="48" minlength="2" required aria-label="New floor name" placeholder="e.g. Third Floor" class="min-w-36 rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />
          <button class="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-emerald-800"><Plus size={17} /> Create floor</button>
        </form>
      </header>
      {#if data.floors.length}
        <div class="flex gap-2 overflow-x-auto border-b border-slate-100 bg-slate-50/70 px-5 py-4 sm:px-7">
          {#each data.floors as floor}
            {@const commonCount = data.floorColumns.find((column) => column.floorId === floor.id && column.columnNumber === 0)?.seatCount ?? 0}
            <button type="button" onclick={() => { activeFloorId = floor.id; selectedColumnId = ''; selectedSeatStudentId = null; }} class="min-w-44 rounded-2xl border px-4 py-3 text-left transition {selectedFloor?.id === floor.id ? 'border-emerald-700 bg-emerald-700 text-white shadow-sm' : 'border-slate-200 bg-white text-slate-800 hover:border-emerald-300'}">
              <span class="block font-extrabold">{floor.floorName}</span><span class="mt-1 block text-xs opacity-80">{data.floorColumns.filter((column) => column.floorId === floor.id && column.columnNumber > 0).length} Columns <span class="px-1">|</span> {floor.seatCount + commonCount} Seats</span>
            </button>
          {/each}
        </div>
        <div class="grid gap-5 p-5 sm:p-7 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,.75fr)]">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center gap-2"><Building2 class="text-emerald-700" size={22} /><h3 class="text-xl font-black text-forest-950">{selectedFloor?.floorName}</h3><span class="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">Active</span></div>
              <form method="POST" action="?/deleteFloor" onsubmit={(event) => { if (!confirm('Delete this floor? Its student assignments must be moved first.')) event.preventDefault(); }}><input type="hidden" name="floorNumber" value={selectedFloor?.floorNumber ?? 0} /><button class="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-sm font-bold text-red-700 hover:bg-red-50"><Trash2 size={15} /> Delete floor</button></form>
            </div>
            <div class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div class="rounded-2xl border border-slate-200 bg-white p-3"><span class="text-xs text-slate-500">Columns</span><strong class="mt-1 block text-2xl text-forest-950">{selectedColumns.length}</strong></div>
              <div class="rounded-2xl border border-slate-200 bg-white p-3"><span class="text-xs text-slate-500">Numbered seats</span><strong class="mt-1 block text-2xl text-forest-950">{selectedFloor?.seatCount ?? 0}</strong></div>
              <div class="rounded-2xl border border-slate-200 bg-white p-3"><span class="text-xs text-slate-500">Common seats</span><strong class="mt-1 block text-2xl text-forest-950">{commonSeatCount}</strong></div>
              <div class="rounded-2xl border border-emerald-200 bg-emerald-50 p-3"><span class="text-xs text-emerald-800">Total capacity</span><strong class="mt-1 block text-2xl text-emerald-900">{floorCapacity}</strong></div>
            </div>
            <div class="mt-5 overflow-x-auto rounded-2xl border border-slate-200 bg-slate-50/50 p-3 sm:p-4">
              {#if selectedColumns.length}
                <div class="flex min-w-max items-start gap-2.5">
                  {#each selectedColumns as column}
                    <article class="w-28 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm sm:w-32">
                      <h4 class="mb-2 rounded-xl bg-emerald-100 px-2 py-2 text-center text-sm font-black text-emerald-900">{column.columnName} ({column.seatCount})</h4>
                      <div class="grid gap-1">
                        {#each Array.from({ length: column.seatCount }, (_, index) => index + 1) as localSeat}
                          {@const member = assignedStudent(column.columnNumber, localSeat)}
                          {@const seatCode = `${column.columnName}-${String(localSeat).padStart(2, '0')}`}
                          <button type="button" onclick={() => (selectedSeatStudentId = member?.id ?? null)} title={member ? `${seatCode} · ${member.name} · ${member.seatShift.replace('_', ' ')}` : `${seatCode} · Available`} class="flex w-full items-center justify-center gap-1 rounded-lg border px-1.5 py-1.5 text-[11px] font-semibold {selectedSeatStudentId === member?.id && member ? 'ring-2 ring-emerald-600' : ''} {member ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-slate-200 bg-white text-slate-700'}"><Armchair size={13} class={member ? 'text-amber-700' : 'text-emerald-700'} />{seatCode}</button>
                        {/each}
                      </div>
                    </article>
                  {/each}
                  <form method="POST" action="?/addFloorColumn" class="w-28 rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/70 p-2 sm:w-32">
                    <input type="hidden" name="floorNumber" value={selectedFloor?.floorNumber ?? 0} /><label class="grid gap-1 text-xs font-bold text-slate-700">New column seats<input name="seatCount" type="number" min="1" max="100" value="10" required class="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm" /></label><button class="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-700 px-2 py-2 text-xs font-bold text-white"><Plus size={14} /> Add column</button>
                  </form>
                </div>
              {:else}
                <div class="grid min-h-44 place-items-center rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center"><div><LayoutGrid class="mx-auto text-emerald-700" size={28} /><p class="mt-2 font-bold text-slate-800">No columns on this floor yet</p><p class="mt-1 text-sm text-slate-500">Add a column from the setup panel.</p></div></div>
              {/if}
            </div>
          </div>
          <aside class="grid content-start gap-4">
            {#if selectedSeatStudent}
              <div class="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <p class="text-xs font-black uppercase tracking-wide text-amber-800">Selected seat</p>
                <h4 class="mt-1 font-extrabold text-forest-950">{selectedSeatStudent.name}</h4>
                <p class="mt-1 text-sm text-slate-600">Floor {selectedSeatStudent.floorNumber} · Seat {selectedSeatStudent.seatNumber} · {selectedSeatStudent.mobile || 'No mobile'}</p>
                <form method="POST" action="?/unassignSeat" class="mt-3" onsubmit={(event) => { if (!confirm(`Remove ${selectedSeatStudent.name} from this seat? Their account and attendance will remain.`)) event.preventDefault(); }}>
                  <input type="hidden" name="studentId" value={selectedSeatStudent.id} />
                  <button class="rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-bold text-red-700">Remove seat assignment</button>
                </form>
              </div>
            {/if}
            <div class="overflow-hidden rounded-2xl border border-slate-200">
              <div class="grid grid-cols-2 bg-slate-100 p-1">
                <button type="button" onclick={() => floorSection = 'columns'} class="rounded-xl px-3 py-2.5 text-sm font-bold {floorSection === 'columns' ? 'bg-emerald-700 text-white shadow-sm' : 'text-slate-600'}"><LayoutGrid class="mr-1 inline" size={15} /> Columns &amp; Seats</button>
                <button type="button" onclick={() => floorSection = 'common'} class="rounded-xl px-3 py-2.5 text-sm font-bold {floorSection === 'common' ? 'bg-emerald-700 text-white shadow-sm' : 'text-slate-600'}"><UsersRound class="mr-1 inline" size={15} /> Common Seats</button>
              </div>
              {#if floorSection === 'columns'}
                <div class="grid gap-4 p-4">
                  <form method="POST" action="?/addFloorColumn" class="grid gap-3">
                    <input type="hidden" name="floorNumber" value={selectedFloor?.floorNumber ?? 0} /><h4 class="font-extrabold text-forest-950">Add column</h4>
                    <label class="grid gap-1 text-xs font-bold">Number of seats<input name="seatCount" type="number" min="1" max="100" value="10" required class="rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-normal" /></label>
                    <button class="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white"><Plus size={16} /> Add column</button>
                  </form>
                  <hr class="border-slate-100" />
                  <form method="POST" action="?/updateFloorColumn" class="grid gap-3">
                    <h4 class="font-extrabold text-forest-950">Update column seats</h4>
                    <label class="grid gap-1 text-xs font-bold">Select column<select name="columnId" bind:value={selectedColumnId} required class="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal">{#each selectedColumns as column}<option value={column.id}>{column.columnName} ({column.seatCount} seats)</option>{/each}</select></label>
                    <label class="grid gap-1 text-xs font-bold">Seats<input name="seatCount" type="number" min="0" max="100" value={selectedColumn?.seatCount ?? 0} required class="rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-normal" /></label>
                    <button disabled={!selectedColumn} class="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-900 disabled:opacity-50"><RefreshCw size={15} /> Update seats</button>
                  </form>
                </div>
              {:else}
                <div class="grid gap-3 p-4">
                  <h4 class="font-extrabold text-forest-950">Shared/common seats</h4><p class="text-sm leading-5 text-slate-500">These seats increase floor capacity but aren’t assigned as numbered student seats.</p>
                  <form method="POST" action="?/saveCommonSeats" class="grid gap-3"><input type="hidden" name="floorNumber" value={selectedFloor?.floorNumber ?? 0} /><label class="grid gap-1 text-xs font-bold">Common seats<input name="commonSeatCount" type="number" min="0" max="500" value={commonSeatCount} required class="rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-normal" /></label><button class="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white">Save common seats</button></form>
                  {#if commonSeatCount}<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">{#each Array.from({ length: Math.min(commonSeatCount, 24) }, (_, index) => index + 1) as seat}<div class="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-2 text-xs font-semibold text-slate-700"><UsersRound size={14} class="text-emerald-700" /> Common {String(seat).padStart(2, '0')}</div>{/each}</div>{#if commonSeatCount > 24}<p class="text-xs text-slate-500">And {commonSeatCount - 24} more common seats.</p>{/if}{/if}
                </div>
              {/if}
            </div>
            <div class="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
              <h4 class="flex items-center gap-2 font-extrabold text-emerald-950"><Armchair size={19} /> Floor summary</h4>
              <dl class="mt-3 grid gap-2 text-sm"><div class="flex justify-between"><dt>Total columns</dt><dd class="font-bold">{selectedColumns.length}</dd></div><div class="flex justify-between"><dt>Numbered seats</dt><dd class="font-bold">{selectedFloor?.seatCount ?? 0}</dd></div><div class="flex justify-between"><dt>Common seats</dt><dd class="font-bold">{commonSeatCount}</dd></div><div class="mt-1 flex justify-between border-t border-emerald-200 pt-2 text-base text-emerald-900"><dt class="font-extrabold">Total capacity</dt><dd class="font-black">{floorCapacity}</dd></div></dl>
            </div>
            <div class="rounded-2xl border border-slate-200 bg-white p-4"><p class="text-xs leading-5 text-slate-500">Student seat numbers keep their current floor numbering. To change a column’s size, move assigned students from that column and later columns first.</p></div>
          </aside>
        </div>
      {:else}
        <div class="grid min-h-48 place-items-center p-6 text-center"><div><Building2 class="mx-auto text-emerald-700" size={30} /><p class="mt-2 font-bold text-slate-800">Create your first floor</p><p class="mt-1 text-sm text-slate-500">Then add columns and numbered seats to match your library.</p></div></div>
      {/if}
    </section>

    <section id="admin-documents" class="mt-6 scroll-mt-5 rounded-3xl border border-emerald-950/10 bg-white p-6">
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
      <div class="mt-7 border-t border-slate-100 pt-5">
        <div class="flex flex-wrap items-end justify-between gap-3"><div><h3 class="font-extrabold text-forest-950">Student documents</h3><p class="mt-1 text-sm text-slate-500">Find a student, check their seat, and open an uploaded document.</p></div><label class="grid gap-1 text-xs font-bold text-slate-600">Search student or file<input bind:value={studentDocumentSearch} placeholder="Name, mobile or file name" class="w-full min-w-64 rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-normal" /></label></div>
        {#if visibleStudentDocs.length}
          <div class="mt-4 grid gap-2">{#each visibleStudentDocs as item (item.id)}<article class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"><div><p class="font-bold text-forest-950">{item.student.name} <span class="font-normal text-slate-500">· Floor {item.student.floorNumber} · Seat {item.student.seatNumber ?? 'Unassigned'}</span></p><p class="mt-1 text-xs capitalize text-slate-500">{item.kind.replace('_', ' ')} · {item.originalName} · {formatFileSize(item.sizeBytes)} · {formatDate(item.createdAt)}</p></div><a href={`/api/library/student-documents/${item.id}`} target="_blank" rel="noopener" class="rounded-lg border border-emerald-700 px-3 py-2 text-sm font-bold text-emerald-900">View document</a></article>{/each}</div>
        {:else}<p class="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">{studentDocumentSearch ? 'No student documents match that search.' : 'No student documents have been uploaded.'}</p>{/if}
      </div>
    </section>

    <section id="admin-fees" class="mt-6 scroll-mt-5 rounded-3xl border border-emerald-950/10 bg-white p-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div class="flex items-center gap-3"><MessageCircle class="text-emerald-700" size={23} /><div><h2 class="font-extrabold text-forest-950">Unpaid fee reminders</h2><p class="text-sm text-slate-500">Sends individual WhatsApp reminders only to students who opted in.</p></div></div>
        <div class="flex flex-wrap items-end gap-3"><label class="grid gap-1 text-sm font-bold">Fee month<input type="month" bind:value={feeMonth} class="rounded-xl border border-slate-300 px-3 py-2 font-normal" /></label><button type="button" onclick={sendReminders} disabled={reminderBusy} class="rounded-xl bg-forest-900 px-5 py-3 font-bold text-white disabled:opacity-60">{reminderBusy ? 'Sending…' : 'Send reminders'}</button></div>
      </div>
      {#if reminderResult}<p role="status" class="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{reminderResult}</p>{/if}
      <div class="mt-5 rounded-2xl bg-amber-50 p-4"><div class="flex flex-wrap items-center justify-between gap-3"><div><p class="font-extrabold text-amber-950">{data.pendingStudents} students have fees due</p><p class="mt-1 text-sm text-amber-900">Outstanding this month: {formatCurrency(data.pendingRevenue)}</p></div><a href="#admin-students" class="rounded-xl border border-amber-300 bg-white px-4 py-2 text-sm font-bold text-amber-950">Review students</a></div>{#if data.pendingStudents}<div class="mt-3 grid gap-2">{#each data.feeBreakdown.filter((student) => student.due > 0).slice(0, 5) as student (student.id)}<div class="flex flex-wrap justify-between gap-2 border-t border-amber-200 pt-2 text-sm"><span class="font-semibold text-amber-950">{student.name} · Seat {student.seatNumber ?? '—'}</span><strong class="text-amber-900">{formatCurrency(student.due)} due</strong></div>{/each}{#if data.pendingStudents > 5}<p class="text-xs text-amber-900">And {data.pendingStudents - 5} more students. Open Students to review all.</p>{/if}</div>{/if}</div>
    </section>

    <section id="admin-students" class="mt-6 scroll-mt-5 rounded-3xl border border-emerald-950/10 bg-white p-6">
      <div class="flex flex-wrap items-end justify-between gap-3"><div class="flex items-center gap-3"><UsersRound class="text-emerald-700" size={23} /><div><h2 class="font-extrabold text-forest-950">Students</h2><p class="text-sm text-slate-500">Search, manage seats, view documents and record fees. Aadhaar is encrypted; only its last four digits appear here.</p></div></div><label class="grid gap-1 text-xs font-bold text-slate-600">Search students<input bind:value={studentSearch} placeholder="Name, mobile or student ID" class="w-full min-w-56 rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-normal" /></label></div>
      {#if visibleMembers.length}
        <div class="mt-5 grid gap-3">
          {#each visibleMembers as member}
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
      {:else}<p class="mt-5 text-sm text-slate-500">{studentSearch ? 'No students match that search.' : 'No student accounts are registered yet.'}</p>{/if}
    </section>
  {:else}
    <p class="mt-6 rounded-2xl bg-amber-50 p-5 text-sm text-amber-900">No library is linked to this account yet.</p>
  {/if}
</main>

<nav class="ks-admin-bottom-nav" aria-label="Library admin navigation">
  <a href="#admin-home"><Building2 size={20} /><span>Home</span></a>
  <a href="#admin-fees"><MessageCircle size={20} /><span>Fees</span></a>
  <a href="#admin-students"><UsersRound size={20} /><span>Students</span></a>
  <a href="#admin-attendance"><CalendarCheck2 size={20} /><span>Attendance</span></a>
  <details class="ks-admin-more">
    <summary><LayoutGrid size={20} /><span>More</span></summary>
    <div class="ks-admin-more-menu">
      <a href="#admin-floor-setup">Floor and seats</a>
      <a href="#admin-documents">Documents</a>
      <a href="#admin-login-activity">Login activity</a>
    </div>
  </details>
</nav>

<style>
  .ks-admin-bottom-nav {
    position: fixed; z-index: 40; left: 50%; bottom: 0; transform: translateX(-50%);
    display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); align-items: stretch;
    width: min(100%, 720px); padding: 7px 8px calc(7px + env(safe-area-inset-bottom));
    border: 1px solid #dce8df; border-bottom: 0; border-radius: 20px 20px 0 0;
    background: rgba(255,255,255,.97); box-shadow: 0 -8px 28px rgba(16,55,31,.12); backdrop-filter: blur(12px);
  }
  .ks-admin-bottom-nav > a, .ks-admin-more summary {
    display: flex; min-width: 0; min-height: 48px; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
    border: 0; border-radius: 12px; background: transparent; color: #657469; text-align: center; text-decoration: none;
    font: inherit; font-size: 10px; font-weight: 700; cursor: pointer;
  }
  .ks-admin-bottom-nav > a:hover, .ks-admin-more summary:hover { color: #087b39; background: #eff8f1; }
  .ks-admin-more { position: relative; }
  .ks-admin-more summary { list-style: none; }
  .ks-admin-more summary::-webkit-details-marker { display: none; }
  .ks-admin-more-menu {
    position: absolute; right: 0; bottom: calc(100% + 12px); display: grid; width: 190px; gap: 3px;
    padding: 7px; border: 1px solid #dce8df; border-radius: 16px; background: #fff; box-shadow: 0 12px 36px rgba(16,55,31,.16);
  }
  .ks-admin-more-menu a { padding: 10px 12px; border-radius: 10px; color: #173c26; font-size: 13px; font-weight: 700; text-decoration: none; }
  .ks-admin-more-menu a:hover { background: #eff8f1; }
  @media (min-width: 960px) { .ks-admin-bottom-nav { bottom: 14px; border-bottom: 1px solid #dce8df; border-radius: 20px; } }
</style>
