export const languageState = $state({ value: 'en' as const });
export function setLanguage(_value: 'en') { languageState.value = 'en'; }
