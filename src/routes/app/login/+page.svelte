<script lang="ts">
  import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Phone, UserRound } from 'lucide-svelte';
  import Logo from '$lib/components/app/Logo.svelte';
  let { data, form } = $props();
  let showPassword = $state(false);
  let identifier = $state('');
  $effect(() => {
    if (form?.identifier !== undefined) identifier = form.identifier;
  });
</script>

<svelte:head>
  <title>Welcome Back · KitabSetu</title>
</svelte:head>

<div class="ks-screen ks-screen-white login-screen">
  <div class="ks-topbar">
    <a class="ks-back" href="/app/get-started" aria-label="Back"><ArrowLeft size={22} /></a>
    <span class="ks-topbar-spacer"></span>
  </div>

  <div class="login-content">
    <div class="brand-mini">
      <Logo size={30} />
      <span>KitabSetu</span>
    </div>

    <h1>Welcome Back <span aria-hidden="true">👋</span></h1>
    <p class="ks-page-subtitle center">
      {data.role === 'team' ? 'Sign in to your library team account' : 'Sign in to your student account'}
    </p>

    {#if data.registered}
      <p class="ks-alert ks-alert-success" role="status">Registration received. Sign in once your library activates your membership.</p>
    {/if}
    {#if form?.error}
      <p class="ks-alert ks-alert-error" role="alert">{form.error}</p>
    {/if}

    <form method="POST" class="login-form">
      <label class="ks-field">
        <span class="ks-field-icon"><Phone size={19} /></span>
        <span class="ks-field-inner">
          <span class="ks-field-label">{data.role === 'team' ? 'Email, Mobile or Username' : 'Mobile Number'}</span>
          <input
            name="identifier"
            type="text"
            inputmode={data.role === 'team' ? 'text' : 'tel'}
            autocomplete="username"
            placeholder={data.role === 'team' ? 'Email, mobile or username' : '9876543210'}
            bind:value={identifier}
            required
          />
        </span>
      </label>

      <label class="ks-field">
        <span class="ks-field-icon"><LockKeyhole size={18} /></span>
        <span class="ks-field-inner">
          <span class="ks-field-label">Password</span>
          <input
            name="password"
            type={showPassword ? 'text' : 'password'}
            autocomplete="current-password"
            placeholder="••••••••"
            required
          />
        </span>
        <button type="button" class="ks-field-action" onclick={() => (showPassword = !showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>
          {#if showPassword}<EyeOff size={19} />{:else}<Eye size={19} />{/if}
        </button>
      </label>

      <div class="forgot-row">
        <a class="ks-link" href="/app/forgot-password">Forgot Password?</a>
      </div>

      <button class="ks-btn ks-btn-primary" type="submit">
        Sign In <ArrowRight size={18} />
      </button>
    </form>

    <a class="create-card" href="/app/register">
      <span class="create-icon"><UserRound size={20} /></span>
      <span>
        <strong>New to KitabSetu?</strong>
        <small>Create your account</small>
      </span>
      <ArrowRight size={17} class="create-arrow" />
    </a>
  </div>
</div>

<style>
  .login-content {
    display: flex;
    flex-direction: column;
    flex: 1;
    padding: 4px 22px calc(28px + env(safe-area-inset-bottom));
  }
  .brand-mini {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    margin-top: 4px;
    font-size: 16px;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #0b3820;
  }
  h1 {
    margin: 22px 0 0;
    text-align: center;
    font-size: 25px;
    font-weight: 800;
    letter-spacing: -0.025em;
    color: #111c15;
  }
  .center { text-align: center; }
  .login-form { display: grid; gap: 13px; margin-top: 24px; }
  .forgot-row { display: flex; justify-content: flex-end; margin-top: -2px; font-size: 12.5px; }
  .create-card {
    display: flex;
    align-items: center;
    gap: 11px;
    margin-top: 22px;
    padding: 14px;
    border: 1px solid #e4ebe6;
    border-radius: 15px;
    background: #f5f8f6;
    color: inherit;
    text-decoration: none;
  }
  .create-icon {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    flex: none;
    border-radius: 999px;
    background: #e5f4e9;
    color: #0e7a3a;
  }
  .create-card strong { display: block; font-size: 13px; font-weight: 800; color: #16271c; }
  .create-card small { display: block; margin-top: 2px; font-size: 12px; color: #62736a; }
  .create-arrow { margin-left: auto; color: #607368; }
</style>
