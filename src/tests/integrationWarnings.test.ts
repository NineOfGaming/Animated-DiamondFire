// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BLUEPRINT_CODEC_ID, SUPPORTED_ANIMATED_JAVA_VERSION } from '../animatedJava/constants';
import type { BlueprintCodec } from '../animatedJava/types';
import { localize } from '../lang';
import { DiamondFireAddon } from '../plugin';
import { isRecord } from '../utils';
import { apiFixture, handlerFixture, projectFixture } from './fixtures';

const addons: DiamondFireAddon[] = [];
afterEach(() => {
  for (const addon of addons) addon.unload();
  addons.length = 0;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(window, 'AnimatedJava');
});

const settle = async () => {
  for (let turn = 0; turn < 5; turn++) await Promise.resolve();
};

function fixture(options: { version?: string; loading?: Promise<void>; exposeApi?: boolean } = {}) {
  const project = projectFixture();
  const load = vi.fn(function (this: BlueprintCodec, model: unknown) {
    if (isRecord(model) && isRecord(model.blueprint_settings))
      delete model.blueprint_settings.diamondfire;
    return this.parse(model);
  });
  const codec: BlueprintCodec = {
    load,
    parse(model) {
      project.animated_java =
        isRecord(model) && isRecord(model.blueprint_settings)
          ? { ...model.blueprint_settings }
          : {};
      return 'loaded';
    },
  };
  const registry: Record<string, unknown> = { [BLUEPRINT_CODEC_ID]: codec };
  const api = { ...apiFixture(), BLUEPRINT_CODEC: handlerFixture(codec) };
  const plugin = {
    id: 'animated_java',
    version: options.version ?? SUPPORTED_ANIMATED_JAVA_VERSION,
    disabled: false,
  };
  const plugins = { all: [plugin], loading_promise: options.loading ?? null };
  vi.stubGlobal('Plugins', plugins);
  vi.stubGlobal('Codecs', registry);
  vi.stubGlobal('Language', { data: {} });
  vi.stubGlobal('Project', project);
  vi.stubGlobal('ModelProject', { all: [project] });
  if (options.exposeApi !== false) Reflect.set(window, 'AnimatedJava', api);
  const events = new Map<string, Set<(event: unknown) => void>>();
  const dialogs: Array<{ hide: ReturnType<typeof vi.fn> }> = [];
  const messages = vi.fn(
    (
      _options: { title: string; message: string; buttons: string[] },
      _callback?: (button: number) => void,
    ) => {
      const dialog = { hide: vi.fn() };
      dialogs.push(dialog);
      return dialog;
    },
  );
  vi.stubGlobal('Blockbench', {
    on(name: string, callback: (event: unknown) => void) {
      if (!events.has(name)) events.set(name, new Set());
      events.get(name)!.add(callback);
    },
    removeListener(name: string, callback: (event: unknown) => void) {
      events.get(name)?.delete(callback);
    },
    showMessageBox: messages,
  });
  class MockDialog {
    show() {
      return this;
    }
    hide() {
      return this;
    }
  }
  vi.stubGlobal('Dialog', MockDialog);
  const actions = new Map<string, { click?: () => void }>();
  vi.stubGlobal(
    'Action',
    class {
      constructor(id: string, options: { click?: () => void }) {
        actions.set(id, options);
      }
      delete() {}
    },
  );
  const menu = {
    structure: [] as Array<{ id?: string }>,
    addAction(item: { id?: string }) {
      this.structure.push(item);
    },
    removeAction(id: string) {
      this.structure = this.structure.filter((item) => item.id !== id);
    },
    hide() {},
  };
  vi.stubGlobal('MenuBar', { addAction() {}, menus: { 'animated_java:menubar/main': menu } });
  const barItems = Object.fromEntries(
    [
      'export',
      'export-debug',
      'export-all',
      'export-all-debug',
      'export-collection',
      'export-collection-debug',
    ].map((name) => [`animated_java:action/${name}`, { click: vi.fn() }]),
  );
  vi.stubGlobal('BarItems', barItems);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const addon = new DiamondFireAddon();
  addons.push(addon);
  const emit = (name = 'select_project', event: unknown = {}) => {
    for (const callback of events.get(name) ?? []) callback(event);
  };
  const warnings = () =>
    messages.mock.calls.filter(
      ([message]) => message.title === localize('integration.failure.title'),
    );
  return {
    addon,
    api,
    plugin,
    plugins,
    codec,
    load,
    registry,
    project,
    messages,
    dialogs,
    warnings,
    actions,
    barItems,
    emit,
  };
}

