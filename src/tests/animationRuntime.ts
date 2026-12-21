import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { buildHelperTemplate } from '../df/templates/baseTemplates';
import { DF_BASE_HELPER_DEFINITIONS } from '../df/templates/helperDefinitions';
import type { CodeBlock, CodeItem, CodeTemplate } from '../df/templates/types';
import { readItemTags } from './templateAssertions';

export const helperTemplates = () =>
  new Map(
    DF_BASE_HELPER_DEFINITIONS.map((definition) => [
      definition.functionName,
      buildHelperTemplate(definition, (value) =>
        gunzipSync(Buffer.from(value, 'base64')).toString(),
      ),
    ]),
  );

type Cell = { value: unknown };
type Frame = Map<string, Cell>;
export type TestEntity = {
  tags: Record<string, unknown>;
  matrix?: number[];
  interpolation?: number;
};
export type HelperEffect = { name: string; args: unknown[]; selection: string[] };

/** Execute the animation/data subset under test, including DF's left-to-right math,
 * by-reference outputs and selection-multiplied Set Variable actions. This models
 * code effects, not Minecraft rendering, scheduling or DiamondFire execution time. */
export class AnimationRuntime {
  readonly globals = new Map<string, Cell>();
  readonly entities = new Map<string, TestEntity>();
  readonly calls: HelperEffect[] = [];
  readonly writes: string[] = [];
  readonly messages: string[] = [];
  readonly counts = new Map<string, number>();
  readonly leaves = new Set(['rig.updateLocator', 'rig.updateCamera', 'rig.updateInteraction']);
  selection: string[] | null = null;
  defaultTarget: string | undefined;
  private current: string | undefined;
  private readonly returned = Symbol('Return');

  constructor(readonly templates = helperTemplates()) {}

  get(name: string) {
    return this.globals.get(name)?.value;
  }
  set(name: string, value: unknown) {
    this.globals.set(name, { value: structuredClone(value) });
  }
  count(name: string) {
    return this.counts.get(name) ?? 0;
  }
  targets() {
    return this.selection ?? (this.defaultTarget ? [this.defaultTarget] : []);
  }
  private increment(name: string) {
    this.counts.set(name, this.count(name) + 1);
  }
  private cell(frame: Frame, name: string): Cell {
    if (this.globals.has(name)) return this.globals.get(name)!;
    if (!frame.has(name)) frame.set(name, { value: undefined });
    return frame.get(name)!;
  }
  private format(value: unknown): string {
    return value === undefined ? '0' : Array.isArray(value) ? JSON.stringify(value) : String(value);
  }

  private arithmetic(source: string): number {
    // DF %math evaluates operators from left to right, not JS precedence.
    const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i;
    let remaining = source.replaceAll(' ', '');
    const first = remaining.match(number);
    assert.ok(first, `Invalid DF math: ${source}`);
    let result = Number(first[0]);
    remaining = remaining.slice(first[0].length);
    while (remaining) {
      const operator = remaining[0]!;
      remaining = remaining.slice(1);
      const next = remaining.match(number);
      assert.ok(next, `Invalid DF math: ${source}`);
      const value = Number(next[0]);
      remaining = remaining.slice(next[0].length);
      if (operator === '+') result += value;
      else if (operator === '-') result -= value;
      else if (operator === '*') result *= value;
      else if (operator === '/') result /= value;
      else if (operator === '%') result %= value;
      else throw new Error(`Unknown DF math operator ${operator}`);
    }
    return result;
  }

