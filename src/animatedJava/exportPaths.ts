import { localize } from '../lang';
import type { ExportPaths } from './exportTypes';

export function requiredStringSetting(settings: Record<string, unknown>, key: string): string {
  const value = settings[key];
  if (typeof value !== 'string' || !value.trim())
    throw new Error(
      localize('error.animated_java.blueprint_export.set_in_blueprint_settings_before_exporting', {
        key,
      }),
    );
  return value.trim();
}

export function resolveProjectPath(
  value: string,
  savePath: string,
  path: typeof import('node:path'),
): string {
  value = value.replace(/%([^%]+)%/g, (_match, key: string) => {
    const replacement = process.env[key];
    if (!replacement)
      throw new Error(
        localize('error.animated_java.blueprint_export.environment_variable_is_not_set', { key }),
      );
    return replacement;
  });
  if (path.isAbsolute(value)) return path.normalize(value);
  if (!savePath)
    throw new Error(
      localize(
        'error.animated_java.blueprint_export.save_the_blueprint_before_using_relative_export_paths',
      ),
    );
  return path.resolve(path.dirname(savePath), value);
}

export function blueprintExportPaths(
  blueprintId: string,
  item: string,
  modelName: string,
  path: typeof import('node:path'),
): ExportPaths {
  if (
    !/^[a-z0-9_]+:[a-z0-9_]+(?:\/[a-z0-9_]+)*$/.test(blueprintId) ||
    blueprintId === 'animated_java:global'
  ) {
    throw new Error(
      localize(
        'error.animated_java.blueprint_export.blueprint_id_must_be_a_valid_namespace_path_with_no',
      ),
    );
  }
  if (!/^[a-z0-9_.-]+:[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/.test(item))
    throw new Error(
      localize(
        'error.animated_java.blueprint_export.the_display_item_must_be_a_namespaced_minecraft_item_id',
      ),
    );
  if (!modelName || /[\x00-\x1f%]/.test(modelName))
    throw new Error(localize('export.error.invalid_project_name'));
  const [namespace, modelPath] = blueprintId.split(':') as [string, string];
  return {
    modelExportFolder: path.join('assets', namespace, 'models', 'blueprint', modelPath),
    textureExportFolder: path.join('assets', namespace, 'textures', 'blueprint', modelPath),
    displayItemPath: path.join(
      'assets',
      'minecraft',
      'models',
      'item',
      item.split(':')[1]! + '.json',
    ),
  };
}
