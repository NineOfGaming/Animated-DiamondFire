import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveDisplayConfig } from '../animatedJava/displayConfig';
import type { RenderedNode, RenderedRig } from '../animatedJava/exportTypes';
import { migrateForkBlueprint } from '../animatedJava/forkMigration';
import { installMiniMessageUndo, savedMiniMessage } from '../animatedJava/miniMessage';
import { initializeSettings } from '../animatedJava/projectSettings';
import { readVariantTextureData } from '../animatedJava/variants';
import { encodeNodeTransform, serializeAnimations } from '../df/animations';
import { buildBlueprintTemplate } from '../df/blueprintTemplate';
import { jsonTextToMiniMessage, miniMessageToJsonText } from '../df/minimessage';
import { serializeNodeForDF } from '../df/nodes';
import { serializeVariants } from '../df/variants';
import {
  defaultMatrix,
  projectFixture,
  rigFixture,
  saveMiniMessage,
  slotRigFixture,
} from './fixtures';

function node(type: string): RenderedNode {
  return {
    uuid: type,
    name: type,
    storage_name: type,
    type,
    base_scale: 1,
    default_transform: { matrix: defaultMatrix, pos: [1, 2, 3], head_rot: [30, 45] },
    configs: { default: {} },
  };
}
afterEach(() => vi.unstubAllGlobals());

