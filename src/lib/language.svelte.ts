import type { Language } from '$lib/i18n';
export let language = $state<Language>('en');
export function setLanguage(value: Language) { language = value; }
