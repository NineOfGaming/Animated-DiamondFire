import { localize } from '../lang';
import { isRecord } from '../utils';

/** Availability follows AJ's tintSources.ts; the native RP compiler owns encoding. */
export function validateTintSources(tints: readonly unknown[], version: string): void {
  for (const tint of tints) {
    if (
      !isRecord(tint) ||
      ![
        'minecraft:constant',
        'minecraft:dye',
        'minecraft:firework',
        'minecraft:potion',
        'minecraft:map_color',
        'minecraft:team',
        'minecraft:grass',
        'minecraft:custom_model_data',
      ].includes(String(tint.type))
    ) {
      throw new Error(localize('error.animated_java.tints.unknown_item_model_tint_source'));
    }
    const [major = 0, minor = 0] = version.split('.').map(Number);
    if (tint.type === 'minecraft:map_color' && (major > 26 || (major === 26 && minor >= 3))) {
      throw new Error(
        localize(
          'error.animated_java.tints.the_map_color_tint_source_is_unavailable_in_minecraft',
          { version },
        ),
      );
    }
  }
}
