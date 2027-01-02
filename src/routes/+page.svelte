<script lang="ts">
  import PostCard from '$lib/components/PostCard.svelte';
  import { Radar } from '@lucide/svelte';
  import { exactWordMatch } from '$lib/i18n';
  import { t } from '$lib/language.svelte';
  import { onMount } from 'svelte';
  import { supabase } from '$lib/supabaseClient';
  let { data } = $props();
  let filter = $state('ALL');
  let searchText = $state('');
  let possibleMatchRows: { id: string; missing_post_id: string; found_post_id: string; rejected: boolean }[] = $state([]);
  onMount(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) return;
    const { data } = await supabase.from('trace_possible_matches').select('id,missing_post_id,found_post_id,rejected').or(`missing_reporter_id.eq.${session.user.id},found_reporter_id.eq.${session.user.id}`).eq('rejected', false);
    possibleMatchRows = (data ?? []) as typeof possibleMatchRows;
  });
  function searchOppositeType(postType: 'MISSING' | 'FOUND') {
    filter = postType === 'MISSING' ? 'FOUND' : 'MISSING';
    searchText = '';
    document.getElementById('community-search')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function getChatHref(post: { id: string; post_type: 'MISSING' | 'FOUND' }) {
    const match = possibleMatchRows.find(item => item.missing_post_id === post.id || item.found_post_id === post.id);
    if (!match) return '';
    return '/chat?missing=' + match.missing_post_id + '&found=' + match.found_post_id;
  }
  let filteredPosts = $derived(data.posts.filter((p) => {
    const typeMatches = filter === 'ALL' || (filter === 'ACTIVE' ? p.status === 'ACTIVE' : p.post_type === filter);
    const queryWords = searchText.normalize('NFC').trim().split(/\s+/u).filter(Boolean);
    const searchable = [p.full_name, p.age, p.height, p.weight, p.district, p.state].filter((value) => value !== null && value !== undefined && String(value).trim()).join(' ');
    const textMatches = queryWords.length === 0 || queryWords.every((word) => exactWordMatch(word, searchable));
    return typeMatches && textMatches;
  }));
</script>
<svelte:head><title>TRACE</title><meta name="description" content="TRACE connects communities to report missing people, share found-person information and support safe reunions across India." /></svelte:head>

<div class="mb-6 flex flex-col justify-between gap-4 border-b border-outline pb-4 sm:flex-row sm:items-end"><div class="min-w-0 flex-1"><p class="text-xs font-bold uppercase tracking-[0.16em] text-india-green">{t('communityBoard')}</p><h2 class="mt-1 text-2xl font-bold text-charcoal">TRACE Reports</h2><p class="mt-1 text-sm text-gray-600">{t('searchPlaceholder')}. {t('privacySearch')}</p><input bind:value={searchText} id="community-search" type="search" placeholder={t("searchCases")} aria-label={t("searchCases")} class="mt-4 w-full max-w-xl rounded-xl border border-outline bg-white px-4 py-3 text-sm outline-none transition focus:border-india-green" /></div>
  <div class="flex flex-wrap gap-1 rounded-xl border border-outline bg-white p-1">{#each [{value:'ALL',label:t('allCases')},{value:'ACTIVE',label:t('activeSearch')},{value:'MISSING',label:t('missing')},{value:'FOUND',label:t('found')}] as option}<button class="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition {option.value === 'ACTIVE' ? 'bg-emerald-600 text-white hover:bg-emerald-700' : filter === option.value ? 'bg-[#eaf2ec] text-india-green shadow-sm' : 'text-gray-500 hover:text-charcoal'}" aria-pressed={filter === option.value} onclick={() => filter = option.value}>{#if option.value === 'ACTIVE'}<Radar class="h-4 w-4" />{/if}{option.label}</button>{/each}</div>
</div>
<div class="grid grid-cols-1 gap-5">{#if filteredPosts.length > 0}{#each filteredPosts as post (post.id)}<PostCard {post} chatHref={getChatHref(post)} onSearchOpposite={() => searchOppositeType(post.post_type)} />{/each}{:else}<div class="rounded-2xl border border-dashed border-outline bg-white px-6 py-14 text-center"><p class="text-lg font-semibold text-charcoal">{t('noCases')}</p><p class="mt-1 text-sm text-gray-500">{t('tryAnother')}</p></div>{/if}</div>

