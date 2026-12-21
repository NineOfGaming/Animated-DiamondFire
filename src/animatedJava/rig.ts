import { localize } from '../lang';
import { isRecord } from '../utils';
import type { AnimatedJavaApi } from './types';

/** AJ 1.12 prepares and validates Permutation Sets before compiling their native atlas data. */
export async function renderBlueprintRig(
  api: Pick<AnimatedJavaApi, 'renderRig' | 'palettes'>,
  modelFolder: string,
  textureFolder: string,
  checkpoint: () => void,
): Promise<unknown> {
  const { palettes } = api;
  await palettes.regenerateAllSets();
  checkpoint();
  const rig = api.renderRig(modelFolder, textureFolder);
  if (isRecord(rig) && isRecord(rig.textures)) {
    const sets = new Set(
      Object.values(rig.textures).flatMap(
        (texture) => palettes.getGeneratedSource(texture)?.set ?? [],
      ),
    );
    if (sets.size) {
      const errors = await palettes.findPaletteExportErrors([...sets]);
      checkpoint();
      if (!Array.isArray(errors) || !errors.every((error) => typeof error === 'string'))
        throw new Error(localize('export.error.incompatible_palette_api'));
      if (errors.length)
        throw new Error(localize('export.error.palette_sets', { errors: errors.join('\n\n') }));
    }
  }
  return rig;
}
