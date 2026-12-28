<script lang="ts">
  import { onMount } from 'svelte';
  import { supabase } from '$lib/supabaseClient';

  type CaseRow = {
    id: string;
    full_name: string;
    age: number | null;
    last_seen_date: string;
    last_seen_location: string;
    post_type: 'MISSING' | 'FOUND';
  };

  let missingCases: CaseRow[] = $state([]);
  let foundCases: CaseRow[] = $state([]);
  let missingPostId = $state('');
  let foundPostId = $state('');
  let loading = $state(true);
  let comparing = $state(false);
  let errorMessage = $state('');
  let result: any = $state(null);

  onMount(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      errorMessage = 'Sign in with an authorized reviewer account.';
      loading = false;
      return;
    }

    const columns = 'id,full_name,age,last_seen_date,last_seen_location,post_type';
    const [missing, found] = await Promise.all([
      supabase.from('posts').select(columns).eq('post_type', 'MISSING').eq('status', 'ACTIVE').order('created_at', { ascending: false }),
      supabase.from('posts').select(columns).eq('post_type', 'FOUND').eq('status', 'ACTIVE').order('created_at', { ascending: false })
    ]);

    if (missing.error || found.error) {
      errorMessage = missing.error?.message ?? found.error?.message ?? 'Could not load cases.';
    } else {
      missingCases = (missing.data ?? []) as CaseRow[];
      foundCases = (found.data ?? []) as CaseRow[];
      missingPostId = missingCases[0]?.id ?? '';
      foundPostId = foundCases[0]?.id ?? '';
    }
    loading = false;
  });

  async function compareSelectedCases() {
    errorMessage = '';
    result = null;
    if (!missingPostId || !foundPostId) {
      errorMessage = 'Select one missing case and one found case.';
      return;
    }
    comparing = true;
    const { data, error } = await supabase.functions.invoke('compare-case-images', {
      body: { missingPostId, foundPostId }
    });
    if (error) {
      const detail = (data as any)?.error ?? error.message;
      errorMessage = detail;
    } else {
      result = data;
    }
    comparing = false;
  }
</script>

<svelte:head>
  <title>Case Review | TRACE</title>
  <meta name="robots" content="noindex,nofollow" />
</svelte:head>

<div class="max-w-3xl mx-auto space-y-6">
  <div class="border-b border-outline pb-4">
    <h1 class="text-3xl font-bold text-charcoal">Authorized Case Review</h1>
    <p class="text-gray-600 mt-2">Compare one missing report with one found report using private, consented photographs and report details.</p>
  </div>

  {#if loading}
    <p class="text-gray-500 py-8 text-center">Loading active cases...</p>
  {:else}
    <div class="rounded-lg border border-outline bg-white p-5 space-y-5">
      <div>
        <label for="missing-case" class="block text-sm font-medium mb-2">Missing-person report</label>
        <select id="missing-case" bind:value={missingPostId} class="w-full rounded-md border border-outline p-3 bg-white text-charcoal">
          <option value="">Select a missing report</option>
          {#each missingCases as item}
            <option value={item.id}>{item.full_name} · Age {item.age ?? 'unknown'} · {new Date(item.last_seen_date).toLocaleDateString()}</option>
          {/each}
        </select>
      </div>
      <div>
        <label for="found-case" class="block text-sm font-medium mb-2">Found-person report</label>
        <select id="found-case" bind:value={foundPostId} class="w-full rounded-md border border-outline p-3 bg-white text-charcoal">
          <option value="">Select a found report</option>
          {#each foundCases as item}
            <option value={item.id}>{item.full_name} · Age {item.age ?? 'unknown'} · {new Date(item.last_seen_date).toLocaleDateString()}</option>
          {/each}
        </select>
      </div>
      <button class="w-full rounded-md bg-charcoal text-white px-4 py-3 font-semibold disabled:opacity-50" onclick={compareSelectedCases} disabled={comparing || !missingPostId || !foundPostId}>
        {comparing ? 'Comparing private images...' : 'Run hybrid comparison'}
      </button>
      <p class="text-xs text-gray-500">The server verifies reviewer authorization, active status, consent and private evidence. The selected cases' public details are not used to bypass those checks.</p>
    </div>
  {/if}

  {#if errorMessage}
    <div class="rounded-md bg-red-50 text-red-800 p-4 text-sm">{errorMessage}</div>
  {/if}

  {#if result?.review}
    <div class="rounded-lg border border-outline bg-white p-5 space-y-3">
      <h2 class="text-xl font-bold text-charcoal">Hybrid review result</h2>
      <p><strong>Review priority:</strong> {result.review.hybrid_review_priority.replaceAll('_', ' ')}</p>
      <p><strong>Face similarity:</strong> {result.review.cosine_similarity}</p>
      <p><strong>Face screening threshold:</strong> {result.review.review_threshold}</p>
      <p><strong>Details compatibility points:</strong> {result.review.details_score}/100</p>
      <div class="rounded-md bg-amber-50 text-amber-900 p-3 text-sm">{result.disclaimer}</div>
      <p class="text-xs text-gray-500">Review record: {result.review.id}. This page records a pending review lead; it does not confirm identity or replace an authorized human investigation.</p>
    </div>
  {/if}
</div>
