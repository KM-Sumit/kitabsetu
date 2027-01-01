<script lang="ts">
  import { ArrowLeft, FileSearch, FileText, Search, X } from 'lucide-svelte';
  import DocumentRow from '$lib/components/app/DocumentRow.svelte';

  let { data } = $props();
  type Category = 'all' | 'notes' | 'books' | 'others';
  const tabs: Array<{ id: Category; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'notes', label: 'Notes' },
    { id: 'books', label: 'Books' },
    { id: 'others', label: 'Others' },
  ];
  let activeTab = $state<Category>('all');
  let searchOpen = $state(false);
  let query = $state('');

  function categoryOf(doc: { category: string }): Exclude<Category, 'all'> {
    if (doc.category === 'notes' || doc.category === 'books') return doc.category;
    return 'others';
  }

  const counts = $derived({
    all: data.documents.length,
    notes: data.documents.filter((doc) => categoryOf(doc) === 'notes').length,
    books: data.documents.filter((doc) => categoryOf(doc) === 'books').length,
    others: data.documents.filter((doc) => categoryOf(doc) === 'others').length,
  });

  const filtered = $derived.by(() => {
    const needle = query.trim().toLowerCase();
    return data.documents.filter((doc) => {
      if (activeTab !== 'all' && categoryOf(doc) !== activeTab) return false;
      if (!needle) return true;
      return doc.title.toLowerCase().includes(needle)
        || doc.originalName.toLowerCase().includes(needle)
        || doc.category.toLowerCase().includes(needle);
    });
  });
</script>

<svelte:head>
  <title>My Documents · KitabSetu</title>
</svelte:head>

<div class="ks-screen">
  <div class="ks-scroll docs-scroll">
    <header class="docs-topbar">
      <a class="ks-back" href="/app/home" aria-label="Back to home"><ArrowLeft size={22} /></a>
      <h1>My Documents</h1>
      <button type="button" class="search-btn" onclick={() => { searchOpen = !searchOpen; if (!searchOpen) query = ''; }} aria-label={searchOpen ? 'Close search' : 'Search documents'} aria-expanded={searchOpen}>
        {#if searchOpen}<X size={20} />{:else}<Search size={20} />{/if}
      </button>
    </header>

    {#if searchOpen}
      <label class="search-box ks-fade-up">
        <Search size={17} />
        <input type="search" placeholder="Search documents" bind:value={query} aria-label="Search documents" />
      </label>
    {/if}

    <div class="ks-tabs docs-tabs" role="tablist" aria-label="Document categories">
      {#each tabs as tab}
        <button
          type="button"
          class="ks-tab"
          class:active={activeTab === tab.id}
          role="tab"
          aria-selected={activeTab === tab.id}
          onclick={() => (activeTab = tab.id)}
        >
          {tab.label}{#if counts[tab.id]} <span class="tab-count">{counts[tab.id]}</span>{/if}
        </button>
      {/each}
    </div>

    {#if !data.ready}
      <div class="docs-empty">
        <FileSearch size={28} />
        <strong>Membership setup in progress</strong>
        <span>Your documents will appear here once your student profile is linked.</span>
      </div>
    {:else if filtered.length}
      <div class="ks-card docs-card">
        {#each filtered as doc (doc.id)}
          <DocumentRow {doc} />
        {/each}
      </div>
    {:else if data.documents.length}
      <div class="docs-empty">
        <FileSearch size={28} />
        <strong>No documents found</strong>
        <span>Try another category or clear your search.</span>
      </div>
    {:else}
      <div class="docs-empty">
        <FileText size={28} />
        <strong>No documents yet</strong>
        <span>Documents uploaded by {data.libraryName || 'your library'} will appear here.</span>
      </div>
    {/if}
  </div>
</div>

<style>
  .docs-scroll { padding-top: 6px; }
  .docs-topbar { display: flex; align-items: center; gap: 4px; min-height: 48px; margin-left: -8px; }
  .docs-topbar h1 { flex: 1; margin: 0 0 0 4px; font-size: 20px; font-weight: 800; letter-spacing: -0.02em; color: #111c15; }
  .search-btn {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: #14271b;
    cursor: pointer;
  }
  .search-btn:hover { background: #eaf3ec; }
  .search-box {
    display: flex;
    align-items: center;
    gap: 9px;
    margin: 8px 0 2px;
    padding: 10px 13px;
    border: 1px solid #dde8e0;
    border-radius: 13px;
    background: #fff;
    color: #6b7a6f;
  }
  .search-box:focus-within { border-color: #2c9c55; box-shadow: 0 0 0 3px rgba(26, 146, 71, 0.1); }
  .search-box input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; font: inherit; font-size: 13.5px; color: #14261a; }
  .docs-tabs { margin-top: 16px; gap: 8px; }
  .tab-count { margin-left: 3px; opacity: 0.65; font-size: 11px; font-weight: 700; }
  .docs-card { margin-top: 14px; padding: 4px 14px; }
  .docs-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    margin-top: 22px;
    padding: 36px 20px;
    border: 1px dashed #d6e3da;
    border-radius: 18px;
    background: #fbfdfb;
    text-align: center;
    color: #7b8b80;
  }
  .docs-empty strong { font-size: 14px; font-weight: 800; color: #263c2e; }
  .docs-empty span { max-width: 240px; font-size: 12px; line-height: 1.45; }
</style>
