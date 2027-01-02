<script lang="ts">
	import { MapPin, Calendar, Clock, Phone } from '@lucide/svelte';
  import { onMount } from 'svelte';
  import { supabase } from '$lib/supabaseClient';
  import { t } from '$lib/language.svelte';

	let { data } = $props();
	let post = $derived(data.post);
  let ownPhotoUrl = $state('');

  onMount(async () => {
    const { data: path } = await supabase.rpc('get_my_trace_photo_path', { p_post_id: post.id });
    if (!path) return;
    const { data: signed } = await supabase.storage.from('case-evidence').createSignedUrl(path, 900);
    ownPhotoUrl = signed?.signedUrl ?? '';
  });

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
		new Date(post.last_seen_date).toLocaleDateString('en-IN', {
			weekday: 'long',
			year: 'numeric',
			month: 'long',
			day: 'numeric'
		})
	);
</script>

<div class="max-w-4xl mx-auto bg-white rounded-lg border border-outline overflow-hidden shadow-sm">
	<div class="md:flex">
		<div class="p-8 w-full flex flex-col">
			<h1 class="text-4xl font-bold text-charcoal mb-6">{post.full_name}</h1>
      {#if ownPhotoUrl}<img src={ownPhotoUrl} alt="Uploaded case" class="mb-6 h-32 w-24 shrink-0 rounded-md border border-outline bg-paper object-cover" />{/if}

			<div class="space-y-4 mb-8">
				<div class="flex items-center text-charcoal">
					<span class="font-bold w-24">{t('ageLabel')}:</span>
					<span>{post.age} {t('yearsOld')}</span>
				</div>
				<div class="flex items-center text-charcoal">
					<span class="font-bold w-24">{t('heightLabel')}:</span>
					<span>{formatMeasurement(post.height, 'cm')}</span>
				</div>
				<div class="flex items-center text-charcoal">
					<span class="font-bold w-24">{t('weightLabel')}:</span>
					<span>{formatMeasurement(post.weight, 'kg')}</span>
				</div>
			</div>

      {#if post.description?.trim()}
        <section class="mb-8 rounded-md border border-outline bg-white p-4">
          <h2 class="mb-2 text-sm font-bold uppercase tracking-wider text-charcoal">Description</h2>
          <p class="whitespace-pre-wrap break-words text-sm leading-6 text-gray-700">{post.description}</p>
        </section>
      {/if}

			<div class="bg-paper p-4 rounded-md mb-8 border border-outline">
				<h3 class="font-bold text-charcoal mb-3 uppercase tracking-wider text-sm flex items-center">
					<Clock class="w-4 h-4 mr-2" /> {t('lastKnown')}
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
							<p class="text-sm">{post.approx_location}</p>
						</div>
					</div>
				</div>
			</div>

			<div class="mt-8 pt-6 border-t border-outline">
				<p class="text-sm text-gray-500 flex items-center">
					<Phone class="w-4 h-4 mr-2" /> {t('contactAuthorities')}
				</p>
			</div>
		</div>
	</div>
</div>
