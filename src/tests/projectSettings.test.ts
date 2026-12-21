import { describe, expect, it } from 'vitest';
import {
  environment,
  initializeSettings,
  readSettings,
  selectEnvironment,
} from '../animatedJava/projectSettings';
import { projectFixture } from './fixtures';

describe('project settings', () => {
  it('defaults to DiamondFire per project and preserves native export settings', () => {
    const project = projectFixture(true);
    initializeSettings(project);
    expect(environment(project)).toBe('diamondfire');
    expect(project.pluginMode?.get()).toBe(false);
    expect(project.animated_java).toMatchObject({
      target_minecraft_version: '26.3',
      enable_plugin_mode: false,
      resource_pack: 'pack',
      data_pack: 'data',
      json_file: 'model.json',
    });
    expect(project.saved).toBe(false);
    selectEnvironment(project, 'plugin');
    expect(environment(project)).toBe('plugin');
    expect(project.pluginMode?.get()).toBe(true);
    selectEnvironment(project, 'datapack');
    expect(environment(project)).toBe('datapack');
    const other = projectFixture();
    initializeSettings(other);
    expect(readSettings(other)).toEqual({ schema_version: 1, target_environment: 'diamondfire' });
    expect(readSettings(project)).toEqual({ schema_version: 1, target_environment: 'datapack' });
    project.saved = true;
    initializeSettings(project);
    selectEnvironment(project, 'datapack');
    expect(project.saved).toBe(true);
  });

  it('accepts legacy override fields as preserved extension data without requiring them', () => {
    const project = projectFixture(true);
    const legacy = {
      schema_version: 1,
      target_environment: 'plugin',
      template_name: 'Old Override',
      extension: { enabled: true },
    };
    project.animated_java!.diamondfire = legacy;
    initializeSettings(project);
    expect(readSettings(project)).toBe(legacy);
    expect(environment(project)).toBe('plugin');
    expect(project.saved).toBe(true);
    selectEnvironment(project, 'diamondfire');
    expect(legacy.template_name).toBe('Old Override');
    expect(legacy.extension).toEqual({ enabled: true });
  });

  it('preserves unrecognized schemas and unknown future fields', () => {
    const project = projectFixture();
    project.animated_java!.diamondfire = { schema_version: 2, custom: true };
    initializeSettings(project);
    expect(project.animated_java!.diamondfire).toEqual({ schema_version: 2, custom: true });
    expect(() => selectEnvironment(project, 'diamondfire')).toThrow('Unsupported');
    expect(project.saved).toBe(true);
  });

  it('leaves the native boolean authoritative outside DiamondFire', () => {
    const project = projectFixture();
    initializeSettings(project);
    selectEnvironment(project, 'datapack');
    project.animated_java!.enable_plugin_mode = true;
    expect(environment(project)).toBe('plugin');
  });

  it.each([
    ['1.21.4', '26.3'],
    ['26.2', '26.3'],
    ['26.2.9', '26.3'],
    ['26.3', '26.3'],
    ['26.3.1', '26.3.1'],
    ['26.4', '26.4'],
  ])('loads a DiamondFire project targeting %s as %s', (source, expected) => {
    const project = projectFixture();
    project.animated_java!.diamondfire = { schema_version: 1, target_environment: 'diamondfire' };
    project.animated_java!.target_minecraft_version = source;
    initializeSettings(project);
    expect(project.animated_java!.target_minecraft_version).toBe(expected);
    expect(project.saved).toBe(source === expected);
  });

  it.each(['datapack', 'plugin'] as const)(
    'preserves older %s targets and raises them when switching to DiamondFire',
    (target) => {
      const project = projectFixture(target === 'plugin');
      project.animated_java!.diamondfire = { schema_version: 1, target_environment: target };
      project.animated_java!.target_minecraft_version = '26.2';
      initializeSettings(project);
      expect(project.animated_java!.target_minecraft_version).toBe('26.2');
      expect(project.saved).toBe(true);
      selectEnvironment(project, 'diamondfire');
      expect(project.animated_java!.target_minecraft_version).toBe('26.3');
    },
  );
});
