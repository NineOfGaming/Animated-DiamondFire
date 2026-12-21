import { vi } from 'vitest';
import { BLUEPRINT_FORMAT_ID } from '../animatedJava/constants';
import { saveTextSource } from '../animatedJava/miniMessage';
import type { AnimatedJavaApi, BlueprintProject } from '../animatedJava/types';
import { miniMessageToJsonText } from '../df/minimessage';

export function saveMiniMessage(
  project: BlueprintProject,
  uuid: string,
  value: string,
  version: string,
): string {
  const native = miniMessageToJsonText(value, version);
  saveTextSource(project, uuid, value, native, 'minimessage');
  return native;
}

export const handlerFixture = <T>(value: T) => ({
  get: () => value,
  onCreated: () => () => true,
  onDeleted: () => () => true,
});

export function projectFixture(plugin = false): BlueprintProject {
  let mode = plugin;
  return {
    format: { id: BLUEPRINT_FORMAT_ID },
    saved: true,
    animated_java: {
      enable_plugin_mode: plugin,
      resource_pack: 'pack',
      data_pack: 'data',
      json_file: 'model.json',
    },
    pluginMode: {
      get: () => mode,
      set: (value) => {
        mode = value;
      },
    },
  };
}

export function apiFixture(): AnimatedJavaApi {
  return {
    BLUEPRINT_FORMAT: handlerFixture({ id: BLUEPRINT_FORMAT_ID, onSetup() {} }),
    BLUEPRINT_CODEC: handlerFixture({ load() {}, parse() {} }),
    renderRig: vi.fn(),
    renderProjectAnimations: vi.fn(async () => []),
    resourcepackCompiler: vi.fn(async () => undefined),
    hashRig: () => '',
    hashAnimations: () => '',
    Variant: class {},
    TextDisplay: class {},
    VanillaItemDisplay: class {},
    VanillaBlockDisplay: class {},
    Interaction: class {},
    exportProject: async () => true,
    exportAll: vi.fn(async () => true),
    exportCollection: vi.fn(async () => true),
    exportActiveCollectionTab: vi.fn(async () => true),
    palettes: {
      regenerateAllSets: vi.fn(async () => {}),
      getGeneratedSource: vi.fn(() => undefined),
      findPaletteExportErrors: vi.fn(async () => []),
    },
  };
}

export const defaultMatrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2, 3, 4, 1];
export function rigFixture() {
  return {
    nodes: {
      bone: {
        uuid: 'bone',
        type: 'bone',
        name: 'body',
        storage_name: 'body',
        base_scale: 1,
        default_transform: { matrix: [...defaultMatrix] },
        configs: { default: {} },
      },
    },
    variants: {
      default: { is_default: true, models: { bone: { item_model: 'test:blueprint/test/body' } } },
    },
    texture_slots: {},
  };
}

/** Source-shaped AJ rig: global slot indices and empty modern variant model maps. */
export function slotRigFixture() {
  const rig = rigFixture();
  return {
    ...rig,
    nodes: {
      ...rig.nodes,
      detail: {
        ...rig.nodes.bone,
        uuid: 'detail',
        name: 'detail',
        storage_name: 'detail',
        parent: 'bone',
      },
    },
    variants: {
      ...rig.variants,
      default: {
        ...rig.variants.default,
        models: {
          ...rig.variants.default.models,
          detail: { item_model: 'test:blueprint/test/detail' },
        },
      },
      blue: {
        name: 'blue',
        models: {},
        slot_textures: { shirt: 'blue-texture' },
        excluded_nodes: [] as string[],
      },
      gold: {
        name: 'gold',
        models: {},
        slot_textures: { trim: 'gold-texture' },
        excluded_nodes: [] as string[],
      },
      excluded: {
        name: 'excluded',
        models: {},
        slot_textures: { shirt: 'blue-texture' },
        excluded_nodes: ['bone'],
      },
    },
    texture_slots: {
      shirt: {
        name: 'shirt',
        index: 0,
        textures: [
          { id: '0', name: 'red' },
          { id: '1', name: 'blue' },
        ],
        bones: ['bone'],
      },
      trim: {
        name: 'trim',
        index: 1,
        textures: [
          { id: '2', name: 'white' },
          { id: '3', name: 'gold' },
        ],
        bones: ['detail'],
      },
    },
    textures: {
      '0': { uuid: 'red-texture' },
      '1': { uuid: 'blue-texture' },
      '2': { uuid: 'white-texture' },
      '3': { uuid: 'gold-texture' },
    },
  };
}

export function vanillaRigFixture() {
  const common = {
    base_scale: 1,
    configs: { default: {} },
    default_transform: { matrix: [...defaultMatrix] },
  };
  return {
    nodes: {
      parent: { ...common, uuid: 'parent', type: 'struct', name: 'group', storage_name: 'group' },
      item: {
        ...common,
        uuid: 'item',
        parent: 'parent',
        type: 'item_display',
        name: 'diamond',
        storage_name: 'diamond',
        item: 'minecraft:diamond',
        item_display: 'fixed',
      },
      block: {
        ...common,
        uuid: 'block',
        parent: 'parent',
        type: 'block_display',
        name: 'stairs',
        storage_name: 'stairs',
        block: 'minecraft:oak_stairs[facing=east,half=top]',
      },
    },
    variants: { default: { is_default: true, models: {} } },
    texture_slots: {},
    textures: {},
    includes_custom_models: false,
  };
}
