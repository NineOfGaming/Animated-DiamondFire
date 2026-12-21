import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blueprintExportPaths, resolveProjectPath } from '../animatedJava/exportPaths';

describe('resource pack export paths', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('expands AJ-style environment paths without evaluating shell expressions', () => {
    vi.stubEnv('ADF_PATH_TEST', 'C:\\pack');
    expect(resolveProjectPath('%ADF_PATH_TEST%/models', '', path.win32)).toBe('C:\\pack\\models');
    vi.stubEnv('ADF_MISSING_TEST', undefined);
    expect(() => resolveProjectPath('%ADF_MISSING_TEST%/pack', '', path.win32)).toThrow('not set');
  });
  it('uses AJ model locations and resolves relative pack paths from the saved Blueprint', () => {
    const paths = blueprintExportPaths(
      'test:animals/cow',
      'minecraft:white_dye',
      'My Cow',
      path.win32,
    );
    expect(paths.modelExportFolder).toBe('assets\\test\\models\\blueprint\\animals\\cow');
    expect(paths.textureExportFolder).toBe('assets\\test\\textures\\blueprint\\animals\\cow');
    expect(paths).not.toHaveProperty('templateFile');
    expect(resolveProjectPath('../pack', 'C:\\models\\cow.ajblueprint', path.win32)).toBe(
      'C:\\pack',
    );
    expect(() => resolveProjectPath('./pack', '', path.win32)).toThrow('Save');
    expect(() =>
      blueprintExportPaths('test:../escape', 'minecraft:stone', 'Test', path.posix),
    ).toThrow('Blueprint ID');
    expect(() =>
      blueprintExportPaths('test:cow', 'minecraft:../escape', 'Test', path.posix),
    ).toThrow('display item');
  });
});
