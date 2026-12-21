import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { DISPLAY_DEFAULTS, resolveDisplayConfig } from '../animatedJava/displayConfig';
import type { RenderedNode } from '../animatedJava/exportTypes';
import type { VariantData } from '../animatedJava/variants';
import { serializeNodeForDF } from '../df/nodes';
import { serializeVariants } from '../df/variants';
import { buildHelperTemplate } from '../df/templates/baseTemplates';
import { buildCodeTemplate, type DFTemplateNode } from '../df/templates/codeTemplateBuilder';
import { DF_BASE_HELPER_DEFINITIONS } from '../df/templates/helperDefinitions';
import type { CodeItem } from '../df/templates/types';
import { readItemTags } from './templateAssertions';

const helpers = new Map(
  DF_BASE_HELPER_DEFINITIONS.map((definition) => [
    definition.functionName,
    buildHelperTemplate(definition, (value) => gunzipSync(Buffer.from(value, 'base64')).toString()),
  ]),
);
type Dictionary = Record<string, unknown>;
type Display = { brightness?: number[]; color?: string };

// Execute the encoded conversion/setter bodies. Minecraft effects other than these
// two settings, and MiniMessage parsing, are leaves outside this regression's scope.
function displayFixture() {
  const display: Display = {};
  const effects: Array<{ action: string; args: unknown[] }> = [];
  const skip = Symbol('Skip current repeat iteration');

  function run(name: string, locals: Dictionary): Dictionary {
    const blocks = helpers.get(name)!.blocks;
    const brackets = new Map<number, number>();
    const stack: number[] = [];
    blocks.forEach((block, index) => {
      if (block.id !== 'bracket') return;
      if (block.direct === 'open') stack.push(index);
      else brackets.set(stack.pop()!, index);
    });
    function text(input: unknown): string {
      let result = String(input);
      while (/%(?:var|entry)\([^()]*\)/.test(result)) {
        result = result.replace(/%var\(([^()]*)\)/g, (_, key: string) => String(locals[key]));
        result = result.replace(/%entry\(([^,()]*),([^()]*)\)/g, (_, key: string, entry: string) =>
          String((locals[key] as Dictionary)[entry]),
        );
      }
      return result;
    }
    function read(item: CodeItem): unknown {
      if (item.id === 'var') return locals[text(item.data.name)];
      if (item.id === 'txt') return text(item.data.name);
      if (item.id === 'num') {
        const result = Number(text(item.data.name));
        expect(Number.isFinite(result), `Invalid number: ${item.data.name}`).toBe(true);
        return result;
      }
      throw new Error(`Unsupported value: ${JSON.stringify(item)}`);
    }
    function write(item: CodeItem, value: unknown) {
      expect(item.id).toBe('var');
      locals[text(item.data.name)] = structuredClone(value);
    }
    function execute(start: number, end: number) {
      for (let index = start; index < end; index++) {
        const block = blocks[index]!;
        const entries = (block.args?.items ?? [])
          .filter((entry) => entry.item.id !== 'bl_tag')
          .sort((a, b) => a.slot - b.slot);
        const item = (slot: number) => entries.find((entry) => entry.slot === slot)!.item;
        const value = (slot: number) => read(item(slot));
        if (block.block === 'func') continue;
        if (block.block === 'repeat' || block.block === 'if_var') {
          const close = brackets.get(index + 1)!;
          expect(close).toBeGreaterThan(index + 1);
          if (block.block === 'repeat') {
            expect(block.action).toBe('ForEachEntry');
            for (const [key, entry] of Object.entries(value(2) as Dictionary)) {
              write(item(0), key);
              write(item(1), entry);
              try {
                execute(index + 2, close);
              } catch (error) {
                if (error !== skip) throw error;
              }
            }
            index = close;
            continue;
          }
          let condition: boolean;
          switch (block.action) {
            case '=':
              condition = value(0) === value(1);
              break;
            case 'DictValueEquals':
              condition = (value(0) as Dictionary)[String(value(1))] === value(2);
              break;
            case 'DictHasKey':
              condition = Object.hasOwn(value(0) as Dictionary, String(value(1)));
              break;
            case 'DictHasKeys': {
              const keys = entries
                .slice(1)
                .map((entry) => Object.hasOwn(value(0) as Dictionary, String(read(entry.item))));
              const mode = block.args!.items!.find((entry) => entry.item.data.tag === 'Check Mode')!
                .item.data.option;
              condition = mode === 'Has All Keys' ? keys.every(Boolean) : keys.some(Boolean);
              break;
            }
            default:
              throw new Error(`Unsupported condition: ${block.action}`);
          }
          if (block.attribute === 'NOT') condition = !condition;
          if (condition) execute(index + 2, close);
          index = close;
          if (blocks[close + 1]?.block === 'else') {
            const elseClose = brackets.get(close + 2)!;
            if (!condition) execute(close + 3, elseClose);
            index = elseClose;
          }
          continue;
        }
        if (block.block === 'control' && block.action === 'Skip') throw skip;
        if (block.block === 'call_func') {
          const parameters = helpers
            .get(block.data!)!
            .blocks[0]!.args!.items!.filter((entry) => entry.item.id === 'pn_el')
            .sort((a, b) => a.slot - b.slot);
          run(
            block.data!,
            Object.fromEntries(
              parameters.map((entry, i) => [String(entry.item.data.name), value(i)]),
            ),
          );
          continue;
        }
        if (block.block === 'set_var') {
          switch (block.action) {
            case '=':
              write(item(0), value(1));
              break;
            case 'CreateList':
              write(
                item(0),
                entries.slice(1).map((entry) => read(entry.item)),
              );
              break;
            case 'CreateDict': {
              const keys = entries.length > 1 ? (value(1) as string[]) : [];
              const values = entries.length > 1 ? (value(2) as unknown[]) : [];
              write(item(0), Object.fromEntries(keys.map((key, i) => [key, values[i]])));
              break;
            }
            case 'SetDictValue':
              (value(0) as Dictionary)[String(value(1))] = value(2);
              break;
            case 'GetDictValue':
              write(item(0), (value(1) as Dictionary)[String(value(2))]);
              break;
            case 'ParseMiniMessage':
              write(item(0), value(1));
              break;
            default:
              throw new Error(`Unsupported assignment: ${block.action}`);
          }
          continue;
        }
        if (block.block === 'entity_action') {
          if (block.action !== 'DisplayBrightness' && block.action !== 'DisplayGlowColor') continue;
          const args = entries.map((entry) => read(entry.item));
          effects.push({ action: block.action, args });
          if (block.action === 'DisplayBrightness') {
            if (args.length) display.brightness = args as number[];
            else delete display.brightness;
          } else {
            if (args.length) display.color = String(args[0]);
            else delete display.color;
          }
          continue;
        }
        throw new Error(`Unexpected block: ${JSON.stringify(block)}`);
      }
    }
    execute(0, blocks.length);
    return locals;
  }
  function apply(setter: string, tags: Dictionary) {
    const converted = run('rig.convertDisplayData', { data: tags }).convertedData as Dictionary;
    run(setter, { data: converted });
    return converted;
  }
  return { display, effects, apply, run };
}

