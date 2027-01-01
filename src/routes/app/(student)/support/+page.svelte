<script lang="ts">
  import { ArrowLeft, ChevronDown, LifeBuoy, LibraryBig, LockKeyhole, UserRound, Wallet } from 'lucide-svelte';

  let { data } = $props();
  const faqs = [
    { q: 'How do I reset my password?', a: 'Your library team can reset your password securely from their workspace. If you remember your current password, you can change it in Settings.' },
    { q: 'How do I pay my library fee?', a: 'Fee payments are recorded for your membership by your library. Open My Fee to see your latest payment status, valid till date and receipt.' },
    { q: 'Where are my study documents?', a: 'Your library uploads notes, books and other documents for students. Open the Documents tab to view and download available files.' },
    { q: 'How do I update my details or photo?', a: 'Open My Profile, then tap My Details to update your address, guardian details and profile photo.' },
    { q: 'My membership shows pending.', a: 'New registrations are reviewed by your library team. Once approved, your membership status updates on the Home screen.' },
  ];
</script>

<svelte:head>
  <title>Help &amp; Support · KitabSetu</title>
</svelte:head>

<div class="ks-screen">
  <div class="ks-scroll support-scroll">
    <div class="ks-topbar support-topbar">
      <a class="ks-back" href="/app/profile" aria-label="Back to profile"><ArrowLeft size={22} /></a>
      <span class="ks-topbar-title">Help &amp; Support</span>
      <span class="ks-topbar-spacer"></span>
    </div>

    <section class="support-hero">
      <span class="support-icon"><LifeBuoy size={28} strokeWidth={1.9} /></span>
      <h1>We’re here to help</h1>
      <p>Find quick answers or reach out to your library team for account help.</p>
    </section>

    {#if data.ready}
      <section class="ks-card ks-card-pad library-help">
        <span class="library-icon"><LibraryBig size={22} /></span>
        <div>
          <strong>Your library team</strong>
          <p>{data.libraryName}{data.libraryPlace ? ` · ${data.libraryPlace}` : ''}</p>
          <small>Share your Student ID <b>{data.membershipCode}</b> when you visit or contact your library for help.</small>
        </div>
      </section>
    {/if}

    <section class="quick-links">
      <a class="quick-link" href="/app/settings"><span class="quick-icon"><LockKeyhole size={18} /></span><span><strong>Reset password</strong><small>Change your password</small></span></a>
      <a class="quick-link" href="/app/fee"><span class="quick-icon"><Wallet size={18} /></span><span><strong>Fee &amp; receipts</strong><small>View payment details</small></span></a>
      <a class="quick-link" href="/app/profile/details"><span class="quick-icon"><UserRound size={18} /></span><span><strong>Profile details</strong><small>Update your info</small></span></a>
    </section>

    <section class="faq-section">
      <h2>Frequently asked questions</h2>
      <div class="ks-card faq-card">
        {#each faqs as faq, index}
          <details class="faq-item" open={index === 0}>
            <summary>
              <span>{faq.q}</span>
              <ChevronDown size={18} class="faq-chevron" />
            </summary>
            <p>{faq.a}</p>
          </details>
        {/each}
      </div>
    </section>

    <p class="support-note">For account-specific issues, your library team is the fastest way to get help.</p>
  </div>
</div>

<style>
  .support-scroll { padding-top: 4px; padding-bottom: 34px; }
  .support-topbar { padding-left: 0; }
  .support-hero { display: flex; flex-direction: column; align-items: center; margin-top: 12px; text-align: center; }
  .support-icon { display: grid; place-items: center; width: 72px; height: 72px; border-radius: 999px; background: #e8f6ec; color: #0d7a3a; }
  .support-hero h1 { margin: 14px 0 0; font-size: 22px; font-weight: 800; letter-spacing: -0.025em; color: #111c15; }
  .support-hero p { margin: 6px 0 0; max-width: 290px; font-size: 13px; line-height: 1.5; color: #65746a; }
  .library-help { display: flex; align-items: flex-start; gap: 12px; margin-top: 20px; }
  .library-icon { display: grid; place-items: center; width: 44px; height: 44px; flex: none; border-radius: 12px; background: #e7f5ea; color: #0c7a39; }
  .library-help strong { display: block; font-size: 13.5px; font-weight: 800; color: #162b1e; }
  .library-help p { margin: 2px 0 0; font-size: 12px; color: #5c6f62; }
  .library-help small { display: block; margin-top: 5px; font-size: 11px; line-height: 1.45; color: #748478; }
  .library-help small b { color: #2a4333; }
  .quick-links { display: grid; gap: 9px; margin-top: 14px; }
  .quick-link {
    display: flex;
    align-items: center;
    gap: 11px;
    padding: 13px 14px;
    border: 1px solid var(--ks-line);
    border-radius: 15px;
    background: #fff;
    color: inherit;
    text-decoration: none;
  }
  .quick-link:hover { border-color: #c6e1cf; }
  .quick-icon { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 10px; background: #eef7f1; color: #0d7a3a; flex: none; }
  .quick-link strong { display: block; font-size: 12.5px; font-weight: 800; color: #183021; }
  .quick-link small { display: block; margin-top: 1px; font-size: 11px; color: #6d7d72; }
  .faq-section { margin-top: 22px; }
  .faq-section h2 { margin: 0 0 10px 2px; font-size: 15px; font-weight: 800; color: #14261a; }
  .faq-card { overflow: hidden; padding: 0 14px; }
  .faq-item { padding: 0; }
  .faq-item + .faq-item { border-top: 1px solid #eef3ef; }
  .faq-item summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 14px 0;
    font-size: 12.5px;
    font-weight: 700;
    color: #1a3323;
    cursor: pointer;
    list-style: none;
  }
  .faq-item summary::-webkit-details-marker { display: none; }
  .faq-chevron { flex: none; color: #6b7a6f; transition: transform 0.16s ease; }
  .faq-item[open] .faq-chevron { transform: rotate(180deg); }
  .faq-item p { margin: -4px 0 14px; padding-right: 14px; font-size: 11.5px; line-height: 1.55; color: #5c6f62; }
  .support-note { margin: 18px 8px 0; text-align: center; font-size: 11px; line-height: 1.45; color: #88968d; }
</style>