describe('fork feature migration', () => {
  it('exports styled text and its options without generating a resource pack', () => {
    const text = {
      ...node('text_display'),
      text: '{text:"Hello",color:"gold",bold:true}',
      line_width: 120,
      background_color: '#80445566',
      background_alpha: 0.5,
      align: 'right',
      shadow: true,
      see_through: true,
    };
    const output = serializeNodeForDF(text, undefined, 'minecraft:stone', '1.21.5')!;
    expect(output.data).toMatchObject({
      text: '<gold><b>Hello',
      line_width: 120,
      background_color_rgb: '#445566',
      shadow: true,
      see_through: true,
    });
    const rig: RenderedRig = {
      ...rigFixture(),
      nodes: { text },
      variants: { default: { models: {} } },
    };
    expect(
      buildBlueprintTemplate(rig, 'default', 'Text', 'minecraft:stone', gzipSync, (value) =>
        Buffer.from(value).toString('base64'),
      ).requiresResourcePack,
    ).toBe(false);
    const before = text.text;
    const colored = serializeNodeForDF(
      { ...text, mini_message: '<gradient:red:blue>Hello' },
      undefined,
      'minecraft:stone',
      '1.21.5',
    );
    expect(colored!.data!.text).toBe('<gradient:red:blue>Hello');
    expect(text.text).toBe(before);
  });

  it.each(['locator', 'camera', 'interaction'])(
    'uses the fork location/rotation encoding for %s',
    (type) => {
      const source = { ...node(type), width: 1, height: 2, config: { response: true } };
      const output = serializeNodeForDF(source, undefined, 'minecraft:stone', '1.21.5')!;
      expect(output.data).toMatchObject({
        default_px: 1,
        default_py: 2,
        default_pz: 3,
        default_rx: 30,
        default_ry: 45,
      });
      if (type === 'interaction')
        expect(output.data).toMatchObject({ width: 1, height: 2, response: true });
      expect(encodeNodeTransform(source, source.default_transform, type)).toHaveLength(15);
      const clips = serializeAnimations(
        [{ name: 'move', duration: 1, frames: [{ time: 0, node_transforms: {} }] }],
        { [type]: source },
        (value) => value,
      );
      expect(clips.data.move!.nodes[type]).toHaveLength(15);
    },
  );

  it('honors the sampler modified-node set so excluded nodes are absent from a clip', () => {
    const a = node('bone');
    const b = { ...a, uuid: 'excluded', name: 'excluded' };
    const clips = serializeAnimations(
      [
        {
          name: 'move',
          duration: 1,
          frames: [{ time: 0, node_transforms: {} }],
          modified_nodes: { bone: a },
        },
      ],
      { bone: a, excluded: b },
      (value) => value,
    );
    expect(Object.keys(clips.data.move!.nodes)).toEqual(['bone']);
  });

  it('preserves explicit false/zero settings and resets variant overrides when switching', () => {
    expect(
      resolveDisplayConfig({
        glowing: true,
        billboard: 'center',
        override_brightness: true,
        sky_brightness: 15,
      }),
    ).toMatchObject({
      glowing: true,
      billboard: 'center',
      override_brightness: true,
      sky_brightness: 15,
    });
    expect(resolveDisplayConfig({ glowing: false, sky_brightness: 0 })).toMatchObject({
      glowing: false,
      sky_brightness: 0,
      billboard: 'fixed',
      override_brightness: false,
    });
    expect(resolveDisplayConfig({ invisible: true })).not.toHaveProperty('view_range');
    expect(resolveDisplayConfig({ invisible: false })).not.toHaveProperty('view_range');
    const rig: RenderedRig = slotRigFixture();
    rig.nodes.bone!.configs = {
      default: { glowing: true },
      variants: { blue: { glowing: false, shadow_radius: 2 } },
    };
    const { slots, variants } = readVariantTextureData(rig, 'default');
    const nodes = {
      bone: serializeNodeForDF(rig.nodes.bone!, 'test:body', 'minecraft:stone', '1.21.5')!,
    };
    const output = serializeVariants(nodes, slots, variants, rig.nodes);
    expect(output.blue![0]!.data).toMatchObject({ glowing: false, shadow_radius: 2 });
    expect(output.gold![0]!.data).toMatchObject({ glowing: true, shadow_radius: 0 });
    expect(() => resolveDisplayConfig({ sky_brightness: 16 })).toThrow();
    expect(
      resolveDisplayConfig({ on_apply_function: 'say hello', unsupported_setting: 5 }),
    ).not.toHaveProperty('on_apply_function');
    expect(resolveDisplayConfig({ unsupported_setting: 5 })).not.toHaveProperty(
      'unsupported_setting',
    );
  });

  it.each(['bone', 'text_display', 'item_display', 'block_display'])(
    'leaves the native view range untouched for %s',
    (type) => {
      const source = {
        ...node(type),
        item: 'minecraft:stone',
        item_display: 'fixed',
        block: 'minecraft:stone',
        text: '"Hello"',
        line_width: 120,
        background_color: '#00000000',
        background_alpha: 0,
        align: 'center',
        shadow: false,
        see_through: false,
      };
      for (const invisible of [false, true]) {
        source.configs = { default: { invisible }, variants: {} };
        expect(
          serializeNodeForDF(source, 'test:body', 'minecraft:stone', '1.21.5')!.data,
        ).not.toHaveProperty('view_range');
      }
    },
  );

  it.each(['locator', 'camera', 'interaction'])(
    'ignores unsupported Minecraft hooks and passenger flags on %s',
    (type) => {
      const source = {
        ...node(type),
        width: 1,
        height: 2,
        on_summon_function: 'IGNORED_SUMMON',
        config: {
          tick_function: 'IGNORED_TICK',
          response: true,
          use_entity: true,
          sync_passenger_rotation: true,
        },
      };
      const before = JSON.stringify(source);
      const converted = serializeNodeForDF(source, undefined, 'minecraft:stone', '1.21.5')!;
      expect(converted.data).toMatchObject({ default_px: 1, default_py: 2, default_pz: 3 });
      expect(JSON.stringify(converted)).not.toContain('IGNORED');
      expect(JSON.stringify(source)).toBe(before);
    },
  );

  it('converts native JSON/SNBT text and preserves exact MiniMessage separately', () => {
    expect(jsonTextToMiniMessage('{"text":"<literal>","color":"red"}', '1.21.4')).toBe(
      '<red>\\<literal>',
    );
    expect(jsonTextToMiniMessage('hello', '1.21.4')).toBe('hello');
    expect(jsonTextToMiniMessage('Hello World!', '1.21.4')).toBe('Hello World!');
    expect(() => jsonTextToMiniMessage('{text:"broken"', '1.21.5')).toThrow();
    expect(miniMessageToJsonText('<red>Hello</red>', '1.21.5')).toContain('Hello');
    const project = projectFixture();
    initializeSettings(project);
    const native = saveMiniMessage(project, 'text', '<gradient:red:blue>Hello', '1.21.5');
    expect(savedMiniMessage(project, 'text', native)).toBe('<gradient:red:blue>Hello');
    expect(savedMiniMessage(project, 'text', 'changed in native editor')).toBeUndefined();
  });

  it.each([
    {
      component: { object: 'atlas', sprite: 'minecraft:item/diamond' },
      tag: "<sprite:'minecraft:item/diamond'/>",
    },
    { component: { object: 'player', player: { name: 'Example' } }, tag: "<head:'Example'/>" },
  ])(
    'exports $component.object text content with styled children and siblings',
    ({ component, tag }) => {
      const text = {
        ...node('text_display'),
        text: JSON.stringify({
          text: 'Before ',
          color: 'gold',
          extra: [
            { ...component, color: 'red', bold: true, extra: [{ text: 'Inside' }] },
            { text: ' After' },
          ],
        }),
        line_width: 120,
        background_color: '#00000000',
        background_alpha: 0,
        align: 'center',
        shadow: false,
        see_through: false,
      };
      const before = JSON.stringify(text);
      expect(serializeNodeForDF(text, undefined, 'minecraft:stone', '1.21.9')!.data!.text).toBe(
        `<gold>Before <red><b>${tag}Inside<gold><!b> After`,
      );
      expect(jsonTextToMiniMessage(JSON.stringify(component), '1.21.9')).toBe(tag);
      expect(JSON.stringify(text)).toBe(before);
    },
  );

  it('migrates fork text before DFU without changing the original file or native projects', () => {
    const source = {
      blueprint_settings: { target_minecraft_version: '1.21.5' },
      elements: [
        {
          type: 'animated_java:text_display',
          uuid: 'text',
          textFormat: 'minimessage',
          text: '<red>Hello',
        },
      ],
    };
    const before = JSON.stringify(source);
    const migrated = migrateForkBlueprint(source) as {
      elements: Array<{ text: string; textFormat?: string }>;
      blueprint_settings: {
        diamondfire: { text_displays: Record<string, { mini_message: string }> };
      };
    };
    expect(migrated.elements[0]!.text).toContain('Hello');
    expect(migrated.elements[0]!).not.toHaveProperty('textFormat');
    expect(migrated.blueprint_settings.diamondfire.text_displays.text!.mini_message).toBe(
      '<red>Hello',
    );
    expect(JSON.stringify(source)).toBe(before);
    const native = { elements: [{ type: 'animated_java:text_display', text: 'plain' }] };
    expect(migrateForkBlueprint(native)).toBe(native);
  });

  it('restores exact MiniMessage during undo/redo even when different tags have identical native previews, then removes hooks', () => {
    const on = vi.fn<(name: string, callback: (event: unknown) => void) => void>();
    const removeListener = vi.fn();
    vi.stubGlobal('Blockbench', { on, removeListener });
    const project = projectFixture();
    initializeSettings(project);
    const dispose = installMiniMessageUndo(() => project);
    const capture = on.mock.calls.find(([name]) => name === 'create_undo_save')![1];
    const restore = on.mock.calls.find(([name]) => name === 'load_undo_save')![1];
    const first = saveMiniMessage(project, 'text', '<gradient:red:blue>Hello', '1.21.5');
    const before = {};
    capture({ save: before, aspects: { diamondfire_text: true } });
    const second = saveMiniMessage(project, 'text', '<gradient:#ff5555:#5555ff>Hello', '1.21.5');
    expect(second).toBe(first);
    const after = {};
    capture({ save: after, aspects: { diamondfire_text: true } });
    restore({ save: before });
    expect(savedMiniMessage(project, 'text', first)).toBe('<gradient:red:blue>Hello');
    restore({ save: after });
    expect(savedMiniMessage(project, 'text', second)).toBe('<gradient:#ff5555:#5555ff>Hello');
    const unrelated = {};
    capture({ save: unrelated, aspects: {} });
    expect(unrelated).toEqual({});
    dispose();
    expect(removeListener).toHaveBeenCalledTimes(2);
  });

  it('allows display override transitions through the existing runtime and validates tint availability', () => {
    const rig: RenderedRig = slotRigFixture();
    rig.nodes.bone!.configs = {
      default: {},
      variants: { blue: { override_brightness: true, sky_brightness: 15 } },
    };
    const { slots, variants } = readVariantTextureData(rig, 'default');
    const nodes = {
      bone: serializeNodeForDF(rig.nodes.bone!, 'test:body', 'minecraft:stone', '1.21.5')!,
    };
    expect(serializeVariants(nodes, slots, variants, rig.nodes).blue![0]!.data).toMatchObject({
      override_brightness: true,
      sky_brightness: 15,
    });
    const tinted = {
      ...node('bone'),
      itemModelProperties: { tints: [{ type: 'minecraft:constant', value: 0xff0000 }] },
    };
    expect(
      serializeNodeForDF(tinted, 'test:body', 'minecraft:stone', '1.21.5')?.data?.item_model,
    ).toBe('test:body');
    tinted.itemModelProperties.tints[0]!.type = 'minecraft:map_color';
    expect(() => serializeNodeForDF(tinted, 'test:body', 'minecraft:stone', '26.3')).toThrow(
      'unavailable',
    );
  });
});
