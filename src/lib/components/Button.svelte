<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements';
  
  interface Props extends HTMLButtonAttributes {
    variant?: 'primary' | 'secondary' | 'danger';
    size?: 'sm' | 'md' | 'lg';
    class?: string;
  }
  
  let { 
    variant = 'primary', 
    size = 'md', 
    class: className = '', 
    children, 
    ...rest 
  }: Props = $props();
  
  const baseClasses = "inline-flex items-center justify-center font-medium rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none";
  
  const variants = {
    primary: "bg-charcoal text-white hover:bg-opacity-90 focus:ring-charcoal",
    secondary: "border-2 border-outline text-charcoal hover:bg-outline/20 focus:ring-outline",
    danger: "bg-functional-amber text-white hover:bg-opacity-90 focus:ring-functional-amber"
  };
  
  const sizes = {
    sm: "px-3 py-1.5 text-sm",
    md: "px-4 py-2 text-base",
    lg: "px-6 py-3 text-lg"
  };
  
  let classes = $derived(`${baseClasses} ${variants[variant]} ${sizes[size]} ${className}`);
</script>

<button class={classes} {...rest}>
  {@render children?.()}
</button>
