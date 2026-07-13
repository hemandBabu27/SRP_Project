<script lang="ts">
  import { goto } from '$app/navigation';
  import { supabase } from '$lib/supabaseClient';
  import Button from '$lib/components/Button.svelte';
  import Input from '$lib/components/Input.svelte';

  let loading = $state(false);
  let errorMessage = $state('');

  const handleLogin = async (e: Event) => {
    e.preventDefault();
    loading = true;
    errorMessage = '';

    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);
    const email = formData.get('email')?.toString() || '';
    const password = formData.get('password')?.toString() || '';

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
      required
    />
    
    <Input 
      name="password" 
      type="password" 
      label="Password" 
      placeholder="••••••••"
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
