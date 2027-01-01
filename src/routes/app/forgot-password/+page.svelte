<script lang="ts">
  import { ArrowLeft, KeyRound, LifeBuoy } from 'lucide-svelte';
</script>

<svelte:head>
  <title>Forgot Password · KitabSetu</title>
</svelte:head>

<div class="ks-screen ks-screen-white">
  <div class="ks-topbar">
    <a class="ks-back" href="/app/login" aria-label="Back to sign in"><ArrowLeft size={22} /></a>
    <span class="ks-topbar-title">Forgot Password?</span>
    <span class="ks-topbar-spacer"></span>
  </div>

  <div class="ks-scroll forgot-content">
    <div class="icon-wrap"><KeyRound size={34} strokeWidth={1.8} /></div>
    <h1 class="ks-page-title center">Need help signing in?</h1>
    <p class="ks-page-subtitle center">
      Password and PIN resets are handled by your library team. Contact your library to reset your password, then sign in with the temporary password and create a new one.
    </p>

    <div class="ks-card ks-card-pad tip-card">
      <div class="tip-row">
        <span class="ks-icon-tile"><LifeBuoy size={20} /></span>
        <div>
          <strong>Visit or call your library</strong>
          <p>Your library team can reset your password securely. For your safety, passwords are never sent by message.</p>
        </div>
      </div>
    </div>

    <a class="ks-btn ks-btn-primary" href="/app/login" style="margin-top: 24px;">Back to Sign In</a>
    <p class="footer-link">New to KitabSetu? <a class="ks-link" href="/app/register">Create an account</a></p>
  </div>
</div>

<style>
  .forgot-content { display: flex; flex-direction: column; padding-top: 28px; }
  .icon-wrap {
    display: grid;
    place-items: center;
    width: 82px;
    height: 82px;
    margin: 12px auto 22px;
    border-radius: 999px;
    background: #e8f6ec;
    color: #0d7a3a;
  }
  .center { text-align: center; }
  .tip-card { margin-top: 28px; }
  .tip-row { display: flex; align-items: flex-start; gap: 12px; }
  .tip-row strong { display: block; font-size: 13.5px; font-weight: 800; color: #15271c; }
  .tip-row p { margin: 4px 0 0; font-size: 12px; line-height: 1.5; color: #64746a; }
  .footer-link { margin: 18px 0 0; text-align: center; font-size: 12.5px; color: #64746a; }
</style>
