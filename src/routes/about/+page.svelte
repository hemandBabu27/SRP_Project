<script lang="ts">
  import { t } from '$lib/language.svelte';

  const steps = [
    { number: '01', key: 'step1', detail: 'step1d' },
    { number: '02', key: 'step2', detail: 'step2d' },
    { number: '03', key: 'step3', detail: 'step3d' },
    { number: '04', key: 'step4', detail: 'step4d' }
  ] as const;

  const stakeholders = [
    { key: 'laymen', detail: 'laymenD' },
    { key: 'police', detail: 'policeD' },
    { key: 'oldage', detail: 'oldageD' },
    { key: 'children', detail: 'childrenD' },
    { key: 'railway', detail: 'railwayD' },
    { key: 'ndrf', detail: 'ndrfD' }
  ] as const;
</script>

<svelte:head>
  <title>{t('about')} | TRACE</title>
  <meta name="description" content="How TRACE supports missing-person reporting, information sharing and safe reunification." />
</svelte:head>

<main class="overflow-hidden rounded-2xl border border-outline bg-white shadow-sm">
  <header class="bg-emerald-950 px-6 py-10 text-white sm:px-10">
    <p class="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-200">TRACK · REPORT · CONNECT</p>
    <h1 class="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">TRACE</h1>
    <p class="mt-3 text-lg font-semibold text-emerald-50">{t('tagline')}</p>
    <p class="mt-3 max-w-2xl text-sm leading-6 text-emerald-100">{t('aboutIntro')}</p>
    <div class="mt-6 flex flex-wrap gap-2 text-xs font-semibold">
      {#each steps as step}
        <span class="rounded-full border border-white/25 px-3 py-2">{t(step.key)}</span>
      {/each}
    </div>
  </header>

  <div class="space-y-9 px-5 py-8 sm:px-10">
    <section aria-labelledby="how-heading">
      <p class="text-xs font-bold uppercase tracking-widest text-emerald-700">{t('flowLabel')}</p>
      <h2 id="how-heading" class="mb-4 mt-1 text-2xl font-bold text-charcoal">{t('howItWorks')}</h2>
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {#each steps as step}
          <article class="rounded-xl border border-outline bg-gray-50 p-4">
            <p class="text-xs font-bold tracking-widest text-emerald-700">{step.number}</p>
            <h3 class="mt-2 font-bold text-charcoal">{t(step.key)}</h3>
            <p class="mt-2 text-sm leading-6 text-gray-600">{t(step.detail)}</p>
          </article>
        {/each}
      </div>
    </section>

    <section aria-labelledby="network-heading">
      <p class="text-xs font-bold uppercase tracking-widest text-emerald-700">{t('networkLabel')}</p>
      <h2 id="network-heading" class="mt-1 text-2xl font-bold text-charcoal">{t('stakeholders')}</h2>
      <p class="mb-4 mt-2 text-sm text-gray-600">{t('stakeholderFlow')}</p>
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {#each stakeholders as stakeholder}
          <article class="rounded-xl border border-outline p-4">
            <h3 class="font-bold text-charcoal">{t(stakeholder.key)}</h3>
            <p class="mt-2 text-sm leading-6 text-gray-600">{t(stakeholder.detail)}</p>
          </article>
        {/each}
      </div>
    </section>

    <section class="rounded-xl border border-outline bg-gray-50 p-5">
      <h2 class="font-bold text-charcoal">{t('safetyNote')}</h2>
      <p class="mt-2 text-sm leading-6 text-gray-600">{t('safetyD')}</p>
    </section>

    <footer class="border-t border-outline pt-5 text-sm leading-6 text-gray-600">
      <strong class="text-charcoal">TRACE.</strong> {t('disclaimer')} {t('emergency')}
    </footer>
  </div>
</main>
