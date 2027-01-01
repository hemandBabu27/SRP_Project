<script lang="ts">
  import { t } from '$lib/language.svelte';
  const steps = [
    { number: '01', key: 'step1', detail: 'step1d', icon: '📝', tone: 'blue' },
    { number: '02', key: 'step2', detail: 'step2d', icon: '🔎', tone: 'violet' },
    { number: '03', key: 'step3', detail: 'step3d', icon: '🤝', tone: 'green' },
    { number: '04', key: 'step4', detail: 'step4d', icon: '🛡️', tone: 'amber' }
  ] as const;
  const stakeholders = [
    { key: 'laymen', detail: 'laymenD', icon: '👥', tone: 'blue' },
    { key: 'police', detail: 'policeD', icon: '👮', tone: 'indigo' },
    { key: 'oldage', detail: 'oldageD', icon: '🏡', tone: 'orange' },
    { key: 'children', detail: 'childrenD', icon: '🧒', tone: 'pink' },
    { key: 'railway', detail: 'railwayD', icon: '🚆', tone: 'cyan' },
    { key: 'ndrf', detail: 'ndrfD', icon: '🚨', tone: 'red' }
  ] as const;
</script>
<svelte:head>
  <title>{t('about')} | TRACE</title>
  <meta name="description" content="Learn how TRACE connects communities and response stakeholders to support safe missing-person reporting and reunification." />
