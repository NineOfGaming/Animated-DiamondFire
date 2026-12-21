// @vitest-environment jsdom
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BlueprintExporter } from '../animatedJava/blueprintExport';
import type { RenderedRig, RenderedVariant } from '../animatedJava/exportTypes';
import {
  initializeSettings,
  readSettings,
  selectEnvironment,
} from '../animatedJava/projectSettings';
import {
  apiFixture,
  projectFixture,
  rigFixture,
  slotRigFixture,
  vanillaRigFixture,
} from './fixtures';

function desktopFixture() {
  const project = {
    ...projectFixture(),
    name: 'Test Model',
    save_path: 'C:\\models\\test.ajblueprint',
    animations: [],
    locked: false,
  };
  initializeSettings(project);
  Object.assign(project.animated_java!, {
    blueprint_id: 'test:model',
    target_minecraft_version: '26.3',
    display_item: 'minecraft:white_dye',
    resource_pack: 'C:\\pack',
    resource_pack_export_mode: 'folder',
  });
  const written = new Map<string, string | Uint8Array>();
  const files = {
    statSync: vi.fn(() => ({ isDirectory: (): boolean => true })),
    existsSync: vi.fn(() => true),
    readFileSync: vi.fn(() => '{"pack":{"pack_format":46}}'),
    promises: {
      writeFile: vi.fn(async (file: string, content: string | Uint8Array) => {
        written.set(file, content);
      }),
    },
  };
  const selected = { uuid: 'default', isDefault: true, select: vi.fn(), unselect: vi.fn() };
  class Variant {
    static all = [selected];
    static selected = selected;
    static getDefault() {
      return selected;
    }
  }
  const compile = vi.fn(async () => {});
  const delivery = {
    connect: vi.fn(async (_signal?: AbortSignal) => {}),
    sendGiveCommands: vi.fn(async (_commands: readonly string[], _signal?: AbortSignal) => {}),
  };
  const debug = vi.spyOn(console, 'debug').mockImplementation(() => {});
  const api = {
    ...apiFixture(),
    Variant,
    textureSlots: { savePreviews: () => vi.fn() },
    renderRig: vi.fn((): RenderedRig => rigFixture()),
    resourcepackCompiler: compile,
  };
  const messages = vi.fn();
  const quickMessage = vi.fn();
  const pick = vi.fn((): string | undefined => 'C:\\templates');
  const hide = vi.fn();
  class MockDialog {
    static open: MockDialog | null = null;
    id: string;
    constructor(options: { id: string }) {
      this.id = options.id;
    }
    show() {
      MockDialog.open = this;
      return this;
    }
    hide() {
      hide();
      MockDialog.open = null;
      return this;
    }
    delete() {}
  }
  const quaternion = { clone: () => quaternion, copy() {} };
  vi.stubGlobal('Project', project);
  vi.stubGlobal('Dialog', MockDialog);
  vi.stubGlobal('Texture', { all: [] });
  vi.stubGlobal('Cube', { all: [] });
  vi.stubGlobal('Preview', { all: [] });
  vi.stubGlobal('Canvas', { scene: { quaternion, updateMatrixWorld() {} } });
  vi.stubGlobal('Animator', { selected: undefined, showDefaultPose() {} });
  vi.stubGlobal('Timeline', { time: 2, playing: false, pause() {}, setTime() {} });
  vi.stubGlobal('Blockbench', {
    pickDirectory: pick,
    showMessageBox: messages,
    showQuickMessage: quickMessage,
  });
  vi.stubGlobal('requestAnimationFrame', (callback: (time: number) => void) => {
    queueMicrotask(() => callback(0));
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  vi.stubGlobal(
    'compareVersions',
    (left: string, right: string) => left.localeCompare(right, undefined, { numeric: true }) > 0,
  );
  vi.stubGlobal('requireNativeModule', (name: string) => {
    if (name === 'fs') return files;
    if (name === 'path') return path.win32;
    if (name === 'zlib') return { gzipSync, gunzipSync };
    throw new Error(`Unexpected native module: ${name}`);
  });
  return {
    project,
    api,
    compile,
    written,
    messages,
    quickMessage,
    pick,
    hide,
    files,
    delivery,
    debug,
  };
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('desktop exporter adapter (mocked Blockbench, real gzip)', () => {
  it.each(['1.21.4', '26.2', '26.2.9'])(
    'rejects a DiamondFire target of %s before rendering, connecting or writing',
    async (version) => {
      const { project, api, compile, delivery, messages, written } = desktopFixture();
      vi.spyOn(console, 'error').mockImplementation(() => {});
      project.animated_java!.target_minecraft_version = version;
      expect(await new BlueprintExporter(api, delivery).export()).toBe(false);
      expect(messages).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'DiamondFire export requires Minecraft 26.3 or later.',
        }),
      );
      expect(api.renderRig).not.toHaveBeenCalled();
      expect(delivery.connect).not.toHaveBeenCalled();
      expect(compile).not.toHaveBeenCalled();
      expect(written.size).toBe(0);
    },
  );

  it("permits a newer target than DiamondFire's minimum", async () => {
    const { project, api, compile, delivery } = desktopFixture();
    project.animated_java!.target_minecraft_version = '26.4';
    expect(await new BlueprintExporter(api, delivery).export()).toBe(true);
    expect(compile).toHaveBeenCalledWith('26.4', expect.any(Object));
  });

  it('uses the current project name for exports and ignores a preserved legacy override', async () => {
    const { project, api, delivery } = desktopFixture();
    const settings = readSettings(project)!;
    settings.template_name = 'Old Override';
    const exporter = new BlueprintExporter(api, delivery);
    for (const [index, name] of ['Test Model', 'Renamed Model'].entries()) {
      project.name = name;
      expect(await exporter.export(index === 1)).toBe(true);
      const command = delivery.sendGiveCommands.mock.calls[index]![0][0]!;
      const item = JSON.parse(command.slice(5));
      const payload = JSON.parse(
        item.components['minecraft:custom_data'].PublicBukkitValues['hypercube:codetemplatedata'],
      );
      const template = JSON.parse(gunzipSync(Buffer.from(payload.code, 'base64')).toString());
      expect(payload.name).toBe(name);
      expect(payload.version).toBe(2);
      expect(item.components['minecraft:custom_name'][0].text).toBe(`Init Rig ${name}`);
      expect(template.blocks[0].data).toBe(`rig.init.${name}`);
      expect(JSON.stringify(template)).not.toContain('Old Override');
    }
    expect(settings.template_name).toBe('Old Override');
  });

  it('exports poses and variants with unsupported functions/effects present and never forces view range', async () => {
    const { api, project, delivery, compile } = desktopFixture();
    const rig: RenderedRig = rigFixture();
    rig.nodes.bone!.on_summon_function = 'IGNORED_SUMMON';
    rig.nodes.bone!.configs = {
      default: { on_apply_function: 'IGNORED_NODE_APPLY' },
      variants: { blue: { on_apply_function: 'IGNORED_NODE_VARIANT', invisible: true } },
    };
    rig.variants.blue = { models: {}, name: 'blue', on_apply_function: 'IGNORED_VARIANT_APPLY' };
    const blue = {
      uuid: 'blue',
      isDefault: false,
      name: 'blue',
      slotTextures: new Map(),
      onApplyFunction: 'IGNORED_SOURCE_APPLY',
      select() {},
      unselect() {},
    };
    Reflect.set(api.Variant, 'all', [api.Variant.getDefault(), blue]);
    const animation = {
      name: 'wave',
      length: 0,
      start_delay: '2',
      anim_time_update: 'IGNORED_TIME',
      animators: {
        effects: { keyframes: [{ channel: 'function', function: 'IGNORED_SOURCE_EVENT' }] },
      },
    };
    Reflect.set(project, 'animations', [animation]);
    api.renderRig.mockReturnValue(rig);
    api.renderProjectAnimations = vi.fn(async () => [
      {
        name: 'wave',
        duration: 1,
        frames: [
          {
            time: 0,
            function: 'IGNORED_FRAME_EVENT',
            node_transforms: {
              bone: {
                matrix: rig.nodes.bone!.default_transform.matrix,
                function: 'IGNORED_NODE_EVENT',
              },
            },
          },
        ],
      },
    ]);
    const before = JSON.stringify({ rig, animation });
    expect(await new BlueprintExporter(api, delivery).export()).toBe(true);
    expect(compile).toHaveBeenCalledOnce();
    const item = JSON.parse(delivery.sendGiveCommands.mock.calls[0]![0][0]!.slice(5));
    const payload = JSON.parse(
      item.components['minecraft:custom_data'].PublicBukkitValues['hypercube:codetemplatedata'],
    );
    const code = gunzipSync(Buffer.from(payload.code, 'base64')).toString();
    expect(code).toContain('wave');
    expect(code).toContain('blue');
    expect(code).not.toContain('IGNORED_');
    expect(code).not.toContain('view_range');
    expect(JSON.stringify({ rig, animation })).toBe(before);
  });

  it('exports mixed native/DF projects in order and restores the selected tab', async () => {
    const { api, project, delivery } = desktopFixture();
    api.renderRig.mockReturnValue(vanillaRigFixture());
    const native = projectFixture();
    initializeSettings(native);
    selectEnvironment(native, 'plugin');
    Reflect.set(native, 'select', () => vi.stubGlobal('Project', native));
    Reflect.set(project, 'select', () => vi.stubGlobal('Project', project));
    vi.stubGlobal('ModelProject', { all: [native, project] });
    const nativeExport = vi.fn(async () => {
      expect(Project).toBe(native);
      return true;
    });
    const exporter = new BlueprintExporter(api, delivery, nativeExport);
    expect(await exporter.exportAll(true)).toBe(true);
    expect(nativeExport).toHaveBeenCalledWith({ debugMode: true });
    expect(delivery.sendGiveCommands).toHaveBeenCalledOnce();
    expect(Project).toBe(project);
  });

  it('excludes another batch across instances and stops after unload while awaiting native work', async () => {
    const { api, project, delivery } = desktopFixture();
    const native = projectFixture();
    initializeSettings(native);
    selectEnvironment(native, 'datapack');
    Reflect.set(native, 'select', () => vi.stubGlobal('Project', native));
    Reflect.set(project, 'select', () => vi.stubGlobal('Project', project));
    vi.stubGlobal('ModelProject', { all: [native, project] });
    let finish: (() => void) | undefined;
    const nativeExport = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          finish = () => resolve(true);
        }),
    );
    const exporter = new BlueprintExporter(api, delivery, nativeExport);
    const running = exporter.exportAll();
    await vi.waitFor(() => expect(nativeExport).toHaveBeenCalledOnce());
    expect(await new BlueprintExporter(api, delivery).exportAll()).toBe(false);
    expect(await new BlueprintExporter(api, delivery).export()).toBe(false);
    exporter.dispose();
    finish!();
    expect(await running).toBe(false);
    expect(delivery.sendGiveCommands).not.toHaveBeenCalled();
    expect(Project).toBe(project);
  });

  it('passes a validated ZIP filename to AJ and rejects directory targets before delivery', async () => {
    const { api, project, files, compile, delivery } = desktopFixture();
    Object.assign(project.animated_java!, {
      resource_pack_export_mode: 'zip',
      resource_pack: 'C:\\pack.zip',
    });
    files.existsSync.mockReturnValue(false);
    expect(await new BlueprintExporter(api, delivery).export()).toBe(true);
    expect(compile).toHaveBeenCalledWith(
      '26.3',
      expect.objectContaining({ resourcePackFolder: 'C:\\pack.zip' }),
    );
    compile.mockClear();
    delivery.connect.mockClear();
    files.existsSync.mockReturnValue(true);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await new BlueprintExporter(api, delivery).export()).toBe(false);
    expect(compile).not.toHaveBeenCalled();
    expect(delivery.connect).not.toHaveBeenCalled();
  });

  it.each(['none', 'folder', 'zip'])(
    'exports vanilla assets without pack access in %s mode and preserves prior pack tracking',
    async (mode) => {
      const { api, project, files, compile, delivery, messages, quickMessage } = desktopFixture();
      Object.assign(project.animated_java!, {
        resource_pack: mode === 'zip' ? './unavailable/old-pack' : '',
        resource_pack_export_mode: mode,
      });
      if (mode === 'none') Reflect.deleteProperty(project.animated_java!, 'resource_pack');
      project.save_path = '';
      project.saved = true;
      Reflect.set(project, 'last_used_blueprint_id', 'old:custom_model');
      api.renderRig.mockReturnValue(vanillaRigFixture());
      expect(await new BlueprintExporter(api, delivery).export()).toBe(true);
      expect(files.statSync).not.toHaveBeenCalled();
      expect(files.readFileSync).not.toHaveBeenCalled();
      expect(compile).not.toHaveBeenCalled();
      expect(delivery.sendGiveCommands.mock.calls[0]![0]).toHaveLength(1);
      expect(messages).not.toHaveBeenCalled();
      expect(quickMessage).toHaveBeenLastCalledWith('Project exported.', 2000);
      expect(project.saved).toBe(true);
      expect(Reflect.get(project, 'last_used_blueprint_id')).toBe('old:custom_model');
      expect(project.locked).toBe(false);
    },
  );

  it.each(['none', 'missing-folder', 'not-directory', 'bad-metadata'])(
    'still rejects custom models with %s before connection/delivery',
    async (kind) => {
      const { api, project, files, compile, delivery, messages } = desktopFixture();
      const vanilla = vanillaRigFixture();
      // A mixed rig still needs generated bone models, regardless of a stale includes_custom_models flag.
      api.renderRig.mockReturnValue({
        ...vanilla,
        nodes: { ...vanilla.nodes, ...rigFixture().nodes },
        variants: rigFixture().variants,
      });
      if (kind === 'none') project.animated_java!.resource_pack_export_mode = 'none';
      if (kind === 'missing-folder') project.animated_java!.resource_pack = '';
      if (kind === 'not-directory') files.statSync.mockReturnValue({ isDirectory: () => false });
      if (kind === 'bad-metadata') files.readFileSync.mockReturnValue('{}');
      vi.spyOn(console, 'error').mockImplementation(() => {});
      expect(await new BlueprintExporter(api, delivery).export()).toBe(false);
      expect(delivery.connect).not.toHaveBeenCalled();
      expect(compile).not.toHaveBeenCalled();
      expect(delivery.sendGiveCommands).not.toHaveBeenCalled();
      expect(messages).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'DiamondFire Export Failed' }),
      );
      expect(project.locked).toBe(false);
    },
  );

  it('accepts native Texture Slots and variant maps without automatically delivering helpers', async () => {
    const { api, compile, messages, quickMessage, delivery } = desktopFixture();
    const rig = slotRigFixture();
    const variants: Record<string, RenderedVariant> = rig.variants;
    const textures = Object.values(rig.textures).map((texture) => ({
      ...texture,
      name: `${texture.uuid}.png`,
    }));
    const slots = Object.entries(rig.texture_slots).map(([uuid, slot]) => ({
      uuid,
      name: `${slot.name}.png`,
      is_texture_slot: true,
      slot_textures: slot.textures.map(
        (texture) => rig.textures[texture.id as keyof typeof rig.textures].uuid,
      ),
    }));
    vi.stubGlobal('Texture', { all: [...textures, ...slots] });
    Reflect.set(api.Variant, 'all', [
      api.Variant.getDefault(),
      ...Object.entries(variants)
        .filter(([uuid]) => uuid !== 'default')
        .map(([uuid, variant]) => ({
          uuid,
          name: variant.name,
          isDefault: false,
          slotTextures: new Map(Object.entries(variant.slot_textures ?? {})),
          select() {},
          unselect() {},
        })),
    ]);
    api.renderRig.mockReturnValue(rig);
    expect(await new BlueprintExporter(api, delivery).export()).toBe(true);
    expect(compile).toHaveBeenCalledOnce();
    const commands = delivery.sendGiveCommands.mock.calls[0]![0];
    expect(commands).toHaveLength(1);
    const item = JSON.parse(commands[0]!.slice(5));
    const payload = JSON.parse(
      item.components['minecraft:custom_data'].PublicBukkitValues['hypercube:codetemplatedata'],
    );
    expect(
      JSON.parse(gunzipSync(Buffer.from(payload.code, 'base64')).toString()).blocks[0].data,
    ).toBe('rig.init.Test Model');
    expect(messages).not.toHaveBeenCalled();
    expect(quickMessage).toHaveBeenLastCalledWith('Project exported.', 2000);
  });

  it('rejects missing source slot textures before rendering or connecting without pruning them', async () => {
    const { api, compile, delivery } = desktopFixture();
    const slot = { uuid: 'shirt', name: 'shirt', is_texture_slot: true, slot_textures: ['gone'] };
    vi.stubGlobal('Texture', { all: [slot] });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await new BlueprintExporter(api, delivery).export()).toBe(false);
    expect(slot.slot_textures).toEqual(['gone']);
    expect(api.renderRig).not.toHaveBeenCalled();
    expect(delivery.connect).not.toHaveBeenCalled();
    expect(compile).not.toHaveBeenCalled();
  });

  it('calls AJ stages, sends a template directly, ignores legacy output paths and restores the project', async () => {
    const { project, api, written, messages, quickMessage, delivery, pick, debug } =
      desktopFixture();
    const settings = readSettings(project)!;
    settings.template_folder = 'C:\\legacy';
    const exporter = new BlueprintExporter(api, delivery);
    expect(await exporter.export(true)).toBe(true);
    expect(readSettings(project)?.template_folder).toBe('C:\\legacy');
    expect(pick).not.toHaveBeenCalled();
    expect(api.renderRig).toHaveBeenCalledWith(
      'assets\\test\\models\\blueprint\\model',
      'assets\\test\\textures\\blueprint\\model',
    );
    const command = delivery.sendGiveCommands.mock.calls[0]![0][0]!;
    const item = JSON.parse(command.slice(5));
    const payload = JSON.parse(
      item.components['minecraft:custom_data'].PublicBukkitValues['hypercube:codetemplatedata'],
    );
    expect(
      JSON.parse(gunzipSync(Buffer.from(payload.code, 'base64')).toString()).blocks[0].data,
    ).toBe('rig.init.Test Model');
    expect(written.size).toBe(0);
    expect(debug).toHaveBeenCalledWith(
      '[Animated DiamondFire] Export debug',
      expect.objectContaining({ template: expect.any(Object) }),
    );
    expect(messages).not.toHaveBeenCalled();
    expect(quickMessage).toHaveBeenLastCalledWith('Project exported.', 2000);
    expect(project.locked).toBe(false);
    expect(Reflect.get(project, 'last_used_blueprint_id')).toBe('test:model');
  });

  it('rejects invalid animation sources before rendering, connecting or writing', async () => {
    const { api, project, written, delivery } = desktopFixture();
    const exporter = new BlueprintExporter(api, delivery);
    Reflect.set(project, 'animations', [{}]);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await exporter.export()).toBe(false);
    expect(api.renderRig).not.toHaveBeenCalled();
    expect(written.size).toBe(0);
    expect(delivery.connect).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it('renders transform animations and includes them in ordinary/debug export before compiling the resource pack', async () => {
    const { project, api, compile, delivery, debug } = desktopFixture();
    const animation = { name: 'wave', length: 0.1, animators: {} };
    Reflect.set(project, 'animations', [animation]);
    const frames = Array.from({ length: 3 }, (_, tick) => ({
      time: tick / 20,
      node_transforms: { bone: { matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, tick, 0, 0, 1] } },
    }));
    api.renderProjectAnimations = vi.fn(async () => [{ name: 'wave', duration: 3, frames }]);
    expect(await new BlueprintExporter(api, delivery).export(true)).toBe(true);
    expect(api.renderProjectAnimations).toHaveBeenCalledWith(
      project,
      expect.objectContaining({ nodes: expect.any(Object) }),
    );
    expect(compile).toHaveBeenCalledOnce();
    const details = debug.mock.calls[0]![1];
    expect(details.animationNames).toEqual([{ source: 'wave', exported: 'wave' }]);
    const clip = details.template.blocks.find(
      (block: { args?: { items: Array<{ item: { data: { name?: string } } }> } }) =>
        block.args?.items[0]?.item.data.name === 'wave',
    );
    expect(clip.args.items[1].item.data.name).toBe('3');
  });

  it('defers final editor restoration until an in-flight animation sampler settles after unload', async () => {
    const { api, project, written, quickMessage, hide, compile, delivery } = desktopFixture();
    Reflect.set(project, 'animations', [{ name: 'wave', length: 0, animators: {} }]);
    let finish: (() => void) | undefined;
    api.renderProjectAnimations = vi.fn(
      () =>
        new Promise((resolve) => {
          finish = () =>
            resolve([{ name: 'wave', duration: 1, frames: [{ time: 0, node_transforms: {} }] }]);
        }),
    );
    const exporter = new BlueprintExporter(api, delivery);
    const task = exporter.export();
    await vi.waitFor(() => expect(api.renderProjectAnimations).toHaveBeenCalledOnce());
    exporter.dispose();
    expect(hide).toHaveBeenCalled();
    expect(project.locked).toBe(true);
    expect(await new BlueprintExporter(api, delivery).export()).toBe(false);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    finish!();
    expect(await task).toBe(false);
    log.mockRestore();
    expect(project.locked).toBe(false);
    expect(compile).not.toHaveBeenCalled();
    expect(written.size).toBe(0);
    expect(quickMessage).not.toHaveBeenCalledWith('Project exported.', 2000);
  });

  function permutationFixture(errors: string[] = []) {
    const fixture = desktopFixture();
    const set = { uuid: 'palette-set', palette_set: { permutations: [] } };
    const generated = { uuid: 'generated', palette_generated: { set: set.uuid } };
    const rig = { ...rigFixture(), textures: { generated, base: { uuid: 'base' } } };
    fixture.api.renderRig.mockReturnValue(rig);
    const palettes = {
      regenerateAllSets: vi.fn(async () => {}),
      getGeneratedSource: vi.fn((texture: unknown) =>
        texture === generated ? { set } : undefined,
      ),
      findPaletteExportErrors: vi.fn(async (_sets: unknown[]) => errors),
    };
    Reflect.set(fixture.api, 'palettes', palettes);
    return { ...fixture, palettes, set, rig };
  }

  it('runs AJ 1.12 Permutation Set preparation and validation before compiling its resource pack', async () => {
    const { api, palettes, set, rig, compile, delivery } = permutationFixture();
    const before = structuredClone(rig);
    expect(await new BlueprintExporter(api, delivery).export()).toBe(true);
    expect(palettes.regenerateAllSets).toHaveBeenCalledOnce();
    expect(palettes.findPaletteExportErrors).toHaveBeenCalledExactlyOnceWith([set]);
    expect(palettes.regenerateAllSets.mock.invocationCallOrder[0]).toBeLessThan(
      api.renderRig.mock.invocationCallOrder[0]!,
    );
    expect(api.renderRig.mock.invocationCallOrder[0]).toBeLessThan(
      palettes.findPaletteExportErrors.mock.invocationCallOrder[0]!,
    );
    expect(palettes.findPaletteExportErrors.mock.invocationCallOrder[0]).toBeLessThan(
      compile.mock.invocationCallOrder[0]!,
    );
    expect(compile).toHaveBeenCalledWith(
      '26.3',
      expect.objectContaining({ rig: expect.objectContaining({ textures: rig.textures }) }),
    );
    expect(rig).toEqual(before);
  });

  it("reports AJ's Permutation Set errors before writing a pack or sending templates", async () => {
    const { api, palettes, project, compile, delivery, messages } = permutationFixture([
      'Native palette error',
    ]);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await new BlueprintExporter(api, delivery).export()).toBe(false);
    expect(messages).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('Native palette error') }),
    );
    expect(palettes.findPaletteExportErrors).toHaveBeenCalledOnce();
    expect(compile).not.toHaveBeenCalled();
    expect(delivery.connect).not.toHaveBeenCalled();
    expect(delivery.sendGiveCommands).not.toHaveBeenCalled();
    expect(project.locked).toBe(false);
  });

  it.each(['regenerateAllSets', 'findPaletteExportErrors'] as const)(
    "waits for AJ's %s to settle before restoring the scene after unload",
    async (stage) => {
      const { api, palettes, project, compile, delivery, quickMessage } = permutationFixture();
      let finish: (() => void) | undefined;
      if (stage === 'regenerateAllSets')
        palettes.regenerateAllSets.mockImplementation(
          () =>
            new Promise((resolve) => {
              finish = resolve;
            }),
        );
      else
        palettes.findPaletteExportErrors.mockImplementation(
          () =>
            new Promise((resolve) => {
              finish = () => resolve([]);
            }),
        );
      const exporter = new BlueprintExporter(api, delivery);
      const task = exporter.export();
      await vi.waitFor(() => expect(palettes[stage]).toHaveBeenCalledOnce());
      exporter.dispose();
      expect(project.locked).toBe(true);
      expect(await new BlueprintExporter(api, delivery).export()).toBe(false);
      vi.spyOn(console, 'error').mockImplementation(() => {});
      finish!();
      expect(await task).toBe(false);
      expect(project.locked).toBe(false);
      expect(compile).not.toHaveBeenCalled();
      expect(delivery.sendGiveCommands).not.toHaveBeenCalled();
      expect(quickMessage).not.toHaveBeenCalledWith('Project exported.', 2000);
    },
  );

  it('prevents reentry and stops template writes/success messages after unloading during the resource compiler', async () => {
    const { api, compile, project, written, quickMessage, hide, delivery } = desktopFixture();
    let finish: (() => void) | undefined;
    compile.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const exporter = new BlueprintExporter(api, delivery);
    const task = exporter.export();
    await vi.waitFor(() => expect(compile).toHaveBeenCalledOnce());
    expect(await exporter.export()).toBe(false);
    exporter.dispose();
    expect(project.locked).toBe(false);
    expect(hide).toHaveBeenCalled();
    expect(await new BlueprintExporter(api, delivery).export()).toBe(false);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    finish!();
    expect(await task).toBe(false);
    log.mockRestore();
    expect(written.size).toBe(0);
    expect(quickMessage).not.toHaveBeenCalledWith('Project exported.', 2000);
  });
});
