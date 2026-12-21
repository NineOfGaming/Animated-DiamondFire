import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildHelperTemplate } from '../df/templates/baseTemplates';
import {
  DF_BASE_HELPER_DEFINITIONS as definitions,
  type DFBaseTemplateCategory,
} from '../df/templates/helperDefinitions';
import type { CodeBlock, CodeItem } from '../df/templates/types';

const helpers = new Map(
  definitions.map((definition) => [
    definition.functionName,
    {
      definition,
      template: buildHelperTemplate(definition, (value) =>
        gunzipSync(Buffer.from(value, 'base64')).toString(),
      ),
    },
  ]),
);

type Variables = Record<string, unknown>;
type Call = { name: string; args: unknown[] };

// Execute only the routing and variable operations under review. Entity effects and
// animation decoding are leaves; this checks dependencies, not Minecraft behavior.
function routingFixture(categories: DFBaseTemplateCategory[], globals: Variables = {}) {
  const calls: Call[] = [];
  const effects: CodeBlock[] = [];
  const frame = [11, 12, 13, 14, 15];

  function run(name: string, locals: Variables) {
    const blocks = helpers.get(name)!.template.blocks;
    const brackets = new Map<number, number>();
    const stack: number[] = [];
    blocks.forEach((block, index) => {
      if (block.id !== 'bracket') return;
      if (block.direct === 'open') stack.push(index);
      else brackets.set(stack.pop()!, index);
    });
    expect(stack).toEqual([]);

    function text(value: unknown): string {
      let result = String(value);
      while (/%(?:var|entry)\([^()]*\)/.test(result)) {
        result = result.replace(/%var\(([^()]*)\)/g, (_, key: string) =>
          String((key.startsWith('rig.') ? globals : locals)[key]),
        );
        result = result.replace(/%entry\(([^,()]*),([^()]*)\)/g, (_, key: string, entry: string) =>
          String((locals[key] as Variables)[entry]),
        );
      }
      return result;
    }
    function variables(item: CodeItem) {
      return item.data.scope === 'unsaved' ? globals : locals;
    }
    function read(item: CodeItem): unknown {
      if (item.id === 'var') return variables(item)[text(item.data.name)];
      if (item.id === 'num') {
        // All animation fixtures use tick zero of a one-frame clip.
        return String(item.data.name).startsWith('%math(') ? 1 : Number(text(item.data.name));
      }
      if (item.id === 'txt') return text(item.data.name);
      if (item.id === 'g_val' && item.data.type === 'Selection Target UUIDs') return [];
      throw new Error(`Unsupported routing value: ${JSON.stringify(item)}`);
    }
    function write(item: CodeItem, value: unknown) {
      expect(item.id).toBe('var');
      variables(item)[text(item.data.name)] = structuredClone(value);
    }
    function execute(start: number, end: number) {
      for (let index = start; index < end; index++) {
        const block = blocks[index]!;
        const items = (block.args?.items ?? [])
          .filter((entry) => entry.item.id !== 'bl_tag')
          .sort((a, b) => a.slot - b.slot);
        const item = (slot: number) => items.find((entry) => entry.slot === slot)!.item;
        const value = (slot: number) => read(item(slot));
        if (block.block === 'func') continue;
        if (block.block === 'repeat' || block.block === 'if_var') {
          const close = brackets.get(index + 1)!;
          expect(blocks[index + 1]).toMatchObject({ id: 'bracket', direct: 'open' });
          expect(close).toBeGreaterThan(index + 1);
          if (block.block === 'repeat') {
            expect(block.action).toBe('ForEach');
            for (const entry of (value(1) ?? []) as unknown[]) {
              write(item(0), entry);
              execute(index + 2, close);
            }
            index = close;
            continue;
          }
          let condition: boolean;
          if (block.action === '=') condition = value(0) === value(1);
          else if (block.action === 'VarExists') condition = value(0) !== undefined;
          else if (block.action === 'ValueIsEmpty')
            condition = value(0) === undefined || (value(0) as unknown[]).length === 0;
          else throw new Error(`Unsupported routing condition: ${block.action}`);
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
        if (block.block === 'call_func') {
          const target = helpers.get(block.data!)!;
          expect(target, block.data).toBeDefined();
          expect(['core', ...categories], `Missing dependency: ${block.data}`).toContain(
            target.definition.category,
          );
          calls.push({ name: block.data!, args: items.map((entry) => read(entry.item)) });
          if (block.data === 'rig.spawn.locator') {
            const parameters = target.template.blocks[0]!.args!.items!.filter(
              (entry) => entry.item.id === 'pn_el',
            ).sort((a, b) => a.slot - b.slot);
            run(
              block.data,
              Object.fromEntries(parameters.map((entry, i) => [entry.item.data.name, value(i)])),
            );
          } else if (block.data === 'rig.loadAnimation') write(item(0), frame);
          continue;
        }
        if (block.block === 'set_var') {
          switch (block.action) {
            case '=':
              write(item(0), value(1));
              break;
            case 'GetItemTag':
              write(item(0), ((value(1) as Variables).tags as Variables)[String(value(2))]);
              break;
            case 'GetAllItemTags':
              write(item(0), (value(1) as Variables).tags);
              break;
            case 'CreateList':
              write(
                item(0),
                items.slice(1).map((entry) => read(entry.item)),
              );
              break;
            case 'GetDictValues':
              write(item(0), Object.values(value(1) as Variables));
              break;
            default:
              throw new Error(`Unsupported routing assignment: ${block.action}`);
          }
          continue;
        }
        if (block.block === 'select_obj' || block.block === 'entity_action') effects.push(block);
        else throw new Error(`Unexpected routing block: ${JSON.stringify(block)}`);
      }
    }
    execute(0, blocks.length);
  }
  return { run, calls, effects, globals, frame };
}

const features = [
  { type: 'locator', category: 'locators', update: 'rig.updateLocator' },
  { type: 'camera', category: 'cameras', update: 'rig.updateCamera' },
  { type: 'interaction', category: 'interactions', update: 'rig.updateInteraction' },
] as const;
const combinations = Array.from({ length: 8 }, (_, mask) => ({
  name:
    features
      .filter((_, i) => mask & (1 << i))
      .map((feature) => feature.type)
      .join('+') || 'Core only',
  enabled: features.filter((_, i) => mask & (1 << i)),
}));
const location = { x: 100, y: 80, z: -30, pitch: 10, yaw: 20 };
const locals = {
  id: 'instance',
  model: 'model',
  loc: location,
  entities: [],
  teleportDuration: 4,
  anim: 'clip',
  t: 0,
  interp: 2,
};
const node = (type: string) => ({
  tags: {
    type,
    id: type,
    default_px: '1',
    default_py: '2',
    default_pz: '3',
    default_rx: '4',
    default_ry: '5',
  },
});

describe('Core and optional helper boundaries', () => {
  it('resolves every call without dependencies between optional categories', () => {
    const dynamic: string[] = [];
    const optionalDispatchers = new Set<string>();
    for (const [name, { definition, template }] of helpers) {
      for (const block of template.blocks) {
        if (block.block !== 'call_func') continue;
        if (block.data!.includes('%')) {
          dynamic.push(`${name} -> ${block.data}`);
          expect(block.args!.items!.map((entry) => entry.slot)).toEqual([0, 1, 2]);
          continue;
        }
        const target = helpers.get(block.data!);
        expect(target, `${name} -> ${block.data}`).toBeDefined();
        if (definition.category !== 'core')
          expect(['core', definition.category], `${name} -> ${block.data}`).toContain(
            target!.definition.category,
          );
        else if (target!.definition.category !== 'core') optionalDispatchers.add(name);
        const parameters = target!.template.blocks[0]!.args!.items!.filter(
          (entry) => entry.item.id === 'pn_el',
        );
        for (const parameter of parameters) {
          const argument = block.args?.items?.find((entry) => entry.slot === parameter.slot - 1);
          if (!parameter.item.data.optional)
            expect(argument, `${name} -> ${block.data}: ${parameter.item.data.name}`).toBeDefined();
        }
        expect(block.args?.items?.every((entry) => entry.slot < parameters.length)).toBe(true);
      }
    }
    expect(dynamic).toEqual(['rig.init.rig -> rig.init.%var(id)']);
    expect([...optionalDispatchers].sort()).toEqual([
      'rig.animate.locationNodes',
      'rig.move',
      'rig.spawn.nodes',
    ]);
  });

  it('keeps internal functions hidden and the display spawner independent of optional backends', () => {
    for (const { definition, template } of helpers.values()) {
      if (definition.icon.usage !== 'internal') continue;
      expect(definition.hidden, definition.functionName).toBe(true);
      expect(
        template.blocks[0]!.args!.items!.find((entry) => entry.item.data.tag === 'Is Hidden')?.item
          .data.option,
      ).toBe('True');
    }
    for (const block of helpers.get('rig.spawn.node')!.template.blocks) {
      if (block.block === 'call_func')
        expect(helpers.get(block.data!)!.definition.category).toBe('core');
    }
  });

  it.each(combinations)('routes spawning with $name installed', ({ enabled }) => {
    const nodes = ['item', 'block', 'text', ...enabled.map((feature) => feature.type)].map(node);
    const fixture = routingFixture(
      enabled.map((feature) => feature.category),
      { 'rig.model.nodes': nodes },
    );
    fixture.run('rig.spawn.nodes', { ...locals });
    expect(
      fixture.calls
        .filter((call) => call.name === 'rig.spawn.node')
        .map((call) => call.args.at(-1)),
    ).toEqual(nodes.slice(0, 3));
    for (const feature of enabled) {
      const call = fixture.calls.find((entry) => entry.name === `rig.spawn.${feature.type}`)!;
      expect(call.args).toEqual(
        feature.type === 'locator'
          ? ['instance', 'model', location, node('locator')]
          : [[], 'instance', 'model', location, node(feature.type)],
      );
    }
    if (enabled.some((feature) => feature.type === 'locator')) {
      expect(fixture.globals['rig.model.instance.locators.locator.origin']).toEqual(location);
      expect(fixture.globals['rig.model.instance.locators.locator.transform']).toEqual([
        1, 2, 3, 4, 5,
      ]);
      expect(fixture.calls.find((call) => call.name === 'rig.updateLocator')?.args).toEqual([
        'instance',
        'model',
        'locator',
      ]);
      expect(fixture.effects).toEqual([]);
    }
  });

  it.each(combinations)('updates movement and animation with $name installed', ({ enabled }) => {
    const globals: Variables = { 'rig.model.instance.entities': {} };
    for (const feature of features) {
      globals[`rig.model.${feature.type}_ids`] = enabled.includes(feature)
        ? [feature.type, `${feature.type}_static`]
        : [];
      globals[`rig.model.anim.clip.${feature.type}`] = 'encoded animation';
    }
    const fixture = routingFixture(
      enabled.map((feature) => feature.category),
      globals,
    );
    fixture.run('rig.move', { ...locals });
    expect(fixture.calls.map((call) => call.name)).toEqual(
      enabled.flatMap((feature) => [feature.update, feature.update]),
    );
    for (const feature of enabled) {
      for (const id of [feature.type, `${feature.type}_static`])
        expect(globals[`rig.model.instance.${feature.category}.${id}.origin`]).toEqual(location);
      const expected = [
        'instance',
        'model',
        feature.type,
        ...(feature.type === 'camera' ? [4] : []),
      ];
      expect(fixture.calls.find((call) => call.name === feature.update)?.args).toEqual(expected);
    }
    fixture.calls.length = 0;
    fixture.run('rig.animate.locationNodes', { ...locals, frame: 1 });
    expect(fixture.calls.map((call) => call.name)).toEqual(
      enabled.flatMap((feature) => ['rig.loadAnimation', feature.update]),
    );
    for (const feature of enabled) {
      expect(globals[`rig.model.instance.${feature.category}.${feature.type}.transform`]).toEqual(
        fixture.frame,
      );
      expect(globals[`rig.model.instance.${feature.category}.${feature.type}.origin`]).toEqual(
        location,
      );
      expect(
        globals[`rig.model.instance.${feature.category}.${feature.type}_static.transform`],
      ).toBeUndefined();
    }
  });

  it('skips missing feature lists when moving a Core-only rig', () => {
    const fixture = routingFixture([], { 'rig.model.instance.entities': {} });
    fixture.run('rig.move', { ...locals });
    expect(fixture.calls).toEqual([]);
  });
});
