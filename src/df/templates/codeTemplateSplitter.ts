// Migrated from animated-java-df/src/systems/df/codeTemplateSplitter.ts (AGPL-3.0-or-later).
import { localize } from '../../lang';
import { errorMessage } from '../../utils';
import { CodeClientTemplateSizeError, prepareCodeClientTemplate } from '../templatePayload';
import type { CodeBlock, CodeClientTemplateItem, CodeItemEntry, CodeTemplate } from './types';
import { completeTemplateFormat } from './templateFormat';

const SLOT_LIMIT = 27;
const WORKING_PARAMETER_NAME = 'working';
const ORCHESTRATOR_WORKING_VARIABLE_NAME = '__aj_df_split_working';
const HELPER_INDEX_WIDTH = 8;

interface AtomicOperation {
  block: CodeBlock;
  mergeSequence?: number;
}

type SizeResult = { fits: true } | { fits: false; error: CodeClientTemplateSizeError };

const SPLIT_MESSAGES = {
  'minecraft-nbt': 'error.template.split.item',
  'diamondfire-decoded-data': 'error.template.split.decoded',
  'physical-length': 'error.template.split.length',
} as const;

class DFTemplateSplitError extends Error {
  constructor(
    public readonly templateName: string,
    public readonly limit: CodeClientTemplateSizeError,
    reason: string,
  ) {
    super(
      localize(SPLIT_MESSAGES[limit.sizeKind], {
        name: templateName,
        reason,
        size: limit.size,
        maximum: limit.safeMaximum,
      }),
    );
    this.name = 'DFTemplateSplitError';
  }
}

function getBlockItems(block: CodeBlock) {
  return [...(block.args?.items ?? [])].sort((a, b) => a.slot - b.slot);
}

function cloneItemEntry(entry: CodeItemEntry) {
  return {
    item: {
      ...entry.item,
      data:
        entry.item.data && typeof entry.item.data === 'object'
          ? { ...entry.item.data }
          : entry.item.data,
    },
    slot: entry.slot,
  };
}

function cloneBlockWithItems(block: CodeBlock, items: CodeItemEntry[]): CodeBlock {
  return {
    ...block,
    args: {
      ...block.args,
      items: items.map(cloneItemEntry),
    },
  };
}

function buildMutationBlock(
  action: 'CreateList' | 'AppendValue',
  targetName: string,
  values: CodeItemEntry[],
): CodeBlock {
  return {
    id: 'block',
    block: 'set_var',
    action,
    args: {
      items: [
        {
          item: { id: 'var', data: { name: targetName, scope: 'line' } },
          slot: 0,
        },
        ...values.map((entry, index) => ({
          ...cloneItemEntry(entry),
          slot: index + 1,
        })),
      ],
    },
  };
}

function groupMutationValues(values: CodeItemEntry[]): CodeItemEntry[][] {
  if (values.length === 0) return [];

  if (values[0]!.item.id === 'num') {
    const groups = [[values[0]!]];
    for (let i = 1; i < values.length; i += 2) {
      if (!values[i + 1]) {
        throw new Error(
          localize(
            'error.df.templates.code_template_splitter.animation_node_data_is_missing_its_compressed_matrix_value',
          ),
        );
      }
      groups.push([values[i]!, values[i + 1]!]);
    }
    return groups;
  }

  if (values[0]!.item.id === 'txt') {
    const groups: CodeItemEntry[][] = [];
    for (let i = 0; i < values.length; i += 2) {
      if (!values[i + 1]) {
        throw new Error(
          localize(
            'error.df.templates.code_template_splitter.animation_node_name_is_missing_its_compressed_matrix_value',
          ),
        );
      }
      groups.push([values[i]!, values[i + 1]!]);
    }
    return groups;
  }

  return values.map((value) => [value]);
}

