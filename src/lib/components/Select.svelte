<script lang="ts">
  import type { HTMLSelectAttributes } from 'svelte/elements';
  
  interface Props extends HTMLSelectAttributes {
    label?: string;
    error?: string;
    options: { value: string; label: string }[];
    class?: string;
  }
  
  let { 
    label, 
    error, 
    options,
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
  <select
    {id}
    class="px-3 py-2 bg-white border {error ? 'border-functional-amber focus:ring-functional-amber' : 'border-outline focus:ring-charcoal'} rounded-md text-charcoal focus:outline-none focus:ring-2 focus:ring-offset-1 transition-shadow disabled:opacity-50 appearance-none {className}"
    {...rest}
  >
    {#each options as option}
      <option value={option.value}>{option.label}</option>
    {/each}
  </select>
  {#if error}
    <span class="text-xs text-functional-amber">{error}</span>
  {/if}
</div>
