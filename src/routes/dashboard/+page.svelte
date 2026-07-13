<script lang="ts">
  import { onMount } from 'svelte';
  import { supabase } from '$lib/supabaseClient';
  import PostCard from '$lib/components/PostCard.svelte';
  import Button from '$lib/components/Button.svelte';

  let posts: any[] = $state([]);
  let loading = $state(true);
  let user: any = $state(null);

  onMount(async () => {
    const { data: { user: currentUser } } = await supabase.auth.getUser();
    user = currentUser;

    if (user) {
      const { data, error } = await supabase
        .from('posts')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
        
      if (!error && data) {
        posts = data;
      }
    }
    loading = false;
  });
  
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
  <div class="flex items-center justify-between border-b border-outline pb-4">
    <div>
      <h1 class="text-3xl font-bold text-charcoal">Your Dashboard</h1>
      <p class="text-gray-600 mt-1">Manage your reported cases here.</p>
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
  {:else if posts.length > 0}
    <div class="grid grid-cols-1 gap-6">
      {#each posts as post (post.id)}
        <div class="bg-white rounded-lg border border-outline overflow-hidden shadow-sm p-6 relative">
          <div class="mb-4">
            <h3 class="text-xl font-bold text-charcoal">{post.full_name}</h3>
            <p class="text-sm text-gray-500">Reported as {post.post_type} • Status: {post.status}</p>
          </div>
          
          <div class="flex space-x-3">
            <a href={`/post/${post.id}`} class="inline-flex items-center justify-center font-medium rounded-md px-4 py-2 text-sm border-2 border-outline text-charcoal hover:bg-outline/20">
              View Case
            </a>
            {#if post.status === 'ACTIVE'}
              <Button size="sm" variant="primary" onclick={() => handleMarkResolved(post.id)}>
                Mark as Resolved
              </Button>
            {/if}
          </div>
        </div>
      {/each}
    </div>
  {:else}
    <div class="text-center py-12 bg-white rounded-lg border border-outline border-dashed">
      <p class="text-charcoal text-lg font-medium">You haven't reported any cases.</p>
      <div class="mt-4 flex justify-center gap-4">
        <a href="/post/lost" class="inline-flex items-center justify-center font-medium rounded-md px-4 py-2 text-sm bg-charcoal text-white hover:bg-opacity-90">Report Missing Person</a>
        <a href="/post/found" class="inline-flex items-center justify-center font-medium rounded-md px-4 py-2 text-sm border-2 border-outline text-charcoal hover:bg-outline/20">Report Found Person</a>
      </div>
    </div>
  {/if}
</div>
