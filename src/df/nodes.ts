// Node conversion adapted from animated-java-df/src/systems/df/dfexporter.ts (AGPL-3.0-or-later).
import { resolveDisplayConfig } from '../animatedJava/displayConfig';
import type { RenderedNode } from '../animatedJava/exportTypes';
import { validateTintSources } from '../animatedJava/tints';
import { readVanillaDisplay } from '../animatedJava/vanillaDisplays';
import { localize } from '../lang';
import { jsonTextToMiniMessage, miniMessageToJsonText } from './minimessage';
import {
  ensureNamespacedId,
  parseBlockMaterial,
  type DFTemplateNode,
} from './templates/codeTemplateBuilder';

export function serializeNodeForDF(
  node: RenderedNode,
  itemModel: string | undefined,
  displayItem: string,
  version: string,
): DFTemplateNode | undefined {
  if (node.type === 'struct' || node.type === 'null_object') return;
  const common = {
    storage_name: node.storage_name,
    parent: node.parent,
    base_scale: node.base_scale,
  };
  const isDisplay = ['bone', 'text_display', 'item_display', 'block_display'].includes(node.type);
  const config = isDisplay ? resolveDisplayConfig(node.configs?.default) : {};
  for (const variant of Object.values(node.configs?.variants ?? {})) resolveDisplayConfig(variant);
  if (
    isDisplay &&
    (typeof node.base_scale !== 'number' ||
      !Number.isFinite(node.base_scale) ||
      node.base_scale <= 0)
  ) {
    throw new Error(
      localize('error.df.nodes.the_rendered_scale_for_node_is_invalid', { name: node.name }),
    );
  }
  let data: Record<string, unknown>;
  switch (node.type) {
    case 'bone':
      if (!itemModel)
        throw new Error(
          localize('error.df.nodes.the_rendered_item_model_for_bone_is_missing', {
            name: node.name,
          }),
        );
      validateTintSources(node.itemModelProperties?.tints ?? [], version);
      data = { material: displayItem, item_display: 'head', item_model: itemModel };
      break;
    case 'item_display':
    case 'block_display': {
      const display = readVanillaDisplay(node);
      if (display.type === 'item_display')
        data = { material: ensureNamespacedId(display.item), item_display: display.itemDisplay };
      else {
        const block = parseBlockMaterial(display.block);
        data = {
          material: ensureNamespacedId(display.block),
          ...(block.states ? { block_states: block.states } : {}),
        };
      }
      break;
    }
    case 'text_display':
      if (
        typeof node.text !== 'string' ||
        typeof node.line_width !== 'number' ||
        !Number.isFinite(node.line_width) ||
        node.line_width < 0 ||
        typeof node.background_color !== 'string' ||
        !/^#[a-f\d]{8}$/i.test(node.background_color) ||
        typeof node.background_alpha !== 'number' ||
        !Number.isFinite(node.background_alpha) ||
        node.background_alpha < 0 ||
        node.background_alpha > 1 ||
        !['left', 'center', 'right'].includes(node.align ?? '') ||
        typeof node.shadow !== 'boolean' ||
        typeof node.see_through !== 'boolean'
      ) {
        throw new Error(
          localize('error.df.nodes.text_display_has_incompatible_rendered_text_options', {
            name: node.name,
          }),
        );
      }
      if (node.mini_message !== undefined) miniMessageToJsonText(node.mini_message, version);
      data = {
        text: node.mini_message ?? jsonTextToMiniMessage(node.text, version),
        line_width: node.line_width,
        background_color: node.background_color,
        background_color_rgb: '#' + node.background_color.slice(3),
        background_alpha: node.background_alpha,
        align: node.align,
        shadow: node.shadow,
        see_through: node.see_through,
      };
      break;
    case 'locator':
    case 'camera':
    case 'interaction': {
      const position = node.default_transform.pos;
      const rotation = node.default_transform.head_rot;
      if (!position || !rotation)
        throw new Error(
          localize('error.df.nodes.missing_locator_camera_transform_for', { name: node.name }),
        );
      data = {
        default_px: position[0],
        default_py: position[1],
        default_pz: position[2],
        default_rx: rotation[0],
        default_ry: rotation[1],
      };
      if (node.type === 'interaction') {
        if (
          typeof node.width !== 'number' ||
          !Number.isFinite(node.width) ||
          node.width < 0 ||
          typeof node.height !== 'number' ||
          !Number.isFinite(node.height) ||
          node.height < 0
        )
          throw new Error(
            localize('error.df.nodes.invalid_interaction_size_on', { name: node.name }),
          );
        const response = node.config?.response ?? false;
        if (typeof response !== 'boolean')
          throw new Error(
            localize('error.df.nodes.invalid_interaction_response_on', { name: node.name }),
          );
        data = { ...data, width: node.width, height: node.height, response };
      }
      break;
    }
    default:
      throw new Error(
        localize('error.df.nodes.unknown_rendered_node_type_on', {
          type: node.type,
          name: node.name,
        }),
      );
  }
  return { name: node.name, type: node.type, data: { ...common, ...config, ...data } };
}
