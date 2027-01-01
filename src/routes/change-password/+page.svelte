<script lang="ts">
  import { KeyRound } from 'lucide-svelte';
  let { data, form } = $props();
</script>

<svelte:head><title>{data.forced ? 'Change temporary password' : 'Change password'} · KitabSetu</title></svelte:head>
<main class="mx-auto max-w-xl px-5 py-14">
  <section class="rounded-3xl border border-emerald-950/10 bg-white p-7 shadow-lg">
    <KeyRound class="text-emerald-700" size={26} />
    <h1 class="mt-4 text-3xl font-black text-forest-950">{data.forced ? 'Choose a new password' : 'Change your password'}</h1>
    <p class="mt-2 text-sm leading-6 text-slate-600">
      {#if data.forced}
        This temporary credential must be replaced before you continue.
      {:else}
        Choose a new password with at least 8 characters. You will stay signed in on this device.
      {/if}
    </p>
    {#if form?.error}<p role="alert" class="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{form.error}</p>{/if}
    {#if form?.success}<p role="status" class="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{form.success}</p>{/if}
    <form method="POST" class="mt-5 grid gap-4">
      {#if !data.forced}
        <label class="grid gap-2 text-sm font-bold">Current password<input name="currentPassword" type="password" autocomplete="current-password" required class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
      {/if}
      <label class="grid gap-2 text-sm font-bold">New password<input name="password" type="password" minlength="8" autocomplete="new-password" required class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
      <label class="grid gap-2 text-sm font-bold">Confirm password<input name="confirm" type="password" minlength="8" autocomplete="new-password" required class="rounded-xl border border-slate-300 px-4 py-3 font-normal" /></label>
      <button class="rounded-xl bg-forest-900 px-5 py-3 font-bold text-white">{data.forced ? 'Save new password' : 'Update password'}</button>
      {#if !data.forced}
        <a href={data.user.role === 'super_admin' ? '/super-admin?tab=profile' : data.user.role === 'library_admin' ? '/admin' : '/app/profile'} class="text-center text-sm font-bold text-emerald-800 hover:underline">Back to dashboard</a>
      {/if}
    </form>
  </section>
</main>
