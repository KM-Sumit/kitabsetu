<script lang="ts">
  import { ArrowLeft, BookOpen, CalendarCheck, CalendarDays, Download, ReceiptText, Wallet } from 'lucide-svelte';
  import { formatCurrency, formatDate, feeMonthLabel } from '$lib/format';

  let { data } = $props();
</script>

<svelte:head>
  <title>My Fee · KitabSetu</title>
</svelte:head>

<div class="ks-screen">
  <div class="ks-scroll ks-scroll-with-nav fee-scroll">
    <div class="ks-topbar fee-topbar">
      <a class="ks-back" href="/app/home" aria-label="Back to home"><ArrowLeft size={22} /></a>
      <span class="ks-topbar-title">My Fee</span>
      <span class="ks-topbar-spacer"></span>
    </div>

    {#if !data.ready || !data.fee}
      <div class="fee-empty">
        <Wallet size={28} />
        <strong>Membership setup in progress</strong>
        <span>Your fee details will appear here once your student profile is linked.</span>
      </div>
    {:else}
      {@const fee = data.fee}
      {@const latest = fee.latestPayment}
      <section class="fee-hero" class:pending={!fee.paid}>
        <span class="fee-hero-icon"><BookOpen size={26} strokeWidth={2.1} /></span>
        <div class="fee-hero-copy">
          <span class="fee-hero-label">Library Fee</span>
          <strong class="fee-hero-amount">{formatCurrency(latest?.amount ?? fee.monthlyFee)}</strong>
          <span class="fee-status" class:paid={fee.paid}>
            <span class="fee-status-dot"></span>{fee.paid ? 'Paid' : 'Pending'}
          </span>
          <span class="fee-hero-valid">
            {#if fee.validTill}
              Valid till: {formatDate(fee.validTill)}
            {:else}
              Valid for 1 Month
            {/if}
          </span>
        </div>
      </section>

      <section class="ks-card ks-card-pad payment-details">
        <h2>Payment Details</h2>
        <dl>
          <div class="pay-row">
            <dt><span class="pay-icon"><CalendarDays size={18} /></span>Paid On</dt>
            <dd>{latest ? formatDate(latest.paidOn) : '—'}</dd>
          </div>
          <div class="pay-row">
            <dt><span class="pay-icon"><CalendarCheck size={18} /></span>Valid Till</dt>
            <dd>{fee.validTill ? formatDate(fee.validTill) : '—'}</dd>
          </div>
          <div class="pay-row">
            <dt><span class="pay-icon"><ReceiptText size={18} /></span>Transaction ID</dt>
            <dd class="txn">{latest ? latest.transactionId : '—'}</dd>
          </div>
        </dl>
      </section>

      {#if latest}
        <a class="ks-btn ks-btn-outline receipt-btn" href="/app/fee/receipt">
          <Download size={18} /> Download Receipt
        </a>
      {:else}
        <button type="button" class="ks-btn ks-btn-outline receipt-btn" disabled title="Receipt will be available after a fee payment is recorded">
          <Download size={18} /> Download Receipt
        </button>
        <p class="fee-note">Your receipt will be available here after your library records your fee payment.</p>
      {/if}

      {#if fee.payments.length > 1}
        <section class="history-section">
          <h2>Payment History</h2>
          <div class="ks-card history-card">
            {#each fee.payments as payment (payment.id)}
              <a class="history-row" href={`/app/fee/receipt?payment=${encodeURIComponent(payment.id)}`}>
                <span class="history-icon"><ReceiptText size={17} /></span>
                <span class="history-copy">
                  <strong>{feeMonthLabel(payment.feeMonth)} · {formatCurrency(payment.amount)}</strong>
                  <small>{formatDate(payment.paidOn)} · {payment.transactionId}</small>
                </span>
                <Download size={16} class="history-download" />
              </a>
            {/each}
          </div>
        </section>
      {/if}
    {/if}
  </div>
</div>

<style>
  .fee-scroll { padding-top: 4px; }
  .fee-topbar { padding-left: 0; }
  .fee-hero {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-top: 10px;
    padding: 18px 16px;
    border: 1px solid #d5ebdb;
    border-radius: 20px;
    background: linear-gradient(155deg, #f1faf3 0%, #e8f6ec 100%);
    box-shadow: 0 6px 20px rgba(10, 70, 33, 0.05);
  }
  .fee-hero.pending { border-color: #f0e2bd; background: linear-gradient(155deg, #fdfaf0 0%, #f8f2e2 100%); }
  .fee-hero-icon {
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
    flex: none;
    border-radius: 16px;
    background: #dff2e5;
    color: #0b7a38;
  }
  .fee-hero.pending .fee-hero-icon { background: #f8eccb; color: #a67517; }
  .fee-hero-copy { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; }
  .fee-hero-label { font-size: 13.5px; font-weight: 700; color: #1c3324; }
  .fee-hero-amount { margin-top: 1px; font-size: 30px; line-height: 1.12; font-weight: 800; letter-spacing: -0.03em; color: #0b2716; }
  .fee-status { display: inline-flex; align-items: center; gap: 6px; margin-top: 5px; font-size: 12.5px; font-weight: 700; color: #9a6a14; }
  .fee-status-dot { width: 8px; height: 8px; border-radius: 999px; background: #d8961c; }
  .fee-status.paid { color: #0b6b31; }
  .fee-status.paid .fee-status-dot { background: #0e9442; }
  .fee-hero-valid { margin-top: 3px; font-size: 11.5px; color: #5c6f62; }
  .payment-details { margin-top: 16px; padding: 16px 15px 4px; }
  .payment-details h2 { margin: 0 0 4px; font-size: 15.5px; font-weight: 800; letter-spacing: -0.015em; color: #14261a; }
  dl { margin: 0; }
  .pay-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 50px; }
  .pay-row + .pay-row { border-top: 1px solid #eef3ef; }
  dt { display: flex; align-items: center; gap: 10px; font-size: 12.5px; font-weight: 500; color: #465a4c; }
  .pay-icon { display: grid; place-items: center; color: #0e7a3a; }
  dd { margin: 0; font-size: 13px; font-weight: 800; color: #14261a; text-align: right; }
  dd.txn { font-size: 12px; letter-spacing: 0.01em; }
  .receipt-btn { margin-top: 18px; }
  .fee-note { margin: 10px 6px 0; text-align: center; font-size: 11.5px; line-height: 1.45; color: #748478; }
  .history-section { margin-top: 22px; }
  .history-section h2 { margin: 0 0 10px; font-size: 15px; font-weight: 800; color: #14261a; }
  .history-card { overflow: hidden; padding: 0 14px; }
  .history-row { display: flex; align-items: center; gap: 11px; padding: 13px 0; color: inherit; text-decoration: none; }
  .history-row + .history-row { border-top: 1px solid #eef3ef; }
  .history-icon { display: grid; place-items: center; width: 34px; height: 34px; flex: none; border-radius: 10px; background: #e8f5ec; color: #0d7a3a; }
  .history-copy { flex: 1; min-width: 0; }
  .history-copy strong { display: block; font-size: 12.5px; font-weight: 800; color: #162b1e; }
  .history-copy small { display: block; margin-top: 2px; font-size: 10.5px; color: #718075; }
  .history-download { color: #465a4c; flex: none; }
  .fee-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    margin-top: 26px;
    padding: 36px 20px;
    border: 1px dashed #d6e3da;
    border-radius: 18px;
    background: #fbfdfb;
    text-align: center;
    color: #7b8b80;
  }
  .fee-empty strong { font-size: 14px; font-weight: 800; color: #263c2e; }
  .fee-empty span { max-width: 250px; font-size: 12px; line-height: 1.45; }
</style>