  expression(input: unknown, frame: Frame = new Map()): string {
    let result = String(input).replaceAll('%uuid', this.current ?? this.targets()[0] ?? '0');
    const pattern = /%(var|index|entry|math)\(([^()]*)\)/g;
    while (/%(?:var|index|entry|math)\([^()]*\)/.test(result)) {
      result = result.replace(pattern, (_, kind: string, args: string) => {
        this.increment(`expression:${kind}`);
        if (kind === 'math') {
          if (args.includes('%')) this.increment('frameCalculations');
          return this.format(this.arithmetic(args));
        }
        if (kind === 'var') return this.format(this.cell(frame, args).value);
        const comma = args.lastIndexOf(',');
        const collection = this.cell(frame, args.slice(0, comma)).value;
        const key = args.slice(comma + 1);
        if (kind === 'index')
          return this.format((collection as unknown[] | undefined)?.[Math.trunc(Number(key)) - 1]);
        return this.format((collection as Record<string, unknown> | undefined)?.[key]);
      });
    }
    assert.ok(!/%(?:var|index|entry|math)\(/.test(result), `Unresolved expression ${result}`);
    return result;
  }

  private reference(item: CodeItem, frame: Frame): Cell {
    assert.equal(item.id, 'var');
    const name = this.expression(item.data.name, frame);
    if (item.data.scope === 'unsaved') {
      if (!this.globals.has(name)) this.globals.set(name, { value: undefined });
      return this.globals.get(name)!;
    }
    if (!frame.has(name)) frame.set(name, { value: undefined });
    return frame.get(name)!;
  }

  private read(item: CodeItem, frame: Frame): unknown {
    if (item.id === 'var') return structuredClone(this.reference(item, frame).value);
    if (item.id === 'item') return item.data.item;
    if (item.id === 'num') return Number(this.expression(item.data.name, frame));
    if (item.id === 'txt' || item.id === 'comp') return this.expression(item.data.name, frame);
    if (item.id === 'g_val') {
      if (item.data.type === 'Selection Target UUIDs') return [...this.targets()];
      if (item.data.type === 'Selection Size') return this.targets().length;
      if (item.data.type === 'UUID') return this.current ?? this.targets()[0];
    }
    throw new Error(`Unsupported animation value ${JSON.stringify(item)}`);
  }

  run(name: string, args: unknown[]) {
    return this.invoke(
      name,
      args.map((value) => ({ value: structuredClone(value) })),
    );
  }

  private invoke(name: string, args: Cell[]): Frame {
    this.increment(`call:${name}`);
    this.calls.push({
      name,
      args: args.map((cell) => structuredClone(cell.value)),
      selection: [...this.targets()],
    });
    if (this.leaves.has(name)) return new Map();
    const template = this.templates.get(name);
    assert.ok(template, `Missing test function ${name}`);
    const frame: Frame = new Map();
    const parameters = template.blocks[0]!.args!.items!.filter(
      (entry) => entry.item.id === 'pn_el',
    ).sort((a, b) => a.slot - b.slot);
    parameters.forEach((entry, i) => {
      const parameter = entry.item.data;
      let cell = args[i] ?? { value: undefined };
      if (cell.value === undefined && parameter.default_value)
        cell = { value: this.read(parameter.default_value as CodeItem, frame) };
      frame.set(
        String(parameter.name),
        parameter.type === 'var' ? cell : { value: structuredClone(cell.value) },
      );
    });
    try {
      this.execute(template, frame);
    } catch (error) {
      if (error !== this.returned) throw error;
    }
    return frame;
  }

  private execute(template: CodeTemplate, frame: Frame) {
    const blocks = template.blocks;
    const brackets = new Map<number, number>();
    const stack: number[] = [];
    blocks.forEach((block, i) => {
      if (block.id === 'bracket') {
        if (block.direct === 'open') stack.push(i);
        else brackets.set(stack.pop()!, i);
      }
    });
    const scoped = (target: string | undefined, callback: () => void) => {
      const previous = this.current;
      this.current = target;
      try {
        callback();
      } finally {
        this.current = previous;
      }
    };
    const items = (block: CodeBlock) =>
      (block.args?.items ?? [])
        .filter((entry) => entry.item.id !== 'bl_tag')
        .sort((a, b) => a.slot - b.slot);
    const read = (block: CodeBlock, slot: number) =>
      this.read(items(block).find((entry) => entry.slot === slot)!.item, frame);
    const write = (block: CodeBlock, value: unknown) => {
      this.reference(items(block)[0]!.item, frame).value = structuredClone(value);
    };
    const condition = (block: CodeBlock): boolean => {
      if (block.action === 'VarExists') return read(block, 0) !== undefined;
      if (block.action === 'ValueIsEmpty') {
        const value = read(block, 0);
        return (
          value === undefined ||
          value === 0 ||
          value === '' ||
          (Array.isArray(value) && value.length === 0)
        );
      }
      if (block.action === '=')
        return JSON.stringify(read(block, 0)) === JSON.stringify(read(block, 1));
      if (block.action === '!=')
        return JSON.stringify(read(block, 0)) !== JSON.stringify(read(block, 1));
      if (block.action === 'ListSizeEquals')
        return (
          ((read(block, 0) as unknown[] | undefined)?.length ?? 0) ===
          Number(items(block).length > 1 ? read(block, 1) : 0)
        );
      throw new Error(`Unsupported animation condition ${block.action}`);
    };
    const execute = (start: number, end: number) => {
      for (let index = start; index < end; index++) {
        const block = blocks[index]!;
        if (block.block === 'func') continue;
        this.increment(`block:${block.block}:${block.action ?? block.data ?? ''}`);
        if (block.block === 'if_var' || block.block === 'repeat') {
          const close = brackets.get(index + 1)!;
          assert.ok(close > index);
          if (block.block === 'if_var') {
            let passes = condition(block);
            if (block.attribute === 'NOT') passes = !passes;
            if (passes) execute(index + 2, close);
            index = close;
            if (blocks[close + 1]?.block === 'else') {
              const next = brackets.get(close + 2)!;
              if (!passes) execute(close + 3, next);
              index = next;
            }
          } else if (block.action === 'ForEachEntry') {
            for (const [key, value] of Object.entries(read(block, 2) as Record<string, unknown>)) {
              this.reference(items(block)[0]!.item, frame).value = key;
              this.reference(items(block)[1]!.item, frame).value = value;
              execute(index + 2, close);
            }
            index = close;
          } else {
            let values: unknown[];
            if (block.action === 'ForEach') values = (read(block, 1) ?? []) as unknown[];
            else if (block.action === 'Multiple')
              values = Array.from({ length: Number(read(block, 1)) }, (_, i) => i + 1);
            else if (block.action === ' Range ') {
              const from = Number(read(block, 1)),
                to = Number(read(block, 2));
              values = Array.from(
                { length: Math.max(0, Math.floor(to - from) + 1) },
                (_, i) => from + i,
              );
            } else throw new Error(`Unsupported animation repeat ${block.action}`);
            for (const value of values) {
              this.reference(items(block)[0]!.item, frame).value = structuredClone(value);
              execute(index + 2, close);
            }
            index = close;
          }
          continue;
        }
        if (block.block === 'call_func') {
          const name = this.expression(block.data, frame);
          const parameters =
            this.templates
              .get(name)
              ?.blocks[0]?.args?.items?.filter((entry) => entry.item.id === 'pn_el')
              .sort((a, b) => a.slot - b.slot) ?? [];
          const args = items(block).map((entry, i) =>
            parameters[i]?.item.data.type === 'var'
              ? this.reference(entry.item, frame)
              : { value: this.read(entry.item, frame) },
          );
          this.invoke(name, args);
          continue;
        }
        if (block.block === 'control') {
          if (block.action === 'Return') throw this.returned;
          if (block.action === 'PrintDebug') {
            this.messages.push(String(read(block, 0)));
            continue;
          }
          throw new Error(`Unsupported animation control ${block.action}`);
        }
        if (block.block === 'select_obj') {
          if (block.action === 'Reset') this.selection = null;
          else if (block.action === 'EntityUUID' || block.action === 'PlayerName') {
            const value = read(block, 0);
            const ids = Array.isArray(value) ? value : [value];
            this.selection = ids
              .map(String)
              .filter((id) =>
                block.action === 'PlayerName' ? id.startsWith('player:') : this.entities.has(id),
              );
          } else if (block.action === 'FilterCondition') {
            this.selection = this.targets().filter((target) => {
              let matches = false;
              scoped(target, () => {
                if (block.subAction === '=')
                  matches = String(read(block, 0)) === String(read(block, 1));
                else if (block.subAction === 'HasCustomTag')
                  matches =
                    this.entities.get(target)?.tags[String(read(block, 0))] === read(block, 1);
                else throw new Error(`Unsupported animation filter ${block.subAction}`);
              });
              return block.attribute === 'NOT' ? !matches : matches;
            });
          } else throw new Error(`Unsupported animation selection ${block.action}`);
          continue;
        }
        if (block.block === 'entity_action') {
          for (const target of this.targets())
            scoped(target, () => {
              const entity = this.entities.get(target);
              assert.ok(entity, `Missing test entity ${target}`);
              this.increment(`effect:${block.action}`);
              if (block.action === 'GetCustomTag')
                write(block, entity.tags[String(read(block, 1))]);
              else if (block.action === 'SetCustomTag')
                entity.tags[String(read(block, 0))] = read(block, 1);
              else if (block.action === 'DispInterpolation')
                entity.interpolation = Number(read(block, 0));
              else if (block.action === 'DisplayMatrix') {
                entity.matrix = read(block, 0) as number[];
                this.writes.push(target);
              } else throw new Error(`Unsupported animation entity action ${block.action}`);
            });
          continue;
        }
        if (block.block !== 'set_var')
          throw new Error(`Unsupported animation block ${JSON.stringify(block)}`);
        const targets = this.selection === null ? [this.defaultTarget] : this.selection;
        for (const target of targets)
          scoped(target, () => {
            this.increment(`set:${block.action}`);
            if (block.action === '=') write(block, read(block, 1));
            else if (block.action === 'CreateList')
              write(
                block,
                items(block)
                  .slice(1)
                  .map((entry) => this.read(entry.item, frame)),
              );
            else if (block.action === 'AppendValue')
              write(block, [
                ...(read(block, 0) as unknown[]),
                ...items(block)
                  .slice(1)
                  .map((entry) => this.read(entry.item, frame)),
              ]);
            else if (block.action === 'GetAllItemTags')
              write(block, readItemTags(String(read(block, 1))));
            else if (block.action === 'PopListValue') {
              const list = this.reference(items(block)[1]!.item, frame).value as unknown[];
              write(block, list.splice(Number(read(block, 2)) - 1, 1)[0]);
            } else if (block.action === 'SetDictValue')
              write(block, {
                ...(read(block, 0) as Record<string, unknown>),
                [String(read(block, 1))]: read(block, 2),
              });
            else if (block.action === 'GetListValue')
              write(
                block,
                (read(block, 1) as unknown[] | undefined)?.[
                  Math.trunc(Number(read(block, 2))) - 1
                ] ?? 0,
              );
            else if (block.action === 'GetDictValues')
              write(block, Object.values((read(block, 1) as Record<string, unknown>) ?? {}));
            else if (block.action === 'ListLength')
              write(block, (read(block, 1) as unknown[]).length);
            else if (block.action === 'StringToBytes')
              write(block, [...Buffer.from(String(read(block, 1)))]);
            else if (block.action === 'Base64Decode')
              write(
                block,
                [...Buffer.from(Buffer.from(read(block, 1) as number[]).toString(), 'base64')].map(
                  (value) => (value > 127 ? value - 256 : value),
                ),
              );
            else if (block.action === 'GzipDecompress')
              write(block, [...gunzipSync(Buffer.from(read(block, 1) as number[]))]);
            else if (block.action === 'PurgeVars') {
              const patterns = items(block).map((entry) => String(this.read(entry.item, frame)));
              const exact = block.args!.items!.some(
                (entry) =>
                  entry.item.data.tag === 'Match Requirement' &&
                  entry.item.data.option === 'Entire name',
              );
              for (const key of this.globals.keys())
                if (patterns.some((pattern) => (exact ? key === pattern : key.includes(pattern))))
                  this.globals.delete(key);
            } else throw new Error(`Unsupported animation assignment ${block.action}`);
          });
      }
    };
    execute(0, blocks.length);
  }
}