function atomizeTemplateBody(template: CodeTemplate): AtomicOperation[] {
  const operations: AtomicOperation[] = [];
  let mergeSequence = 0;

  for (const block of template.blocks.slice(1)) {
    if (
      block.block === 'set_var' &&
      (block.action === 'CreateList' || block.action === 'AppendValue')
    ) {
      const items = getBlockItems(block);
      const target = items[0];
      if (target?.item.id !== 'var' || typeof target.item.data?.name !== 'string') {
        throw new Error(
          localize(
            'error.df.templates.code_template_splitter.generated_list_mutation_is_missing_its_target_variable',
          ),
        );
      }

      if (block.action === 'CreateList') mergeSequence++;
      const targetName = target.item.data.name === 'nodes' ? 'nodes' : WORKING_PARAMETER_NAME;
      const valueGroups = groupMutationValues(items.slice(1));

      if (valueGroups.length === 0) {
        operations.push({
          block: buildMutationBlock(block.action, targetName, []),
          mergeSequence,
        });
        continue;
      }

      for (let i = 0; i < valueGroups.length; i++) {
        operations.push({
          block: buildMutationBlock(
            block.action === 'CreateList' && i === 0 ? 'CreateList' : 'AppendValue',
            targetName,
            valueGroups[i]!,
          ),
          mergeSequence,
        });
      }
      continue;
    }

    if (block.block === 'set_var' && block.action === 'SetDictValue') {
      const items = getBlockItems(block).map(cloneItemEntry);
      const valueVariable = items.find((item) => item.slot === 2);
      if (valueVariable?.item.id !== 'var') {
        throw new Error(
          localize(
            'error.df.templates.code_template_splitter.generated_dictionary_mutation_is_missing_its_list_value',
          ),
        );
      }
      valueVariable.item.data = {
        ...valueVariable.item.data,
        name: WORKING_PARAMETER_NAME,
        scope: 'line',
      };
      operations.push({ block: cloneBlockWithItems(block, items) });
      continue;
    }

    throw new Error(
      localize('error.template.split.boundary', {
        block: JSON.stringify({ block: block.block, action: block.action }),
      }),
    );
  }

  return operations;
}

function coalesceOperations(operations: AtomicOperation[]): CodeBlock[] {
  const blocks: CodeBlock[] = [];
  let previousOperation: AtomicOperation | undefined;

  for (const operation of operations) {
    const currentBlock = cloneBlockWithItems(operation.block, getBlockItems(operation.block));
    const previousBlock = blocks.at(-1);
    const canMerge =
      previousBlock?.block === 'set_var' &&
      (currentBlock.action === 'AppendValue' || currentBlock.action === 'CreateList') &&
      (previousBlock.action === 'AppendValue' || previousBlock.action === 'CreateList') &&
      currentBlock.action === 'AppendValue' &&
      operation.mergeSequence !== undefined &&
      operation.mergeSequence === previousOperation?.mergeSequence;

    if (canMerge) {
      const previousItems = getBlockItems(previousBlock);
      const currentValues = getBlockItems(currentBlock).slice(1);
      if (previousItems.length + currentValues.length <= SLOT_LIMIT) {
        previousBlock.args!.items = [
          ...previousItems,
          ...currentValues.map((entry, index) => ({
            ...cloneItemEntry(entry),
            slot: previousItems.length + index,
          })),
        ];
        previousOperation = operation;
        continue;
      }
    }

    blocks.push(currentBlock);
    previousOperation = operation;
  }

  return blocks;
}

function buildHelperFunctionBlock(functionName: string): CodeBlock {
  const parameterNames = ['nodes', 'animations', 'variants', WORKING_PARAMETER_NAME];
  return {
    id: 'block',
    block: 'func',
    data: functionName,
    args: {
      items: [
        ...parameterNames.map((name, slot) => ({
          item: {
            id: 'pn_el',
            data: { name, type: 'var', plural: false, optional: false },
          },
          slot,
        })),
        {
          item: {
            id: 'bl_tag',
            data: {
              option: 'True',
              tag: 'Is Hidden',
              action: 'dynamic',
              block: 'func',
            },
          },
          slot: 26,
        },
      ],
    },
  };
}

function buildHelperCallBlock(functionName: string, workingVariableName: string): CodeBlock {
  const variableNames = ['nodes', 'animations', 'variants', workingVariableName];
  return {
    id: 'block',
    block: 'call_func',
    data: functionName,
    args: {
      items: variableNames.map((name, slot) => ({
        item: { id: 'var', data: { name, scope: 'line' } },
        slot,
      })),
    },
  };
}

function hashTemplateName(value: string) {
  let hash = 0xcbf29ce484222325n;
  for (let i = 0; i < value.length; i++) {
    hash ^= BigInt(value.charCodeAt(i));
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, '0');
}

