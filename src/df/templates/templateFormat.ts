import { isRecord } from '../../utils';
import type { CodeItem, CodeTemplate } from './types';

const DATA_BLOCKS = new Set(['func', 'call_func', 'process', 'start_process']);
const TARGET_BLOCKS = new Set([
  'event',
  'player_action',
  'entity_event',
  'entity_action',
  'set_var',
  'game_action',
  'repeat',
  'control',
  'select_obj',
]);

function completeItem(item: CodeItem): CodeItem {
  const data = { ...item.data };
  if (item.id === 'pn_el' && isRecord(data.default_value))
    data.default_value = completeItem(data.default_value as unknown as CodeItem);
  if (item.id === 'bl_tag' && isRecord(data.variable))
    data.variable = completeItem(data.variable as unknown as CodeItem);
  // An omitted version means version 0 in DF; newer item formats retain their explicit version.
  return { ...item, version: item.version ?? 0, data };
}

/** Complete the current serialized fields without changing arguments or execution behavior. */
export function completeTemplateFormat(template: CodeTemplate): CodeTemplate {
  return {
    ...template,
    blocks: template.blocks.map((block) => {
      if (block.id === 'bracket' || block.block === 'else') return { ...block };
      return {
        ...block,
        ...(!DATA_BLOCKS.has(block.block ?? '') ? { attribute: block.attribute ?? '' } : {}),
        ...(TARGET_BLOCKS.has(block.block ?? '') ? { target: block.target ?? '' } : {}),
        args: {
          ...block.args,
          items: (block.args?.items ?? []).map((entry) => ({
            ...entry,
            item: completeItem(entry.item),
          })),
        },
      };
    }),
  };
}
