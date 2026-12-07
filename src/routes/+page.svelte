<script lang="ts">
  import PostCard from '$lib/components/PostCard.svelte';
  import { exactWordMatch } from '$lib/i18n';
  let { data } = $props();
  let filter = $state('ALL');
  let searchText = $state('');
  let filteredPosts = $derived(data.posts.filter((p) => {
    const typeMatches = filter === 'ALL' || p.post_type === filter;
    const queryWords = searchText.normalize('NFC').trim().split(/\s+/u).filter(Boolean);
    const searchable = [p.full_name, p.description, p.last_seen_location, p.district, p.state, ...(p.alternate_names ?? [])].filter(Boolean).join(' ');
    const textMatches = queryWords.length === 0 || queryWords.every((word) => exactWordMatch(word, searchable));
    return typeMatches && textMatches;
  }));
</script>
<svelte:head><title>TRACE | Track, Report And Connect Everyone</title><meta name="description" content="TRACE connects communities to report missing people, share found-person information and support safe reunions across India." /></svelte:head>
<section class="relative mb-8 overflow-hidden rounded-3xl bg-[#14251d] px-6 py-10 text-white shadow-lg sm:px-10 sm:py-14">
  <div class="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full border-[36px] border-white/5"></div><div class="pointer-events-none absolute -bottom-28 right-24 h-64 w-64 rounded-full border-[28px] border-india-green/20"></div>
  <div class="relative max-w-3xl"><div class="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-orange-200">🇮🇳 India · Community-powered</div>
    <h1 class="text-4xl font-extrabold tracking-tight sm:text-5xl">TRACE</h1><p class="mt-2 text-sm font-bold uppercase tracking-[0.15em] text-orange-200">Track, Report And Connect Everyone</p><p class="mt-3 max-w-2xl text-lg leading-relaxed text-white/80">Every lead matters. Help connect missing people with their families through responsible community reporting.</p><p class="mt-5 max-w-2xl text-sm text-white/65">If someone is in immediate danger, contact 112 (India).</p>
    <div class="mt-7 flex flex-wrap gap-3"><a href="/post/lost" class="rounded-xl bg-india-saffron px-5 py-3 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-orange-700">Report Missing Person</a><a href="/post/found" class="rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/20">Report Found Person</a></div>
  </div>
</section>
<div class="mb-6 flex flex-col justify-between gap-4 border-b border-outline pb-4 sm:flex-row sm:items-end"><div class="min-w-0 flex-1"><p class="text-xs font-bold uppercase tracking-[0.16em] text-india-green">Community case board</p><h2 class="mt-1 text-2xl font-bold text-charcoal">Search Cases</h2><p class="mt-1 text-sm text-gray-600">Search by name, description, district or location. Personal contact details are not displayed.</p><input bind:value={searchText} type="search" placeholder="Search cases..." aria-label="Search cases" class="mt-4 w-full max-w-xl rounded-xl border border-outline bg-white px-4 py-3 text-sm outline-none transition focus:border-india-green" /></div>
  <div class="flex flex-wrap gap-1 rounded-xl border border-outline bg-white p-1">{#each [{value:'ALL',label:'All Cases'},{value:'MISSING',label:'Missing'},{value:'FOUND',label:'Found'}] as option}<button class="rounded-lg px-3 py-2 text-sm font-semibold transition {filter === option.value ? 'bg-[#eaf2ec] text-india-green shadow-sm' : 'text-gray-500 hover:text-charcoal'}" aria-pressed={filter === option.value} onclick={() => filter = option.value}>{option.label}</button>{/each}</div>
</div>
<div class="grid grid-cols-1 gap-5">{#if filteredPosts.length > 0}{#each filteredPosts as post (post.id)}<PostCard {post} />{/each}{:else}<div class="rounded-2xl border border-dashed border-outline bg-white px-6 py-14 text-center"><p class="text-lg font-semibold text-charcoal">No cases found</p><p class="mt-1 text-sm text-gray-500">Try another search or check back later.</p></div>{/if}</div>
<footer class="mt-10 rounded-2xl border border-outline bg-white p-5 text-sm text-gray-600"><strong class="text-charcoal">TRACE</strong> is a community assistance platform, not an official police database. For emergencies in India, call <strong>112</strong>. Always verify information with the relevant authorities.</footer>
