import type { Language } from '$lib/i18n';

// Export a stable reactive object; Svelte 5 permits mutating its properties
// across module boundaries, but not reassigning an exported $state binding.
export const languageState = $state<{ value: Language }>({ value: 'en' });

export function setLanguage(value: Language) {
  languageState.value = value;
}
