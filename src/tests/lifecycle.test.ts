// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BlueprintCodec, BlueprintFormat } from '../animatedJava/types';
import { SUPPORTED_ANIMATED_JAVA_VERSION } from '../animatedJava/constants';
import { DiamondFireAddon } from '../plugin';
import { apiFixture, projectFixture } from './fixtures';

function liveHandler<T>() {
  let value: T | undefined;
  const created = new Set<(value: T) => void>();
  const deleted = new Set<(value: T) => void>();
  return {
    get: () => value,
    onCreated(callback: (value: T) => void) {
      created.add(callback);
      return () => created.delete(callback);
    },
    onDeleted(callback: (value: T) => void) {
      deleted.add(callback);
      return () => deleted.delete(callback);
    },
    create(next: T) {
      value = next;
      for (const callback of created) callback(next);
    },
    remove() {
      const previous = value;
      value = undefined;
      if (previous) for (const callback of deleted) callback(previous);
    },
    subscribers: () => created.size + deleted.size,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(window, 'AnimatedJava');
});

describe('addon lifecycle with Blockbench event fixtures', () => {
  it('handles load orders and handler recreation on the supported release', async () => {
    const events = new Map<string, Set<(value: unknown) => void>>();
    const messages = vi.fn();
    vi.stubGlobal('Blockbench', {
      on(name: string, callback: (value: unknown) => void) {
        if (!events.has(name)) events.set(name, new Set());
        events.get(name)!.add(callback);
      },
      removeListener(name: string, callback: (value: unknown) => void) {
        events.get(name)?.delete(callback);
      },
      showMessageBox: messages,
    });
    const plugin = {
      id: 'animated_java',
      version: SUPPORTED_ANIMATED_JAVA_VERSION,
      disabled: false,
    };
    const plugins = { all: [plugin], loading_promise: null };
    vi.stubGlobal('Plugins', plugins);
    vi.stubGlobal('Language', { data: {} });
    const project = projectFixture();
    vi.stubGlobal('Project', project);
    vi.stubGlobal('ModelProject', { all: [project] });
    class MockDialog {
      show() {
        return this;
      }
      hide() {
        return this;
      }
    }
    vi.stubGlobal('Dialog', MockDialog);
    const originalShow = MockDialog.prototype.show;
    const actions: Array<{ id: string; delete: () => void; click: () => void }> = [];
    vi.stubGlobal(
      'Action',
      class {
        delete = vi.fn();
        click: () => void;
        constructor(
          public id: string,
          options: { click?: () => void },
        ) {
          this.click = options.click ?? (() => {});
          actions.push(this);
        }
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
      hide: vi.fn(),
    };
    vi.stubGlobal('MenuBar', {
      addAction: vi.fn(),
      menus: { 'animated_java:menubar/main': menu },
    });
    const actionNames = [
      'export',
      'export-debug',
      'export-all',
      'export-all-debug',
      'export-collection',
      'export-collection-debug',
    ];
    const barItems = Object.fromEntries(
      actionNames.map((name) => [`animated_java:action/${name}`, { click: vi.fn() }]),
    );
    const originalExport = barItems['animated_java:action/export']!.click;
    vi.stubGlobal('BarItems', barItems);
    const addon = new DiamondFireAddon();
    addon.load();
    addon.load();
    expect(actions).toHaveLength(1);
    expect(MockDialog.prototype.show).toBe(originalShow);
    const diagnostic = actions[0]!;
    diagnostic.click();
    expect(messages).toHaveBeenLastCalledWith(
      expect.objectContaining({
        message: expect.stringContaining(`Animated Java version: ${plugin.version}`),
      }),
    );
    expect(messages.mock.lastCall![0].message).toContain('Runtime integration: inactive');
    plugins.all.length = 0;
    diagnostic.click();
    expect(messages.mock.lastCall![0].message).toContain('Animated Java version: unknown');
    plugins.all.push(plugin);
    const format = liveHandler<BlueprintFormat>();
    const codec = liveHandler<BlueprintCodec>();
    const api = { ...apiFixture(), BLUEPRINT_FORMAT: format, BLUEPRINT_CODEC: codec };
    Reflect.set(window, 'AnimatedJava', api);
    for (const callback of events.get('loaded_plugin')!) callback({ plugin });
    await Promise.resolve();
    expect(format.subscribers()).toBe(2);
    const nextFormat = { id: project.format.id, onSetup() {} };
    const firstCodec = { load() {}, parse() {} };
    format.create(nextFormat);
    codec.create(firstCodec);
    await Promise.resolve();
    expect(MockDialog.prototype.show).not.toBe(originalShow);
    expect(project.animated_java!.diamondfire).toBeDefined();
    expect(barItems['animated_java:action/export']!.click).not.toBe(originalExport);
    diagnostic.click();
    expect(messages.mock.lastCall![0].message).toContain(
      `Animated Java version: ${plugin.version}`,
    );
    expect(messages.mock.lastCall![0].message).toContain('Runtime integration: attached');
    const firstHelperAction = actions.find(
      (action) => action.id === 'animated_diamondfire:df-base-templates-all',
    );
    expect(firstHelperAction).toBeDefined();
    codec.remove();
    expect(firstHelperAction!.delete).toHaveBeenCalledOnce();
    expect(MockDialog.prototype.show).toBe(originalShow);
    const secondCodec = { load: vi.fn(), parse: vi.fn() };
    const originalLoad = secondCodec.load;
    codec.create(secondCodec);
    await Promise.resolve();
    expect(secondCodec.load).not.toBe(originalLoad);

    plugin.disabled = true;
    for (const callback of events.get('unloaded_plugin')!) callback({ plugin });
    expect(secondCodec.load).toBe(originalLoad);
    expect(MockDialog.prototype.show).toBe(originalShow);
    expect(format.subscribers() + codec.subscribers()).toBe(0);
    diagnostic.click();
    expect(messages.mock.lastCall![0].message).toContain(
      `Animated Java version: ${plugin.version}`,
    );
    expect(messages.mock.lastCall![0].message).toContain('Runtime integration: inactive');
    // Blockbench dispatches loaded_plugin inside runOnLoad, before clearing disabled.
    for (const callback of events.get('loaded_plugin')!) callback({ plugin });
    plugin.disabled = false;
    await Promise.resolve();
    expect(secondCodec.load).not.toBe(originalLoad);
    expect(MockDialog.prototype.show).not.toBe(originalShow);
    expect(format.subscribers() + codec.subscribers()).toBe(4);

    addon.unload();
    addon.unload();
    expect(MockDialog.prototype.show).toBe(originalShow);
    expect(secondCodec.load).toBe(originalLoad);
    expect(actions[0]!.delete).toHaveBeenCalledTimes(1);
    for (const action of actions.filter(
      (item) => item.id === 'animated_diamondfire:df-base-templates-all',
    )) {
      expect(action.delete).toHaveBeenCalledOnce();
    }
    expect(format.subscribers() + codec.subscribers()).toBe(0);
    expect([...events.values()].every((callbacks) => callbacks.size === 0)).toBe(true);
    addon.load(); // Animated Java is already loaded in this order.
    expect(MockDialog.prototype.show).not.toBe(originalShow);
    codec.remove();
    codec.create(secondCodec); // Queue a refresh, then unload before that microtask executes.
    addon.unload();
    await Promise.resolve();
    expect(MockDialog.prototype.show).toBe(originalShow);
  });
});
