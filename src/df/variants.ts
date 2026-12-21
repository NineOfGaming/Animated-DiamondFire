// Variant node-list construction adapted from animated-java-df/src/systems/df/dfexporter.ts (AGPL-3.0-or-later).
import { resolveDisplayConfig } from '../animatedJava/displayConfig';
import type { RenderedNode } from '../animatedJava/exportTypes';
import type { TextureSlotData, VariantData } from '../animatedJava/variants';
import type { DFTemplateNode, RawVariantData } from './templates/codeTemplateBuilder';
import { TEXTURE_SLOT_MARKER } from './templates/textureSlotMarker';

/** Named DF variants are complete appearances, matching selecting a variant in the editor. */
export function withSlotTextures(
  node: DFTemplateNode,
  uuid: string,
  variant: VariantData,
  slots: readonly TextureSlotData[],
): DFTemplateNode {
  const used = slots.filter((slot) => slot.bones.has(uuid));
  if (!used.length) return node;
  const strings: string[] = Array.from({ length: slots.length }, () => '');
  for (const slot of used) {
    const selected = variant.textures.get(slot.uuid);
    strings[slot.index] = (
      slot.textures.find((texture) => texture.uuid === selected) ?? slot.textures[0]!
    ).name;
  }
  return {
    ...node,
    data: { ...node.data, [TEXTURE_SLOT_MARKER]: true },
    customModelDataStrings: strings,
  };
}

export function serializeVariants(
  nodes: Record<string, DFTemplateNode>,
  slots: readonly TextureSlotData[],
  variants: readonly VariantData[],
  renderedNodes: Record<string, RenderedNode> = {},
): RawVariantData {
  const data: RawVariantData = Object.create(null) as RawVariantData;
  const affected = new Set(
    Object.keys(nodes).filter(
      (uuid) =>
        slots.some((slot) => slot.bones.has(uuid)) ||
        variants.some(
          (variant) => renderedNodes[uuid]?.configs?.variants?.[variant.uuid] !== undefined,
        ),
    ),
  );
  for (const variant of variants) {
    if (variant.isDefault) continue;
    data[variant.name] = Object.entries(nodes)
      .filter(([uuid]) => !variant.excludedNodes.has(uuid) && affected.has(uuid))
      .map(([uuid, node]) => {
        const source = renderedNodes[uuid];
        const config = source?.configs
          ? resolveDisplayConfig(source.configs.variants?.[variant.uuid] ?? source.configs.default)
          : {};
        return withSlotTextures(
          { ...node, data: { ...node.data, ...config } },
          uuid,
          variant,
          slots,
        );
      });
  }
  return data;
}
