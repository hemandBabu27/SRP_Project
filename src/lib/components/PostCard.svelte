<script lang="ts">
  import { MapPin, Calendar } from '@lucide/svelte';
  import { t, languageState } from '$lib/language.svelte';

  interface Props {
    post: {
      id: string;
      post_type: 'MISSING' | 'FOUND';
      full_name: string;
      age: number;
      height: string;
      weight: string;
      last_seen_date: string;
      last_seen_location: string;
      description: string;
      image_url?: string;
      status: 'ACTIVE' | 'RESOLVED';
    };
  }

  let { post }: Props = $props();

  let isMissing = $derived(post.post_type === 'MISSING');
  let isResolved = $derived(post.status === 'RESOLVED');
  
  let statusColor = $derived(isResolved 
    ? 'bg-functional-green text-white' 
    : (isMissing ? 'bg-functional-amber text-white' : 'bg-charcoal text-white'));
    
  let statusLabel = $derived(isResolved 
    ? t('resolved') 
    : (isMissing ? t('activeSearch') : t('foundPerson')));

    const formatMeasurement = (value: string | null | undefined, unit: 'cm' | 'kg') => {
    if (!value?.trim()) return 'Unknown';
    const raw = value.trim();
    const numeric = Number(raw);
    if (Number.isFinite(numeric)) return `${Number(numeric.toFixed(1))} ${unit}`;

    const clean = raw.replace(/,/g, '');
    if (unit === 'kg') {
      const pounds = /^(\d+(?:\.\d+)?)\s*(?:lbs?|pounds?)$/i.exec(clean);
      if (pounds) return `${(Number(pounds[1]) * 0.45359237).toFixed(1)} kg`;
    } else {
      const feetInches = /^(\d+(?:\.\d+)?)\s*(?:'|ft|feet)\s*(\d+(?:\.\d+)?)?\s*(?:"|in|inches?)?$/i.exec(clean);
      const inches = /^(\d+(?:\.\d+)?)\s*(?:"|in|inches?)$/i.exec(clean);
      if (feetInches) {
        const totalInches = Number(feetInches[1]) * 12 + Number(feetInches[2] || 0);
        return `${(totalInches * 2.54).toFixed(1)} cm`;
      }
      if (inches) return `${(Number(inches[1]) * 2.54).toFixed(1)} cm`;
    }
    return raw;
  };

  let formattedDate = $derived(new Date(post.last_seen_date).toLocaleDateString(({en:'en-IN',ml:'ml-IN',hi:'hi-IN',ta:'ta-IN',kn:'kn-IN',te:'te-IN'} as const)[languageState.value], {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  }));
</script>

<div class="bg-white rounded-lg border border-outline overflow-hidden flex flex-col md:flex-row shadow-sm hover:shadow-md transition-shadow">
  <!-- Image Section -->
  <div class="w-full md:w-1/3 h-64 md:h-auto bg-paper flex-shrink-0 relative">
    {#if post.image_url}
      <img src={post.image_url} alt={post.full_name} class="w-full h-full object-cover" />
    {:else}
      <div class="w-full h-full flex items-center justify-center text-outline">
        <span class="text-sm">{t('noImage')}</span>
      </div>
    {/if}
    <!-- Status Badge overlay for mobile or small screens, though we'll put it in content area -->
  </div>

  <!-- Content Section -->
  <div class="p-6 flex flex-col flex-grow">
    <div class="flex justify-between items-start mb-4">
      <div>
        <h3 class="text-2xl font-bold text-charcoal">{post.full_name}</h3>
        <p class="text-sm text-gray-600 mt-1">{t('ageLabel')}: {post.age} • {t('heightLabel')}: {formatMeasurement(post.height, 'cm')} • {t('weightLabel')}: {formatMeasurement(post.weight, 'kg')}</p>
      </div>
      <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium uppercase tracking-wider {statusColor}">
        {statusLabel}
      </span>
    </div>

    <div class="space-y-3 mb-6 flex-grow">
      <div class="flex items-start text-charcoal">
        <Calendar class="w-5 h-5 mr-3 mt-0.5 text-gray-500 shrink-0" />
        <div>
          <p class="text-xs font-semibold text-gray-500 uppercase tracking-wider">{post.post_type === 'MISSING' ? t('dateMissing') : t('dateFound')}</p>
          <p class="text-sm">{formattedDate}</p>
        </div>
      </div>
      <div class="flex items-start text-charcoal">
        <MapPin class="w-5 h-5 mr-3 mt-0.5 text-gray-500 shrink-0" />
        <div>
          <p class="text-xs font-semibold text-gray-500 uppercase tracking-wider">{post.post_type === 'MISSING' ? t('locationMissing') : t('locationFound')}</p>
          <p class="text-sm">{post.last_seen_location}</p>
        </div>
      </div>
    </div>
    
    <div class="border-t border-outline pt-4">
      <p class="text-sm text-charcoal leading-relaxed line-clamp-3">
        {post.description}
      </p>
      <a href={`/post/${post.id}`} class="text-sm font-semibold text-charcoal hover:underline mt-2 inline-block">
        {t('viewCase')} &rarr;
      </a>
    </div>
  </div>
</div>
