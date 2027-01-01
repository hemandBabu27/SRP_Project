<script lang="ts">
  import PostCard from '$lib/components/PostCard.svelte';
  import { exactWordMatch } from '$lib/i18n';
  import { t } from '$lib/language.svelte';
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
<svelte:head><title>TRACE</title><meta name="description" content="TRACE connects communities to report missing people, share found-person information and support safe reunions across India." /></svelte:head>

<div class="mb-6 flex flex-col justify-between gap-4 border-b border-outline pb-4 sm:flex-row sm:items-end"><div class="min-w-0 flex-1"><p class="text-xs font-bold uppercase tracking-[0.16em] text-india-green">{t('communityBoard')}</p><h2 class="mt-1 text-2xl font-bold text-charcoal">{t('searchCases')}</h2><p class="mt-1 text-sm text-gray-600">{t('searchPlaceholder')}. {t('privacySearch')}</p><input bind:value={searchText} type="search" placeholder={t("searchCases")} aria-label={t("searchCases")} class="mt-4 w-full max-w-xl rounded-xl border border-outline bg-white px-4 py-3 text-sm outline-none transition focus:border-india-green" /></div>
  <div class="flex flex-wrap gap-1 rounded-xl border border-outline bg-white p-1">{#each [{value:'ALL',label:t('allCases')},{value:'MISSING',label:t('missing')},{value:'FOUND',label:t('found')}] as option}<button class="rounded-lg px-3 py-2 text-sm font-semibold transition {filter === option.value ? 'bg-[#eaf2ec] text-india-green shadow-sm' : 'text-gray-500 hover:text-charcoal'}" aria-pressed={filter === option.value} onclick={() => filter = option.value}>{option.label}</button>{/each}</div>
</div>
<div class="grid grid-cols-1 gap-5">{#if filteredPosts.length > 0}{#each filteredPosts as post (post.id)}<PostCard {post} />{/each}{:else}<div class="rounded-2xl border border-dashed border-outline bg-white px-6 py-14 text-center"><p class="text-lg font-semibold text-charcoal">{t('noCases')}</p><p class="mt-1 text-sm text-gray-500">{t('tryAnother')}</p></div>{/if}</div>
<footer class="mt-10 rounded-2xl border border-outline bg-white p-5 text-sm text-gray-600"><strong class="text-charcoal">TRACE</strong> {t("disclaimer")} <strong>112</strong>. Always verify information with the relevant authorities.</footer>
