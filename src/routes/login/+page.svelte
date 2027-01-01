<script lang="ts">
  import { onMount } from 'svelte';
  import { LogIn, ShieldCheck } from 'lucide-svelte';
  let { data, form } = $props();

  onMount(() => {
    const onFocusIn = (event: FocusEvent) => {
      if (!(event.target instanceof HTMLInputElement)) return;
      window.setTimeout(() => {
        const target = event.target as HTMLInputElement;
        const button = target.closest('form')?.querySelector('button');
        (button instanceof HTMLElement ? button : target).scrollIntoView({ block: 'center', behavior: 'smooth' });
      }, 350);
    };
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  });
</script>

<svelte:head><title>Sign in · KitabSetu</title><meta name="description" content="Sign in to your KitabSetu library account." /></svelte:head>
<main class="mx-auto grid min-h-[75vh] max-w-7xl items-center gap-10 px-5 pt-10 pb-36 md:grid-cols-2 md:px-8 md:py-14">
  <div><p class="text-xs font-black uppercase tracking-[.18em] text-emerald-700">Welcome back</p><h1 class="mt-3 text-4xl font-black tracking-tight text-forest-950 md:text-5xl">Your library is waiting.</h1><p class="mt-4 max-w-lg leading-7 text-slate-600">Sign in with your KitabSetu account to view memberships, attendance and library updates.</p><div class="mt-8 flex items-center gap-3 text-sm text-slate-600"><ShieldCheck size={20} class="text-emerald-700"/> Your sign-in stays protected with a secure session.</div></div>
  <section class="rounded-[2rem] border border-emerald-950/10 bg-white p-7 shadow-xl shadow-emerald-950/5 md:p-9">
    <h2 class="text-2xl font-black text-forest-950">Sign in</h2>
    <p class="mt-2 text-sm text-slate-500">Use the email address, mobile number or username registered with your account.</p>
    {#if data.registered}<p role="status" class="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">Registration request received. You can sign in once your library approves your membership.</p>{/if}
    {#if form?.error}<p role="alert" class="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">{form.error}</p>{/if}
    <form method="POST" class="mt-6 grid gap-4">
      <label class="grid gap-2 text-sm font-bold text-slate-700">Email, mobile number or username<input name="identifier" type="text" inputmode="text" autocomplete="username" placeholder="you@example.com, 9876543210 or username" required class="rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15" /></label>
      <label class="grid gap-2 text-sm font-bold text-slate-700">Password or PIN<input name="password" type="password" autocomplete="current-password" required class="rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15" /></label>
      <button class="mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-forest-900 px-5 py-3.5 font-bold text-white hover:bg-forest-800"><LogIn size={18}/> Sign in</button>
    </form>
  </section>
</main>
