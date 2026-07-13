<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements';
  
  interface Props extends HTMLInputAttributes {
    label?: string;
    error?: string;
    class?: string;
  }
  
  let { 
    label, 
    error, 
    class: className = '', 
    id = crypto.randomUUID(), 
    ...rest 
  }: Props = $props();
</script>

<div class="flex flex-col gap-1.5 w-full">
  {#if label}
    <label for={id} class="text-sm font-medium text-charcoal">
      {label}
    </label>
  {/if}
  <input
    {id}
    class="px-3 py-2 bg-white border {error ? 'border-functional-amber focus:ring-functional-amber' : 'border-outline focus:ring-charcoal'} rounded-md text-charcoal focus:outline-none focus:ring-2 focus:ring-offset-1 transition-shadow disabled:opacity-50 {className}"
    {...rest}
  />
  {#if error}
    <span class="text-xs text-functional-amber">{error}</span>
  {/if}
</div>