describe('visible integration failures and blueprint protection', () => {
  it('warns automatically about an incompatible version, including the data-loss risk', async () => {
    const f = fixture({ version: '1.11.0' });
    f.addon.load();
    await settle();
    expect(f.warnings()).toHaveLength(1);
    const warning = f.warnings()[0]![0];
    expect(warning.message).toContain(
      `Requires Animated Java ${SUPPORTED_ANIMATED_JAVA_VERSION}; found 1.11.0.`,
    );
    expect(warning.message).toContain('Do not open or save');
    expect(warning.message).toContain('saved MiniMessage sources');
    expect(warning.message).toContain('close it without saving');
    expect(warning.buttons).toContain(localize('diagnostics.action'));
    for (let i = 0; i < 3; i++) f.emit();
    f.emit('loaded_plugin', { plugin: { id: 'another_plugin' } });
    await settle();
    expect(f.warnings()).toHaveLength(1);
    f.warnings()[0]![1]!(1);
    expect(f.messages.mock.lastCall![0].title).toBe(localize('diagnostics.title'));
  });

  it('waits for plugin startup to finish before reporting a failure', async () => {
    let finish!: () => void;
    const loading = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const f = fixture({ version: '1.11.0', loading });
    f.addon.load();
    await settle();
    expect(f.warnings()).toHaveLength(0);
    finish();
    await settle();
    expect(f.warnings()).toHaveLength(1);
  });

  it('does not warn when delayed supported APIs become ready during startup', async () => {
    let finish!: () => void;
    const loading = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const f = fixture({ loading, exposeApi: false });
    f.addon.load();
    await settle();
    Reflect.set(window, 'AnimatedJava', f.api);
    finish();
    await settle();
    expect(f.warnings()).toHaveLength(0);
    const model = {
      blueprint_settings: {
        diamondfire: { schema_version: 1, target_environment: 'diamondfire', custom: true },
      },
    };
    expect(f.codec.load(model)).toBe('loaded');
    expect(f.project.animated_java!.diamondfire).toEqual(model.blueprint_settings.diamondfire);
    expect(f.load).toHaveBeenCalledOnce();
  });

  it('cancels opening a DiamondFire file before migration, but permits native files', async () => {
    const f = fixture({ version: '1.11.0' });
    f.addon.load();
    await settle();
    const model = {
      blueprint_settings: {
        diamondfire: { schema_version: 1, text_displays: { text: { mini_message: '<red>Hello' } } },
      },
    };
    const original = structuredClone(model);
    expect(f.codec.load(model)).toBeUndefined();
    expect(f.load).not.toHaveBeenCalled();
    expect(model).toEqual(original);
    expect(f.messages.mock.lastCall![0].message).toContain('Opening this blueprint was cancelled');
    expect(f.codec.load({ blueprint_settings: { enable_plugin_mode: false } })).toBe('loaded');
    expect(f.load).toHaveBeenCalledOnce();
  });

  it('warns and keeps the open guard after a supported integration rolls back', async () => {
    const f = fixture();
    const item = f.barItems['animated_java:action/export']!;
    Object.defineProperty(item, 'click', { writable: false });
    f.addon.load();
    await settle();
    expect(f.warnings()).toHaveLength(1);
    expect(f.warnings()[0]![0].message).toContain('integration was rolled back');
    const model = { blueprint_settings: { diamondfire: { untouched: true } } };
    f.codec.load(model);
    expect(f.load).not.toHaveBeenCalled();
    expect(model.blueprint_settings.diamondfire).toEqual({ untouched: true });
    Object.defineProperty(item, 'click', { writable: true });
    f.emit();
    await settle();
    expect(f.codec.load(model)).toBe('loaded');
    expect(f.load).toHaveBeenCalledOnce();
  });

  it('warns again after recovery followed by a new compatibility failure', async () => {
    const f = fixture({ version: '1.11.0' });
    f.addon.load();
    await settle();
    const firstDialog = f.dialogs.at(-1)!;
    f.plugin.version = SUPPORTED_ANIMATED_JAVA_VERSION;
    f.emit('loaded_plugin', { plugin: f.plugin });
    await settle();
    expect(f.warnings()).toHaveLength(1);
    expect(firstDialog.hide).toHaveBeenCalledOnce();
    f.plugin.version = '1.11.0';
    f.emit();
    await settle();
    expect(f.warnings()).toHaveLength(2);
    const secondDialog = f.dialogs.at(-1)!;
    const oldCallback = f.warnings().at(-1)![1]!;
    f.addon.unload();
    expect(secondDialog.hide).toHaveBeenCalledOnce();
    f.addon.load();
    await settle();
    const before = f.messages.mock.calls.length;
    oldCallback(1);
    expect(f.messages).toHaveBeenCalledTimes(before);
  });

  it('reattaches the guard when another plugin change replaces the public codec', async () => {
    const f = fixture({ version: '1.11.0' });
    f.addon.load();
    await settle();
    const load = vi.fn(),
      next = { load };
    f.registry[BLUEPRINT_CODEC_ID] = next;
    f.emit('loaded_plugin', { plugin: { id: 'another_plugin' } });
    await settle();
    expect(f.codec.load).toBe(f.load);
    next.load({ blueprint_settings: { diamondfire: {} } });
    expect(load).not.toHaveBeenCalled();
    expect(f.messages.mock.lastCall![0].message).toContain('Opening this blueprint was cancelled');
  });

  it('does not treat a replacement codec as protected by stale integration hooks', async () => {
    const f = fixture();
    f.addon.load();
    await settle();
    const load = vi.fn(),
      next = { load };
    f.registry[BLUEPRINT_CODEC_ID] = next;
    f.emit('loaded_plugin', { plugin: { id: 'another_plugin' } });
    await settle();
    expect(f.warnings()).toHaveLength(1);
    next.load({ blueprint_settings: { diamondfire: {} } });
    expect(load).not.toHaveBeenCalled();
    expect(f.messages.mock.lastCall![0].message).toContain('Opening this blueprint was cancelled');
  });

  it('cancels warnings and restores the codec when unloaded before startup settles', async () => {
    let finish!: () => void;
    const loading = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const f = fixture({ version: '1.11.0', loading });
    f.addon.load();
    f.addon.unload();
    finish();
    await settle();
    expect(f.warnings()).toHaveLength(0);
    expect(f.codec.load).toBe(f.load);
  });

  it('ignores a previous load cycle settling while the new cycle is still loading', async () => {
    let first!: () => void, second!: () => void;
    const loading = new Promise<void>((resolve) => {
      first = resolve;
    });
    const f = fixture({ version: '1.11.0', loading });
    f.addon.load();
    f.addon.unload();
    f.plugins.loading_promise = new Promise<void>((resolve) => {
      second = resolve;
    });
    f.addon.load();
    first();
    await settle();
    expect(f.warnings()).toHaveLength(0);
    second();
    await settle();
    expect(f.warnings()).toHaveLength(1);
  });

  it('still reports failures when the global plugin-loading promise rejects', async () => {
    let fail!: (reason: Error) => void;
    const loading = new Promise<void>((_resolve, reject) => {
      fail = reject;
    });
    const f = fixture({ version: '1.11.0', loading });
    f.addon.load();
    fail(new Error('another plugin failed to load'));
    await settle();
    expect(f.warnings()).toHaveLength(1);
  });
});
