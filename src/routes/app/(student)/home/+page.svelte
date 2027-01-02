<script lang="ts">
  import {
    ArrowRight, Bell, BookOpen, CalendarCheck, ChevronRight, FileText, FolderOpen,
    Flame, IndianRupee, Info, Menu, Sparkles, UserRound, Wallet, X,
  } from 'lucide-svelte';
  import Logo from '$lib/components/app/Logo.svelte';
  import DocumentRow from '$lib/components/app/DocumentRow.svelte';
  import { formatDate } from '$lib/format';

  let { data } = $props();
  let menuOpen = $state(false);
  let noticesOpen = $state(false);

  const firstName = $derived(data.ready ? data.user.name.trim().split(/\s+/)[0] : 'Student');
  const active = $derived(data.ready && data.student.status === 'approved');
  const validTill = $derived(data.ready ? data.fee.validTill : null);
  const memberSub = $derived(
    !data.ready ? '' : active
      ? (validTill ? `Valid till: ${formatDate(validTill)}` : 'Membership approved')
      : 'Waiting for library approval',
  );
</script>

<svelte:head>
  <title>Home · KitabSetu</title>
</svelte:head>

{#if !data.ready}
  <div class="ks-screen">
    <div class="ks-scroll setup-empty">
      <div class="empty-icon"><BookOpen size={30} /></div>
      <h1>Membership setup in progress</h1>
      <p>Your student profile is not linked yet. Contact your library team or sign out and register again.</p>
      <form method="POST" action="/api/logout">
        <input type="hidden" name="next" value="/app/login" />
        <button class="ks-btn ks-btn-light" type="submit">Sign Out</button>
      </form>
    </div>
  </div>
{:else}
  <div class="ks-screen home-screen">
    <div class="ks-scroll ks-scroll-with-nav home-scroll">
      <header class="home-header">
        <button type="button" class="home-icon-btn" onclick={() => { menuOpen = !menuOpen; noticesOpen = false; }} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen}>
          {#if menuOpen}<X size={21} />{:else}<Menu size={22} />{/if}
        </button>
        <a class="home-brand" href="/app/home">
          <Logo size={26} />
          <span>
            <strong>KitabSetu</strong>
            <small>Student</small>
          </span>
        </a>
        <button type="button" class="home-icon-btn bell-btn" onclick={() => { noticesOpen = !noticesOpen; menuOpen = false; }} aria-label="Notices" aria-expanded={noticesOpen}>
          <Bell size={21} />
          {#if data.notices.length}<span class="bell-dot"></span>{/if}
        </button>
      </header>

      {#if menuOpen}
        <nav class="quick-panel ks-fade-up" aria-label="Account menu">
          <a href="/app/profile"><UserRound size={17} /> My Profile <ChevronRight size={16} /></a>
          <a href="/app/library"><Info size={17} /> Library Info <ChevronRight size={16} /></a>
          <a href="/app/settings"><Wallet size={17} /> Settings <ChevronRight size={16} /></a>
          <a href="/app/support"><Bell size={17} /> Help &amp; Support <ChevronRight size={16} /></a>
        </nav>
      {/if}

      {#if noticesOpen}
        <section class="notice-panel ks-fade-up" aria-label="Notices">
          <h2>Notices</h2>
          {#if data.notices.length}
            <div class="notice-list">
              {#each data.notices.slice(0, 4) as notice}
                <article>
                  <strong>{notice.title}</strong>
                  <p>{notice.message}</p>
                  <small>{formatDate(notice.createdAt)}</small>
                </article>
              {/each}
            </div>
          {:else}
            <p class="notice-empty">No notices from your library yet.</p>
          {/if}
        </section>
      {/if}

      <h1 class="greeting">{data.greeting}, {firstName} <span aria-hidden="true">👋</span></h1>
      <p class="greeting-sub">Here’s your library at a glance.</p>

      <section class="member-card" class:pending={!active}>
        <span class="member-icon"><BookOpen size={25} strokeWidth={2.1} /></span>
        <div class="member-copy">
          <h2>{active ? 'Membership Active' : 'Membership Pending'}</h2>
          <p>{memberSub}</p>
        </div>
      </section>

      <div class="stats-grid">
        <a class="stat-card" href="/app/attendance">
          <span class="stat-icon green"><CalendarCheck size={20} strokeWidth={2.1} /></span>
          <strong>My Attendance</strong>
          <span class="stat-value">{data.attendancePercent}%</span>
          <span class="text-xs font-bold text-emerald-800">Scan library QR →</span>
        </a>
        <a class="stat-card" href="/app/fee">
          <span class="stat-icon amber"><IndianRupee size={20} strokeWidth={2.2} /></span>
          <strong>My Fee</strong>
          <span class="stat-value">{data.fee.paid ? 'Paid' : 'Pending'}</span>
        </a>
        <a class="stat-card" href="/app/documents">
          <span class="stat-icon green"><FolderOpen size={20} strokeWidth={2.1} /></span>
          <strong>Documents</strong>
          <span class="stat-value">{data.documents.length} {data.documents.length === 1 ? 'File' : 'Files'}</span>
        </a>
        <a class="stat-card" href="/app/library">
          <span class="stat-icon green"><Info size={20} strokeWidth={2.2} /></span>
          <strong>Library Info</strong>
          <span class="stat-value stat-value-sm">Timing &amp; Rules</span>
        </a>
      </div>

      <section class="home-highlight streak-highlight" aria-label="Attendance streak">
        <span class="highlight-icon streak-icon"><Flame size={23} strokeWidth={2.2} /></span>
        <div class="highlight-copy">
          <h2>Attendance streak</h2>
          <p>{data.attendanceStreak ? `${data.attendanceStreak} ${data.attendanceStreak === 1 ? 'day' : 'days'} in a row. Keep your routine going.` : 'Check in on consecutive days to start a streak.'}</p>
        </div>
        <strong class="streak-count"><span>{data.attendanceStreak}</span><small>days</small></strong>
      </section>

      <section class="home-highlight thought-highlight" aria-label="Today’s thought">
        <span class="highlight-icon thought-icon"><Sparkles size={21} strokeWidth={2.1} /></span>
        <div class="highlight-copy">
          <h2>Today’s thought</h2>
          <p>“Dream is not that which you see while sleeping, it is something that does not let you sleep.”</p>
          <small>— A. P. J. Abdul Kalam</small>
        </div>
      </section>

      <section class="latest-section">
        <div class="latest-head">
          <h2>Latest Documents</h2>
          <a href="/app/documents">View All <ArrowRight size={14} /></a>
        </div>
        {#if data.documents.length}
          <div class="ks-card doc-card">
            {#each data.documents.slice(0, 3) as doc (doc.id)}
              <DocumentRow {doc} />
            {/each}
          </div>
        {:else}
          <div class="ks-card empty-docs">
            <FileText size={20} />
            <span>No documents uploaded by your library yet.</span>
          </div>
        {/if}
      </section>
    </div>
  </div>
{/if}

<style>
  .home-scroll { padding-top: 6px; }
  .home-header { display: grid; grid-template-columns: 42px 1fr 42px; align-items: center; padding: 6px 0 4px; }
  .home-icon-btn {
    position: relative;
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: #14271b;
    cursor: pointer;
  }
  .home-icon-btn:hover { background: #eaf3ec; }
  .home-brand { display: flex; align-items: center; justify-content: center; gap: 7px; color: inherit; text-decoration: none; }
  .home-brand span { display: flex; flex-direction: column; line-height: 1.12; }
  .home-brand strong { font-size: 16.5px; font-weight: 800; letter-spacing: -0.02em; color: #0f2c1a; }
  .home-brand small { font-size: 9.5px; font-weight: 600; color: #6b7a6f; letter-spacing: 0.01em; }
  .bell-btn { justify-self: end; }
  .bell-dot { position: absolute; top: 7px; right: 8px; width: 7px; height: 7px; border: 1.5px solid var(--ks-bg); border-radius: 999px; background: #e04a3f; }
  .quick-panel {
    display: grid;
    margin: 8px 0 4px;
    padding: 6px;
    border: 1px solid var(--ks-line);
    border-radius: 16px;
    background: #fff;
    box-shadow: 0 12px 28px rgba(10, 48, 25, 0.08);
  }
  .quick-panel a {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 11px 10px;
    border-radius: 10px;
    color: #23382a;
    font-size: 13px;
    font-weight: 700;
    text-decoration: none;
  }
  .quick-panel a:hover { background: #f4f9f5; }
  .quick-panel a svg:last-child { margin-left: auto; color: #7a897e; }
  .notice-panel { margin: 8px 0 4px; padding: 13px 14px; border: 1px solid #d9eadd; border-radius: 16px; background: #f5fbf7; }
  .notice-panel h2 { margin: 0 0 8px; font-size: 13px; font-weight: 800; color: #142a1c; }
  .notice-list { display: grid; gap: 9px; }
  .notice-list article { padding: 9px 11px; border-radius: 11px; background: #fff; border: 1px solid #e7f0ea; }
  .notice-list strong { display: block; font-size: 12.5px; font-weight: 800; color: #173021; }
  .notice-list p { margin: 3px 0 0; font-size: 11.5px; line-height: 1.45; color: #58695d; }
  .notice-list small { display: block; margin-top: 4px; font-size: 10px; color: #87958b; }
  .notice-empty { margin: 0; font-size: 12px; color: #65746a; }
  .greeting { margin: 20px 0 0; font-size: 22.5px; line-height: 1.22; font-weight: 800; letter-spacing: -0.025em; color: #111c15; }
  .greeting span { font-size: 21px; }
  .greeting-sub { margin: 5px 0 0; font-size: 13px; color: #65746a; }
  .member-card {
    display: flex;
    align-items: center;
    gap: 13px;
    margin-top: 18px;
    padding: 16px 15px;
    border: 1px solid #d5ebdb;
    border-radius: 18px;
    background: linear-gradient(155deg, #f0faf2 0%, #e7f5eb 100%);
    box-shadow: 0 4px 16px rgba(10, 70, 33, 0.045);
  }
  .member-card.pending { border-color: #f0e2bd; background: linear-gradient(155deg, #fdfaf0 0%, #f8f2e2 100%); }
  .member-icon {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    flex: none;
    border-radius: 14px;
    background: linear-gradient(160deg, #0d7a3a 0%, #075b2a 100%);
    color: #fff;
    box-shadow: 0 6px 14px rgba(7, 91, 42, 0.22);
  }
  .member-card.pending .member-icon { background: linear-gradient(160deg, #b9811f, #966614); box-shadow: 0 6px 14px rgba(150, 102, 20, 0.2); }
  .member-copy h2 { margin: 0; font-size: 16.5px; font-weight: 800; letter-spacing: -0.015em; color: #102619; }
  .member-copy p { margin: 3px 0 0; font-size: 12.5px; color: #506658; }
  .stats-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 16px; }
  .stat-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    min-height: 104px;
    padding: 13px 13px 12px;
    border: 1px solid #e7eee9;
    border-radius: 16px;
    background: #fbfdfb;
    color: inherit;
    text-decoration: none;
    box-shadow: 0 2px 8px rgba(10, 48, 25, 0.025);
  }
  a.stat-card:hover { border-color: #c6e1cf; background: #f6fbf7; }
  .stat-icon { display: grid; place-items: center; width: 27px; height: 27px; margin-bottom: 9px; }
  .stat-icon.green { color: #0f9442; }
  .stat-icon.amber { color: #e4a11b; }
  .stat-card strong { font-size: 12.5px; font-weight: 700; color: #263a2c; line-height: 1.25; }
  .stat-value { margin-top: 3px; font-size: 15.5px; font-weight: 800; letter-spacing: -0.015em; color: #12261a; }
  .stat-value-sm { font-size: 12.5px; font-weight: 700; color: #3d5344; }
  .home-highlight { display: flex; align-items: center; gap: 12px; padding: 14px; border: 1px solid #dceae0; border-radius: 16px; }
  .streak-highlight { margin-top: 14px; background: #fff5ed; border-color: #f5d0b3; }
  .thought-highlight { margin-top: 10px; background: #eef8f0; }
  .highlight-icon { display: grid; place-items: center; width: 42px; height: 42px; flex: none; border-radius: 13px; }
  .streak-icon { background: #ffe5d1; color: #e66c17; }
  .thought-icon { background: #fff; color: #0c7a39; }
  .highlight-copy { min-width: 0; flex: 1; }
  .highlight-copy h2 { margin: 0; font-size: 14px; font-weight: 800; color: #183221; }
  .highlight-copy p { margin: 3px 0 0; color: #5b6d60; font-size: 11.5px; line-height: 1.45; }
  .highlight-copy small { display: block; margin-top: 4px; color: #5b6d60; font-size: 10.5px; font-weight: 700; }
  .streak-count { display: flex; flex: none; flex-direction: column; align-items: center; color: #df6516; line-height: 1; }
  .streak-count span { font-size: 27px; font-weight: 900; }
  .streak-count small { margin-top: 3px; color: #8d5d3b; font-size: 10px; font-weight: 700; }
  .latest-section { margin-top: 22px; }
  .latest-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
  .latest-head h2 { margin: 0; font-size: 16px; font-weight: 800; letter-spacing: -0.015em; color: #111c15; }
  .latest-head a { display: inline-flex; align-items: center; gap: 4px; color: #0c7a39; font-size: 12.5px; font-weight: 700; text-decoration: none; }
  .doc-card { padding: 4px 14px; }
  .doc-card :global(.ks-doc-row:first-child) { border-top: 0; }
  .empty-docs { display: flex; align-items: center; gap: 10px; padding: 18px 16px; font-size: 12.5px; color: #65746a; }
  .setup-empty { display: flex; flex: 1; flex-direction: column; align-items: center; justify-content: center; gap: 10px; text-align: center; padding-top: 70px; }
  .empty-icon { display: grid; place-items: center; width: 74px; height: 74px; border-radius: 999px; background: #e8f6ec; color: #0c7a39; }
  .setup-empty h1 { margin: 8px 0 0; font-size: 20px; font-weight: 800; color: #14261a; }
  .setup-empty p { margin: 0 0 10px; max-width: 280px; font-size: 13px; line-height: 1.5; color: #65746a; }
  .setup-empty form { width: 100%; max-width: 260px; }
</style>
