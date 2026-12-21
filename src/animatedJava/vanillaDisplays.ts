import { localize } from '../lang';
import type { RenderedNode } from './exportTypes';

// VanillaItemDisplay accepts registry IDs; VanillaBlockDisplay also accepts block states.
export function readVanillaDisplay(node: RenderedNode) {
  if (node.type === 'item_display') {
    if (typeof node.item !== 'string' || !/^(?:minecraft:)?[a-z0-9_]+$/.test(node.item)) {
      throw new Error(
        localize(
          'error.animated_java.vanilla_displays.item_display_needs_a_vanilla_item_id_without_components',
          { name: node.name },
        ),
      );
    }
    if (
      typeof node.item_display !== 'string' ||
      ![
        'none',
        'thirdperson_lefthand',
        'thirdperson_righthand',
        'firstperson_lefthand',
        'firstperson_righthand',
        'head',
        'gui',
        'ground',
        'fixed',
      ].includes(node.item_display)
    ) {
      throw new Error(
        localize(
          'error.animated_java.vanilla_displays.item_display_has_an_unsupported_display_mode',
          { name: node.name },
        ),
      );
    }
    return { type: 'item_display' as const, item: node.item, itemDisplay: node.item_display };
  }
  if (node.type === 'block_display' && typeof node.block === 'string') {
    const block = /^((?:minecraft:)?[a-z0-9_]+)(?:\[([^\[\]]*)\])?$/.exec(node.block.trim());
    if (block) {
      const states: string[] = [];
      const names = new Set<string>();
      for (const entry of block[2]?.trim() ? block[2].split(',') : []) {
        const state = /^\s*([a-z0-9_]+)\s*=\s*([a-z0-9_]+)\s*$/.exec(entry);
        if (!state || names.has(state[1]!))
          throw new Error(
            localize(
              'error.animated_java.vanilla_displays.block_display_has_invalid_or_duplicate_block_states',
              { name: node.name },
            ),
          );
        names.add(state[1]!);
        states.push(`${state[1]}=${state[2]}`);
      }
      return {
        type: 'block_display' as const,
        block: block[1]! + (states.length ? `[${states.join(',')}]` : ''),
      };
    }
  }
  throw new Error(
    localize(
      'error.animated_java.vanilla_displays.block_display_needs_a_vanilla_block_id_with_optional_block',
      { name: node.name },
    ),
  );
}
