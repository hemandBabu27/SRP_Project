import { translate, type MessageKey } from '$lib/i18n';

// TRACE uses a single English interface. Keep the translation helper so existing
// pages retain their labels without changing report, auth, or navigation logic.
export function t(key: MessageKey): string {
  return translate('en', key);
}
