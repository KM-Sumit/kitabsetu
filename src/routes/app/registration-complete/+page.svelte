<script lang="ts">
  import { ArrowRight, BookOpen, CalendarCheck, CalendarDays, Check, ReceiptText } from 'lucide-svelte';
  import { formatCurrency, formatDate } from '$lib/format';
  import Logo from '$lib/components/app/Logo.svelte';
  let { data } = $props();
</script>

<svelte:head>
  <title>Registration Complete · KitabSetu</title>
</svelte:head>

<div class="ks-screen ks-screen-white complete-screen">
  <div class="complete-content">
    <div class="brand-mini">
      <Logo size={30} />
      <span>KitabSetu</span>
    </div>

    {#if data.ready}
      <div class="burst" aria-hidden="true">
        <span class="ray r1"></span><span class="ray r2"></span><span class="ray r3"></span>
        <span class="ray r4"></span><span class="ray r5"></span><span class="ray r6"></span>
        <span class="ray r7"></span><span class="ray r8"></span>
        <span class="burst-dot d1"></span><span class="burst-dot d2"></span><span class="burst-dot d3"></span>
        <div class="complete-icon"><Check size={42} strokeWidth={3.4} /></div>
      </div>

      <h1>Registration Complete!</h1>
      <p class="complete-sub">
        {#if data.fee.latestPayment}
          Your account has been created and the library fee has been paid.
        {:else}
          Your account has been created. Your library will confirm your fee payment.
        {/if}
      </p>

      <div class="ks-card details-card">
        <h2>Payment Details</h2>
        <dl>
          <div class="detail-row">
            <dt><span class="detail-icon"><BookOpen size={18} /></span>Library Fee</dt>
            <dd>{formatCurrency(data.fee.latestPayment?.amount ?? data.fee.monthlyFee)}</dd>
          </div>
          <div class="detail-row">
            <dt><span class="detail-icon"><CalendarDays size={18} /></span>Paid On</dt>
            <dd>{data.fee.latestPayment ? formatDate(data.fee.latestPayment.paidOn) : 'Pending'}</dd>
          </div>
          <div class="detail-row">
            <dt><span class="detail-icon"><CalendarCheck size={18} /></span>Valid Till</dt>
            <dd>{data.fee.latestPayment ? formatDate(data.fee.validTill) : 'Pending'}</dd>
          </div>
          <div class="detail-row">
            <dt><span class="detail-icon"><ReceiptText size={18} /></span>Transaction ID</dt>
            <dd class="txn">{data.fee.latestPayment?.transactionId ?? 'Pending'}</dd>
          </div>
        </dl>
      </div>

      <p class="student-line">Student ID <strong>{data.membershipCode}</strong> · {data.libraryName}</p>

      <a class="ks-btn ks-btn-primary complete-btn" href="/app/home">Go to Dashboard <ArrowRight size={18} /></a>
    {:else}
      <div class="complete-icon solo"><Check size={42} strokeWidth={3.4} /></div>
      <h1>Account Created</h1>
      <p class="complete-sub">Your membership details are still being set up. Please check your dashboard in a moment.</p>
      <a class="ks-btn ks-btn-primary complete-btn" href="/app/home">Go to Dashboard <ArrowRight size={18} /></a>
    {/if}
  </div>
</div>

<style>
  .complete-screen { background: #fff; }
  .complete-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    flex: 1;
    padding: 18px 22px calc(28px + env(safe-area-inset-bottom));
    text-align: center;
  }
  .brand-mini { display: flex; align-items: center; gap: 7px; font-size: 15px; font-weight: 800; letter-spacing: -0.02em; color: #0b3820; }
  .burst { position: relative; width: 128px; height: 128px; margin-top: 24px; display: grid; place-items: center; }
  .complete-icon {
    position: relative;
    z-index: 2;
    display: grid;
    place-items: center;
    width: 86px;
    height: 86px;
    border-radius: 999px;
    background: linear-gradient(160deg, #1db156 0%, #0a7a39 100%);
    color: #fff;
    box-shadow: 0 16px 34px rgba(11, 122, 56, 0.32);
  }
  .complete-icon.solo { margin-top: 50px; }
  .ray { position: absolute; left: 50%; top: 50%; width: 4px; height: 14px; border-radius: 999px; transform-origin: 50% 50%; }
  .ray.r1 { background: #f5b82e; transform: rotate(0deg) translateY(-58px); }
  .ray.r2 { background: #2bb673; transform: rotate(45deg) translateY(-58px); }
  .ray.r3 { background: #d8dde0; transform: rotate(90deg) translateY(-58px); }
  .ray.r4 { background: #2b96c9; transform: rotate(135deg) translateY(-58px); }
  .ray.r5 { background: #f08a24; transform: rotate(180deg) translateY(-58px); }
  .ray.r6 { background: #74c043; transform: rotate(225deg) translateY(-58px); }
  .ray.r7 { background: #c8d2d6; transform: rotate(270deg) translateY(-58px); }
  .ray.r8 { background: #189e88; transform: rotate(315deg) translateY(-58px); }
  .burst-dot { position: absolute; width: 6px; height: 6px; border-radius: 999px; }
  .d1 { top: 10px; left: 16px; background: #f5b82e; }
  .d2 { bottom: 12px; right: 14px; background: #2bb673; }
  .d3 { top: 24px; right: 10px; background: #2b96c9; }
  h1 { margin: 16px 0 0; font-size: 25px; font-weight: 800; letter-spacing: -0.028em; color: #111c15; }
  .complete-sub { margin: 8px 0 0; max-width: 310px; font-size: 13px; line-height: 1.5; color: #65746a; }
  .details-card { width: 100%; margin-top: 24px; padding: 17px 16px 6px; text-align: left; }
  .details-card h2 { margin: 0 0 6px; font-size: 14.5px; font-weight: 800; color: #14261a; }
  dl { margin: 0; }
  .detail-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; }
  .detail-row + .detail-row { border-top: 1px solid #eef3ef; }
  dt { display: flex; align-items: center; gap: 10px; font-size: 12.5px; font-weight: 500; color: #465a4c; }
  .detail-icon { display: grid; place-items: center; color: #0e7a3a; }
  dd { margin: 0; font-size: 13px; font-weight: 800; color: #14261a; text-align: right; }
  dd.txn { font-size: 12px; letter-spacing: 0.01em; }
  .student-line { margin: 15px 0 0; font-size: 11.5px; color: #748478; }
  .student-line strong { color: #1d3626; font-weight: 800; }
  .complete-btn { margin-top: auto; width: 100%; }
  .details-card + .student-line + .complete-btn { margin-top: 24px; }
</style>
