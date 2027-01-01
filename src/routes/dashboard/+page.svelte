<script lang="ts">
  import { onMount } from 'svelte';
  import { supabase } from '$lib/supabaseClient';
  import Button from '$lib/components/Button.svelte';
  import { findMatchesForMissing, type Post, type MatchResult } from '$lib/matchFinder';
  import { AlertCircle } from '@lucide/svelte';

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
          score: findMatchesForMissing(missingPost, [foundPost])[0]?.score ?? 0
        }))
        .filter(match => match.score >= 2)
        .sort((a, b) => b.score - a.score);
      map.set(foundPost.id, matches);
    }
    return map;
  });

  onMount(async () => {
    const { data: { user: currentUser } } = await supabase.auth.getUser();
    user = currentUser;

    if (user) {
      // Fetch user's posts
      const { data, error } = await supabase
        .from('posts')
        .select('id,user_id,post_type,full_name,age,height,weight,last_seen_date,last_seen_location,description,image_url,status,created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
        
      if (!error && data) {
        posts = data as Post[];
      }
      
      // Fetch all active FOUND posts for matching logic
      // In a production app with many rows, this should be a server-side RPC or have pagination/limits.
      const { data: foundData, error: foundError } = await supabase
        .from('posts')
        .select('id,user_id,post_type,full_name,age,height,weight,last_seen_date,last_seen_location,description,image_url,status,created_at')
        .eq('post_type', 'FOUND')
        .eq('status', 'ACTIVE');
        
      if (!foundError && foundData) {
        // Exclude the user's own found posts from matching to themselves
        allFoundPosts = (foundData as Post[]).filter(p => p.user_id !== user.id);
      }

      // Fetch active missing reports so found reporters receive the reciprocal leads.
      const { data: missingData, error: missingError } = await supabase
        .from('posts')
        .select('id,user_id,post_type,full_name,age,height,weight,last_seen_date,last_seen_location,description,image_url,status,created_at')
        .eq('post_type', 'MISSING')
        .eq('status', 'ACTIVE');

      if (!missingError && missingData) {
        allMissingPosts = missingData as Post[];
      }
    }
    loading = false;
  });
  
  const handleDelete = async (id: string) => {
    if (!confirm('Delete this report permanently? This cannot be undone.')) return;
    const { error } = await supabase.from('posts').delete().eq('id', id).eq('user_id', user.id);
    if (error) {
      alert('Could not delete report: ' + error.message);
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
      <h1 class="text-3xl font-bold text-charcoal">Your Dashboard</h1>
      <p class="text-gray-600 mt-1">Manage your reported cases here.</p>
    </div>
    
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
      <p class="text-gray-500">Loading your cases...</p>
    </div>
  {:else if !user}
    <div class="text-center py-12 bg-white rounded-lg border border-outline">
      <p class="text-charcoal text-lg font-medium">Please log in to view your dashboard.</p>
      <a href="/login" class="text-charcoal font-bold underline mt-2 inline-block">Go to Login</a>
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
                    <p class="text-sm text-gray-500">Reported Missing • Status: {post.status}</p>
                  </div>
                </div>
                
                <div class="flex space-x-3 mb-2">
                  <a href={`/post/${post.id}`} class="inline-flex items-center justify-center font-medium rounded-md px-4 py-2 text-sm border-2 border-outline text-charcoal hover:bg-outline/20">
                    View Case
                  </a>
                  <a href={`/post/${post.id}/edit`} class="inline-flex items-center justify-center font-medium rounded-md px-4 py-2 text-sm border border-outline text-charcoal hover:bg-paper">Edit</a>
                  <Button size="sm" variant="secondary" onclick={() => handleDelete(post.id)}>Delete</Button>
                  {#if post.status === 'ACTIVE'}
                    <Button size="sm" variant="primary" onclick={() => handleMarkResolved(post.id)}>
                      Mark as Resolved
                    </Button>
                  {/if}
                </div>
              </div>
              
              <!-- Match Notification Area -->
              {#if topMatch}
                <div class="border-t border-outline bg-amber-50/50 p-6">
                  <div class="flex items-center gap-2 mb-3">
                    <AlertCircle class="text-functional-amber w-5 h-5" />
                    <h4 class="font-bold text-functional-amber text-lg">Possible details-based lead</h4>
                  </div>
                  
                  <div class="bg-white p-4 rounded border border-outline/50 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                    <div>
                      <p class="font-bold text-charcoal">Best details-based candidate: {topMatch.post.full_name}</p>
                      <p class="text-sm text-gray-600">Found on {new Date(topMatch.post.last_seen_date).toLocaleDateString('en-IN')} at {topMatch.post.last_seen_location}</p>
                      <p class="text-xs font-semibold text-functional-amber mt-1">Details compatibility points: {topMatch.score}</p>
                    </div>
                    <a href={`/post/${topMatch.post.id}`} class="shrink-0 text-sm bg-functional-amber text-white px-4 py-2 rounded font-medium hover:bg-opacity-90">
                      View Profile &rarr;
                    </a>
                  </div>
                  
                  <!-- Other Matches -->
                  {#if otherMatches.length > 0}
                    <div class="mt-4">
                      <p class="text-sm font-semibold text-gray-600 mb-2">Other Possible Matches ({otherMatches.length}):</p>
                      <div class="space-y-2">
                        {#each otherMatches as match}
                           <div class="bg-white p-3 rounded border border-outline/30 flex justify-between items-center">
                             <div class="text-sm">
                               <span class="font-bold text-charcoal">{match.post.full_name}</span> 
                               <span class="text-gray-500 ml-2">Score: {match.score}</span>
                             </div>
                             <a href={`/post/${match.post.id}`} class="text-xs font-semibold text-charcoal hover:underline">View</a>
                           </div>
                        {/each}
                      </div>
                    </div>
                  {/if}
                </div>
              {/if}
            </div>
          {/each}
        </div>
      {:else}
        <div class="text-center py-12 bg-white rounded-lg border border-outline border-dashed">
          <p class="text-charcoal text-lg font-medium">You haven't reported any missing persons.</p>
          <div class="mt-4 flex justify-center">
            <a href="/post/lost" class="inline-flex items-center justify-center font-medium rounded-md px-4 py-2 text-sm bg-charcoal text-white hover:bg-opacity-90">Report Missing Person</a>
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
                <p class="text-sm text-gray-500">Reported Found • Status: {post.status}</p>
              </div>
              
              <div class="flex space-x-3">
                <a href={`/post/${post.id}`} class="inline-flex items-center justify-center font-medium rounded-md px-4 py-2 text-sm border-2 border-outline text-charcoal hover:bg-outline/20">
                  View Case
                </a>
                <a href={`/post/${post.id}/edit`} class="inline-flex items-center justify-center font-medium rounded-md px-4 py-2 text-sm border border-outline text-charcoal hover:bg-paper">Edit</a>
                <Button size="sm" variant="secondary" onclick={() => handleDelete(post.id)}>Delete</Button>
                {#if post.status === 'ACTIVE'}
                  <Button size="sm" class="!bg-functional-green hover:!opacity-90" onclick={() => handleMarkResolved(post.id)}>
                    Mark as Resolved
                  </Button>
                {/if}
              </div>

              {#if possibleMatches.length > 0}
                <div class="mt-5 border-t border-outline bg-amber-50/50 -mx-6 -mb-6 p-6">
                  <div class="flex items-center gap-2 mb-3">
                    <AlertCircle class="text-functional-amber w-5 h-5" />
                    <h4 class="font-bold text-functional-amber text-lg">Possible missing-person match</h4>
                  </div>
                  <p class="text-sm text-gray-600 mb-3">TRACE found active missing-person reports with compatible details. The reporter of each missing case will also see this found report as a possible match.</p>
                  {#each possibleMatches as match}
                    <div class="bg-white p-4 rounded border border-outline/50 flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between mb-2">
                      <div>
                        <p class="font-bold text-charcoal">Missing report: {match.post.full_name}</p>
                        <p class="text-sm text-gray-600">Reported on {new Date(match.post.last_seen_date).toLocaleDateString('en-IN')} · {match.post.last_seen_location}</p>
                        <p class="text-xs font-semibold text-functional-amber mt-1">Details compatibility points: {match.score}</p>
                      </div>
                      <div class="flex shrink-0 flex-wrap gap-2"><a href={`/post/${match.post.id}`} class="text-sm font-medium underline">View Possible Match</a><a href={`/chat?missing=${match.post.id}&found=${post.id}`} class="rounded bg-charcoal px-4 py-2 text-sm font-medium text-white">Open secure chat</a></div>
                    </div>
                  {/each}
                  <p class="text-xs text-gray-500 mt-2">A possible match is only a lead, not confirmation of identity.</p>
                </div>
              {/if}
            </div>
          {/each}
        </div>
      {:else}
        <div class="text-center py-12 bg-white rounded-lg border border-outline border-dashed">
          <p class="text-charcoal text-lg font-medium">You haven't reported any found persons.</p>
          <div class="mt-4 flex justify-center">
            <a href="/post/found" class="inline-flex items-center justify-center font-medium rounded-md px-4 py-2 text-sm border-2 border-outline text-charcoal hover:bg-outline/20">Report Found Person</a>
          </div>
        </div>
      {/if}
    {/if}
    
  {/if}
</div>
