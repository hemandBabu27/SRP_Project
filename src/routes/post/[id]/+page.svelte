<script lang="ts">
	import { MapPin, Calendar, Clock, Phone, AlertCircle } from '@lucide/svelte';
  import { t, languageState } from '$lib/language.svelte';

	let { data } = $props();
	let post = $derived(data.post);

	let isMissing = $derived(post.post_type === 'MISSING');
	let isResolved = $derived(post.status === 'RESOLVED');

	let statusColor = $derived(
		isResolved
			? 'bg-functional-green text-white'
			: isMissing
				? 'bg-functional-amber text-white'
				: 'bg-charcoal text-white'
	);

	let statusLabel = $derived(
		isResolved ? t('resolved') : isMissing ? t('activeSearch') : t('foundPerson')
	);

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

	let formattedDate = $derived(
		new Date(post.last_seen_date).toLocaleDateString(({en:'en-IN',ml:'ml-IN',hi:'hi-IN',ta:'ta-IN',kn:'kn-IN',te:'te-IN'} as const)[languageState.value], {
			weekday: 'long',
			year: 'numeric',
			month: 'long',
			day: 'numeric'
		})
	);
</script>

<div class="max-w-4xl mx-auto bg-white rounded-lg border border-outline overflow-hidden shadow-sm">
	<div class="md:flex">
		<div class="md:w-1/2 h-96 md:h-auto bg-paper shrink-0 relative">
			{#if post.image_url}
				<img src={post.image_url} alt={post.full_name} class="w-full h-full object-cover" />
			{:else}
				<div class="w-full h-full flex flex-col items-center justify-center text-outline">
					<AlertCircle class="w-12 h-12 mb-2 opacity-50" />
					<span class="text-sm font-medium">{t('noImage')}</span>
				</div>
			{/if}
			<div class="absolute top-4 left-4">
				<span
					class="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider shadow-sm {statusColor}"
				>
					{statusLabel}
				</span>
			</div>
		</div>

		<div class="p-8 md:w-1/2 flex flex-col">
			<h1 class="text-4xl font-bold text-charcoal mb-6">{post.full_name}</h1>

			<div class="space-y-4 mb-8">
				<div class="flex items-center text-charcoal">
					<span class="font-bold w-24">{t('ageLabel')}:</span>
					<span>{post.age} {t('yearsOld')}</span>
				</div>
				<div class="flex items-center text-charcoal">
					<span class="font-bold w-24"{t('heightLabel')}:</span>
					<span>{formatMeasurement(post.height, 'cm')}</span>
				</div>
				<div class="flex items-center text-charcoal">
					<span class="font-bold w-24"{t('weightLabel')}:</span>
					<span>{formatMeasurement(post.weight, 'kg')}</span>
				</div>
			</div>

			<div class="bg-paper p-4 rounded-md mb-8 border border-outline">
				<h3 class="font-bold text-charcoal mb-3 uppercase tracking-wider text-sm flex items-center">
					<Clock class="w-4 h-4 mr-2" /> Last Known Details
				</h3>
				<div class="space-y-3">
					<div class="flex items-start text-charcoal">
						<Calendar class="w-5 h-5 mr-3 mt-0.5 text-gray-500 shrink-0" />
						<div>
							<p class="text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('date')}</p>
							<p class="text-sm">{formattedDate}</p>
						</div>
					</div>
					<div class="flex items-start text-charcoal">
						<MapPin class="w-5 h-5 mr-3 mt-0.5 text-gray-500 shrink-0" />
						<div>
							<p class="text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('location')}</p>
							<p class="text-sm">{post.last_seen_location}</p>
						</div>
					</div>
				</div>
			</div>

			<div class="grow">
				<h3 class="font-bold text-charcoal mb-2">{t('description')}</h3>
				<p class="text-charcoal leading-relaxed whitespace-pre-wrap">
					{post.description}
				</p>
			</div>

			<div class="mt-8 pt-6 border-t border-outline">
				<p class="text-sm text-gray-500 flex items-center">
					<Phone class="w-4 h-4 mr-2" /> If you have information, please contact local authorities immediately.
				</p>
			</div>
		</div>
	</div>
</div>
