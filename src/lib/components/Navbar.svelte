<script lang="ts">
  import { page } from '$app/stores';
  import { languageOptions } from '$lib/i18n';
  import { languageState, setLanguage, t } from '$lib/language.svelte';

  const navLinks = [
    { href: '/post/lost', label: 'reportMissing' },
    { href: '/post/found', label: 'reportFound' },
    { href: '/dashboard', label: 'dashboard' }
  ];
</script>

<svelte:head><title>TRACE</title><meta name="theme-color" content="#16834a" /></svelte:head>

<nav class="sticky top-0 z-50 border-b border-outline bg-white/95 backdrop-blur">
  <div class="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
    <a href="/about" class="flex min-w-0 flex-col justify-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-india-green" aria-label="About TRACE" title="About TRACE">
      <span class="block text-xl font-extrabold tracking-tight text-charcoal">TRACE</span>
      <span class="text-[10px] font-semibold tracking-[0.02em] text-gray-500">{t('tagline')}</span>
    </a>
    <div class="flex shrink-0 items-center gap-1 sm:gap-2">
      <a href="/login" class="rounded-lg px-2 py-2 text-xs font-semibold text-charcoal hover:bg-paper sm:px-3 sm:text-sm">{t('login')}</a>
      <a href="/register" class="rounded-lg bg-india-green px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-green-800 sm:px-4 sm:text-sm">{t('join')}</a>
    </div>
  </div>

  <div class="border-t border-outline">
    <div class="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-3 sm:gap-5 sm:px-6 lg:px-8">
      {#each navLinks as link}
        <a
          href={link.href}
          aria-current={$page.url.pathname === link.href ? 'page' : undefined}
          class="shrink-0 border-b-2 px-3 py-3 text-xs font-semibold transition-colors sm:py-4 sm:text-sm {$page.url.pathname === link.href ? 'border-india-green text-india-green' : 'border-transparent text-gray-600 hover:text-charcoal'}"
        >{t(link.label as any)}</a>
      {/each}
    </div>
  </div>
  <div class="mx-auto flex max-w-7xl justify-end px-4 py-2 sm:px-6 lg:px-8">
    <label class="flex items-center gap-2 text-xs font-semibold text-gray-600"><span>{t('language')}</span><select aria-label="Language" class="rounded-md border border-outline bg-white px-2 py-1.5 text-sm text-charcoal" value={languageState.value} onchange={(event) => setLanguage(event.currentTarget.value as any)}>{#each languageOptions as option}<option value={option.value}>{option.label}</option>{/each}</select></label>
  </div>
</nav>
