import { browser } from '$app/environment';
import { languageOptions, translate, type Language, type MessageKey } from '$lib/i18n';

export const languageState = $state({ value: 'en' as Language });
export function initializeLanguage() {
  if (!browser) return;
  const saved = localStorage.getItem('trace-language') as Language | null;
  if (saved && languageOptions.some(option => option.value === saved)) languageState.value = saved;
}
export function setLanguage(value: Language) {
  languageState.value = value;
  if (browser) localStorage.setItem('trace-language', value);
}
export function t(key: MessageKey): string {
  return translate(languageState.value, key);
}
