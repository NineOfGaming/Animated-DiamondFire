import { describe, expect, it } from 'vitest';
import {
  initializeSettings,
  readSettings,
  selectEnvironment,
} from '../animatedJava/projectSettings';
import type { BlueprintCodec } from '../animatedJava/types';
import { PatchManager } from '../patches/patchManager';
import { patchProjectPersistence } from '../patches/projectPersistence';
import { isRecord } from '../utils';
import { apiFixture, handlerFixture, projectFixture } from './fixtures';

describe('codec migration boundary (source-shaped fixture, not full Blockbench codec)', () => {
  function setup() {
    const project = projectFixture();
    const codec: BlueprintCodec = {
      load(model) {
        if (isRecord(model) && isRecord(model.blueprint_settings)) {
          delete model.blueprint_settings.diamondfire; // Actual AJ DFU's unknown-key pruning.
        }
        return this.parse(model);
      },
      parse(model) {
        project.animated_java =
          isRecord(model) && isRecord(model.blueprint_settings)
            ? { enable_plugin_mode: false, ...model.blueprint_settings }
            : { enable_plugin_mode: false };
        return 'parsed';
      },
    };
    const patches = new PatchManager();
    const api = { ...apiFixture(), BLUEPRINT_CODEC: handlerFixture(codec) };
    expect(patchProjectPersistence(patches, api, () => project)).toBe(true);
    return { project, codec, patches };
  }

  it.each(['diamondfire', 'plugin', 'datapack'] as const)(
    'restores %s selection through migration and JSON save/load',
    (target) => {
      const { project, codec, patches } = setup();
      initializeSettings(project);
      selectEnvironment(project, target);
      const model: { blueprint_settings: Record<string, unknown> } = JSON.parse(
        JSON.stringify({ blueprint_settings: project.animated_java }),
      );
      expect(codec.load(model, 'file')).toBe('parsed');
      expect(readSettings(project)?.target_environment).toBe(target);
      expect(model.blueprint_settings.diamondfire).toEqual(readSettings(project));
      const serialized = JSON.stringify({ blueprint_settings: project.animated_java });
      codec.parse(JSON.parse(serialized));
      expect(readSettings(project)?.target_environment).toBe(target);
      patches.dispose();
      codec.load(model);
      expect(readSettings(project)).toBeUndefined();
    },
  );

  it('does not leak captured settings across loads', () => {
    const { codec, project } = setup();
    codec.load({ blueprint_settings: { diamondfire: { schema_version: 2, custom: true } } });
    expect(project.animated_java!.diamondfire).toEqual({ schema_version: 2, custom: true });
    codec.load({ blueprint_settings: {} });
    expect(readSettings(project)?.target_environment).toBe('diamondfire');
  });

  it('restores the caller model and clears pending state when the upstream loader throws', () => {
    const project = projectFixture();
    const error = new Error('upstream migration failed');
    let fail = true;
    const codec: BlueprintCodec = {
      load(model) {
        if (isRecord(model) && isRecord(model.blueprint_settings))
          delete model.blueprint_settings.diamondfire;
        if (fail) throw error;
        return this.parse(model);
      },
      parse() {
        project.animated_java = { enable_plugin_mode: false };
      },
    };
    const patches = new PatchManager();
    patchProjectPersistence(
      patches,
      { ...apiFixture(), BLUEPRINT_CODEC: handlerFixture(codec) },
      () => project,
    );
    const model = { blueprint_settings: { diamondfire: { schema_version: 2, saved: true } } };
    expect(() => codec.load(model)).toThrow(error);
    expect(model.blueprint_settings.diamondfire).toEqual({ schema_version: 2, saved: true });
    fail = false;
    codec.load({ blueprint_settings: {} });
    expect(readSettings(project)?.target_environment).toBe('diamondfire');
    patches.dispose();
  });
});
