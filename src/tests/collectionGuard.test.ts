import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { COLLECTION_FORMAT_ID, collectionExportIssue } from '../animatedJava/collectionGuard';
import { initializeSettings, selectEnvironment } from '../animatedJava/projectSettings';
import { projectFixture } from './fixtures';

describe('collection preflight', () => {
  const collection = {
    path: 'C:\\models\\animals.bpcollection',
    file: { blueprints: ['cow.ajblueprint'] },
  };
  const filesFor = (environment: string | undefined) => ({
    readFileSync: vi.fn(() =>
      JSON.stringify({
        blueprint_settings: environment
          ? {
              diamondfire: {
                schema_version: 1,
                target_environment: environment,
              },
            }
          : {},
      }),
    ),
  });

  it('reads raw closed-member settings and blocks DF, unknown and unadopted projects', () => {
    for (const target of ['diamondfire', 'future', undefined]) {
      expect(
        collectionExportIssue(collection, undefined, [], filesFor(target), path.win32),
      ).toBeDefined();
    }
    expect(
      collectionExportIssue(collection, undefined, [], filesFor('datapack'), path.win32),
    ).toBeUndefined();
    expect(
      collectionExportIssue(collection, undefined, [], filesFor('plugin'), path.win32),
    ).toBeUndefined();
  });

  it('uses unsaved open-member state and accepts an all-native collection', () => {
    const project = { ...projectFixture(), save_path: 'c:\\MODELS\\cow.ajblueprint' };
    initializeSettings(project);
    const files = filesFor('datapack');
    expect(collectionExportIssue(collection, undefined, [project], files, path.win32)).toContain(
      'DiamondFire',
    );
    selectEnvironment(project, 'datapack');
    expect(
      collectionExportIssue(collection, undefined, [project], files, path.win32),
    ).toBeUndefined();
    expect(files.readFileSync).not.toHaveBeenCalled();
    const tab = {
      ...projectFixture(),
      format: { id: COLLECTION_FORMAT_ID },
      collection: { members: [project.save_path] },
    };
    expect(collectionExportIssue(undefined, tab, [project], files, path.win32)).toBeUndefined();
  });

  it('fails closed on unreadable members and checks linked collections', () => {
    const files = {
      readFileSync: () => {
        throw new Error('Missing file');
      },
    };
    expect(collectionExportIssue(collection, undefined, [], files, path.win32)).toContain(
      'Missing file',
    );
    const project = { ...projectFixture(), save_path: 'C:\\models\\cow.ajblueprint' };
    project.animated_java!.collection = 'animals.bpcollection';
    const linkedFiles = {
      readFileSync: (file: string) =>
        file.endsWith('.bpcollection')
          ? JSON.stringify(collection.file)
          : filesFor('diamondfire').readFileSync(),
    };
    expect(collectionExportIssue(undefined, project, [], linkedFiles, path.win32)).toContain(
      'DiamondFire',
    );
  });
});
