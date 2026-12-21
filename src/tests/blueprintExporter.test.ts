import { gunzipSync, gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BlueprintExportHost, RenderedRig } from '../animatedJava/exportTypes';
import { exportBlueprint } from '../df/exporter';
import { compressMatrix, modifiedUtf8Length } from '../df/serialization';
import type { PreparedCodeClientTemplate } from '../df/templatePayload';
import { defaultMatrix, rigFixture, slotRigFixture, vanillaRigFixture } from './fixtures';

function hostFixture() {
  const restore = vi.fn();
  const rig = rigFixture();
  const sent: PreparedCodeClientTemplate[] = [];
  const host: BlueprintExportHost = {
    modelName: 'Test Model',
    displayItem: 'minecraft:white_dye',
    targetVersion: '1.21.4',
    defaultVariantUuid: 'default',
    debug: false,
    paths: {
      modelExportFolder: 'assets/test/models/blueprint/test',
      textureExportFolder: 'assets/test/textures/blueprint/test',
      displayItemPath: 'assets/minecraft/models/item/white_dye.json',
    },
    checkpoint: vi.fn(),
    captureEditor: () => restore,
    renderRig: vi.fn(() => rig),
    renderAnimations: vi.fn(async () => []),
    compileResourcePack: vi.fn(async () => {}),
    prepareResourcePack: vi.fn(() => 'pack'),
    gzip: (input) => gzipSync(input),
    connectCodeClient: vi.fn(async () => {}),
    sendTemplates: vi.fn(async (templates) => {
      sent.push(...templates);
    }),
    phase: vi.fn(),
    completed: vi.fn(),
  };
  return { host, sent, restore, rig };
}

afterEach(() => vi.unstubAllGlobals());

