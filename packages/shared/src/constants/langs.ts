export const SUPPORTED_LANGS = ['am', 'om', 'ti', 'en'] as const;
export type Lang = (typeof SUPPORTED_LANGS)[number];

export const LANG_LABELS: Record<Lang, string> = {
  am: 'አማርኛ',
  om: 'Afaan Oromo',
  ti: 'ትግርኛ',
  en: 'English',
};
