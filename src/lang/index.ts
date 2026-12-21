import en from './en.json';

export type TranslationKey = keyof typeof en;
type HelperField = 'name' | 'description';
type HelperKey = `helper.${string}.${HelperField}`;
export type TranslationCatalog = Partial<Record<TranslationKey | HelperKey, string>>;

// Add locale imports here; incomplete catalogs fall back to English per message.
export const catalogs: Readonly<Record<string, TranslationCatalog>> = { en };
export const TRANSLATION_PREFIX = 'animated_diamondfire.';

export function isTranslationKey(key: string): key is TranslationKey {
  return Object.hasOwn(en, key);
}

function translation(key: TranslationKey | HelperKey): string | undefined {
  const language = typeof Language === 'undefined' ? undefined : Language;
  const code = (language?.code ?? 'en').replace(/-/g, '_').toLowerCase();
  const override: unknown = language?.data && Reflect.get(language.data, TRANSLATION_PREFIX + key);
  if (typeof override === 'string') return override;
  return catalogs[code]?.[key] ?? catalogs[code.split('_')[0]!]?.[key];
}

export function localize(
  key: TranslationKey,
  values: Readonly<Record<string, unknown>> = {},
): string {
  const text = translation(key) ?? en[key];
  return text.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    Object.hasOwn(values, name) ? String(values[name]) : placeholder,
  );
}

/** Helper and example definitions supply the English text for both menus and exported items. */
export function helperText(
  definition: { templateName: string; displayName: string; description: string },
  field: HelperField,
): string {
  const translated = translation(`helper.${definition.templateName}.${field}`);
  if (field === 'name') return translated ?? definition.displayName;
  return (translated ?? definition.description).replace(/\\n|\/n/g, '\n');
}
