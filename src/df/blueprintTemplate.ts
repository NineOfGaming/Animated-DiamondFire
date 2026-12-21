import { localize } from '../lang';
import { isRecord } from '../utils';

import type { RenderedAnimation, RenderedRig } from '../animatedJava/exportTypes';
import { MIN_DIAMONDFIRE_MINECRAFT_VERSION } from '../animatedJava/constants';
import { readVariantTextureData } from '../animatedJava/variants';
import { encodeNodeTransform, serializeAnimations } from './animations';
import { serializeNodeForDF } from './nodes';
import { buildCodeTemplate, type DFTemplateNode } from './templates/codeTemplateBuilder';
import { serializeVariants, withSlotTextures } from './variants';

export function buildBlueprintTemplate(
  raw: unknown,
  defaultVariantUuid: string,
  modelName: string,
  displayItem: string,
  gzip: (value: string) => Uint8Array,
  encodeBase64: (value: Uint8Array) => string,
  animations: readonly RenderedAnimation[] = [],
) {
  if (!isRecord(raw) || !isRecord(raw.nodes) || !isRecord(raw.variants)) {
    throw new Error(
      localize('error.df.blueprint_template.animated_java_returned_an_incompatible_rendered_rig'),
    );
  }
  const rig = raw as RenderedRig;
  const appearances = readVariantTextureData(rig, defaultVariantUuid);
  const variant = rig.variants[defaultVariantUuid];
  if (!variant || !isRecord(variant.models))
    throw new Error(
      localize('error.animated_java.variants.the_rendered_default_variant_is_missing'),
    );
  const nodes: Record<string, DFTemplateNode> = {};
  const transforms: Record<string, string> = Object.create(null) as Record<string, string>;
  const names = new Set<string>();
  let requiresResourcePack = false;
  for (const [uuid, node] of Object.entries(rig.nodes)) {
    const converted = serializeNodeForDF(
      node,
      variant.models[uuid]?.item_model,
      displayItem,
      typeof rig.target_minecraft_version === 'string'
        ? rig.target_minecraft_version
        : MIN_DIAMONDFIRE_MINECRAFT_VERSION,
    );
    if (!converted) continue;
    if (!node.name || /[\x00-\x1f%]/.test(node.name) || names.has(node.name))
      throw new Error(
        localize(
          'error.df.blueprint_template.diamondfire_node_names_must_be_unique_and_contain_no_control',
        ),
      );
    names.add(node.name);
    requiresResourcePack ||= node.type === 'bone';
    transforms[node.name] = encodeBase64(
      gzip(
        encodeNodeTransform(
          node,
          node.default_transform,
          localize('error.context.node', { name: node.name }),
        ),
      ),
    );
    nodes[uuid] = withSlotTextures(converted, uuid, appearances.defaultVariant, appearances.slots);
  }
  if (names.size === 0) {
    throw new Error(
      localize(
        'error.df.blueprint_template.animated_java_produced_no_exportable_displays_assign_a_texture_to',
      ),
    );
  }
  const clips = serializeAnimations(animations, rig.nodes, (value) => encodeBase64(gzip(value)));
  const variants = serializeVariants(nodes, appearances.slots, appearances.variants, rig.nodes);
  return {
    rig,
    template: buildCodeTemplate(
      { model_name: modelName, item_material: displayItem, nodes },
      {
        default: { length: 1, nodes: transforms },
        ...clips.data,
      },
      variants,
    ),
    nodeCount: names.size,
    requiresResourcePack,
    animationNames: clips.nameMapping,
    variantNames: appearances.variants.filter((item) => !item.isDefault).map((item) => item.name),
  };
}
