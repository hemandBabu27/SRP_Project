<script lang="ts">
  import { MapPin } from '@lucide/svelte';
  import { t } from '$lib/language.svelte';

  interface CommunityPost {
    id: string;
    post_type: 'MISSING' | 'FOUND';
    full_name: string;
    age: number | null;
    height: string | null;
    weight: string | null;
    last_seen_location: string | null;
    district?: string | null;
    state?: string | null;
    status: 'ACTIVE' | 'RESOLVED';
  }
  let { post }: { post: CommunityPost } = $props();

  const formatMeasurement = (value: string | null | undefined, unit: 'cm' | 'kg') => {
    if (!value?.trim()) return '—';
    const raw = value.trim();
    const numeric = Number(raw);
    if (Number.isFinite(numeric)) return `${Number(numeric.toFixed(1))} ${unit}`;
    return raw;
  };

  const approximateLocation = $derived.by(() => {
    const district = post.district?.trim();
    const state = post.state?.trim();
    if (district && state) return `${district}, ${state}`;
    if (district || state) return district || state || '—';
    const parts = (post.last_seen_location ?? '').split(',').map(part => part.trim()).filter(Boolean);
    if (parts.length > 1) return parts[parts.length - 1];
    const single = parts[0] ?? '';
    return single && single.length <= 28 && single.split(/\s+/).length <= 3 && !/\d/.test(single) ? single : '—';
  });
  let statusLabel = $derived(post.status === 'RESOLVED' ? t('resolved') : post.post_type === 'MISSING' ? t('activeSearch') : t('foundPerson'));
</script>

<article class="rounded-xl border border-outline bg-white p-5 shadow-sm">
  <div class="flex flex-wrap items-start justify-between gap-3">
    <div class="min-w-0">
      <h3 class="break-words text-xl font-semibold text-charcoal">{post.full_name || 'Unknown'}</h3>
      <p class="mt-1 text-xs font-semibold uppercase tracking-wide text-gray-500">{post.post_type === 'MISSING' ? t('missing') : t('found')}</p>
    </div>
    <span class="rounded-full border border-outline px-3 py-1 text-xs font-semibold text-gray-600">{statusLabel}</span>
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
</article>
