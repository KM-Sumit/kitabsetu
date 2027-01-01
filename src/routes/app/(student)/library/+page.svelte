<script lang="ts">
  import { ArrowLeft, Armchair, Bell, Building2, Clock3, Info, MapPin, ScrollText, UserRound } from 'lucide-svelte';
  import { formatDate } from '$lib/format';

  let { data } = $props();
  const shiftLabels: Record<string, string> = {
    full_day: 'Full day',
    first_half: 'First half',
    second_half: 'Second half',
  };
</script>

<svelte:head>
  <title>Library Info · KitabSetu</title>
</svelte:head>

<div class="ks-screen">
  <div class="ks-scroll library-scroll">
    <div class="ks-topbar library-topbar">
      <a class="ks-back" href="/app/home" aria-label="Back to home"><ArrowLeft size={22} /></a>
      <span class="ks-topbar-title">Library Info</span>
      <span class="ks-topbar-spacer"></span>
    </div>

    {#if !data.ready}
      <p class="ks-alert ks-alert-info">Your student profile is not linked yet. Contact your library team for help.</p>
    {:else}
      <section class="library-hero">
        <span class="library-hero-icon"><Building2 size={26} strokeWidth={2} /></span>
        <div>
          <h1>{data.library.name}</h1>
          <p><MapPin size={14} /> {data.library.place}</p>
        </div>
      </section>

      <section class="ks-card ks-card-pad info-card">
        <h2>Membership &amp; Seat</h2>
        <dl>
          <div class="info-row">
            <dt><UserRound size={17} /> Student ID</dt>
            <dd>{data.student.membershipCode}</dd>
          </div>
          <div class="info-row">
            <dt><Info size={17} /> Membership</dt>
            <dd>{data.student.status === 'approved' ? 'Active' : 'Pending approval'}</dd>
          </div>
          <div class="info-row">
            <dt><Armchair size={17} /> Seat</dt>
            <dd>{data.student.seatNumber ? `Seat ${data.student.seatNumber}` : 'Not allotted yet'}</dd>
          </div>
          <div class="info-row">
            <dt><Building2 size={17} /> Floor</dt>
            <dd>{data.student.seatNumber ? `Floor ${data.student.floorNumber}` : '—'}</dd>
          </div>
          <div class="info-row">
            <dt><Clock3 size={17} /> Shift</dt>
            <dd>{shiftLabels[data.student.seatShift] ?? data.student.seatShift}</dd>
          </div>
        </dl>
      </section>

      <section class="ks-card ks-card-pad rules-card">
        <div class="rules-head"><span class="rules-icon"><ScrollText size={19} /></span><h2>Timing &amp; Rules</h2></div>
        <p>Library timings and rules are shared by your library team. Please contact them for the current schedule and membership rules.</p>
      </section>

      <section class="notices-section">
        <h2><Bell size={17} /> Notices</h2>
        {#if data.notices.length}
          <div class="notice-list">
            {#each data.notices as notice}
              <article class="ks-card notice-item">
                <div class="notice-head">
                  <strong>{notice.title}</strong>
                  <small>{formatDate(notice.createdAt)}</small>
                </div>
                <p>{notice.message}</p>
              </article>
            {/each}
          </div>
        {:else}
          <div class="ks-card notice-empty">
            <Bell size={20} />
            <span>No notices from your library yet.</span>
          </div>
        {/if}
      </section>
    {/if}
  </div>
</div>

<style>
  .library-scroll { padding-top: 4px; padding-bottom: 34px; }
  .library-topbar { padding-left: 0; }
  .library-hero {
    display: flex;
    align-items: center;
    gap: 13px;
    margin-top: 8px;
    padding: 17px 15px;
    border: 1px solid #d5ebdb;
    border-radius: 20px;
    background: linear-gradient(155deg, #f1faf3 0%, #e8f6ec 100%);
  }
  .library-hero-icon { display: grid; place-items: center; width: 52px; height: 52px; flex: none; border-radius: 15px; background: #dff2e5; color: #0b7a38; }
  .library-hero h1 { margin: 0; font-size: 18px; font-weight: 800; letter-spacing: -0.02em; color: #102619; }
  .library-hero p { display: flex; align-items: center; gap: 4px; margin: 4px 0 0; font-size: 12px; color: #566b5c; }
  .info-card { margin-top: 15px; padding: 16px 15px 4px; }
  .info-card h2 { margin: 0 0 4px; font-size: 15px; font-weight: 800; color: #14261a; }
  dl { margin: 0; }
  .info-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 46px; }
  .info-row + .info-row { border-top: 1px solid #eef3ef; }
  dt { display: flex; align-items: center; gap: 9px; font-size: 12.5px; font-weight: 500; color: #465a4c; }
  dt :global(svg) { color: #0e7a3a; }
  dd { margin: 0; font-size: 12.5px; font-weight: 800; color: #14261a; text-align: right; }
  .rules-card { margin-top: 14px; padding: 15px; }
  .rules-head { display: flex; align-items: center; gap: 9px; }
  .rules-icon { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 10px; background: #eef7f1; color: #0d7a3a; }
  .rules-card h2 { margin: 0; font-size: 14.5px; font-weight: 800; color: #14261a; }
  .rules-card p { margin: 9px 0 0; font-size: 12px; line-height: 1.55; color: #5c6f62; }
  .notices-section { margin-top: 20px; }
  .notices-section h2 { display: flex; align-items: center; gap: 7px; margin: 0 0 10px 2px; font-size: 15px; font-weight: 800; color: #14261a; }
  .notices-section h2 :global(svg) { color: #0d7a3a; }
  .notice-list { display: grid; gap: 10px; }
  .notice-item { padding: 13px 14px; }
  .notice-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
  .notice-head strong { font-size: 13px; font-weight: 800; color: #162b1e; }
  .notice-head small { flex: none; font-size: 10px; color: #839187; }
  .notice-item p { margin: 5px 0 0; font-size: 12px; line-height: 1.5; color: #58695d; }
  .notice-empty { display: flex; align-items: center; gap: 10px; padding: 17px 15px; font-size: 12.5px; color: #65746a; }
</style>
