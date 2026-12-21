import { localize } from '../lang';
import { isRecord } from '../utils';

import { requiredStringSetting, resolveProjectPath } from './exportPaths';

export function prepareResourcePack(
  settings: Record<string, unknown>,
  savePath: string,
  path: typeof import('node:path'),
): string {
  const mode = settings.resource_pack_export_mode;
  if (mode !== 'folder' && mode !== 'zip')
    throw new Error(
      localize(
        'error.animated_java.blueprint_export.this_rig_contains_custom_cube_models_select_folder_or_zip',
      ),
    );
  const files = requireNativeModule('fs', {
    optional: false,
    message: localize(
      'label.animated_java.blueprint_export.animated_diamondfire_updates_the_selected_resource_pack',
    ),
  });
  if (!files)
    throw new Error(localize('error.animated_java.blueprint_export.file_access_was_not_granted'));
  const resourcePackFolder = resolveProjectPath(
    requiredStringSetting(settings, 'resource_pack'),
    savePath,
    path,
  );
  if (mode === 'zip') {
    if (
      path.extname(resourcePackFolder).toLowerCase() !== '.zip' ||
      !files.statSync(path.dirname(resourcePackFolder)).isDirectory()
    )
      throw new Error(
        localize(
          'error.animated_java.blueprint_export.choose_a_zip_output_file_in_an_existing_directory',
        ),
      );
    if (files.existsSync(resourcePackFolder) && files.statSync(resourcePackFolder).isDirectory())
      throw new Error(
        localize(
          'error.animated_java.blueprint_export.the_zip_output_must_be_a_file_not_a_directory',
        ),
      );
  } else {
    if (!files.statSync(resourcePackFolder).isDirectory())
      throw new Error(
        localize('error.animated_java.blueprint_export.the_resource_pack_path_must_be_a_folder'),
      );
    const metadata = path.join(resourcePackFolder, 'pack.mcmeta');
    if (files.existsSync(metadata)) {
      const packMeta: unknown = JSON.parse(files.readFileSync(metadata, 'utf8'));
      if (!isRecord(packMeta) || !isRecord(packMeta.pack))
        throw new Error(
          localize(
            'error.animated_java.blueprint_export.the_resource_pack_needs_a_valid_pack_mcmeta_with_a',
          ),
        );
    }
  }
  for (const texture of Texture.all) {
    if (Reflect.get(texture, 'is_texture_slot') === true) continue;
    const external =
      texture.path &&
      files.existsSync(texture.path) &&
      /[\\/]assets[\\/][^\\/]+[\\/]textures[\\/]/.test(texture.path);
    if (
      !external &&
      Texture.all.some(
        (other) =>
          other !== texture &&
          Reflect.get(other, 'is_texture_slot') !== true &&
          other.name === texture.name,
      )
    )
      throw new Error(
        localize('error.animated_java.blueprint_export.texture_name_is_used_more_than_once', {
          name: texture.name,
        }),
      );
  }
  return resourcePackFolder;
}