</svelte:head>
<section class="overflow-hidden rounded-3xl border border-outline bg-white shadow-sm">
  <div class="relative isolate overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-700 px-6 py-12 text-white sm:px-10 sm:py-16">
    <div class="hero-orb orb-one"></div><div class="hero-orb orb-two"></div>
    <p class="relative text-xs font-bold uppercase tracking-[0.22em] text-emerald-200">TRACK · REPORT · CONNECT</p>
    <h1 class="relative mt-3 text-4xl font-black tracking-tight sm:text-5xl">TRACE</h1>
    <p class="relative mt-3 max-w-3xl text-lg font-semibold text-emerald-50">{t('tagline')}</p>
    <p class="relative mt-4 max-w-3xl text-sm leading-7 text-emerald-100 sm:text-base">{t('aboutIntro')}</p>
    <div class="relative mt-7 flex flex-wrap gap-2 text-xs font-bold">
      <span class="rounded-full border border-white/25 bg-white/10 px-3 py-2">📝 {t('step1')}</span>
      <span class="rounded-full border border-white/25 bg-white/10 px-3 py-2">🔎 {t('step2')}</span>
      <span class="rounded-full border border-white/25 bg-white/10 px-3 py-2">🤝 {t('step3')}</span>
      <span class="rounded-full border border-white/25 bg-white/10 px-3 py-2">🛡️ {t('step4')}</span>
    </div>
  </div>
  <div class="px-5 py-10 sm:px-10">
    <div class="mb-6 text-center"><p class="text-xs font-bold uppercase tracking-[0.18em] text-india-green">{t('flowLabel')}</p><h2 class="mt-2 text-2xl font-extrabold text-charcoal">{t('howItWorks')}</h2></div>
    <div class="relative">
      <svg class="flow-lines pointer-events-none absolute inset-0 hidden h-full w-full md:block" viewBox="0 0 1000 150" preserveAspectRatio="none" aria-hidden="true">
        <path d="M125 75 H875" fill="none" stroke="#cbd5e1" stroke-width="4" stroke-linecap="round" />
        <path class="moving-line" d="M125 75 H875" fill="none" stroke="#10b981" stroke-width="4" stroke-linecap="round" stroke-dasharray="12 18" />
      </svg>
      <div class="relative grid gap-4 sm:grid-cols-2 md:grid-cols-4">
        {#each steps as step}
          <article class="step-card rounded-2xl border border-outline bg-white p-5 text-center shadow-sm">
            <div class="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl text-3xl {step.tone === 'blue' ? 'bg-sky-100' : step.tone === 'violet' ? 'bg-violet-100' : step.tone === 'green' ? 'bg-emerald-100' : 'bg-amber-100'}">{step.icon}</div>
            <p class="mt-3 text-[11px] font-extrabold tracking-widest text-gray-400">{step.number}</p>
            <h3 class="mt-1 text-lg font-bold text-charcoal">{t(step.key)}</h3>
            <p class="mt-2 text-sm leading-6 text-gray-600">{t(step.detail)}</p>
          </article>
        {/each}
      </div>
    </div>
    <div class="mt-12 mb-6 text-center"><p class="text-xs font-bold uppercase tracking-[0.18em] text-india-green">{t('networkLabel')}</p><h2 class="mt-2 text-2xl font-extrabold text-charcoal">{t('stakeholders')}</h2></div>
    <div class="relative mx-auto mb-7 max-w-4xl rounded-3xl border border-emerald-100 bg-gradient-to-r from-emerald-50 via-white to-sky-50 p-5 sm:p-7">
      <div class="absolute left-1/2 top-0 h-full border-l-2 border-dashed border-emerald-200"></div>
      <div class="relative mx-auto flex max-w-xs flex-col items-center rounded-2xl border border-emerald-200 bg-white px-6 py-4 text-center shadow-md">
        <div class="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-2xl">🌐</div><div class="mt-2 text-xl font-black tracking-tight text-emerald-800">TRACE</div><p class="mt-1 text-xs font-semibold text-gray-500">REPORT · MATCH · CONNECT</p>
      </div>
      <div class="relative mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {#each stakeholders as stakeholder, index}
          <div class="stakeholder-node rounded-xl border border-white bg-white/95 p-3 text-center shadow-sm" style="animation-delay: {index * 120}ms"><span class="text-2xl">{stakeholder.icon}</span><p class="mt-1 text-xs font-extrabold text-charcoal sm:text-sm">{t(stakeholder.key)}</p></div>
        {/each}
      </div>
      <p class="relative mt-4 text-center text-xs text-gray-500">↔ {t('stakeholderFlow')}</p>
    </div>
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {#each stakeholders as stakeholder}
        <article class="stakeholder-card rounded-2xl border border-outline bg-white p-5 transition duration-300 hover:-translate-y-1 hover:shadow-lg">
          <div class="flex items-center gap-3"><div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl {stakeholder.tone === 'blue' ? 'bg-sky-100' : stakeholder.tone === 'indigo' ? 'bg-indigo-100' : stakeholder.tone === 'orange' ? 'bg-orange-100' : stakeholder.tone === 'pink' ? 'bg-pink-100' : stakeholder.tone === 'cyan' ? 'bg-cyan-100' : 'bg-rose-100'}">{stakeholder.icon}</div><h3 class="font-bold text-charcoal">{t(stakeholder.key)}</h3></div>
          <p class="mt-3 text-sm leading-6 text-gray-600">{t(stakeholder.detail)}</p>
        </article>
      {/each}
    </div>
    <aside class="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5"><div class="flex items-start gap-3"><span class="text-2xl">🔐</span><div><h3 class="font-bold text-amber-950">{t('safetyNote')}</h3><p class="mt-1 text-sm leading-6 text-amber-900">{t('safetyD')}</p></div></div></aside>
    <footer class="mt-5 rounded-2xl border border-outline bg-white p-5 text-sm leading-6 text-gray-600"><strong class="text-charcoal">TRACE</strong> {t('disclaimer')} {t('emergency')}</footer>
  </div>
</section>
<style>
  .hero-orb{position:absolute;border-radius:9999px;filter:blur(1px);opacity:.18;pointer-events:none}
  .orb-one{width:19rem;height:19rem;right:-4rem;top:-7rem;background:#6ee7b7;animation:float 7s ease-in-out infinite}
  .orb-two{width:12rem;height:12rem;right:22%;bottom:-8rem;background:#67e8f9;animation:float 9s ease-in-out infinite reverse}
  .moving-line{animation:dash 3.2s linear infinite}
  .step-card{position:relative;z-index:1;animation:rise .65s ease both}
  .step-card:nth-child(2){animation-delay:100ms}.step-card:nth-child(3){animation-delay:200ms}.step-card:nth-child(4){animation-delay:300ms}
  .stakeholder-node{animation:pulseIn .6s ease both}
  @keyframes dash{to{stroke-dashoffset:-120}} @keyframes float{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(-16px,18px,0)}}
  @keyframes rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}} @keyframes pulseIn{0%{opacity:0;transform:scale(.9)}100%{opacity:1;transform:scale(1)}}
  @media(prefers-reduced-motion:reduce){.moving-line,.hero-orb,.step-card,.stakeholder-node{animation:none}.stakeholder-card{transition:none}}
</style>