describe('DiamondFire export', () => {
  it('produces identical English model items across UI languages and preserves user-authored names', async () => {
    const english = hostFixture();
    english.host.modelName = 'Mein Modell';
    english.host.renderRig = () => slotRigFixture();
    await exportBlueprint(english.host);
    vi.stubGlobal('Language', {
      code: 'de',
      data: {
        'animated_diamondfire.template.init_rig': '{name}: Rig initialisieren',
        'animated_diamondfire.message.df.exporter.sending_model_to_codeclient': 'Modell senden...',
      },
    });
    const german = hostFixture();
    german.host.modelName = 'Mein Modell';
    german.host.renderRig = () => slotRigFixture();
    await exportBlueprint(german.host);
    expect(german.sent).toEqual(english.sent);
    expect(german.sent).toHaveLength(1);
    const initializer = JSON.parse(
      gunzipSync(Buffer.from(german.sent[0]!.payload.code, 'base64')).toString(),
    );
    expect(initializer.blocks[0].data).toBe('rig.init.Mein Modell');
    expect(german.sent[0]!.giveCommand).toContain('Init Rig Mein Modell');
    expect(german.host.phase).toHaveBeenLastCalledWith('Modell senden...');
  });

  it('sends vanilla item/block data without preparing or compiling a pack', async () => {
    const { host, sent, restore } = hostFixture();
    host.renderRig = () => vanillaRigFixture();
    host.debug = true;
    const result = await exportBlueprint(host);
    expect(host.prepareResourcePack).not.toHaveBeenCalled();
    expect(host.compileResourcePack).not.toHaveBeenCalled();
    expect(host.completed).toHaveBeenCalledWith(false);
    expect(restore).toHaveBeenCalledOnce();
    expect(result.resourcePackUpdated).toBe(false);
    expect(result.debugData?.requiresResourcePack).toBe(false);
    expect(sent).toHaveLength(1);
    const template = JSON.parse(
      gunzipSync(Buffer.from(sent[0]!.payload.code, 'base64')).toString(),
    );
    const encoded = JSON.stringify(template);
    expect(encoded).toContain('minecraft:diamond');
    expect(encoded).toContain('minecraft:oak_stairs[facing=east,half=top]');
    expect(encoded).toContain('hypercube:block_states');
    expect(encoded).toContain('hypercube:item_display');
    expect(encoded).not.toContain('test:blueprint/test');
  });

  it.each([
    'item-components',
    'item-mode',
    'block-states',
    'duplicate-states',
    'foreign-namespace',
    'display-config',
  ])(
    'rejects unsupported vanilla %s before preparing a pack, connecting or sending',
    async (kind) => {
      const { host } = hostFixture();
      const rig: RenderedRig = vanillaRigFixture();
      if (kind === 'item-components')
        rig.nodes.item!.item =
          'minecraft:diamond[minecraft:custom_model_data={strings:["custom"]}]';
      if (kind === 'item-mode') rig.nodes.item!.item_display = 'invalid';
      if (kind === 'block-states') rig.nodes.block!.block = 'minecraft:stone[bad]';
      if (kind === 'duplicate-states')
        rig.nodes.block!.block = 'minecraft:oak_stairs[facing=east,facing=west]';
      if (kind === 'foreign-namespace') rig.nodes.item!.item = 'custom:diamond';
      if (kind === 'display-config') rig.nodes.item!.configs = { default: { sky_brightness: 16 } };
      host.renderRig = () => rig;
      await expect(exportBlueprint(host)).rejects.toThrow();
      expect(host.prepareResourcePack).not.toHaveBeenCalled();
      expect(host.connectCodeClient).not.toHaveBeenCalled();
      expect(host.sendTemplates).not.toHaveBeenCalled();
    },
  );

  it.each([false, true])(
    'exports Texture Slot variants without adding helpers on repeated exports (debug: %s)',
    async (debug) => {
      const { host, sent } = hostFixture();
      host.renderRig = () => slotRigFixture();
      host.debug = debug;
      for (let pass = 0; pass < 2; pass++) {
        const result = await exportBlueprint(host);
        expect(result.variantNames).toEqual(['blue', 'gold', 'excluded']);
        expect(result.templateCount).toBe(1);
        expect(result.splitPartCount).toBe(1);
      }
      expect(sent).toHaveLength(2);
      for (const item of sent) {
        const template = JSON.parse(
          gunzipSync(Buffer.from(item.payload.code, 'base64')).toString(),
        );
        expect(template.blocks[0].data).toBe('rig.init.Test Model');
      }
      expect(host.compileResourcePack).toHaveBeenCalledWith(
        '1.21.4',
        expect.objectContaining({
          rig: expect.objectContaining({
            texture_slots: expect.objectContaining({ shirt: expect.any(Object) }),
          }),
        }),
      );
    },
  );

  it.each([false, true])(
    'exports and delivers inline sprites and heads (original MiniMessage: %s)',
    async (originalMiniMessage) => {
      const { host, rig, sent } = hostFixture();
      const mixedRig: RenderedRig = {
        ...rig,
        target_minecraft_version: '1.21.9',
        nodes: {
          ...rig.nodes,
          text: {
            uuid: 'text',
            type: 'text_display',
            name: 'label',
            storage_name: 'label',
            base_scale: 1,
            default_transform: { matrix: [...defaultMatrix] },
            configs: { default: {} },
            text: JSON.stringify({
              text: 'Before ',
              extra: [
                { object: 'atlas', sprite: 'minecraft:item/diamond' },
                { object: 'player', player: { name: 'Example' }, extra: [{ text: 'After' }] },
              ],
            }),
            ...(originalMiniMessage
              ? { mini_message: 'Before <sprite:items:item/diamond><head:Example:false>After' }
              : {}),
            line_width: 120,
            background_color: '#00000000',
            background_alpha: 0,
            align: 'center',
            shadow: false,
            see_through: false,
          },
        },
      };
      host.targetVersion = '1.21.9';
      host.renderRig = () => mixedRig;
      const before = JSON.stringify(mixedRig);
      await exportBlueprint(host);
      expect(host.compileResourcePack).toHaveBeenCalledOnce();
      expect(host.completed).toHaveBeenCalledOnce();
      expect(sent).toHaveLength(1);
      const template = gunzipSync(Buffer.from(sent[0]!.payload.code, 'base64')).toString();
      expect(template).toContain('Before ');
      expect(template).toContain('After');
      expect(template).toContain('test:blueprint/test/body');
      expect(template).toContain('<sprite:');
      expect(template).toContain('item/diamond');
      expect(template).toContain('<head:');
      expect(template).toContain('Example');
      if (originalMiniMessage)
        expect(template).toContain('Before <sprite:items:item/diamond><head:Example:false>After');
      expect(JSON.stringify(mixedRig)).toBe(before);
    },
  );

  it('sends the exact AJ item model and a real default pose to CodeClient after resource pack compilation', async () => {
    const { host, sent, restore, rig } = hostFixture();
    host.debug = true;
    const result = await exportBlueprint(host);
    const compressed = Buffer.from(sent[0]!.payload.code, 'base64');
    const template = JSON.parse(gunzipSync(compressed).toString()) as {
      blocks: Array<{
        block?: string;
        data?: string;
        args?: { items: Array<{ item: { id: string; data: { item?: string; name?: string } } }> };
      }>;
    };
    expect(template.blocks[0]?.data).toBe('rig.init.Test Model');
    const serialized = JSON.stringify(template);
    expect(serialized).toContain('test:blueprint/test/body');
    const animation = template.blocks.find(
      (block) => block.args?.items[0]?.item.data.name === 'default',
    );
    expect(animation?.args?.items[1]?.item.data.name).toBe('1');
    const poseData = animation?.args?.items[3]?.item.data.name;
    expect(poseData).toBeDefined();
    const pose = gunzipSync(Buffer.from(poseData!, 'base64')).toString();
    const decoded = Array.from(
      { length: 16 },
      (_, i) =>
        (pose.charCodeAt(i * 3) -
          64 +
          (pose.charCodeAt(i * 3 + 1) - 64) * 128 +
          (pose.charCodeAt(i * 3 + 2) - 64) * 16384) /
        1000,
    );
    expect(decoded).toEqual([1, 0, 0, 2, 0, 1, 0, 3, 0, 0, 1, 4, 0, 0, 0, 1]);
    expect(host.compileResourcePack).toHaveBeenCalledWith(
      '1.21.4',
      expect.objectContaining({ rig, debugMode: true, resourcePackFolder: 'pack' }),
    );
    expect(result.debugData?.template).toEqual(template);
    expect(host.connectCodeClient).toHaveBeenCalledOnce();
    expect(host.sendTemplates).toHaveBeenCalledOnce();
    expect(host.completed).toHaveBeenCalledOnce();
    expect(restore).toHaveBeenCalledOnce();
  });

  it.each(['render', 'animations', 'pack', 'connect', 'compile', 'send', 'cancel'] as const)(
    'restores editor state and reports no success after %s failure',
    async (stage) => {
      const { host, restore } = hostFixture();
      const error = new Error(stage);
      if (stage === 'render')
        host.renderRig = () => {
          throw error;
        };
      if (stage === 'animations')
        host.renderAnimations = async () => {
          throw error;
        };
      if (stage === 'pack')
        host.prepareResourcePack = () => {
          throw error;
        };
      if (stage === 'connect')
        host.connectCodeClient = async () => {
          throw error;
        };
      if (stage === 'compile')
        host.compileResourcePack = async () => {
          throw error;
        };
      if (stage === 'send')
        host.sendTemplates = async () => {
          throw error;
        };
      if (stage === 'cancel') {
        let cancelled = false;
        host.compileResourcePack = async () => {
          cancelled = true;
        };
        host.checkpoint = () => {
          if (cancelled) throw error;
        };
      }
      await expect(exportBlueprint(host)).rejects.toThrow(stage);
      expect(restore).toHaveBeenCalledOnce();
      expect(host.completed).not.toHaveBeenCalled();
      if (stage !== 'send') expect(host.sendTemplates).not.toHaveBeenCalled();
      if (stage === 'connect') expect(host.compileResourcePack).not.toHaveBeenCalled();
    },
  );

  it.each(['texture_slots', 'matrix', 'display', 'variant'] as const)(
    'rejects unsupported %s data before resource pack writes',
    async (kind) => {
      const { host, rig, restore } = hostFixture();
      if (kind === 'texture_slots') Reflect.set(rig.texture_slots, 'slot', {});
      if (kind === 'matrix') rig.nodes.bone.default_transform.matrix = [1, 2];
      if (kind === 'display') rig.nodes.bone.type = 'text_display';
      if (kind === 'variant') Reflect.set(rig.variants, 'other', { models: {} });
      await expect(exportBlueprint(host)).rejects.toThrow();
      expect(host.compileResourcePack).not.toHaveBeenCalled();
      expect(host.sendTemplates).not.toHaveBeenCalled();
      expect(restore).toHaveBeenCalledOnce();
    },
  );

  it('rejects oversized decoded templates before resource pack writes', async () => {
    const { host, rig } = hostFixture();
    rig.nodes.bone.name = 'a'.repeat(100_000);
    await expect(exportBlueprint(host)).rejects.toThrow('indivisible');
    expect(host.compileResourcePack).not.toHaveBeenCalled();
  });

  it('rejects invalid animated transforms before resource pack writes and restores the editor', async () => {
    const { host, restore } = hostFixture();
    host.renderAnimations = async () => [
      {
        name: 'wave',
        duration: 1,
        frames: [{ time: 0, node_transforms: { bone: { matrix: [1, 2] } } }],
      },
    ];
    await expect(exportBlueprint(host)).rejects.toThrow('bone "body" in animation "wave"');
    expect(host.compileResourcePack).not.toHaveBeenCalled();
    expect(host.sendTemplates).not.toHaveBeenCalled();
    expect(restore).toHaveBeenCalledOnce();
  });

  it('explains missing textures when AJ renders an untextured bone as a struct, before writing files', async () => {
    const { host, restore } = hostFixture();
    // AJ renderCube omits faces without textures; renderGroup then emits a struct without a model.
    host.renderRig = () => ({
      nodes: {
        bone: {
          uuid: 'bone',
          type: 'struct',
          name: 'body',
          storage_name: 'body',
          default_transform: { matrix: [...defaultMatrix] },
        },
      },
      variants: { default: { is_default: true, models: {} } },
      texture_slots: {},
      includes_custom_models: true,
    });
    await expect(exportBlueprint(host)).rejects.toThrow('Assign a texture to your cube faces');
    expect(host.compileResourcePack).not.toHaveBeenCalled();
    expect(host.sendTemplates).not.toHaveBeenCalled();
    expect(host.completed).not.toHaveBeenCalled();
    expect(restore).toHaveBeenCalledOnce();
  });

  it('does not report completion when editor restoration fails, and retains both errors when export also fails', async () => {
    const { host } = hostFixture();
    host.captureEditor = () => () => {
      throw new Error('restore failed');
    };
    await expect(exportBlueprint(host)).rejects.toThrow('restore failed');
    expect(host.completed).not.toHaveBeenCalled();
    host.compileResourcePack = async () => {
      throw new Error('compiler failed');
    };
    await expect(exportBlueprint(host)).rejects.toMatchObject({
      errors: [
        expect.objectContaining({ message: 'compiler failed' }),
        expect.objectContaining({ message: 'restore failed' }),
      ],
    });
  });

  it('retains native Matrix4 compatibility and rejects invalid/range-losing transforms', async () => {
    const { host, rig } = hostFixture();
    Reflect.set(rig.nodes.bone.default_transform, 'matrix', { elements: defaultMatrix });
    await exportBlueprint(host);
    expect(() => compressMatrix([...defaultMatrix.slice(0, 15), NaN])).toThrow('invalid');
    expect(() => compressMatrix(defaultMatrix.map((value) => value * 1e10))).toThrow('range');
    expect(modifiedUtf8Length('a\0😀')).toBe(9);
  });
});
