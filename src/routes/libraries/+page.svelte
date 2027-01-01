<script lang="ts">
  import { MapPin, UsersRound } from 'lucide-svelte';
  let { data } = $props();
</script>

<svelte:head><title>Libraries · KitabSetu</title><meta name="description" content="Browse approved KitabSetu libraries, seat capacity and active membership." /></svelte:head>
<main class="mx-auto max-w-7xl px-5 py-14 md:px-8">
  <p class="text-xs font-black uppercase tracking-[.18em] text-emerald-700">Approved locations</p>
  <h1 class="mt-3 text-4xl font-black tracking-tight text-forest-950 md:text-5xl">Find your library.</h1>
  <p class="mt-4 max-w-2xl leading-7 text-slate-600">Browse approved libraries and see seat capacity and active membership before you register.</p>
  {#if data.serviceAvailable && data.libraries.length}
    <div class="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {#each data.libraries as library}
        <article class="rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm">
          <h2 class="text-lg font-extrabold text-forest-950">{library.name}</h2>
          <p class="mt-2 flex items-center gap-1.5 text-sm text-slate-500"><MapPin size={15}/>{library.place}</p>
          <div class="mt-5 flex flex-wrap gap-5 text-sm text-slate-700">
            <span><b>{library.seatCount}</b> seats</span>
            <span class="inline-flex items-center gap-1.5"><UsersRound size={15}/><b>{library.activeMembers}</b> active members</span>
          </div>
        </article>
      {/each}
    </div>
  {:else}
    <p class="mt-10 rounded-2xl border border-emerald-950/10 bg-white p-6 text-sm text-slate-600">{data.serviceAvailable ? 'No approved libraries are listed yet.' : 'Library details are temporarily unavailable. Please try again shortly.'}</p>
  {/if}
  <p class="mt-8 text-sm text-slate-500">Already a member? <a class="font-bold text-emerald-800" href="/app/login">Sign in</a></p>
</main>
