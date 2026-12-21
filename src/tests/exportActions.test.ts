import { describe, expect, it, vi } from 'vitest';
import { initializeSettings, selectEnvironment } from '../animatedJava/projectSettings';
import { patchExportActions, patchExportApi, type ExportRouting } from '../patches/exportActions';
import { PatchManager } from '../patches/patchManager';
import { apiFixture, projectFixture } from './fixtures';

describe('initial export action guards', () => {
  const actionNames = [
    'export',
    'export-debug',
    'export-all',
    'export-all-debug',
    'export-collection',
    'export-collection-debug',
  ];
  it('routes UI and exposed API batch exports to the addon runner when DF projects are present', async () => {
    const project = projectFixture();
    initializeSettings(project);
    const patches = new PatchManager();
    const actions = Object.fromEntries(
      actionNames.map((name) => [`animated_java:action/${name}`, { click: vi.fn() }]),
    );
    const routing: ExportRouting = {
      exportBlueprint: vi.fn(async () => true),
      exportAll: vi.fn(async () => true),
      isCollectionActive: () => false,
      collectionIssue: () => undefined,
    };
    patchExportActions(
      patches,
      actions,
      () => project,
      () => [project],
      vi.fn(),
      routing,
    );
    await actions['animated_java:action/export-all']!.click();
    await actions['animated_java:action/export-all-debug']!.click();
    const api = {
      ...apiFixture(),
      exportProject: vi.fn(),
      exportAll: vi.fn(async (_debug?: boolean) => true),
    };
    patchExportApi(
      patches,
      api,
      () => project,
      () => [project],
      vi.fn(),
      routing,
    );
    await api.exportAll(true);
    expect(routing.exportAll).toHaveBeenNthCalledWith(1, false);
    expect(routing.exportAll).toHaveBeenNthCalledWith(2, true);
    expect(routing.exportAll).toHaveBeenNthCalledWith(3, true);
    patches.dispose();
  });
  it('routes ordinary/debug DF exports through the Blueprint exporter, including direct API calls', async () => {
    const project = projectFixture();
    initializeSettings(project);
    const native = vi.fn(() => Promise.resolve(true));
    const actions = Object.fromEntries(
      actionNames.map((name) => [`animated_java:action/${name}`, { click: native }]),
    );
    const routing: ExportRouting = {
      exportBlueprint: vi.fn(async () => true),
      isCollectionActive: () => false,
      collectionIssue: () => undefined,
    };
    const notify = vi.fn();
    const patches = new PatchManager();
    patchExportActions(
      patches,
      actions,
      () => project,
      () => [project],
      notify,
      routing,
    );
    await actions['animated_java:action/export']!.click();
    await actions['animated_java:action/export-debug']!.click();
    const api = { ...apiFixture(), exportProject: native, exportAll: native };
    patchExportApi(
      patches,
      api,
      () => project,
      () => [project],
      notify,
      routing,
    );
    await api.exportProject();
    expect(routing.exportBlueprint).toHaveBeenNthCalledWith(1, false);
    expect(routing.exportBlueprint).toHaveBeenNthCalledWith(2, true);
    expect(routing.exportBlueprint).toHaveBeenNthCalledWith(3, false);
    await api.exportAll();
    actions['animated_java:action/export-all']!.click();
    expect(notify).toHaveBeenCalledTimes(2);
    expect(native).not.toHaveBeenCalled();
    selectEnvironment(project, 'plugin');
    await api.exportProject();
    expect(native).toHaveBeenCalledOnce();
    patches.dispose();
    expect(api.exportProject).toBe(native);
  });

  it('blocks collection-tab exports and direct collection calls before native staging', async () => {
    const patches = new PatchManager();
    const native = vi.fn(async () => true);
    const actions = Object.fromEntries(
      actionNames.map((name) => [`animated_java:action/${name}`, { click: native }]),
    );
    const notify = vi.fn();
    let issue: string | undefined = 'Closed member targets DiamondFire';
    const unrelated = projectFixture();
    initializeSettings(unrelated);
    const routing: ExportRouting = {
      exportBlueprint: vi.fn(async () => true),
      isCollectionActive: () => true,
      collectionIssue: () => issue,
    };
    patchExportActions(
      patches,
      actions,
      () => undefined,
      () => [unrelated],
      notify,
      routing,
    );
    actions['animated_java:action/export']!.click();
    const api = {
      ...apiFixture(),
      exportProject: native,
      exportCollection: native,
      exportActiveCollectionTab: native,
    };
    patchExportApi(
      patches,
      api,
      () => undefined,
      () => [],
      notify,
      routing,
    );
    expect(await api.exportCollection()).toBe(false);
    expect(await api.exportActiveCollectionTab()).toBe(false);
    expect(native).not.toHaveBeenCalled();
    issue = undefined;
    await api.exportCollection();
    await actions['animated_java:action/export']!.click();
    expect(native).toHaveBeenCalledTimes(2);
    patches.dispose();
  });

  it('blocks DiamondFire UI exports and restores original native calls and return values', () => {
    const project = projectFixture();
    initializeSettings(project);
    const native = vi.fn(function (this: object, ...args: unknown[]) {
      return { receiver: this, args };
    });
    const names = [
      'export',
      'export-debug',
      'export-all',
      'export-all-debug',
      'export-collection',
      'export-collection-debug',
    ];
    const actions = Object.fromEntries(
      names.map((name) => [`animated_java:action/${name}`, { click: native }]),
    );
    const notify = vi.fn();
    const patches = new PatchManager();
    expect(
      patchExportActions(
        patches,
        actions,
        () => project,
        () => [project],
        notify,
      ),
    ).toBe(true);
    for (const action of Object.values(actions)) action.click();
    expect(notify).toHaveBeenCalledTimes(6);
    expect(native).not.toHaveBeenCalled();
    selectEnvironment(project, 'plugin');
    const action = actions['animated_java:action/export']!;
    expect(action.click('argument')).toEqual({ receiver: action, args: ['argument'] });
    patches.dispose();
    expect(action.click).toBe(native);
  });

  it('refuses incomplete action registration when collection actions are missing', () => {
    const project = projectFixture();
    initializeSettings(project);
    const actions = Object.fromEntries(
      ['export', 'export-debug', 'export-all', 'export-all-debug'].map((name) => [
        `animated_java:action/${name}`,
        { click: vi.fn() },
      ]),
    );
    const notify = vi.fn();
    const patches = new PatchManager();
    expect(
      patchExportActions(
        patches,
        actions,
        () => project,
        () => [project],
        notify,
      ),
    ).toBe(false);
    expect(patches.failures).toEqual([
      { id: 'action.export-collection', reason: 'target does not exist' },
      { id: 'action.export-collection-debug', reason: 'target does not exist' },
    ]);
    patches.dispose();
  });

  it('reports missing and incompatible required actions', () => {
    const project = projectFixture();
    const actions = Object.fromEntries(
      actionNames.map((name) => [`animated_java:action/${name}`, { click: vi.fn() }]),
    );
    delete actions['animated_java:action/export-debug'];
    const patches = new PatchManager();
    expect(
      patchExportActions(
        patches,
        actions,
        () => project,
        () => [project],
        vi.fn(),
      ),
    ).toBe(false);
    expect(patches.failures).toContainEqual({
      id: 'action.export-debug',
      reason: 'target does not exist',
    });
    patches.dispose();
    actions['animated_java:action/export-debug'] = { click: vi.fn() };
    actions['animated_java:action/export-collection'] = Object.defineProperty({}, 'click', {
      value: vi.fn(),
      writable: false,
    }) as { click: ReturnType<typeof vi.fn> };
    expect(
      patchExportActions(
        patches,
        actions,
        () => project,
        () => [project],
        vi.fn(),
      ),
    ).toBe(false);
    expect(patches.failures).toContainEqual({
      id: 'action.export-collection',
      reason: 'click is readonly',
    });
    patches.dispose();
  });
});
