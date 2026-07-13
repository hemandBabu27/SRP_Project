<script lang="ts">
  import { goto } from '$app/navigation';
  import { supabase } from '$lib/supabaseClient';
  import Button from '$lib/components/Button.svelte';
  import Input from '$lib/components/Input.svelte';

  let loading = $state(false);
  let errorMessage = $state('');
  
  let email = $state('');
  let password = $state('');

  const handleLogin = async (e: Event) => {
    e.preventDefault();
    loading = true;
    errorMessage = '';

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      errorMessage = error.message;
      loading = false;
    } else {
      goto('/dashboard');
    }
  };
</script>

<div class="max-w-md mx-auto mt-12 bg-white p-8 rounded-lg border border-outline shadow-sm">
  <div class="text-center mb-8">
    <h1 class="text-3xl font-bold text-charcoal">Welcome Back</h1>
    <p class="text-gray-600 mt-2">Log in to manage your cases.</p>
  </div>

  <form onsubmit={handleLogin} class="space-y-6">
    <Input 
      name="email" 
      type="email" 
      label="Email Address" 
      placeholder="you@example.com"
      bind:value={email}
      required
    />
    
    <Input 
      name="password" 
      type="password" 
      label="Password" 
      placeholder="••••••••"
      bind:value={password}
      required
    />
    
    {#if errorMessage}
      <div class="text-functional-amber text-sm font-medium p-3 bg-red-50 rounded-md">
        {errorMessage}
      </div>
    {/if}

    <Button type="submit" class="w-full" disabled={loading}>
      {loading ? 'Logging in...' : 'Log In'}
    </Button>
  </form>
  
  <p class="text-center mt-6 text-sm text-gray-600">
    Don't have an account? <a href="/register" class="text-charcoal font-bold hover:underline">Sign up</a>
  </p>
</div>
