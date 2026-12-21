// Adapted from animated-java-df/src/systems/df/baseTemplates.ts (AGPL-3.0-or-later).
import { localize } from '../../lang';
import { isRecord } from '../../utils';

import { buildDFFunctionIconItemSnbt } from './functionIcon';
import type { DFTemplateLibraryDefinition } from './helperDefinitions';
import type { CodeBlock, CodeTemplate } from './types';
import { completeTemplateFormat } from './templateFormat';

function isCodeBlock(value: unknown): value is CodeBlock {
  if (!isRecord(value) || typeof value.id !== 'string') return false;
  if (
    (value.block !== undefined && typeof value.block !== 'string') ||
    (value.data !== undefined && typeof value.data !== 'string')
  )
    return false;
  if (value.args === undefined) return true;
  if (!isRecord(value.args)) return false;
  const items = value.args.items;
  return (
    items === undefined ||
    (Array.isArray(items) &&
      items.every(
        (entry) =>
          isRecord(entry) &&
          typeof entry.slot === 'number' &&
          isRecord(entry.item) &&
          typeof entry.item.id === 'string' &&
          isRecord(entry.item.data),
      ))
  );
}

function synchronizeHeader(header: CodeBlock, definition: DFTemplateLibraryDefinition): void {
  const existingItems = header.args?.items ?? [];
  const slotZeroItem = existingItems.find((item) => item.slot === 0);
  if (slotZeroItem && slotZeroItem.item.id !== 'item') {
    throw new Error(
      localize('error.df.templates.base_templates.invalid_icon_slot', {
        templateName: definition.templateName,
      }),
    );
  }
  const items = existingItems.filter(
    (item) =>
      item.slot !== 0 &&
      !(item.slot === 26 && item.item.id === 'bl_tag' && item.item.data.tag === 'Is Hidden'),
  );
  items.unshift({
    item: {
      id: 'item',
      data: {
        item: buildDFFunctionIconItemSnbt({
          displayName: definition.displayName,
          description: definition.description.replace(/\\n|\/n/g, '\n'),
          icon: definition.icon,
        }),
      },
    },
    slot: 0,
  });
  items.push({
    item: {
      id: 'bl_tag',
      data: {
        option: definition.hidden === true ? 'True' : 'False',
        tag: 'Is Hidden',
        action: 'dynamic',
        block: header.block,
      },
    },
    slot: 26,
  });
  header.data = definition.functionName;
  header.args = { ...header.args, items };
}

export function buildHelperTemplate(
  definition: DFTemplateLibraryDefinition,
  gunzipBase64: (value: string) => string,
): CodeTemplate {
  let normalized = definition.codetemplateData.trim();
  if (
    (normalized.startsWith("'") && normalized.endsWith("'")) ||
    (normalized.startsWith('"') && normalized.endsWith('"'))
  ) {
    normalized = normalized.slice(1, -1).trim();
  }
  let payload: unknown;
  try {
    payload = JSON.parse(normalized);
    if (typeof payload === 'string') payload = JSON.parse(payload);
  } catch (cause) {
    throw new Error(
      localize('error.df.templates.base_templates.df_base_template_has_invalid_template_metadata', {
        templateName: definition.templateName,
      }),
      { cause },
    );
  }
  if (!isRecord(payload) || typeof payload.code !== 'string') {
    throw new Error(
      localize('error.df.templates.base_templates.df_base_template_has_invalid_template_metadata', {
        templateName: definition.templateName,
      }),
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(gunzipBase64(payload.code));
  } catch (cause) {
    throw new Error(
      localize('error.df.templates.base_templates.df_base_template_has_invalid_compressed_code', {
        templateName: definition.templateName,
      }),
      { cause },
    );
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.blocks) || !parsed.blocks.every(isCodeBlock)) {
    throw new Error(
      localize(
        'error.df.templates.base_templates.df_base_template_does_not_contain_a_valid_block_list',
        { templateName: definition.templateName },
      ),
    );
  }
  const template: CodeTemplate = { ...parsed, blocks: parsed.blocks };
  const header = template.blocks[0];
  if (header?.block !== 'func' && header?.block !== 'process')
    throw new Error(
      localize('error.df.templates.base_templates.missing_header', {
        templateName: definition.templateName,
      }),
    );
  synchronizeHeader(header, definition);
  return completeTemplateFormat(template);
}
