<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { supabase } from '$lib/supabaseClient';
  import Button from '$lib/components/Button.svelte';
  import type { Post } from '$lib/matchFinder';
  import { AlertCircle } from '@lucide/svelte';
  import { t } from '$lib/language.svelte';
  import TraceChat from '$lib/components/TraceChat.svelte';

  let posts: Post[] = $state([]);
  let loading = $state(true);
  let user: any = $state(null);
  
  let currentTab: 'MISSING' | 'FOUND' = $state('MISSING');
  let possibleMatchRows: any[] = $state([]);
  let ownPhotoUrls: Record<string, string> = $state({});
  let sharedDetails: Record<string, { post: any; photoUrl: string }> = $state({});
  let matchActionBusy = $state('');
  let matchingPostId = $state('');
  let matchingMessage = $state('');
  let openChatMatchId = $state('');
  let matchChannel: any = null;

  let myMissingPosts = $derived(posts.filter(p => p.post_type === 'MISSING'));
  let myFoundPosts = $derived(posts.filter(p => p.post_type === 'FOUND'));

  onMount(async () => {
    try {
      // Restore the locally persisted session first; avoid an extra auth network round-trip.
      const { data: { session } } = await supabase.auth.getSession();
      user = session?.user ?? null;
      if (!user) return;

      const columns = 'id,user_id,post_type,full_name,age,height,weight,last_seen_date,last_seen_location,description,image_url,status,created_at';
      // Fetch the three dashboard datasets concurrently instead of waiting for each request.
      const ownResult = await supabase.from('posts').select(columns).eq('user_id', user.id).order('created_at', { ascending: false });
      /*const [ownResult, foundResult, missingResult] = await Promise.all([
        supabase.from('posts').select(columns).eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase.from('posts').select(columns).eq('post_type', 'FOUND').eq('status', 'ACTIVE'),
        supabase.from('posts').select(columns).eq('post_type', 'MISSING').eq('status', 'ACTIVE')
      ]);

      */
      if (!ownResult.error && ownResult.data) posts = ownResult.data as Post[];

      // Render the user's cases immediately. Photos and match alerts load in the background.
      loading = false;
      void loadOwnPhotos((ownResult.data ?? []) as Post[]);
      void loadPossibleMatches();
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

  async function rerunPhotoMatching(postId: string) {
    if (matchingPostId) return;
    matchingPostId = postId;
    matchingMessage = '';
    try {
      const { data, error } = await supabase.functions.invoke('compare-case-images', {
        body: { postId }
      });
      if (error) throw new Error(error.message || 'Photo matching request failed.');
      if (!data) throw new Error('Photo matching returned no response.');
      if (data.skipped) {
        matchingMessage = data.message || 'Photo matching was skipped. Check photo consent and upload.';
      } else {
        await loadPossibleMatches();
        matchingMessage = `Checked ${data.checked ?? 0} eligible reports; ${data.matched ?? 0} passed the face-review threshold; ${data.skipped ?? 0} skipped; ${data.failed ?? 0} failed.`;
        if (Array.isArray(data.skipReasons) && data.skipReasons.length) {
          matchingMessage += ' Examples: ' + data.skipReasons.join(' | ');
        }
      }
    } catch (error) {
      matchingMessage = error instanceof Error ? error.message : 'Photo matching failed. Please try again later.';
    } finally {
      matchingPostId = '';
    }
  }

  async function loadOwnPhotos(reportPosts: Post[]) {
    const entries = await Promise.all(reportPosts.map(async post => {
      const { data: path, error } = await supabase.rpc('get_my_trace_photo_path', { p_post_id: post.id });
      if (error || !path) return null;
      const { data, error: signedError } = await supabase.storage.from('case-evidence').createSignedUrl(path, 900);
      return signedError || !data?.signedUrl ? null : [post.id, data.signedUrl] as const;
    }));
    ownPhotoUrls = Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => entry !== null));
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
    


    {#if matchingMessage}
      <div class="rounded-md border border-outline bg-paper px-4 py-3 text-sm text-charcoal" role="status">{matchingMessage}</div>
    {/if}

    <!-- MISSING TAB -->
    {#if currentTab === 'MISSING'}
      {#if myMissingPosts.length > 0}
        <div class="grid grid-cols-1 gap-6">
          {#each myMissingPosts as post (post.id)}
            
            <div class="bg-white rounded-lg border border-outline overflow-hidden shadow-sm relative">
              <!-- Header info -->
              <div class="p-6">
                {#if ownPhotoUrls[post.id]}<img src={ownPhotoUrls[post.id]} alt="Uploaded case" class="mb-4 h-32 w-24 shrink-0 rounded-md border border-outline bg-paper object-cover" />{/if}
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
                  {#if post.status === 'ACTIVE'}
                    <Button size="sm" variant="secondary" disabled={!!matchingPostId} onclick={() => rerunPhotoMatching(post.id)}>{matchingPostId === post.id ? 'Checking photos…' : 'Recheck photos'}</Button>
                  {/if}
                  <Button size="sm" variant="secondary" onclick={() => handleDelete(post.id)}>{t('delete')}</Button>
                  {#if post.status === 'ACTIVE'}
                    <Button size="sm" variant="primary" onclick={() => handleMarkResolved(post.id)}>
                      Mark as Resolved
                    </Button>
                  {/if}
                </div>
              </div>
              {#each possibleMatchRows.filter(match => match.missing_post_id === post.id || match.found_post_id === post.id) as match (match.id)}
                <div class="mx-4 mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3">
                  <p class="text-sm font-semibold text-emerald-900">TRACE found a report worth reviewing ({match.match_percentage}% ranking).</p>
                  <p class="mt-1 text-xs text-emerald-800">This is a review alert, not identity confirmation.</p>
                  <button class="mt-2 rounded-md bg-charcoal px-3 py-2 text-xs font-semibold text-white" onclick={() => openChatMatchId = openChatMatchId === match.id ? '' : match.id}>{openChatMatchId === match.id ? 'Close TRACE Connect' : 'Open TRACE Connect'}</button>
                  {#if openChatMatchId === match.id}
                    <TraceChat missingPostId={match.missing_post_id} foundPostId={match.found_post_id} />
                  {/if}
                </div>
              {/each}
              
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
                {#if post.status === 'ACTIVE'}
                  <Button size="sm" variant="secondary" disabled={!!matchingPostId} onclick={() => rerunPhotoMatching(post.id)}>{matchingPostId === post.id ? 'Checking photos…' : 'Recheck photos'}</Button>
                {/if}
                <Button size="sm" variant="secondary" onclick={() => handleDelete(post.id)}>{t('delete')}</Button>
                {#if post.status === 'ACTIVE'}
                  <Button size="sm" class="!bg-functional-green hover:!opacity-90" onclick={() => handleMarkResolved(post.id)}>
                    Mark as Resolved
                  </Button>
                {/if}
              </div>
              {#each possibleMatchRows.filter(match => match.missing_post_id === post.id || match.found_post_id === post.id) as match (match.id)}
                <div class="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3">
                  <p class="text-sm font-semibold text-emerald-900">TRACE found a report worth reviewing ({match.match_percentage}% ranking).</p>
                  <p class="mt-1 text-xs text-emerald-800">This is a review alert, not identity confirmation.</p>
                  <button class="mt-2 rounded-md bg-charcoal px-3 py-2 text-xs font-semibold text-white" onclick={() => openChatMatchId = openChatMatchId === match.id ? '' : match.id}>{openChatMatchId === match.id ? 'Close TRACE Connect' : 'Open TRACE Connect'}</button>
                  {#if openChatMatchId === match.id}
                    <TraceChat missingPostId={match.missing_post_id} foundPostId={match.found_post_id} />
                  {/if}
                </div>
              {/each}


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
