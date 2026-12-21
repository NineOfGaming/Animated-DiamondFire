import { localize } from '../lang';
import { errorMessage, isRecord } from '../utils';
import { environment, readSettings } from './projectSettings';
import { type BlueprintProject } from './types';

export const COLLECTION_FORMAT_ID = 'animated-java:format/collection';
interface CollectionFiles {
  readFileSync(path: string, encoding: 'utf8'): string;
}

/** Inspect raw settings before AJ's closed-member migration can prune the addon namespace. */
export function collectionExportIssue(
  candidate: unknown,
  current: BlueprintProject | undefined,
  projects: Array<BlueprintProject & { save_path?: string }>,
  files: CollectionFiles,
  path: typeof import('node:path'),
): string | undefined {
  try {
    let members: string[];
    if (
      isRecord(candidate) &&
      typeof candidate.path === 'string' &&
      isRecord(candidate.file) &&
      Array.isArray(candidate.file.blueprints) &&
      candidate.file.blueprints.every((value) => typeof value === 'string')
    ) {
      const directory = path.dirname(candidate.path);
      members = candidate.file.blueprints.map((value) => path.resolve(directory, value as string));
    } else if (current?.format.id === COLLECTION_FORMAT_ID) {
      const collection: unknown = Reflect.get(current, 'collection');
      if (
        !isRecord(collection) ||
        !Array.isArray(collection.members) ||
        !collection.members.every((value) => typeof value === 'string')
      ) {
        throw new Error(
          localize(
            'error.animated_java.collection_guard.the_open_collection_has_an_incompatible_member_list',
          ),
        );
      }
      members = collection.members as string[];
    } else {
      if (candidate !== undefined)
        throw new Error(
          localize(
            'error.animated_java.collection_guard.the_collection_has_an_incompatible_member_list',
          ),
        );
      const link = current?.animated_java?.collection;
      const savePath: unknown = current && Reflect.get(current, 'save_path');
      if (typeof link !== 'string' || !link || typeof savePath !== 'string' || !savePath) return;
      const collectionPath = path.resolve(path.dirname(savePath), link);
      const file: unknown = JSON.parse(files.readFileSync(collectionPath, 'utf8'));
      if (!isRecord(file) || !Array.isArray(file.blueprints))
        throw new Error(
          localize(
            'error.animated_java.collection_guard.the_linked_collection_has_an_incompatible_member_list',
          ),
        );
      return collectionExportIssue(
        { path: collectionPath, file },
        undefined,
        projects,
        files,
        path,
      );
    }
    const canonical = (value: string) => {
      const absolute = path.resolve(value);
      return path.sep === '\\' ? absolute.toLowerCase() : absolute;
    };
    for (const member of members) {
      const open = projects.find(
        (project) => project.save_path && canonical(project.save_path) === canonical(member),
      );
      if (open) {
        if (!readSettings(open))
          return localize(
            'error.animated_java.collection_guard.collection_member_has_no_supported_addon_environment_open_it_and',
            { name: path.basename(member) },
          );
        if (environment(open) === 'diamondfire')
          return localize(
            'error.animated_java.collection_guard.this_collection_route_cannot_export_diamondfire_members_open_the_blueprints',
          );
      } else {
        const model: unknown = JSON.parse(files.readFileSync(member, 'utf8'));
        const settings = isRecord(model) ? model.blueprint_settings : undefined;
        const df = isRecord(settings) ? settings.diamondfire : undefined;
        if (!isRecord(df) || df.schema_version !== 1 || df.target_environment === 'diamondfire') {
          return localize(
            'error.animated_java.collection_guard.collection_member_targets_diamondfire_or_has_no_explicit_native_addon',
            { name: path.basename(member) },
          );
        }
        if (df.target_environment !== 'datapack' && df.target_environment !== 'plugin')
          throw new Error(
            localize('error.animated_java.collection_guard.unknown_collection_member_environment'),
          );
      }
    }
  } catch (error) {
    return localize(
      'error.animated_java.collection_guard.cannot_verify_this_collection_before_export',
      { detail: errorMessage(error) },
    );
  }
}
