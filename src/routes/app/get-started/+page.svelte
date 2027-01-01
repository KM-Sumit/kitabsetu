<script lang="ts">
  import { ArrowRight, Check, GraduationCap, LibraryBig } from 'lucide-svelte';
  import Logo from '$lib/components/app/Logo.svelte';

  let role = $state<'student' | 'team'>('student');
  const continueHref = $derived(role === 'student' ? '/app/login' : '/app/login?role=team');
</script>

<svelte:head>
  <title>Get Started · KitabSetu</title>
</svelte:head>

<div class="ks-screen ks-screen-white role-screen">
  <div class="role-inner">
    <div class="brand-row">
      <Logo size={34} />
      <span>KitabSetu</span>
    </div>

    <h1>Get Started</h1>
    <p class="ks-page-subtitle center">Choose an option to continue</p>

    <div class="role-list">
      <button type="button" class="role-card" class:selected={role === 'student'} onclick={() => (role = 'student')} aria-pressed={role === 'student'}>
        <span class="role-icon"><GraduationCap size={27} strokeWidth={2} /></span>
        <span class="role-copy">
          <strong>I'm a Student</strong>
          <small>Join library, pay fees, access documents and track attendance.</small>
        </span>
        {#if role === 'student'}
          <span class="role-check" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
        {/if}
      </button>

      <button type="button" class="role-card" class:selected={role === 'team'} onclick={() => (role = 'team')} aria-pressed={role === 'team'}>
        <span class="role-icon"><LibraryBig size={27} strokeWidth={2} /></span>
        <span class="role-copy">
          <strong>I'm a Librarian</strong>
          <small>Manage members, fees, attendance and documents.</small>
        </span>
        {#if role === 'team'}
          <span class="role-check" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
        {/if}
      </button>
    </div>

    <div class="role-cta">
      <a class="ks-btn ks-btn-primary" href={continueHref}>Continue <ArrowRight size={18} /></a>
    </div>
  </div>
</div>

<style>
  .role-screen { justify-content: center; }
  .role-inner {
    display: flex;
    flex-direction: column;
    flex: 1;
    padding: clamp(28px, 8vh, 64px) 22px calc(28px + env(safe-area-inset-bottom));
  }
  .brand-row { display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 18px; font-weight: 800; letter-spacing: -0.02em; color: #0b3820; }
  h1 { margin: 28px 0 0; text-align: center; font-size: 26px; font-weight: 800; letter-spacing: -0.025em; color: #111c15; }
  .center { text-align: center; }
  .role-list { display: grid; gap: 14px; margin-top: 28px; }
  .role-card {
    position: relative;
    display: flex;
    align-items: center;
    gap: 13px;
    width: 100%;
    padding: 16px 14px;
    border: 1.5px solid #e1e9e3;
    border-radius: 16px;
    background: #fff;
    text-align: left;
    cursor: pointer;
    transition: border-color 0.16s ease, background 0.16s ease, box-shadow 0.16s ease;
  }
  .role-card.selected {
    border-color: #1a8a44;
    background: #f4fbf6;
    box-shadow: 0 6px 18px rgba(10, 90, 41, 0.08);
  }
  .role-icon {
    display: grid;
    place-items: center;
    width: 52px;
    height: 52px;
    flex: none;
    border-radius: 14px;
    background: #e7f6ea;
    color: #0b7a38;
  }
  .role-copy { display: flex; flex-direction: column; gap: 3px; padding-right: 20px; }
  .role-copy strong { font-size: 15.5px; font-weight: 800; color: #13231a; line-height: 1.25; }
  .role-copy small { font-size: 11.5px; line-height: 1.42; color: #64746a; }
  .role-check {
    position: absolute;
    top: 12px;
    right: 12px;
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border-radius: 999px;
    background: #12813e;
    color: #fff;
  }
  .role-cta { margin-top: auto; padding-top: 44px; }
</style>
