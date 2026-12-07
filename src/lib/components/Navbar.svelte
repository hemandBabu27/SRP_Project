<script lang="ts">
  import { page } from '$app/stores';
  import { Menu, X } from '@lucide/svelte';
  let isMobileMenuOpen = $state(false);
  const navLinks = [
    { href: '/', label: 'Home' },
    { href: '/post/lost', label: 'Report Missing' },
    { href: '/post/found', label: 'Report Found' },
    { href: '/dashboard', label: 'Dashboard' }
  ];
</script>
<svelte:head><title>TRACE — Track, Report And Connect Everyone</title><meta name="theme-color" content="#16834a" /></svelte:head>
<nav class="sticky top-0 z-50 border-b border-outline bg-white/95 backdrop-blur">
  <div class="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
    <a href="/" class="flex items-center gap-3" aria-label="TRACE home">
      <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-india-saffron via-white to-india-green text-lg font-black text-charcoal shadow-sm">T</span>
      <span><span class="block text-xl font-extrabold tracking-tight text-charcoal">TRACE</span><span class="hidden text-[10px] font-semibold uppercase tracking-[0.13em] text-gray-500 sm:block">Track, Report And Connect Everyone</span></span>
    </a>
    <div class="hidden items-center gap-5 lg:flex">
      {#each navLinks as link}
        <a href={link.href} class="border-b-2 py-5 text-sm font-semibold transition-colors {$page.url.pathname === link.href ? 'border-india-green text-india-green' : 'border-transparent text-gray-600 hover:text-charcoal'}">{link.label}</a>
      {/each}
    </div>
    <div class="flex items-center gap-2">
      <a href="/login" class="hidden rounded-lg px-3 py-2 text-sm font-semibold text-charcoal hover:bg-paper sm:inline-flex">Login</a>
      <a href="/register" class="hidden rounded-lg bg-india-green px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-green-800 sm:inline-flex">Join TRACE</a>
      <button type="button" class="rounded-lg p-2 hover:bg-paper lg:hidden" aria-label="Toggle navigation" aria-expanded={isMobileMenuOpen} onclick={() => isMobileMenuOpen = !isMobileMenuOpen}>{#if isMobileMenuOpen}<X size={22}/>{:else}<Menu size={22}/>{/if}</button>
    </div>
  </div>
  {#if isMobileMenuOpen}
    <div class="border-t border-outline bg-white px-4 py-3 lg:hidden"><div class="grid gap-1">
      {#each navLinks as link}<a href={link.href} class="rounded-lg px-3 py-3 text-sm font-semibold hover:bg-paper" onclick={() => isMobileMenuOpen = false}>{link.label}</a>{/each}
      <div class="flex gap-3 border-t border-outline pt-3"><a href="/login" class="rounded-lg px-3 py-2 text-sm font-semibold">Login</a><a href="/register" class="rounded-lg bg-india-green px-4 py-2 text-sm font-semibold text-white">Join TRACE</a></div>
    </div></div>
  {/if}
</nav>
