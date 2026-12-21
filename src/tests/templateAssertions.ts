import { expect } from 'vitest';
import type { CodeItem, CodeTemplate } from '../df/templates/types';
import reference from './fixtures/diamondfire-9.0.json';

const dataBlocks = new Set(['func', 'call_func', 'process', 'start_process']);
const targetBlocks = new Set([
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
const targets = new Set([
  '',
  'AllPlayers',
  'Victim',
  'Shooter',
  'Damager',
  'Killer',
  'Default',
  'Selection',
  'Projectile',
  'LastEntity',
]);
type Action = {
  tags: Array<{ name: string; slot: number; options: string[] }>;
  legacyReplacement?: unknown;
};
const actions: Record<string, Action> = reference.actions;
const versions: Record<string, number> = reference.versions;

export function readItemTags(snbt: string): Record<string, string> {
  return Object.fromEntries(
    [...snbt.matchAll(/"hypercube:([^"\\]+)":"((?:\\.|[^"\\])*)"/g)].map((match) => [
      match[1],
      JSON.parse(`"${match[2]}"`),
    ]),
  );
}

/** Validate against a small, unbundled excerpt of the DF 9.0 actiondump and documented format. */
export function assertCurrentTemplate(template: CodeTemplate, context = 'template'): void {
  const errors: string[] = [];
  const check = (valid: unknown, path: string, message: string) => {
    if (!valid) errors.push(`${path}: ${message}`);
  };
  const checkItem = (item: CodeItem, path: string) => {
    check(Object.hasOwn(versions, item.id), path, `unknown item ${item.id}`);
    check(item.version === versions[item.id], path, 'incorrect or missing item version');
    const data = item.data;
    if (item.id === 'var') {
      check(typeof data.name === 'string', path, 'variable name must be a String');
      check(
        ['saved', 'unsaved', 'local', 'line'].includes(String(data.scope)),
        path,
        'invalid variable scope',
      );
    }
    if (item.id === 'pn_el') {
      check(typeof data.name === 'string', path, 'parameter name must be a String');
      check(
        [
          'txt',
          'comp',
          'num',
          'loc',
          'vec',
          'snd',
          'part',
          'pot',
          'item',
          'any',
          'var',
          'list',
          'dict',
        ].includes(String(data.type)),
        path,
        'invalid parameter type',
      );
      check(!Object.hasOwn(data, 'default'), path, 'incorrect default field; use default_value');
      if (data.default_value) {
        const value = data.default_value as CodeItem;
        check(
          data.type === 'any' || value.id === data.type,
          path,
          'default type does not match parameter',
        );
        check(data.plural !== true, path, 'default parameters cannot be plural');
        checkItem(value, path + '.default_value');
      }
      check(data.type !== 'var' || data.plural !== true, path, 'output variables cannot be plural');
    }
    if (item.id === 'bl_tag' && data.variable)
      checkItem(data.variable as CodeItem, path + '.variable');
    if (item.id === 'g_val') {
      check(reference.gameValues.includes(String(data.type)), path, 'unknown game value');
      check(
        targets.has(String(data.target)) && data.target !== '' && data.target !== 'AllPlayers',
        path,
        'invalid game-value target',
      );
    }
  };
  const brackets: string[] = [];
  template.blocks.forEach((block, index) => {
    const path = `blocks[${index}]`;
    if (block.id === 'bracket') {
      check(block.type === 'norm' || block.type === 'repeat', path, 'invalid bracket type');
      check(block.direct === 'open' || block.direct === 'close', path, 'invalid bracket direction');
      if (block.direct === 'open') brackets.push(String(block.type));
      else check(brackets.pop() === block.type, path, 'unbalanced or mismatched bracket');
      return;
    }
    check(
      block.id === 'block' && Object.hasOwn(reference.blocks, block.block ?? ''),
      path,
      'unknown codeblock',
    );
    check(!Object.hasOwn(block, 'inverted'), path, 'legacy inverted field');
    if (block.block === 'else') return;
    const isData = dataBlocks.has(block.block ?? '');
    if (isData) check(typeof block.data === 'string', path, 'missing function/process name');
    else {
      check(typeof block.action === 'string', path, 'missing action');
      check(
        ['', 'NOT', 'LS-CANCEL'].includes(String(block.attribute)),
        path,
        'missing or invalid attribute',
      );
    }
    if (targetBlocks.has(block.block ?? ''))
      check(targets.has(String(block.target)), path, 'missing or invalid target');
    const action = actions[`${block.block}:${isData ? 'dynamic' : block.action}`];
    check(action, path, 'action is absent from the verified actiondump excerpt');
    check(!action?.legacyReplacement, path, 'legacy action');
    check(Array.isArray(block.args?.items), path, 'missing args.items');
    const slots = new Set<number>();
    for (const entry of block.args?.items ?? []) {
      const itemPath = `${path}.slot[${entry.slot}]`;
      check(
        Number.isInteger(entry.slot) && entry.slot >= 0 && entry.slot <= 26,
        itemPath,
        'invalid chest slot',
      );
      check(!slots.has(entry.slot), itemPath, 'duplicate chest slot');
      slots.add(entry.slot);
      checkItem(entry.item, itemPath);
      if (entry.item.id === 'bl_tag') {
        const data = entry.item.data;
        const tag = action?.tags.find((t) => t.name === data.tag);
        check(tag, itemPath, 'unknown block tag');
        check(tag?.slot === entry.slot, itemPath, 'incorrect block-tag slot');
        check(tag?.options.includes(String(data.option)), itemPath, 'unknown block-tag option');
        check(
          data.block === block.block && data.action === (isData ? 'dynamic' : block.action),
          itemPath,
          'block tag points to another action',
        );
      }
    }
  });
  check(brackets.length === 0, 'blocks', 'unclosed brackets');
  expect(errors, context).toEqual([]);
}
