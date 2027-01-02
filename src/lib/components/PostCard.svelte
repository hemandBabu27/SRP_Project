<script lang="ts">
  import { MapPin, Radar } from '@lucide/svelte';
  import { t } from '$lib/language.svelte';
  import TraceChat from '$lib/components/TraceChat.svelte';

  interface CommunityPost {
    id: string;
    post_type: 'MISSING' | 'FOUND';
    full_name: string;
    age: number | null;
    height: string | null;
    weight: string | null;
    approx_location: string;
    status: 'ACTIVE' | 'RESOLVED';
  }
  let { post, chatHref = '', onSearchOpposite }: { post: CommunityPost; chatHref?: string; onSearchOpposite: () => void } = $props();

  const formatMeasurement = (value: string | null | undefined, unit: 'cm' | 'kg') => {
    if (!value?.trim()) return '—';
    const raw = value.trim();
    const numeric = Number(raw);
    if (Number.isFinite(numeric)) return `${Number(numeric.toFixed(1))} ${unit}`;
    return raw;
  };

  const approximateLocation = $derived.by(() => {
    return post.approx_location || '—';
  });
  let statusLabel = $derived(post.status === 'RESOLVED' ? t('resolved') : t('activeSearch'));
  let chatOpen = $state(false);
  let chatIds = $derived.by(() => { const params = new URLSearchParams(chatHref.split('?')[1] ?? ''); return { missing: params.get('missing') ?? '', found: params.get('found') ?? '' }; });
</script>

<article class="rounded-xl border border-outline bg-white p-5 shadow-sm">
  <div class="flex flex-wrap items-start justify-between gap-3">
    <div class="min-w-0">
      <h3 class="break-words text-xl font-semibold text-charcoal">{post.full_name || 'Unknown'}</h3>
      
    </div>
    {#if post.status === 'ACTIVE'}<span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white"><Radar class="h-3.5 w-3.5" />{statusLabel}</span>{:else}<span class="rounded-full border border-outline px-3 py-1 text-xs font-semibold text-gray-600">{statusLabel}</span>{/if}
  </div>
  <dl class="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
    <div><dt class="text-xs text-gray-500">{t('ageLabel')}</dt><dd class="mt-1 font-medium text-charcoal">{post.age ?? '—'}</dd></div>
    <div><dt class="text-xs text-gray-500">{t('heightLabel')}</dt><dd class="mt-1 font-medium text-charcoal">{formatMeasurement(post.height, 'cm')}</dd></div>
    <div><dt class="text-xs text-gray-500">{t('weightLabel')}</dt><dd class="mt-1 font-medium text-charcoal">{formatMeasurement(post.weight, 'kg')}</dd></div>
    <div class="col-span-2 sm:col-span-1">
      <dt class="text-xs text-gray-500">{t('approxLocation')}</dt>
      <dd class="mt-1 flex items-start gap-1 font-medium text-charcoal"><MapPin class="mt-0.5 h-4 w-4 shrink-0 text-gray-500" />{approximateLocation}</dd>
    </div>
  </dl>
  <div class="mt-5 flex flex-wrap gap-2 border-t border-outline pt-4">
    <a href={`/post/${post.id}`} class="inline-flex items-center justify-center rounded-md border border-outline bg-white px-3 py-2 text-sm font-semibold text-charcoal hover:bg-paper">View case</a>
    <button type="button" onclick={onSearchOpposite} class="inline-flex items-center justify-center rounded-md border border-outline bg-white px-3 py-2 text-sm font-semibold text-charcoal hover:bg-paper">Search {post.post_type === 'MISSING' ? 'found' : 'missing'} cases</button>
    {#if chatHref}
      <button type="button" onclick={() => chatOpen = !chatOpen} class="inline-flex items-center justify-center rounded-md bg-charcoal px-3 py-2 text-sm font-semibold text-white hover:opacity-90">{chatOpen ? "Close TRACE Connect" : "TRACE Connect"}</button>
    {:else}
      <span class="inline-flex items-center rounded-md bg-paper px-3 py-2 text-xs text-gray-500">TRACE Connect is available when you have an active opposite-type report.</span>
    {/if}
  </div>
  {#if chatOpen && chatIds.missing && chatIds.found}
    <TraceChat missingPostId={chatIds.missing} foundPostId={chatIds.found} />
  {/if}
</article>
