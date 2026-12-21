import { describe, expect, it, vi } from 'vitest';
import { installBlueprintOpenGuard } from '../patches/blueprintOpenGuard';
import { patchProjectPersistence } from '../patches/projectPersistence';
import { PatchManager } from '../patches/patchManager';
import { apiFixture, handlerFixture, projectFixture } from './fixtures';
import { isRecord } from '../utils';

describe('guard before blueprint migration', () => {
  it.each([
    {
      schema_version: 1,
      target_environment: 'diamondfire',
      text_displays: {
        text: { mini_message: '<red>Hello', native_text: '{text:Hello,color:red}' },
      },
    },
    { schema_version: 99, extension: true },
    { schema_version: 1, target_environment: 'datapack' },
    null,
  ])('blocks saved addon data before calling a destructive loader: %j', (diamondfire) => {
    const codec = {
      load: vi.fn((model: { blueprint_settings: Record<string, unknown> }) => {
        delete model.blueprint_settings.diamondfire;
      }),
    };
    const model = { blueprint_settings: { diamondfire } },
      before = structuredClone(model);
    const patches = new PatchManager(),
      blocked = vi.fn();
    expect(installBlueprintOpenGuard(patches, codec, () => false, blocked)).toBe(true);
    expect(codec.load(model)).toBeUndefined();
    expect(blocked).toHaveBeenCalledOnce();
    expect(model).toEqual(before);
    patches.dispose();
  });

  it('also recognizes legacy fork MiniMessage data', () => {
    const load = vi.fn(),
      codec = { load },
      blocked = vi.fn(),
      patches = new PatchManager();
    installBlueprintOpenGuard(patches, codec, () => false, blocked);
    codec.load({
      elements: [
        { type: 'animated_java:text_display', textFormat: 'minimessage', text: '<red>Hello' },
      ],
    });
    expect(load).not.toHaveBeenCalled();
    expect(blocked).toHaveBeenCalledOnce();
    patches.dispose();
  });

  it('preserves receiver, arguments, result identity and errors for native files', () => {
    const result = Promise.resolve('loaded'),
      error = new Error('native loader failure');
    const load = vi.fn(function (this: unknown, model: unknown, file: string) {
      expect(this).toBe(codec);
      expect(file).toBe('blueprint.ajblueprint');
      if (model === 'broken') throw error;
      return result;
    });
    const codec = { load },
      patches = new PatchManager(),
      blocked = vi.fn();
    installBlueprintOpenGuard(patches, codec, () => false, blocked);
    expect(
      codec.load({ blueprint_settings: { enable_plugin_mode: false } }, 'blueprint.ajblueprint'),
    ).toBe(result);
    expect(() => codec.load('broken', 'blueprint.ajblueprint')).toThrow(error);
    expect(blocked).not.toHaveBeenCalled();
    patches.dispose();
    expect(codec.load).toBe(load);
  });

  it('allows loading only once the settings-preservation integration is ready', () => {
    const project = projectFixture();
    const codec = {
      load(model: unknown) {
        if (isRecord(model) && isRecord(model.blueprint_settings))
          delete model.blueprint_settings.diamondfire;
        return this.parse(model);
      },
      parse(model: unknown) {
        project.animated_java =
          isRecord(model) && isRecord(model.blueprint_settings)
            ? { ...model.blueprint_settings }
            : {};
        return 'loaded';
      },
    };
    const guard = new PatchManager(),
      persistence = new PatchManager(),
      blocked = vi.fn();
    let ready = false;
    installBlueprintOpenGuard(guard, codec, () => ready, blocked);
    const model = {
      blueprint_settings: {
        diamondfire: {
          schema_version: 1,
          target_environment: 'diamondfire',
          text_displays: { text: { mini_message: '<red>Hello' } },
        },
      },
    };
    const original = structuredClone(model);
    codec.load(model);
    expect(model).toEqual(original);
    expect(blocked).toHaveBeenCalledOnce();
    expect(
      patchProjectPersistence(
        persistence,
        { ...apiFixture(), BLUEPRINT_CODEC: handlerFixture(codec) },
        () => project,
      ),
    ).toBe(true);
    ready = true;
    expect(codec.load(model)).toBe('loaded');
    expect(project.animated_java!.diamondfire).toEqual(original.blueprint_settings.diamondfire);
    expect(model).toEqual(original);
    persistence.dispose();
    ready = false;
    codec.load(model);
    expect(blocked).toHaveBeenCalledTimes(2);
    expect(model).toEqual(original);
    guard.dispose();
  });

  it('leaves later wrappers intact and becomes a pass-through after disposal', () => {
    const original = vi.fn(),
      codec = { load: original },
      patches = new PatchManager();
    const blocked = vi.fn();
    installBlueprintOpenGuard(patches, codec, () => false, blocked);
    const retained = codec.load;
    const later = vi.fn((model: unknown) => retained(model));
    codec.load = later;
    patches.dispose();
    expect(codec.load).toBe(later);
    codec.load({ blueprint_settings: { diamondfire: {} } });
    expect(original).toHaveBeenCalledOnce();
    expect(blocked).not.toHaveBeenCalled();
  });
});