function buildHelperFunctionName(groupHash: string, index: number) {
  if (index >= 10 ** HELPER_INDEX_WIDTH) {
    throw new Error(
      localize(
        'error.df.templates.code_template_splitter.diamondfire_export_requires_too_many_split_template_parts',
      ),
    );
  }
  return `__aj.rig.init.${groupHash}.part.${String(index + 1).padStart(HELPER_INDEX_WIDTH, '0')}`;
}

function buildDispatcherFunctionName(groupHash: string, level: number, index: number) {
  if (index >= 10 ** HELPER_INDEX_WIDTH) {
    throw new Error(
      localize(
        'error.df.templates.code_template_splitter.diamondfire_export_requires_too_many_split_template_dispatchers',
      ),
    );
  }
  return `__aj.rig.init.${groupHash}.dispatch.${String(level + 1).padStart(4, '0')}.${String(
    index + 1,
  ).padStart(HELPER_INDEX_WIDTH, '0')}`;
}

function buildHelperItem(
  originalItem: CodeClientTemplateItem,
  operations: AtomicOperation[],
  groupHash: string,
  index: number,
): CodeClientTemplateItem {
  const functionName = buildHelperFunctionName(groupHash, index);
  return {
    templateName: functionName,
    displayName: `${originalItem.displayName ?? originalItem.templateName} - Data Part ${index + 1}`,
    description: 'Place every generated Data Part and the Init Rig template.',
    template: completeTemplateFormat({
      blocks: [buildHelperFunctionBlock(functionName), ...coalesceOperations(operations)],
    }),
  };
}

function buildDispatcherItem(
  originalItem: CodeClientTemplateItem,
  targetFunctionNames: string[],
  groupHash: string,
  level: number,
  index: number,
): CodeClientTemplateItem {
  const functionName = buildDispatcherFunctionName(groupHash, level, index);
  return {
    templateName: functionName,
    displayName: `${originalItem.displayName ?? originalItem.templateName} - Dispatcher ${level + 1}.${index + 1}`,
    description: 'Place every generated Data Part and the Init Rig template.',
    template: completeTemplateFormat({
      blocks: [
        buildHelperFunctionBlock(functionName),
        ...targetFunctionNames.map((targetFunctionName) =>
          buildHelperCallBlock(targetFunctionName, WORKING_PARAMETER_NAME),
        ),
      ],
    }),
  };
}

function buildMainItem(
  originalItem: CodeClientTemplateItem,
  functionBlock: CodeBlock,
  targetFunctionNames: string[],
): CodeClientTemplateItem {
  return {
    ...originalItem,
    template: completeTemplateFormat({
      blocks: [
        functionBlock,
        ...targetFunctionNames.map((targetFunctionName) =>
          buildHelperCallBlock(targetFunctionName, ORCHESTRATOR_WORKING_VARIABLE_NAME),
        ),
      ],
    }),
  };
}

async function getSizeResult(
  item: CodeClientTemplateItem,
  toBase64GZip: (input: string) => Uint8Array,
): Promise<SizeResult> {
  try {
    prepareCodeClientTemplate(item, toBase64GZip);
    return { fits: true };
  } catch (error) {
    if (error instanceof CodeClientTemplateSizeError) {
      return { fits: false, error };
    }
    throw error;
  }
}

async function buildDispatcherLayer(
  originalItem: CodeClientTemplateItem,
  targetFunctionNames: string[],
  groupHash: string,
  level: number,
  toBase64GZip: (input: string) => Uint8Array,
) {
  const dispatchers: CodeClientTemplateItem[] = [];
  let currentTargets: string[] = [];

  for (const targetFunctionName of targetFunctionNames) {
    const dispatcherIndex = dispatchers.length;
    const candidateTargets = [...currentTargets, targetFunctionName];
    const candidateItem = buildDispatcherItem(
      originalItem,
      candidateTargets,
      groupHash,
      level,
      dispatcherIndex,
    );
    const candidateSize = await getSizeResult(candidateItem, toBase64GZip);
    if (candidateSize.fits) {
      currentTargets = candidateTargets;
      continue;
    }

    if (currentTargets.length === 0) {
      throw new DFTemplateSplitError(
        originalItem.templateName,
        candidateSize.error,
        localize(
          'error.df.templates.code_template_splitter.one_generated_helper_call_is_indivisible',
        ),
      );
    }

    dispatchers.push(
      buildDispatcherItem(originalItem, currentTargets, groupHash, level, dispatcherIndex),
    );
    currentTargets = [targetFunctionName];
  }

  if (currentTargets.length > 0) {
    dispatchers.push(
      buildDispatcherItem(originalItem, currentTargets, groupHash, level, dispatchers.length),
    );
  }
  return dispatchers;
}

