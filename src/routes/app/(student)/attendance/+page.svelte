<script lang="ts">
  import { onDestroy } from 'svelte';
  import { ArrowLeft, Camera, CheckCircle2, Clock3, QrCode, ScanLine } from 'lucide-svelte';

  type DetectorLike = { detect(source: HTMLVideoElement): Promise<Array<{ rawValue: string }>> };
  type DetectorConstructor = new (options?: { formats?: string[] }) => DetectorLike;
  type ScanResponse = { status?: 'checked_in' | 'checked_out'; checkInAt?: string; checkOutAt?: string; message?: string };

  let video = $state<HTMLVideoElement | undefined>(undefined);
  let stream: MediaStream | null = null;
  let cameraBusy = $state(false);
  let busy = $state(false);
  let qrValue = $state('');
  let error = $state('');
  let result = $state('');
  let scanning = $state(false);
  let cancelled = false;

  async function submitScan(value: string) {
    if (busy) return;
    busy = true;
    error = '';
    result = '';
    try {
      const response = await fetch('/api/student/attendance/scan', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ qrValue: value }),
      });
      const body = await response.json().catch(() => ({})) as ScanResponse;
      if (!response.ok) throw new Error(body.message || 'Could not record attendance.');
      result = body.status === 'checked_out' ? 'Checked out successfully. Have a good day!' : 'Checked in successfully. Your library visit has started.';
      await stopCamera();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Could not record attendance. Please try again.';
    } finally { busy = false; }
  }

  async function scanLoop(detector: DetectorLike) {
    while (scanning && !cancelled) {
      const currentVideo = video;
      if (!currentVideo || currentVideo.readyState < 2) break;
      try {
        const found = await detector.detect(currentVideo);
        if (found[0]?.rawValue) { scanning = false; await submitScan(found[0].rawValue); return; }
      } catch { /* Continue scanning through a transient camera frame error. */ }
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  }

  async function startCamera() {
    error = '';
    result = '';
    const Detector = (window as Window & { BarcodeDetector?: DetectorConstructor }).BarcodeDetector;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      error = 'Camera scanning needs HTTPS or localhost. You can paste the QR text below instead.';
      return;
    }
    if (!Detector) {
      error = 'QR camera scanning is not supported by this browser. Update Chrome/Edge or paste the QR text below.';
      return;
    }
    cameraBusy = true;
    try {
      cancelled = false;
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (video) { video.srcObject = stream; await video.play(); }
      scanning = true;
      cameraBusy = false;
      await scanLoop(new Detector({ formats: ['qr_code'] }));
    } catch (cause) {
      await stopCamera();
      error = cause instanceof Error && cause.name === 'NotAllowedError' ? 'Allow camera access in your browser settings, then try again.' : 'Could not open the camera. Paste the QR text below instead.';
    } finally { cameraBusy = false; }
  }

  async function stopCamera() {
    cancelled = true;
    scanning = false;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    if (video) video.srcObject = null;
  }

  onDestroy(() => { void stopCamera(); });
</script>

<svelte:head><title>Attendance scan · KitabSetu</title></svelte:head>
<main class="mx-auto min-h-screen max-w-xl px-4 py-6 pb-32 sm:px-6">
  <a href="/app/home" class="inline-flex items-center gap-2 text-sm font-bold text-emerald-900"><ArrowLeft size={18} /> Student home</a>
  <header class="mt-7">
    <div class="grid size-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-800"><QrCode size={25} /></div>
    <p class="mt-4 text-xs font-extrabold uppercase tracking-[.18em] text-emerald-700">Library visit</p>
    <h1 class="mt-1 text-3xl font-black text-forest-950">Scan attendance QR</h1>
    <p class="mt-2 leading-6 text-slate-600">Scan the permanent QR displayed at your library entrance. Scan it again when you leave to check out.</p>
  </header>

  <section class="mt-6 overflow-hidden rounded-3xl border border-emerald-100 bg-white p-4 shadow-sm sm:p-5">
    {#if scanning}
      <div class="relative overflow-hidden rounded-2xl bg-slate-950">
        <video bind:this={video} class="aspect-[4/5] max-h-[480px] w-full object-cover" autoplay playsinline muted></video>
        <div class="pointer-events-none absolute inset-0 grid place-items-center"><div class="size-56 rounded-3xl border-2 border-white shadow-[0_0_0_999px_rgba(0,0,0,.32)]"></div></div>
        <p class="absolute inset-x-3 bottom-3 rounded-xl bg-black/65 px-3 py-2 text-center text-sm font-semibold text-white">Hold the library QR inside the frame</p>
      </div>
      <button type="button" onclick={() => void stopCamera()} class="mt-3 w-full rounded-xl border border-slate-300 px-4 py-3 font-bold text-slate-700">Stop camera</button>
    {:else}
      <button type="button" disabled={cameraBusy || busy} onclick={() => void startCamera()} class="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-800 px-4 py-4 font-extrabold text-white hover:bg-emerald-900 disabled:opacity-60"><Camera size={19} />{cameraBusy ? 'Opening camera…' : 'Open camera to scan'}</button>
      <div class="my-5 flex items-center gap-3 text-xs font-bold uppercase tracking-wider text-slate-400"><span class="h-px flex-1 bg-slate-200"></span>or enter QR text<span class="h-px flex-1 bg-slate-200"></span></div>
      <form onsubmit={(event) => { event.preventDefault(); void submitScan(qrValue.trim()); }} class="grid gap-2">
        <label for="qr-text" class="text-sm font-bold text-slate-700">QR value</label>
        <input id="qr-text" bind:value={qrValue} autocomplete="off" placeholder="KITABSETU-ENTRY:…" class="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm focus:border-emerald-600 focus:outline-none" />
        <button disabled={busy || !qrValue.trim()} class="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-800 px-4 py-3 font-bold text-emerald-900 disabled:opacity-50"><ScanLine size={17} />{busy ? 'Saving attendance…' : 'Submit scan'}</button>
      </form>
    {/if}
    {#if error}<p role="alert" class="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm leading-5 text-red-800">{error}</p>{/if}
    {#if result}<p role="status" class="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold leading-5 text-emerald-900"><CheckCircle2 size={19} class="mt-0.5 shrink-0" />{result}</p>{/if}
  </section>
  <aside class="mt-4 flex gap-3 rounded-2xl bg-emerald-50 p-4 text-sm leading-5 text-emerald-950"><Clock3 size={19} class="mt-0.5 shrink-0" /><p>Check-in and check-out times are saved to your attendance history. Camera access is only used to read the QR code.</p></aside>
</main>
