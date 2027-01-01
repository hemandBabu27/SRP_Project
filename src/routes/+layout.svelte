<script lang="ts">
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';
	import Navbar from '$lib/components/Navbar.svelte';
  import { onMount } from 'svelte';
  import { initializeLanguage } from '$lib/language.svelte';

	let { children } = $props();
  onMount(() => initializeLanguage());
</script>

<svelte:head>
  <title>TRACE</title>
  <link rel="icon" href={favicon} />
</svelte:head>

<Navbar />
<main class="min-h-screen bg-paper py-8">
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
    {@render children()}
  </div>
</main>
