import { localize } from '../lang';
import { isRecord } from '../utils';
import type { RenderedRig, VariantInstance } from './exportTypes';

export interface TextureSlotData {
  uuid: string;
  index: number;
  textures: Array<{ uuid: string; name: string }>;
  bones: ReadonlySet<string>;
}

export interface VariantData {
  uuid: string;
  name: string;
  isDefault: boolean;
  textures: ReadonlyMap<string, string>;
  excludedNodes: ReadonlySet<string>;
}

/** Reject invalid choices without AJ's verifySlotTextures methods pruning the user's settings. */
export function validateVariantSources(
  variants: readonly VariantInstance[],
  textures: readonly Texture[],
): void {
  const slots = new Map<string, Set<string>>();
  for (const texture of textures) {
    if (Reflect.get(texture, 'is_texture_slot') !== true) continue;
    const choices: unknown = Reflect.get(texture, 'slot_textures');
    if (!Array.isArray(choices) || !choices.every((value) => typeof value === 'string')) {
      throw new Error(
        localize('error.animated_java.variants.texture_slot_has_an_incompatible_texture_list', {
          name: texture.name,
        }),
      );
    }
    const seen = new Set<string>();
    for (const uuid of choices) {
      const choice = textures.find((candidate) => candidate.uuid === uuid);
      if (!choice || Reflect.get(choice, 'is_texture_slot') === true || seen.has(uuid)) {
        throw new Error(
          localize(
            'error.animated_java.variants.texture_slot_contains_a_missing_nested_or_duplicate_texture',
            { name: texture.name },
          ),
        );
      }
      seen.add(uuid);
    }
    slots.set(texture.uuid, seen);
  }
  for (const variant of variants) {
    if (variant.slotTextures === undefined) {
      if (!variant.isDefault)
        throw new Error(
          localize(
            'error.animated_java.variants.this_aj_build_does_not_expose_the_supported_variant_texture',
          ),
        );
      continue;
    }
    if (!(variant.slotTextures instanceof Map))
      throw new Error(
        localize(
          'error.animated_java.variants.this_aj_build_has_an_incompatible_variant_texture_map',
        ),
      );
    for (const [slotUuid, textureUuid] of variant.slotTextures) {
      if (!slots.get(slotUuid)?.has(textureUuid))
        throw new Error(
          localize(
            'error.animated_java.variants.variant_selects_a_missing_texture_or_texture_slot',
            { name: variant.name ?? variant.uuid },
          ),
        );
    }
  }
}

/** AJ 1.21.4+ compiles slot selectors at global string indices; alternate variant.models are empty. */
export function readVariantTextureData(rig: RenderedRig, defaultUuid: string) {
  if (!isRecord(rig.variants[defaultUuid]?.models))
    throw new Error(
      localize('error.animated_java.variants.the_rendered_default_variant_is_missing'),
    );
  const slots: TextureSlotData[] = [];
  for (const [uuid, raw] of Object.entries(rig.texture_slots ?? {})) {
    if (
      !isRecord(raw) ||
      typeof raw.name !== 'string' ||
      !Number.isInteger(raw.index) ||
      raw.index < 0 ||
      !Array.isArray(raw.textures) ||
      !raw.textures.length ||
      !Array.isArray(raw.bones) ||
      !raw.bones.every((bone) => typeof bone === 'string' && rig.nodes[bone]?.type === 'bone')
    ) {
      throw new Error(
        localize(
          'error.animated_java.variants.animated_java_returned_an_incompatible_rendered_texture_slot',
        ),
      );
    }
    const names = new Set<string>();
    const textureUuids = new Set<string>();
    const textures = raw.textures.map((texture) => {
      if (!isRecord(texture) || typeof texture.id !== 'string')
        throw new Error(
          localize(
            'error.animated_java.variants.texture_slot_has_invalid_rendered_texture_references',
            { name: raw.name },
          ),
        );
      const source = rig.textures?.[texture.id];
      if (
        typeof texture.name !== 'string' ||
        !texture.name ||
        !source ||
        typeof source.uuid !== 'string' ||
        names.has(texture.name) ||
        textureUuids.has(source.uuid)
      ) {
        throw new Error(
          localize(
            'error.animated_java.variants.texture_slot_has_invalid_rendered_texture_references',
            { name: raw.name },
          ),
        );
      }
      names.add(texture.name);
      textureUuids.add(source.uuid);
      return { uuid: source.uuid, name: texture.name };
    });
    slots.push({ uuid, index: raw.index, textures, bones: new Set(raw.bones) });
  }
  slots.sort((a, b) => a.index - b.index);
  if (slots.some((slot, index) => slot.index !== index))
    throw new Error(
      localize(
        'error.animated_java.variants.animated_java_returned_incompatible_texture_slot_indices',
      ),
    );
  const names = new Set<string>();
  const variants = Object.entries(rig.variants).map(([uuid, raw]): VariantData => {
    if (!isRecord(raw))
      throw new Error(
        localize('error.animated_java.variants.animated_java_returned_an_incompatible_variant'),
      );
    const isDefault = uuid === defaultUuid;
    const name = raw.name ?? (isDefault ? 'default' : '');
    if (
      typeof name !== 'string' ||
      !name ||
      /[\x00-\x1f%]/.test(name) ||
      names.has(name) ||
      (!isDefault && name === 'default')
    ) {
      throw new Error(
        localize(
          'error.animated_java.variants.variant_name_is_missing_duplicated_or_reserved_for_diamondfire',
          { name },
        ),
      );
    }
    names.add(name);
    if (!isRecord(raw.models) || (!isDefault && Object.keys(raw.models).length)) {
      throw new Error(
        localize(
          'error.animated_java.variants.this_aj_build_uses_legacy_variant_models_instead_of_the',
        ),
      );
    }
    const choices: unknown = raw.slot_textures ?? {};
    const excluded: unknown = raw.excluded_nodes ?? [];
    if (
      !isRecord(choices) ||
      !Object.values(choices).every((value) => typeof value === 'string') ||
      !Array.isArray(excluded) ||
      !excluded.every((value) => typeof value === 'string')
    ) {
      throw new Error(
        localize(
          'error.animated_java.variants.variant_has_incompatible_texture_choices_or_excluded_nodes',
          { name },
        ),
      );
    }
    for (const slot of slots) {
      const choice = choices[slot.uuid];
      if (choice !== undefined && !slot.textures.some((texture) => texture.uuid === choice)) {
        throw new Error(
          localize(
            'error.animated_java.variants.variant_selects_a_texture_that_is_missing_from_its_slot',
            { name },
          ),
        );
      }
    }
    return {
      uuid,
      name,
      isDefault,
      textures: new Map(Object.entries(choices) as Array<[string, string]>),
      excludedNodes: new Set(excluded as string[]),
    };
  });
  return { slots, variants, defaultVariant: variants.find((variant) => variant.isDefault)! };
}
