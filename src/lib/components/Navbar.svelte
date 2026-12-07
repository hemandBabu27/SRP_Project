<script lang="ts">
  import { page } from '$app/stores';
  import { onMount } from 'svelte';
  import { Menu, X } from '@lucide/svelte';
  import { languageState, setLanguage } from '$lib/language.svelte';
  import { translate } from '$lib/i18n';
  let isMobileMenuOpen = $state(false);
  const language = $derived(languageState.value);
  const t = (key: Parameters<typeof translate>[1]) => translate(language, key);
  onMount(() => {
    const saved = localStorage.getItem('sahaya-language');
    if (saved === 'en' || saved === 'ml' || saved === 'hi') setLanguage(saved);
  });
  const navLinks = [
    { href: '/', key: 'home' as const },
    { href: '/post/lost', key: 'reportMissing' as const },
    { href: '/post/found', key: 'reportFound' as const },
    { href: '/dashboard', label: 'Dashboard' }
  ];
  function changeLanguage(value: string) {
    if (value === 'en' || value === 'ml' || value === 'hi') {
      setLanguage(value); localStorage.setItem('sahaya-language', value);
    }
  }
</script>
<svelte:head><title>SAHAYA — Missing Persons Support Network</title><meta name="theme-color" content="#16834a" /></svelte:head>
<nav class="sticky top-0 z-50 border-b border-outline bg-white/95 backdrop-blur">
  <div class="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
    <a href="/" class="flex items-center gap-3" aria-label="SAHAYA home">
      <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-india-saffron via-white to-india-green text-lg font-black text-charcoal shadow-sm">S</span>
      <span><span class="block text-xl font-extrabold tracking-tight text-charcoal">{t('brand')}</span><span class="hidden text-[10px] font-semibold uppercase tracking-[0.18em] text-gray-500 sm:block">India · Public assistance network</span></span>
    </a>
    <div class="hidden items-center gap-5 lg:flex">
      {#each navLinks as link}
        <a href={link.href} class="border-b-2 py-5 text-sm font-semibold transition-colors {$page.url.pathname === link.href ? 'border-india-green text-india-green' : 'border-transparent text-gray-600 hover:text-charcoal'}">{'key' in link ? t(link.key) : link.label}</a>
      {/each}
    </div>
    <div class="flex items-center gap-2">
      <label class="sr-only" for="sahaya-language">Language</label>
      <select id="sahaya-language" class="max-w-28 rounded-lg border border-outline bg-white px-2 py-2 text-sm font-semibold" value={language} onchange={(event) => changeLanguage(event.currentTarget.value)} aria-label="Choose language">
        <option value="en">English</option><option value="ml">മലയാളം</option><option value="hi">हिन्दी</option>
      </select>
      <a href="/login" class="hidden rounded-lg px-3 py-2 text-sm font-semibold text-charcoal hover:bg-paper sm:inline-flex">Login</a>
      <a href="/register" class="hidden rounded-lg bg-india-green px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-green-800 sm:inline-flex">Join</a>
      <button type="button" class="rounded-lg p-2 hover:bg-paper lg:hidden" aria-label="Toggle navigation" aria-expanded={isMobileMenuOpen} onclick={() => isMobileMenuOpen = !isMobileMenuOpen}>{#if isMobileMenuOpen}<X size={22}/>{:else}<Menu size={22}/>{/if}</button>
    </div>
  </div>
  {#if isMobileMenuOpen}
    <div class="border-t border-outline bg-white px-4 py-3 lg:hidden"><div class="grid gap-1">
      {#each navLinks as link}<a href={link.href} class="rounded-lg px-3 py-3 text-sm font-semibold hover:bg-paper" onclick={() => isMobileMenuOpen = false}>{'key' in link ? t(link.key) : link.label}</a>{/each}
      <div class="flex gap-3 border-t border-outline pt-3"><a href="/login" class="rounded-lg px-3 py-2 text-sm font-semibold">Login</a><a href="/register" class="rounded-lg bg-india-green px-4 py-2 text-sm font-semibold text-white">Join SAHAYA</a></div>
    </div></div>
  {/if}
</nav>
