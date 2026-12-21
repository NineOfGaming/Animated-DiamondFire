import type { CodeTemplate } from './types';

export const MAX_TEMPLATE_LENGTH = 100;

const SINGLE_BLOCK_TYPES = new Set([
  'repeat',
  'if_entity',
  'if_game',
  'if_player',
  'if_var',
  'else',
]);

/** Physical codespace length, including the header and both sides of each bracket pair.
 * https://github.com/NineOfGaming/df-info/blob/9.0/docs/useful-info/limits.md#physical-code-length
 */
export function getTemplateLength(template: CodeTemplate): number {
  return template.blocks.reduce((length, block) => {
    if (block.id === 'bracket') return length + (block.direct === 'open' ? 1 : 2);
    return length + (SINGLE_BLOCK_TYPES.has(block.block ?? '') ? 1 : 2);
  }, 0);
}
