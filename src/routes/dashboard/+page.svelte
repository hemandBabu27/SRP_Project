<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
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
  let possibleMatchRows: any[] = $state([]);
  let ownPhotoUrls: Record<string, string> = $state({});
  let sharedDetails: Record<string, { post: any; photoUrl: string }> = $state({});
  let matchActionBusy = $state('');
  let matchChannel: any = null;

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
      await loadPossibleMatches();
      await loadOwnPhotos((ownResult.data ?? []) as Post[]);
      matchChannel = supabase.channel('trace-possible-match-alerts')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'trace_possible_matches' }, () => {
          void loadPossibleMatches();
        }).subscribe();
    } catch (error) {
      console.error('Dashboard retrieval failed:', error);
    } finally {
      loading = false;
    }
  });
  
  async function loadPossibleMatches() {
    if (!user?.id) return;
    const { data, error } = await supabase
      .from('trace_possible_matches')
      .select('id,missing_post_id,found_post_id,missing_reporter_id,found_reporter_id,match_percentage,missing_share_approved,found_share_approved,rejected,created_at')
      .or(`missing_reporter_id.eq.${user.id},found_reporter_id.eq.${user.id}`)
      .eq('rejected', false)
      .order('created_at', { ascending: false });
    if (!error && data) possibleMatchRows = data;
  }

  async function loadOwnPhotos(reportPosts: Post[]) {
    const urls: Record<string, string> = {};
    for (const post of reportPosts) {
      const { data: path } = await supabase.rpc('get_my_trace_photo_path', { p_post_id: post.id });
      if (path) {
        const { data } = await supabase.storage.from('case-evidence').createSignedUrl(path, 900);
        if (data?.signedUrl) urls[post.id] = data.signedUrl;
      }
    }
    ownPhotoUrls = urls;
  }

  async function approveMatchSharing(matchId: string, approve: boolean) {
    matchActionBusy = matchId;
    try {
      const { error } = await supabase.rpc('respond_to_trace_match', {
        p_match_id: matchId,
        p_approve: approve
      });
      if (error) throw error;
      await loadPossibleMatches();
      const row = possibleMatchRows.find(item => item.id === matchId);
      if (row?.missing_share_approved && row?.found_share_approved) {
        await loadSharedMatchDetails(matchId);
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Sharing preference could not be saved.');
    } finally {
      matchActionBusy = '';
    }
  }

  async function loadSharedMatchDetails(matchId: string) {
    const { data, error } = await supabase.rpc('get_trace_shared_match_details', { p_match_id: matchId });
    if (error || !data) {
      alert(error?.message ?? 'Shared details are not available yet.');
      return;
    }
    const row = possibleMatchRows.find(item => item.id === matchId);
    const counterpart = row?.missing_reporter_id === user?.id ? data.found : data.missing;
    let photoUrl = '';
    if (counterpart?.private_evidence_path) {
      const { data: signed } = await supabase.storage.from('case-evidence').createSignedUrl(counterpart.private_evidence_path, 900);
      photoUrl = signed?.signedUrl ?? '';
    }
    sharedDetails = { ...sharedDetails, [matchId]: { post: counterpart, photoUrl } };
  }

  onDestroy(() => {
    if (matchChannel) void supabase.removeChannel(matchChannel);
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
    
    <section class="rounded-lg border border-outline bg-white p-5 shadow-sm">
        <h2 class="text-lg font-semibold text-charcoal">Instant possible matches</h2>
        <p class="mt-1 text-sm text-gray-600">TRACE screens consented photos with YuNet/SFace and compares available report details. A similarity score is a review lead, not identity confirmation. Photos and private details remain restricted until both reporters approve.</p>
        {#if possibleMatchRows.length === 0}
          <p class="mt-3 rounded-md border border-dashed border-outline bg-paper p-4 text-sm text-gray-600">No possible matches have been found yet. TRACE will list compatible reports here.</p>
        {:else}
        <div class="mt-3 space-y-3">
          {#each possibleMatchRows as match (match.id)}
            {@const counterpart = [...allFoundPosts, ...allMissingPosts].find(item => item.id === (match.missing_reporter_id === user.id ? match.found_post_id : match.missing_post_id))}
            {@const myApproved = match.missing_reporter_id === user.id ? match.missing_share_approved : match.found_share_approved}
            <div class="rounded-md border border-outline p-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p class="font-semibold text-charcoal">{counterpart?.full_name ?? 'Possible matching report'}</p>
                  <p class="text-xs text-gray-500">{match.match_percentage}% combined screening score</p>
                </div>
                <span class="text-xs text-gray-600">{match.missing_share_approved && match.found_share_approved ? 'Sharing approved by both' : myApproved ? 'Waiting for the other reporter' : 'Your approval needed'}</span>
              </div>
              {#if match.missing_share_approved && match.found_share_approved}
                {#if sharedDetails[match.id]}
                  <div class="mt-3 border-t border-outline pt-3">
                    <p class="text-sm font-semibold text-charcoal">Shared report details</p>
                    {#if sharedDetails[match.id].photoUrl}
                      <img src={sharedDetails[match.id].photoUrl} alt="Photo shared after both reporters approved" class="mt-2 h-32 w-24 shrink-0 rounded-md border border-outline bg-paper object-cover" />
                    {/if}
                    <p class="mt-2 text-sm text-charcoal">{sharedDetails[match.id].post?.description}</p>
                    <p class="mt-1 text-xs text-gray-600">{sharedDetails[match.id].post?.last_seen_location}</p>
                  </div>
                {:else}
                  <button class="mt-3 rounded-md bg-charcoal px-3 py-2 text-sm font-semibold text-white" onclick={() => loadSharedMatchDetails(match.id)}>View mutually shared details</button>
                {/if}
              {:else}
                <div class="mt-3 flex flex-wrap gap-2">
                  <a href={`/chat?missing=${match.missing_post_id}&found=${match.found_post_id}`} class="rounded-md border border-outline bg-white px-3 py-2 text-sm font-semibold text-charcoal hover:bg-paper">TRACE Connect</a>
                  {#if !myApproved}
                    <button disabled={matchActionBusy === match.id} class="rounded-md bg-charcoal px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" onclick={() => approveMatchSharing(match.id, true)}>{matchActionBusy === match.id ? 'Saving…' : 'Approve photo and details sharing'}</button>
                  {:else}
                    <span class="rounded-md bg-paper px-3 py-2 text-sm text-gray-600">You approved. Waiting for the other reporter.</span>
                  {/if}
                  <button disabled={matchActionBusy === match.id} class="rounded-md border border-outline px-3 py-2 text-sm font-medium text-charcoal disabled:opacity-50" onclick={() => approveMatchSharing(match.id, false)}>Decline</button>
                </div>
              {/if}
            </div>
          {/each}
        </div>
        {/if}
      </section>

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
                {#if ownPhotoUrls[post.id]}<img src={ownPhotoUrls[post.id]} alt="Your uploaded case photo" class="mb-4 h-32 w-24 shrink-0 rounded-md border border-outline bg-paper object-cover" />{/if}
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
              {#if ownPhotoUrls[post.id]}<img src={ownPhotoUrls[post.id]} alt="Your uploaded case photo" class="mb-4 h-32 w-24 shrink-0 rounded-md border border-outline bg-paper object-cover" />{/if}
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
