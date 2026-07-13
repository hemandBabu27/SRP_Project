<script lang="ts">
  import { page } from '$app/stores';
  import { Menu, X } from '@lucide/svelte';
  
  let isMobileMenuOpen = $state(false);
  
  const toggleMobileMenu = () => {
    isMobileMenuOpen = !isMobileMenuOpen;
  };

  const navLinks = [
    { href: '/', label: 'Feed' },
    { href: '/post/lost', label: 'Report Missing' },
    { href: '/post/found', label: 'Report Found' },
    { href: '/dashboard', label: 'Dashboard' }
  ];
</script>

<nav class="bg-white border-b border-outline sticky top-0 z-50">
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
    <div class="flex justify-between h-16">
      <div class="flex">
        <div class="flex-shrink-0 flex items-center">
          <a href="/" class="text-xl font-bold text-charcoal">
            SafeReturn
          </a>
        </div>
        <div class="hidden sm:ml-6 sm:flex sm:space-x-8">
          {#each navLinks as link}
            <a 
              href={link.href} 
              class="inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium transition-colors {$page.url.pathname === link.href ? 'border-charcoal text-charcoal' : 'border-transparent text-gray-500 hover:border-outline hover:text-charcoal'}"
            >
              {link.label}
            </a>
          {/each}
        </div>
      </div>
      <div class="hidden sm:ml-6 sm:flex sm:items-center space-x-4">
        <a href="/login" class="text-sm font-medium text-charcoal hover:text-opacity-80">Login</a>
        <a href="/register" class="text-sm font-medium bg-charcoal text-white px-4 py-2 rounded-md hover:bg-opacity-90 transition-colors">Sign Up</a>
      </div>
      
      <div class="-mr-2 flex items-center sm:hidden">
        <button 
          type="button" 
          class="inline-flex items-center justify-center p-2 rounded-md text-charcoal hover:bg-paper focus:outline-none focus:ring-2 focus:ring-inset focus:ring-charcoal" 
          aria-controls="mobile-menu" 
          aria-expanded={isMobileMenuOpen}
          onclick={toggleMobileMenu}
        >
          <span class="sr-only">Open main menu</span>
          {#if isMobileMenuOpen}
            <X class="block h-6 w-6" aria-hidden="true" />
          {:else}
            <Menu class="block h-6 w-6" aria-hidden="true" />
          {/if}
        </button>
      </div>
    </div>
  </div>

  {#if isMobileMenuOpen}
    <div class="sm:hidden" id="mobile-menu">
      <div class="pt-2 pb-3 space-y-1">
        {#each navLinks as link}
          <a 
            href={link.href} 
            class="block pl-3 pr-4 py-2 border-l-4 text-base font-medium {$page.url.pathname === link.href ? 'border-charcoal text-charcoal bg-paper' : 'border-transparent text-gray-500 hover:bg-paper hover:border-outline hover:text-charcoal'}"
            onclick={() => isMobileMenuOpen = false}
          >
            {link.label}
          </a>
        {/each}
        <div class="border-t border-outline pt-4 pb-3">
          <div class="flex items-center px-4 space-x-4">
             <a href="/login" class="block text-base font-medium text-gray-500 hover:text-charcoal" onclick={() => isMobileMenuOpen = false}>Login</a>
             <a href="/register" class="block text-base font-medium text-charcoal underline" onclick={() => isMobileMenuOpen = false}>Sign Up</a>
          </div>
        </div>
      </div>
    </div>
  {/if}
</nav>
