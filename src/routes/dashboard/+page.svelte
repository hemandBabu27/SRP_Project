<script lang="ts">
  import { onMount } from 'svelte';
  import { supabase } from '$lib/supabaseClient';
  import Button from '$lib/components/Button.svelte';
  import { findMatchesForMissing, MIN_MATCH_PERCENTAGE, type Post, type MatchResult } from '$lib/matchFinder';
  import { AlertCircle } from '@lucide/svelte';
  import { t } from '$lib/language.svelte';

  let posts: Post[] = $state([]);
  let allFoundPosts: Post[] = $state([]);
  let allMissingPosts: Post[] = $state([]);
  let loading = $state(true);
  let user: any = $state(null);
  
  let currentTab: 'MISSING' | 'FOUND' = $state('MISSING');

  let myMissingPosts = $derived(posts.filter(p => p.post_type === 'MISSING'));
  let myFoundPosts = $derived(posts.filter(p => p.post_type === 'FOUND'));

  // Pre-calculate matches for missing posts
  let matchesByPostId = $derived.by(() => {
    const map = new Map<string, MatchResult[]>();
    for (const missingPost of myMissingPosts) {
      if (missingPost.status === 'ACTIVE') {
        const matches = findMatchesForMissing(missingPost, allFoundPosts);
        map.set(missingPost.id, matches);
      }
    }
    return map;
  });

  // Show the same possible-match leads to found reporters as well.
  let matchesByFoundPostId = $derived.by(() => {
    const map = new Map<string, MatchResult[]>();
    for (const foundPost of myFoundPosts) {
      if (foundPost.status !== 'ACTIVE') continue;
      const matches = allMissingPosts
        .filter(missingPost => missingPost.user_id !== user?.id && missingPost.status === 'ACTIVE')
        .map(missingPost => ({
          post: missingPost,
          percentage: findMatchesForMissing(missingPost, [foundPost])[0]?.percentage ?? 0
        }))
        .filter(match => match.percentage >= MIN_MATCH_PERCENTAGE)
        .sort((a, b) => b.percentage - a.percentage);
      map.set(foundPost.id, matches);
    }
    return map;
  });

  onMount(async () => {
    try {
      // Restore the locally persisted session first; avoid an extra auth network round-trip.
      const { data: { session } } = await supabase.auth.getSession();
      user = session?.user ?? null;
      if (!user) return;

      const columns = 'id,user_id,post_type,full_name,age,height,weight,last_seen_date,last_seen_location,description,image_url,status,created_at';
      // Fetch the three dashboard datasets concurrently instead of waiting for each request.
      const [ownResult, foundResult, missingResult] = await Promise.all([
        supabase.from('posts').select(columns).eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase.from('posts').select(columns).eq('post_type', 'FOUND').eq('status', 'ACTIVE'),
        supabase.from('posts').select(columns).eq('post_type', 'MISSING').eq('status', 'ACTIVE')
      ]);

      if (!ownResult.error && ownResult.data) posts = ownResult.data as Post[];
      if (!foundResult.error && foundResult.data) {
        allFoundPosts = (foundResult.data as Post[]).filter(p => p.user_id !== user.id);
      }
      if (!missingResult.error && missingResult.data) {
        allMissingPosts = missingResult.data as Post[];
      }
    } catch (error) {
      console.error('Dashboard retrieval failed:', error);
    } finally {
      loading = false;
    }
  });
  
  const handleDelete = async (id: string) => {
    if (!confirm(t('deleteConfirm'))) return;
    const { error } = await supabase.from('posts').delete().eq('id', id).eq('user_id', user.id);
    if (error) {
      alert(t('deleteFailed') + error.message);
      return;
    }
    posts = posts.filter(post => post.id !== id);
  };

  const handleMarkResolved = async (id: string) => {
    const { error } = await supabase
      .from('posts')
      .update({ status: 'RESOLVED' })
      .eq('id', id);
      
    if (!error) {
      posts = posts.map(p => p.id === id ? { ...p, status: 'RESOLVED' } : p);
    }
  };
</script>

