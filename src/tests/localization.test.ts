import { afterEach, describe, expect, it, vi } from 'vitest';
import { serializeNodeForDF } from '../df/nodes';
import { DF_EXAMPLE_DEFINITIONS } from '../df/templates/exampleDefinitions';
import { DF_BASE_HELPER_DEFINITIONS } from '../df/templates/helperDefinitions';
import { catalogs, helperText, isTranslationKey, localize, TRANSLATION_PREFIX } from '../lang';
import en from '../lang/en.json';
import { HELPER_CATEGORIES } from '../patches/diamondFireMenu';
import { defaultMatrix } from './fixtures';

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(catalogs, 'de');
  Reflect.deleteProperty(catalogs, 'de_de');
});

describe('addon localization', () => {
  it('falls back to English without Blockbench or for missing locale entries', () => {
    expect(localize('text.format')).toBe('Text Format');
    Reflect.set(catalogs, 'de', {
      'text.format': 'Textformat',
      'menu.templates.all': '{count} Vorlagen abrufen',
    });
    vi.stubGlobal('Language', { code: 'de-DE', data: {} });
    expect(localize('text.format')).toBe('Textformat');
    expect(localize('menu.templates.all', { count: 30 })).toBe('30 Vorlagen abrufen');
    expect(localize('common.close')).toBe('Close');
    Reflect.set(catalogs, 'de_de', { 'text.format': 'Textformat (Deutschland)' });
    expect(localize('text.format')).toBe('Textformat (Deutschland)');
    expect(localize('menu.templates.all', { count: 30 })).toBe('30 Vorlagen abrufen');
    vi.stubGlobal('Language', { code: 'unknown', data: {} });
    expect(localize('text.format')).toBe('Text Format');
  });

  it('accepts native translation overrides and substitutes values once without interpreting source text', () => {
    const data = {
      [TRANSLATION_PREFIX + 'error.context.node']: '{name}: Knoten',
      [TRANSLATION_PREFIX + 'text.format']: 42,
    };
    vi.stubGlobal('Language', { code: 'de', data });
    const name = '<red>My Rig {name} %var(code) $&';
    expect(localize('error.context.node', { name })).toBe(`${name}: Knoten`);
    expect(localize('text.format')).toBe('Text Format');
    expect(data[TRANSLATION_PREFIX + 'error.context.node']).toBe('{name}: Knoten');
  });

  it('uses edited template text unless a translation is available for that field', () => {
    const edited = {
      ...DF_EXAMPLE_DEFINITIONS[0]!,
      displayName: 'Updated example',
      description: 'First line.\nSecond line.',
    };
    expect(helperText(edited, 'name')).toBe(edited.displayName);
    expect(helperText(edited, 'description')).toBe(edited.description);
    vi.stubGlobal('Language', { code: 'de-DE', data: {} });
    Reflect.set(catalogs, 'de', { 'helper.ExampleRigOnce.name': 'Einmal abspielen' });
    expect(helperText(edited, 'name')).toBe('Einmal abspielen');
    expect(helperText(edited, 'description')).toBe(edited.description);
  });

  it('covers helpers, examples and categories and checks placeholders across locales', () => {
    const english: Record<string, string> = { ...en };
    for (const definition of [...DF_BASE_HELPER_DEFINITIONS, ...DF_EXAMPLE_DEFINITIONS]) {
      english[`helper.${definition.templateName}.name`] = definition.displayName;
      english[`helper.${definition.templateName}.description`] = definition.description;
      expect(helperText(definition, 'name')).toBe(definition.displayName);
      expect(helperText(definition, 'description')).toBe(definition.description);
    }
    for (const details of HELPER_CATEGORIES)
      for (const field of ['name', 'group', 'section', 'tooltip']) {
        expect(isTranslationKey(`menu.templates.${details.category}.${field}`)).toBe(true);
      }
    const placeholders = (text: string) =>
      [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]))].sort();
    for (const catalog of Object.values(catalogs))
      for (const [key, text] of Object.entries(catalog)) {
        expect(Object.hasOwn(english, key), key).toBe(true);
        expect(placeholders(text!)).toEqual(placeholders(english[key]!));
      }
  });

  it('localizes export validation while preserving node names and code values as placeholders', () => {
    vi.stubGlobal('Language', {
      code: 'de',
      data: {
        [TRANSLATION_PREFIX + 'error.df.nodes.the_rendered_scale_for_node_is_invalid']:
          'Ungültige Skalierung: {name}',
      },
    });
    expect(() =>
      serializeNodeForDF(
        {
          uuid: 'bone',
          type: 'bone',
          name: 'body.%var(code)',
          storage_name: 'body',
          base_scale: 0,
          default_transform: { matrix: defaultMatrix },
          configs: { default: {} },
        },
        'test:body',
        'minecraft:stone',
        '1.21.4',
      ),
    ).toThrow('Ungültige Skalierung: body.%var(code)');
  });
});