function describeAtomicOperation(operation: AtomicOperation) {
  const items = getBlockItems(operation.block);
  if (operation.block.action === 'SetDictValue') {
    return localize('error.template.split.dictionary_entry', {
      name: items[1]?.item.data?.name ?? localize('common.unknown'),
    });
  }
  const value = items[1];
  if (value?.item.id === 'txt' && items[2]?.item.id === 'txt') {
    return localize('error.template.split.animation_node', {
      name: value.item.data?.name ?? localize('common.unknown'),
    });
  }
  if (value?.item.id === 'item') {
    return localize('error.template.split.node_item');
  }
  return localize('error.template.split.mutation');
}

export async function splitDFCodeTemplateItem(
  item: CodeClientTemplateItem,
  toBase64GZip: (input: string) => Uint8Array,
): Promise<CodeClientTemplateItem[]> {
  const originalSize = await getSizeResult(item, toBase64GZip);
  if (originalSize.fits) return [item];
  const originalSizeError = originalSize.error;

  const functionBlock = item.template.blocks[0];
  if (functionBlock?.block !== 'func') throw originalSizeError;

  let operations: AtomicOperation[];
  try {
    operations = atomizeTemplateBody(item.template);
  } catch (error) {
    throw new DFTemplateSplitError(item.templateName, originalSizeError, errorMessage(error));
  }
  if (operations.length === 0) throw originalSizeError;

  const groupHash = hashTemplateName(item.templateName);
  const operationChunks: AtomicOperation[][] = [];
  let currentChunk: AtomicOperation[] = [];

  for (const operation of operations) {
    const chunkIndex = operationChunks.length;
    const candidateChunk = [...currentChunk, operation];
    const candidateItem = buildHelperItem(item, candidateChunk, groupHash, chunkIndex);
    const candidateSize = await getSizeResult(candidateItem, toBase64GZip);
    if (candidateSize.fits) {
      currentChunk = candidateChunk;
      continue;
    }

    if (currentChunk.length === 0) {
      throw new DFTemplateSplitError(
        item.templateName,
        candidateSize.error,
        describeAtomicOperation(operation),
      );
    }

    operationChunks.push(currentChunk);
    currentChunk = [operation];
    const singleOperationItem = buildHelperItem(
      item,
      currentChunk,
      groupHash,
      operationChunks.length,
    );
    const singleOperationSize = await getSizeResult(singleOperationItem, toBase64GZip);
    if (!singleOperationSize.fits) {
      throw new DFTemplateSplitError(
        item.templateName,
        singleOperationSize.error,
        describeAtomicOperation(operation),
      );
    }
  }
  if (currentChunk.length > 0) operationChunks.push(currentChunk);

  const dataHelperItems = operationChunks.map((chunk, index) =>
    buildHelperItem(item, chunk, groupHash, index),
  );
  const allHelperItems = [...dataHelperItems];
  let targetFunctionNames = dataHelperItems.map((helper) => helper.templateName);
  let mainItem = buildMainItem(item, functionBlock, targetFunctionNames);
  let mainSize = await getSizeResult(mainItem, toBase64GZip);
  let dispatcherLevel = 0;
  while (!mainSize.fits && targetFunctionNames.length > 1) {
    const dispatcherItems = await buildDispatcherLayer(
      item,
      targetFunctionNames,
      groupHash,
      dispatcherLevel,
      toBase64GZip,
    );
    if (dispatcherItems.length >= targetFunctionNames.length) break;
    allHelperItems.push(...dispatcherItems);
    targetFunctionNames = dispatcherItems.map((dispatcher) => dispatcher.templateName);
    mainItem = buildMainItem(item, functionBlock, targetFunctionNames);
    mainSize = await getSizeResult(mainItem, toBase64GZip);
    dispatcherLevel++;
  }
  if (!mainSize.fits) {
    throw new DFTemplateSplitError(
      item.templateName,
      mainSize.error,
      localize(
        'error.df.templates.code_template_splitter.the_public_function_header_and_its_smallest_helper_call_orchestrator',
      ),
    );
  }

  return [...allHelperItems, mainItem];
}