<div class="max-w-4xl mx-auto space-y-6">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between border-b border-outline pb-4 gap-4">
    <div>
      <h1 class="text-3xl font-bold text-charcoal">{t('yourDashboard')}</h1>
      <p class="text-gray-600 mt-1">{t('manageCases')}</p>
    </div>
    
    <a href="/" class="inline-flex items-center justify-center rounded-md border border-outline bg-white px-4 py-2 text-sm font-semibold text-charcoal hover:bg-paper">{t('communityBoard')}</a>

    <div class="flex bg-white rounded-md border border-outline p-1 shrink-0">
      <button 
        class="px-4 py-2 text-sm font-medium rounded-sm transition-colors {currentTab === 'MISSING' ? 'bg-paper text-functional-amber shadow-sm' : 'text-gray-500 hover:text-charcoal'}"
        onclick={() => currentTab = 'MISSING'}
      >
        My Missing Reports
      </button>
      <button 
        class="px-4 py-2 text-sm font-medium rounded-sm transition-colors {currentTab === 'FOUND' ? 'bg-paper text-functional-green shadow-sm' : 'text-gray-500 hover:text-charcoal'}"
        onclick={() => currentTab = 'FOUND'}
      >
        My Found Reports
      </button>
    </div>
  </div>

  {#if loading}
    <div class="text-center py-12">
      <p class="text-gray-500">{t('loadingCases')}</p>
    </div>
  {:else if !user}
    <div class="text-center py-12 bg-white rounded-lg border border-outline">
      <p class="text-charcoal text-lg font-medium">{t('pleaseLoginDashboard')}</p>
      <a href="/login" class="text-charcoal font-bold underline mt-2 inline-block">{t('goLogin')}</a>
    </div>
  {:else}
    
    <!-- MISSING TAB -->
    {#if currentTab === 'MISSING'}
      {#if myMissingPosts.length > 0}
        <div class="grid grid-cols-1 gap-6">
          {#each myMissingPosts as post (post.id)}
            {@const matches = matchesByPostId.get(post.id) || []}
            {@const topMatch = matches.length > 0 ? matches[0] : null}
            {@const otherMatches = matches.slice(1)}
            
            <div class="bg-white rounded-lg border {topMatch ? 'border-functional-amber' : 'border-outline'} overflow-hidden shadow-sm relative">
              <!-- Header info -->
              <div class="p-6">
                <div class="flex justify-between items-start mb-4">
                  <div>
                    <h3 class="text-xl font-bold text-charcoal">{post.full_name}</h3>
                    <p class="text-sm text-gray-500">{t('reportedMissing')} • {t('status')}: {post.status === 'ACTIVE' ? t('active') : t('resolved')}</p>
                  </div>
                </div>
                
                <div class="flex space-x-3 mb-2">
                  <a href={`/post/${post.id}`} class="inline-flex items-center justify-center font-medium rounded-md px-4 py-2 text-sm border-2 border-outline text-charcoal hover:bg-outline/20">
                    View Case
                  </a>
                  <a href={`/post/${post.id}/edit`} class="inline-flex items-center justify-center font-medium rounded-md px-4 py-2 text-sm border border-outline text-charcoal hover:bg-paper">{t('edit')}</a>
                  <Button size="sm" variant="secondary" onclick={() => handleDelete(post.id)}>{t('delete')}</Button>
                  {#if post.status === 'ACTIVE'}
                    <Button size="sm" variant="primary" onclick={() => handleMarkResolved(post.id)}>
                      Mark as Resolved
                    </Button>
                  {/if}
                </div>
              </div>
              
              <!-- Match Notification Area -->
              {#if topMatch}
                <div class="border-t border-outline bg-amber-50/50 px-4 py-3">
                  <h4 class="mb-2 text-sm font-semibold text-charcoal">{t('possibleMatch')}</h4>
                  {#each matches as match (match.post.id)}
                    <div class="flex flex-wrap items-center justify-between gap-2 border-t border-outline/60 py-2 first:border-0">
                      <div class="min-w-0 text-sm">
                        <p class="font-semibold text-charcoal">{match.post.full_name}</p>
                        <p class="text-xs text-gray-600">{new Date(match.post.last_seen_date).toLocaleDateString('en-IN')} · {match.post.last_seen_location} · {match.percentage}% {t('matchPercent')}</p>
                      </div>
                      <div class="flex shrink-0 gap-2">
                        <a href={`/post/${match.post.id}`} class="inline-flex items-center justify-center rounded-md border border-outline bg-white px-3 py-1.5 text-xs font-semibold text-charcoal hover:bg-paper">{t('view')}</a>
                        <a href={`/chat?missing=${post.id}&found=${match.post.id}`} class="inline-flex items-center justify-center rounded-md bg-charcoal px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90">{t('chat')}</a>
                      </div>
                    </div>
                  {/each}
                </div>
              {/if}
            </div>
          {/each}
        </div>
      {:else}
        <div class="text-center py-12 bg-white rounded-lg border border-outline border-dashed">
          <p class="text-charcoal text-lg font-medium">{t('noMissing')}</p>
          <div class="mt-4 flex justify-center">
            <a href="/post/lost" class="inline-flex items-center justify-center font-medium rounded-md px-4 py-2 text-sm bg-charcoal text-white hover:bg-opacity-90">{t('reportMissing')}</a>
          </div>
        </div>
      {/if}
    {/if}

    <!-- FOUND TAB -->
    {#if currentTab === 'FOUND'}
      {#if myFoundPosts.length > 0}
        <div class="grid grid-cols-1 gap-6">
          {#each myFoundPosts as post (post.id)}
            {@const possibleMatches = matchesByFoundPostId.get(post.id) || []}
            <div class="bg-white rounded-lg border border-outline overflow-hidden shadow-sm p-6 relative">
              <div class="mb-4">
                <h3 class="text-xl font-bold text-charcoal">{post.full_name}</h3>
                <p class="text-sm text-gray-500">{t('reportedFound')} • {t('status')}: {post.status}</p>
              </div>
              
              <div class="flex space-x-3">
                <a href={`/post/${post.id}`} class="inline-flex items-center justify-center font-medium rounded-md px-4 py-2 text-sm border-2 border-outline text-charcoal hover:bg-outline/20">
                  View Case
                </a>
                <a href={`/post/${post.id}/edit`} class="inline-flex items-center justify-center font-medium rounded-md px-4 py-2 text-sm border border-outline text-charcoal hover:bg-paper">Edit</a>
                <Button size="sm" variant="secondary" onclick={() => handleDelete(post.id)}>{t('delete')}</Button>
                {#if post.status === 'ACTIVE'}
                  <Button size="sm" class="!bg-functional-green hover:!opacity-90" onclick={() => handleMarkResolved(post.id)}>
                    Mark as Resolved
                  </Button>
                {/if}
              </div>

              {#if possibleMatches.length > 0}
                <div class="mt-4 border-t border-outline bg-amber-50/50 -mx-6 -mb-6 px-4 py-3">
                  <h4 class="mb-2 text-sm font-semibold text-charcoal">{t('possibleMatches')}</h4>
                  {#each possibleMatches as match (match.post.id)}
                    <div class="flex flex-wrap items-center justify-between gap-2 border-t border-outline/60 py-2 first:border-0">
                      <div class="min-w-0 text-sm">
                        <p class="font-semibold text-charcoal">{match.post.full_name}</p>
                        <p class="text-xs text-gray-600">{new Date(match.post.last_seen_date).toLocaleDateString('en-IN')} · {match.post.last_seen_location} · {match.percentage}% {t('matchPercent')}</p>
                      </div>
                      <div class="flex shrink-0 gap-2">
                        <a href={`/post/${match.post.id}`} class="inline-flex items-center justify-center rounded-md border border-outline bg-white px-3 py-1.5 text-xs font-semibold text-charcoal hover:bg-paper">View</a>
                        <a href={`/chat?missing=${match.post.id}&found=${post.id}`} class="inline-flex items-center justify-center rounded-md bg-charcoal px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90">Chat</a>
                      </div>
                    </div>
                  {/each}
                </div>
              {/if}
            </div>
          {/each}
        </div>
      {:else}
        <div class="text-center py-12 bg-white rounded-lg border border-outline border-dashed">
          <p class="text-charcoal text-lg font-medium">{t('noFound')}</p>
          <div class="mt-4 flex justify-center">
            <a href="/post/found" class="inline-flex items-center justify-center font-medium rounded-md px-4 py-2 text-sm border-2 border-outline text-charcoal hover:bg-outline/20">{t('reportFound')}</a>
          </div>
        </div>
      {/if}
    {/if}
    
  {/if}
</div>