function nodeTags(node: DFTemplateNode): Dictionary {
  const template = buildCodeTemplate(
    { model_name: 'Model', item_material: 'minecraft:stone', nodes: { node } },
    {},
    {},
  );
  const snbt = template.blocks
    .slice(1)
    .flatMap((block) => block.args?.items ?? [])
    .find((entry) => entry.item.id === 'item')!.item.data.item as string;
  return readItemTags(snbt);
}
const enabled = {
  override_brightness: true,
  block_brightness: 2,
  sky_brightness: 13,
  override_glow_color: true,
  glow_color: '#aa4400',
};
const variants: VariantData[] = ['plain', 'alternate', 'unchanged'].map((name) => ({
  uuid: name,
  name,
  isDefault: false,
  excludedNodes: new Set<string>(),
  textures: new Map<string, string>(),
}));
const displays = [
  { type: 'bone', setter: 'rig.setItemDisplayData', glow: true },
  { type: 'item_display', setter: 'rig.setItemDisplayData', glow: true },
  { type: 'block_display', setter: 'rig.setBlockDisplayData', glow: true },
  { type: 'text_display', setter: 'rig.setTextDisplayData', glow: false },
];

describe('display override transitions through encoded helpers', () => {
  it('uses AJ defaults for omitted fields in an explicitly configured variant', () => {
    const source: RenderedNode = {
      uuid: 'node',
      name: 'node',
      storage_name: 'node',
      type: 'bone',
      base_scale: 1,
      default_transform: {},
      configs: {
        default: enabled,
        variants: { plain: { override_brightness: true, sky_brightness: 9 } },
      },
    };
    const node = serializeNodeForDF(source, 'test:model', 'minecraft:stone', '26.3')!;
    const variant = serializeVariants({ node }, [], variants, { node: source }).plain![0]!;
    expect(variant.data).toMatchObject({
      override_brightness: true,
      block_brightness: 0,
      sky_brightness: 9,
      override_glow_color: false,
      glow_color: '#ffffff',
    });
    const fixture = displayFixture();
    fixture.apply('rig.setItemDisplayData', nodeTags(node));
    fixture.apply('rig.setItemDisplayData', nodeTags(variant));
    expect(fixture.display).toEqual({ brightness: [0, 9] });
  });

  it.each(displays)(
    'applies and clears overrides for $type when selecting variants and default',
    ({ type, setter, glow }) => {
      const source: RenderedNode = {
        uuid: 'node',
        name: 'node',
        storage_name: 'node',
        type,
        base_scale: 1,
        default_transform: {},
        item: 'minecraft:stone',
        item_display: 'head',
        block: 'minecraft:stone',
        text: '"Hello"',
        line_width: 120,
        background_color: '#00000000',
        background_alpha: 0,
        align: 'center',
        shadow: false,
        see_through: false,
        configs: {
          default: enabled,
          variants: {
            plain: {},
            alternate: {
              ...enabled,
              block_brightness: 0,
              sky_brightness: 0,
              glow_color: '#2244cc',
            },
          },
        },
      };
      const node = serializeNodeForDF(source, 'test:model', 'minecraft:stone', '26.3')!;
      const data = serializeVariants({ node }, [], variants, { node: source });
      expect(data.plain![0]!.data).toMatchObject({
        override_brightness: false,
        block_brightness: 0,
        sky_brightness: 0,
        override_glow_color: false,
      });
      expect(data.unchanged![0]!.data).toMatchObject(enabled);
      const fixture = displayFixture();
      for (const [appearance, brightness, color] of [
        [node, [2, 13], '#aa4400'],
        [data.plain![0]!, undefined, undefined],
        [data.alternate![0]!, [0, 0], '#2244cc'],
        [node, [2, 13], '#aa4400'],
        [data.plain![0]!, undefined, undefined],
      ] as const) {
        fixture.apply(setter, nodeTags(appearance));
        expect(fixture.display).toEqual({
          ...(brightness ? { brightness } : {}),
          ...(glow && color ? { color } : {}),
        });
      }
      if (!glow)
        expect(fixture.effects.some((effect) => effect.action === 'DisplayGlowColor')).toBe(false);
      const resets = fixture.effects.filter((effect) => effect.args.length === 0);
      expect(resets).toHaveLength(glow ? 4 : 2);
    },
  );

  it('resets each switch independently while preserving missing settings', () => {
    const fixture = displayFixture();
    const tags = Object.fromEntries(
      Object.entries(resolveDisplayConfig(enabled)).map(([key, value]) => [key, String(value)]),
    );
    fixture.apply('rig.setItemDisplayData', tags);
    expect(fixture.display).toEqual({ brightness: [2, 13], color: '#aa4400' });
    fixture.apply('rig.setItemDisplayData', {});
    expect(fixture.display).toEqual({ brightness: [2, 13], color: '#aa4400' });
    fixture.apply('rig.setItemDisplayData', { override_brightness: 'false' });
    expect(fixture.display).toEqual({ color: '#aa4400' });
    fixture.apply('rig.setItemDisplayData', tags);
    fixture.apply('rig.setItemDisplayData', { override_glow_color: 'false' });
    expect(fixture.display).toEqual({ brightness: [2, 13] });
    fixture.apply(
      'rig.setItemDisplayData',
      Object.fromEntries(
        Object.entries(DISPLAY_DEFAULTS).map(([key, value]) => [key, String(value)]),
      ),
    );
    expect(fixture.display).toEqual({});
  });

  it('lets explicit reset flags win over leftover values in direct setter dictionaries', () => {
    const fixture = displayFixture();
    fixture.run('rig.setItemDisplayData', {
      data: {
        brightness_block: '15',
        brightness_sky: '15',
        override_brightness: 'false',
        glow_color: '#ffffff',
        override_glow_color: 'false',
      },
    });
    expect(fixture.display).toEqual({});
    expect(
      fixture.effects.filter((effect) => effect.args.length === 0).map((effect) => effect.action),
    ).toEqual(['DisplayGlowColor', 'DisplayBrightness']);
  });

  it.each(['brightness_block', 'brightness_sky'])(
    'preserves partial %s setter input without an override switch',
    (key) => {
      const fixture = displayFixture();
      fixture.run('rig.setGenericDisplayData', { data: { [key]: '7' } });
      expect(fixture.display.brightness).toEqual([7, 7]);
      expect(fixture.effects).toEqual([{ action: 'DisplayBrightness', args: [7, 7] }]);
    },
  );
});
