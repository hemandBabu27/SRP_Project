export type Language = 'en' | 'ml' | 'hi';

export const messages = {
  en: {
    brand: 'SAHAYA', tagline: 'Every lead matters. Every person deserves to come home.',
    home: 'Home', reportMissing: 'Report missing person', reportFound: 'Report a found person',
    search: 'Search cases', all: 'All cases', missing: 'Missing', found: 'Found',
    active: 'Active', resolved: 'Resolved', help: 'How you can help',
    emergency: 'If someone is in immediate danger, contact 112 (India).',
    location: 'Last seen location', district: 'District', state: 'State',
    pincode: 'PIN code', policeStation: 'Police station', date: 'Date last seen',
    description: 'Additional details', name: 'Name', age: 'Approximate age',
    submit: 'Submit report', privacy: 'Protect personal information. Share only what is necessary.',
    noCases: 'No cases found', exactMatch: 'Exact word match', language: 'Language'
  },
  ml: {
    brand: 'സഹായ', tagline: 'ഓരോ വിവരവും വിലപ്പെട്ടതാണ്. ഓരോരുത്തരും സുരക്ഷിതമായി വീട്ടിലെത്തണം.',
    home: 'ഹോം', reportMissing: 'കാണാതായ വ്യക്തിയെ റിപ്പോർട്ട് ചെയ്യുക', reportFound: 'കണ്ടെത്തിയ വ്യക്തിയെ റിപ്പോർട്ട് ചെയ്യുക',
    search: 'കേസുകൾ തിരയുക', all: 'എല്ലാ കേസുകളും', missing: 'കാണാതായത്', found: 'കണ്ടെത്തിയത്',
    active: 'സജീവം', resolved: 'പരിഹരിച്ചു', help: 'നിങ്ങൾക്ക് എങ്ങനെ സഹായിക്കാം',
    emergency: 'അടിയന്തര അപകടാവസ്ഥയിൽ ഇന്ത്യയിലെ 112-ൽ ബന്ധപ്പെടുക.',
    location: 'അവസാനമായി കണ്ട സ്ഥലം', district: 'ജില്ല', state: 'സംസ്ഥാനം',
    pincode: 'പിൻ കോഡ്', policeStation: 'പോലീസ് സ്റ്റേഷൻ', date: 'അവസാനമായി കണ്ട തീയതി',
    description: 'കൂടുതൽ വിവരങ്ങൾ', name: 'പേര്', age: 'ഏകദേശ പ്രായം',
    submit: 'റിപ്പോർട്ട് സമർപ്പിക്കുക', privacy: 'സ്വകാര്യ വിവരങ്ങൾ സംരക്ഷിക്കുക. ആവശ്യമായ വിവരങ്ങൾ മാത്രം പങ്കിടുക.',
    noCases: 'കേസുകളൊന്നും കണ്ടെത്തിയില്ല', exactMatch: 'കൃത്യമായ വാക്ക് പൊരുത്തം', language: 'ഭാഷ'
  },
  hi: {
    brand: 'सहाय', tagline: 'हर सूचना महत्वपूर्ण है। हर व्यक्ति को सुरक्षित घर लौटना चाहिए।',
    home: 'होम', reportMissing: 'लापता व्यक्ति की रिपोर्ट करें', reportFound: 'मिले हुए व्यक्ति की रिपोर्ट करें',
    search: 'मामले खोजें', all: 'सभी मामले', missing: 'लापता', found: 'मिले हुए',
    active: 'सक्रिय', resolved: 'सुलझा हुआ', help: 'आप कैसे मदद कर सकते हैं',
    emergency: 'तत्काल खतरे की स्थिति में भारत के 112 नंबर पर संपर्क करें।',
    location: 'अंतिम बार देखा गया स्थान', district: 'ज़िला', state: 'राज्य',
    pincode: 'पिन कोड', policeStation: 'पुलिस स्टेशन', date: 'अंतिम बार देखे जाने की तारीख',
    description: 'अतिरिक्त जानकारी', name: 'नाम', age: 'अनुमानित आयु',
    submit: 'रिपोर्ट जमा करें', privacy: 'निजी जानकारी सुरक्षित रखें। केवल आवश्यक जानकारी साझा करें।',
    noCases: 'कोई मामला नहीं मिला', exactMatch: 'सटीक शब्द मिलान', language: 'भाषा'
  }
} as const;

export function translate(language: Language, key: keyof typeof messages.en): string {
  return messages[language][key] ?? messages.en[key];
}

/** Exact matching is intentionally literal after Unicode normalization and whitespace cleanup.
 * It does not use fuzzy matching, stemming, translation, or transliteration.
 */
export function exactWordMatch(query: string, text: string): boolean {
  const normalize = (value: string) =>
    value.normalize('NFC').toLocaleLowerCase().trim().replace(/\\s+/gu, ' ');
  const q = normalize(query);
  if (!q) return false;
  return normalize(text).split(/[\\s.,!?;:()[\\]{}"'“”‘’/\\-]+/u).filter(Boolean).includes(q);
}
