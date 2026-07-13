<script lang="ts">
  import PostCard from '$lib/components/PostCard.svelte';
  
  let { data } = $props();
  
  let filter = $state('ALL');
  
  let filteredPosts = $derived(
    filter === 'ALL' 
      ? data.posts 
      : data.posts.filter(p => p.post_type === filter)
  );
</script>

<div class="space-y-6">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline pb-4">
    <div>
      <h1 class="text-3xl font-bold text-charcoal">Public Search Feed</h1>
      <p class="text-gray-600 mt-1">Help bring them home. View active cases below.</p>
    </div>
    
    <div class="flex bg-white rounded-md border border-outline p-1 shrink-0">
      <button 
        class="px-4 py-1.5 text-sm font-medium rounded-sm transition-colors {filter === 'ALL' ? 'bg-paper text-charcoal shadow-sm' : 'text-gray-500 hover:text-charcoal'}"
        onclick={() => filter = 'ALL'}
      >
        All
      </button>
      <button 
        class="px-4 py-1.5 text-sm font-medium rounded-sm transition-colors {filter === 'MISSING' ? 'bg-paper text-functional-amber shadow-sm' : 'text-gray-500 hover:text-charcoal'}"
        onclick={() => filter = 'MISSING'}
      >
        Missing
      </button>
      <button 
        class="px-4 py-1.5 text-sm font-medium rounded-sm transition-colors {filter === 'FOUND' ? 'bg-paper text-functional-green shadow-sm' : 'text-gray-500 hover:text-charcoal'}"
        onclick={() => filter = 'FOUND'}
      >
        Found
      </button>
    </div>
  </div>

  <div class="grid grid-cols-1 gap-6">
    {#if filteredPosts.length > 0}
      {#each filteredPosts as post (post.id)}
        <PostCard {post} />
      {/each}
    {:else}
      <div class="text-center py-12 bg-white rounded-lg border border-outline border-dashed">
        <p class="text-charcoal text-lg font-medium">No cases found.</p>
        <p class="text-gray-500 mt-1">Try adjusting your filters or check back later.</p>
      </div>
    {/if}
  </div>
</div>
