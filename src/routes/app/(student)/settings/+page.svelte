<script lang="ts">
  import { ArrowLeft, Bell, Check, Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-svelte';
  import { enhance } from '$app/forms';

  let { data, form } = $props();
  let showCurrent = $state(false);
  let showNew = $state(false);
  let savingPassword = $state(false);
  let savingPref = $state(false);
</script>

<svelte:head>
  <title>Settings · KitabSetu</title>
</svelte:head>

<div class="ks-screen">
  <div class="ks-scroll settings-scroll">
    <div class="ks-topbar settings-topbar">
      <a class="ks-back" href="/app/profile" aria-label="Back to profile"><ArrowLeft size={22} /></a>
      <span class="ks-topbar-title">Settings</span>
      <span class="ks-topbar-spacer"></span>
    </div>

    {#if !data.ready}
      <p class="ks-alert ks-alert-info">Your student profile is not linked yet. Contact your library team for help.</p>
    {:else}
      <section class="settings-section">
        <h2>Change Password</h2>
        <div class="ks-card ks-card-pad">
          {#if form?.passwordError}
            <p class="ks-alert ks-alert-error section-alert" role="alert">{form.passwordError}</p>
          {/if}
          {#if form?.passwordSuccess}
            <p class="ks-alert ks-alert-success section-alert" role="status"><Check size={15} /> {form.passwordSuccess}</p>
          {/if}
          <form method="POST" action="?/changePassword" class="settings-form" use:enhance={() => {
            savingPassword = true;
            return async ({ update }) => { await update(); savingPassword = false; };
          }}>
            <label class="ks-field">
              <span class="ks-field-icon"><LockKeyhole size={18} /></span>
              <span class="ks-field-inner">
                <span class="ks-field-label">Current Password <span class="req">*</span></span>
                <input name="currentPassword" type={showCurrent ? 'text' : 'password'} autocomplete="current-password" required />
              </span>
              <button type="button" class="ks-field-action" onclick={() => (showCurrent = !showCurrent)} aria-label={showCurrent ? 'Hide current password' : 'Show current password'}>
                {#if showCurrent}<EyeOff size={18} />{:else}<Eye size={18} />{/if}
              </button>
            </label>
            <label class="ks-field">
              <span class="ks-field-icon"><ShieldCheck size={18} /></span>
              <span class="ks-field-inner">
                <span class="ks-field-label">New Password <span class="req">*</span></span>
                <input name="newPassword" type={showNew ? 'text' : 'password'} autocomplete="new-password" minlength="6" placeholder="At least 6 characters" required />
              </span>
              <button type="button" class="ks-field-action" onclick={() => (showNew = !showNew)} aria-label={showNew ? 'Hide new password' : 'Show new password'}>
                {#if showNew}<EyeOff size={18} />{:else}<Eye size={18} />{/if}
              </button>
            </label>
            <label class="ks-field">
              <span class="ks-field-icon"><LockKeyhole size={18} /></span>
              <span class="ks-field-inner">
                <span class="ks-field-label">Confirm New Password <span class="req">*</span></span>
                <input name="confirmPassword" type={showNew ? 'text' : 'password'} autocomplete="new-password" minlength="6" required />
              </span>
            </label>
            <button class="ks-btn ks-btn-primary" type="submit" disabled={savingPassword}>
              {savingPassword ? 'Updating…' : 'Update Password'}
            </button>
          </form>
        </div>
      </section>

      <section class="settings-section">
        <h2>Notifications</h2>
        <div class="ks-card ks-card-pad">
          {#if form?.prefError}
            <p class="ks-alert ks-alert-error section-alert" role="alert">{form.prefError}</p>
          {/if}
          {#if form?.prefSuccess}
            <p class="ks-alert ks-alert-success section-alert" role="status"><Check size={15} /> {form.prefSuccess}</p>
          {/if}
          <form method="POST" action="?/updatePreferences" use:enhance={() => {
            savingPref = true;
            return async ({ update }) => { await update(); savingPref = false; };
          }}>
            <label class="pref-row">
              <span class="ks-icon-tile"><Bell size={19} /></span>
              <span class="pref-copy">
                <strong>WhatsApp fee reminders</strong>
                <small>Receive fee reminders on your registered mobile number {data.mobile || ''}.</small>
              </span>
              <input type="checkbox" name="whatsappOptIn" checked={data.whatsappOptIn} class="pref-check" aria-label="WhatsApp fee reminders" />
            </label>
            <button class="ks-btn ks-btn-outline ks-btn-sm pref-save" type="submit" disabled={savingPref}>
              {savingPref ? 'Saving…' : 'Save Preferences'}
            </button>
          </form>
        </div>
      </section>

      <section class="settings-section">
        <h2>About &amp; Privacy</h2>
        <div class="ks-card ks-list-card">
          <a class="ks-list-link" href="/privacy">
            <ShieldCheck size={19} /> <span>Privacy Policy</span>
          </a>
          <a class="ks-list-link" href="/app/support">
            <Bell size={19} /> <span>Help &amp; Support</span>
          </a>
        </div>
        <p class="version-line">KitabSetu · Student App</p>
      </section>
    {/if}
  </div>
</div>

<style>
  .settings-scroll { padding-top: 4px; padding-bottom: 34px; }
  .settings-topbar { padding-left: 0; }
  .settings-section { margin-top: 16px; }
  .settings-section:first-of-type { margin-top: 8px; }
  .settings-section h2 { margin: 0 0 9px 2px; font-size: 14.5px; font-weight: 800; color: #14261a; }
  .section-alert { margin: 0 0 12px; }
  .settings-form { display: grid; gap: 12px; }
  .pref-row { display: flex; align-items: flex-start; gap: 11px; }
  .pref-copy { flex: 1; min-width: 0; }
  .pref-copy strong { display: block; font-size: 13px; font-weight: 800; color: #162b1e; }
  .pref-copy small { display: block; margin-top: 2px; font-size: 11.5px; line-height: 1.45; color: #6b7a6f; }
  .pref-check { width: 20px; height: 20px; margin-top: 2px; accent-color: #0b7a38; flex: none; }
  .pref-save { margin-top: 14px; }
  .version-line { margin: 16px 0 0; text-align: center; font-size: 10.5px; color: #89968c; }
</style>
