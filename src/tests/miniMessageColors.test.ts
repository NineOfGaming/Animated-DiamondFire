import { TextComponent, type TextObject } from 'book-and-quill';
import { describe, expect, it } from 'vitest';
import { migrateForkBlueprint } from '../animatedJava/forkMigration';
import { miniMessageToJsonText, miniMessageToTextComponent } from '../df/minimessage';

function characters(input: string) {
  const component = miniMessageToTextComponent(input, '1.21.9').toJSON() as TextObject;
  return (component.extra as TextObject[]).flatMap((part) =>
    part.text === undefined ? [part] : [...part.text].map((text) => ({ ...part, text })),
  );
}

function colors(input: string) {
  return characters(input).map((part) => part.color);
}

describe('MiniMessage procedural colour previews', () => {
  it('spreads gradients across Unicode code points and preserves nested formatting', () => {
    const parts = characters('<gradient:#ff0000:#0000ff>A<b>💎</b>C</gradient>');
    expect(parts.map((part) => part.text)).toEqual(['A', '💎', 'C']);
    expect(parts.map((part) => part.color)).toEqual(['#ff0000', '#800080', '#0000ff']);
    expect(parts.map((part) => part.bold ?? false)).toEqual([false, true, false]);
    expect(colors('<gradient>X')).toEqual(['#ffffff']);
    expect(characters('<gradient></gradient>')).toEqual([]);
  });

  it('respects nested colours and gradients while advancing the surrounding gradient', () => {
    expect(colors('<red>A<gradient:black:white>1<b>2</b><green>3</green>4</gradient>Z')).toEqual([
      'red',
      '#000000',
      '#555555',
      'green',
      '#ffffff',
      'red',
    ]);
    expect(colors('<gradient:black:white>A<gradient:red:blue>B<b>C</b></gradient>DE')).toEqual([
      '#000000',
      '#ff5555',
      '#5555ff',
      '#bfbfbf',
      '#ffffff',
    ]);
  });

  it('supports multiple stops and looping positive and negative gradient phases', () => {
    expect(colors('<gradient:#ff0000:#00ff00:#0000ff>ABCDE')).toEqual([
      '#ff0000',
      '#808000',
      '#00ff00',
      '#008080',
      '#0000ff',
    ]);
    expect(colors('<gradient:black:white:0.5>ABC')).toEqual(['#808080', '#ffffff', '#808080']);
    expect(colors('<gradient:black:white:-0.5>ABC')).toEqual(['#808080', '#000000', '#808080']);
    expect(colors('<gradient:black:white:1>ABC')).toEqual(['#ffffff', '#808080', '#000000']);
  });

  it('counts newlines and inserted non-text components as part of the gradient', () => {
    const parts = characters('<gradient:black:white>A<br><key:key.jump><head:Example>Z');
    expect(parts.map((part) => part.color)).toEqual([
      '#000000',
      '#404040',
      '#808080',
      '#bfbfbf',
      '#ffffff',
    ]);
    expect(parts[2]).toMatchObject({ keybind: 'key.jump' });
    expect(parts[3]).toMatchObject({ object: 'player', player: { name: 'Example' } });
  });

  it('renders transitions as a uniform colour, with inner colours taking precedence', () => {
    expect(colors('<transition:#ff0000:#0000ff:0.25>A<b>B</b>C')).toEqual([
      '#bf0040',
      '#bf0040',
      '#bf0040',
    ]);
    expect(colors('<transition:black:red:white:0.5>A<blue>B</blue>C')).toEqual([
      '#ff5555',
      'blue',
      '#ff5555',
    ]);
    expect(colors('<transition:black:white:-0.25>AB')).toEqual(['#404040', '#404040']);
  });

  it('renders rainbow phases and reversals across the whole span', () => {
    expect(colors('<rainbow>ABCDEF')).toEqual([
      '#ff0000',
      '#ffff00',
      '#00ff00',
      '#00ffff',
      '#0000ff',
      '#ff00ff',
    ]);
    expect(colors('<rainbow:!>ABCDEF')).toEqual([
      '#ff00ff',
      '#0000ff',
      '#00ffff',
      '#00ff00',
      '#ffff00',
      '#ff0000',
    ]);
    expect(colors('<rainbow:5>ABCDEF')).toEqual([
      '#00ffff',
      '#0000ff',
      '#ff00ff',
      '#ff0000',
      '#ffff00',
      '#00ff00',
    ]);
  });

  it('renders named pride palettes and the default pride gradient', () => {
    expect(colors('<pride:bi>ABC')).toEqual(['#d60270', '#9b4f96', '#0038a8']);
    expect(colors('<pride>ABCDEF')).toEqual([
      '#e50000',
      '#ff8d00',
      '#ffee00',
      '#028121',
      '#004cff',
      '#770088',
    ]);
    expect(colors('<pride:trans>ABCDE')).toEqual([
      '#5bcffb',
      '#f5abb9',
      '#ffffff',
      '#f5abb9',
      '#5bcffb',
    ]);
  });

  it('ends effects at reset and self-closing tags without leaking styles into later text', () => {
    expect(colors('<gradient:black:white>AB<reset>C')).toEqual(['#000000', '#ffffff', 'white']);
    expect(colors('<red>A<gradient:black:white/>B<blue/>C')).toEqual(['red', 'red', 'red']);
    expect(colors('<gradient:black:white>A<red/>B')).toEqual(['#000000', '#ffffff']);
    expect(colors("<green>A<hover:show_text:'tooltip'><gradient:black:white>BC</hover>D")).toEqual([
      'green',
      '#000000',
      '#ffffff',
      'green',
    ]);
    expect(colors("<gradient:black:white>A<click:run_command:'/example'><red>B</click>C")).toEqual([
      '#000000',
      'red',
      '#ffffff',
    ]);
  });

  it('keeps runtime colour expressions exportable when their preview cannot be resolved', () => {
    const source = '<gradient:red:blue:%var(phase)>Runtime text</gradient>';
    expect(
      characters(source)
        .map((part) => part.text)
        .join(''),
    ).toBe('Runtime text');
    expect(() => miniMessageToJsonText(source, '1.21.9')).not.toThrow();
    expect(() => miniMessageToJsonText('<pride:%var(flag)>Text', '1.21.9')).not.toThrow();
    expect(() => miniMessageToJsonText('<pride:constructor>Text', '1.21.9')).not.toThrow();
  });

  it('stores the resolved preview as native text without losing per-character colours', () => {
    const native = miniMessageToJsonText('<gradient:black:white>ABC', '1.21.9');
    const parts = (
      TextComponent.fromString(native, { minecraftVersion: '1.21.9' }).toJSON() as TextObject
    ).extra as TextObject[];
    expect(parts.map((part) => [part.text, part.color])).toEqual([
      ['A', '#000000'],
      ['B', '#808080'],
      ['C', '#ffffff'],
    ]);
  });

  it('refreshes older saved previews on load while preserving source text and extension data', () => {
    const originalText = '{text:"ABC"}';
    const source = '<gradient:black:white>ABC';
    const model = {
      blueprint_settings: {
        target_minecraft_version: '1.21.9',
        diamondfire: {
          schema_version: 1,
          target_environment: 'diamondfire',
          text_displays: {
            text: {
              format: 'minimessage',
              mini_message: source,
              native_text: originalText,
              extension: { preserved: true },
            },
          },
        },
      },
      elements: [{ type: 'animated_java:text_display', uuid: 'text', text: originalText }],
    };
    const before = structuredClone(model);
    const migrated = migrateForkBlueprint(model) as typeof model;
    const native = miniMessageToJsonText(source, '1.21.9');
    expect(migrated.elements[0]!.text).toBe(native);
    expect(migrated.blueprint_settings.diamondfire.text_displays.text).toEqual({
      ...model.blueprint_settings.diamondfire.text_displays.text,
      native_text: native,
    });
    expect(model).toEqual(before);

    for (const format of ['json', 'minimessage']) {
      const stale = structuredClone(model);
      stale.blueprint_settings.diamondfire.text_displays.text.format = format;
      stale.elements[0]!.text = '{text:"Edited natively"}';
      expect(migrateForkBlueprint(stale)).toBe(stale);
    }
    const nativeProject = structuredClone(model);
    nativeProject.blueprint_settings.diamondfire.target_environment = 'datapack';
    expect(migrateForkBlueprint(nativeProject)).toBe(nativeProject);
    const invalidSource = structuredClone(model);
    invalidSource.blueprint_settings.diamondfire.text_displays.text.mini_message =
      '<color:invalid>ABC';
    expect(migrateForkBlueprint(invalidSource)).toEqual(invalidSource);
  });
});
