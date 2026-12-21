import { environment } from '../animatedJava/projectSettings';
import type { BlueprintProject } from '../animatedJava/types';
import { localize } from '../lang';
import { PatchManager } from './patchManager';

const REQUIRED_ACTIONS = [
  'export',
  'export-debug',
  'export-all',
  'export-all-debug',
  'export-collection',
  'export-collection-debug',
] as const;

export interface ExportRouting {
  exportBlueprint(debug: boolean): Promise<boolean>;
  exportAll?(debug: boolean): Promise<boolean>;
  isCollectionActive(): boolean;
  collectionIssue(candidate?: unknown): string | undefined;
}

export function patchExportActions(
  patches: PatchManager,
  actions: Record<string, unknown>,
  getProject: () => BlueprintProject | undefined,
  getProjects: () => BlueprintProject[],
  notify: (message?: string) => void,
  routing?: ExportRouting,
): boolean {
  return REQUIRED_ACTIONS.map((name) => {
    const action = actions[`animated_java:action/${name}`];
    return patches.wrap<object, unknown[], unknown>(
      `action.${name}`,
      action,
      'click',
      (original, receiver, args) => {
        if (
          routing &&
          (name.includes('collection') || (!name.includes('all') && routing.isCollectionActive()))
        ) {
          const issue = routing.collectionIssue();
          if (issue) {
            notify(issue);
            return undefined;
          }
          return original.apply(receiver, args);
        }
        const projects =
          name.includes('all') || name.includes('collection') ? getProjects() : [getProject()];
        if (projects.some((project) => project && environment(project) === 'diamondfire')) {
          if (name.includes('all') && routing?.exportAll)
            return routing.exportAll(name.endsWith('debug'));
          if (routing && !name.includes('all') && !name.includes('collection'))
            return routing.exportBlueprint(name === 'export-debug');
          notify(
            localize(
              'error.patches.export_actions.diamondfire_export_routing_is_unavailable_reload_the_addon_before_using',
            ),
          );
          return undefined;
        }
        return original.apply(receiver, args);
      },
    );
  }).every(Boolean);
}

export function patchExportApi(
  patches: PatchManager,
  api: object,
  getProject: () => BlueprintProject | undefined,
  getProjects: () => BlueprintProject[],
  notify: (message?: string) => void,
  routing: ExportRouting,
): boolean {
  const names = [
    'exportProject',
    'exportAll',
    'exportCollection',
    'exportActiveCollectionTab',
  ] as const;
  return names
    .map((name) =>
      patches.wrap<object, unknown[], unknown>(
        `api.${name}`,
        api,
        name,
        (original, receiver, args) => {
          if (name === 'exportCollection' || name === 'exportActiveCollectionTab') {
            const issue = routing.collectionIssue(
              name === 'exportCollection' ? args[0] : undefined,
            );
            if (issue) {
              notify(issue);
              return Promise.resolve(false);
            }
          }
          const project = getProject();
          if (name === 'exportProject' && project && environment(project) === 'diamondfire') {
            const options = args[0];
            return routing.exportBlueprint(
              typeof options === 'object' &&
                options !== null &&
                Reflect.get(options, 'debugMode') === true,
            );
          }
          if (
            name === 'exportAll' &&
            getProjects().some((candidate) => environment(candidate) === 'diamondfire')
          ) {
            if (routing.exportAll) return routing.exportAll(args[0] === true);
            notify(
              localize(
                'error.patches.export_actions.the_diamondfire_batch_runner_is_unavailable_reload_the_addon_before',
              ),
            );
            return Promise.resolve(false);
          }
          return original.apply(receiver, args);
        },
      ),
    )
    .every(Boolean);
}
