export type Language = 'en';
export const messages = {
  en: {
    brand: 'TRACE', tagline: 'Track, Report And Connect Everyone.',
    home: 'Home', reportMissing: 'Report Missing Person', reportFound: 'Report Found Person',
    search: 'Search Cases', all: 'All Cases', missing: 'Missing', found: 'Found',
    active: 'Active', resolved: 'Resolved', help: 'How you can help',
    emergency: 'If someone is in immediate danger, contact 112 (India).',
    location: 'Last seen location', district: 'District', state: 'State',
    pincode: 'PIN code', policeStation: 'Police station', date: 'Date last seen',
    description: 'Additional details', name: 'Name', age: 'Approximate age',
    submit: 'Submit report', privacy: 'Protect personal information. Share only what is necessary.',
    noCases: 'No cases found', exactMatch: 'Exact word match', language: 'Language'
  }
} as const;
export function translate(_language: Language, key: keyof typeof messages.en): string {
  return messages.en[key];
}
export function exactWordMatch(query: string, text: string): boolean {
  const normalize = (value: string) => value.normalize('NFC').toLocaleLowerCase().trim().replace(/\s+/gu, ' ');
  const q = normalize(query);
  if (!q) return false;
  return normalize(text).split(/[\s.,!?;:()[\]{}"'“”‘’/\-]+/u).filter(Boolean).includes(q);
}
