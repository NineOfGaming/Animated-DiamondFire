import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { prepareCodeClientTemplate } from '../df/templatePayload';
import { buildCodeTemplate } from '../df/templates/codeTemplateBuilder';
import { splitDFCodeTemplateItem } from '../df/templates/codeTemplateSplitter';
import { getTemplateLength } from '../df/templates/templateLength';
import type { CodeBlock, CodeTemplate } from '../df/templates/types';
import { assertCurrentTemplate } from './templateAssertions';

type Box = { value: unknown };
/** Executes the migrated builder's mutation/call subset, including by-reference output parameters. */
function execute(main: CodeTemplate, parts: CodeTemplate[] = [], calls: string[] = []) {
  const functions = new Map(parts.map((part) => [part.blocks[0]!.data, part]));
  const outputs = [{ value: undefined }, { value: undefined }, { value: undefined }] as Box[];
  const invoke = (template: CodeTemplate, arguments_: Box[]) => {
    const vars = new Map<string, Box>();
    template.blocks[0]!.args?.items?.filter((entry) => entry.item.id === 'pn_el').forEach(
      (entry, index) => vars.set(String(entry.item.data.name), arguments_[index]!),
    );
    const variable = (name: string) => {
      if (!vars.has(name)) vars.set(name, { value: undefined });
      return vars.get(name)!;
    };
    for (const block of template.blocks.slice(1)) {
      const entries = [...(block.args?.items ?? [])].sort((a, b) => a.slot - b.slot);
      const read = (index: number): unknown => {
        const item = entries[index]!.item;
        if (item.id === 'var') return structuredClone(variable(String(item.data.name)).value);
        return item.id === 'num'
          ? Number(item.data.name)
          : item.id === 'item'
            ? item.data.item
            : item.data.name;
      };
      if (block.block === 'call_func') {
        calls.push(block.data!);
        const target = functions.get(block.data);
        if (!target) throw new Error(`Missing split function ${block.data}`);
        invoke(
          target,
          entries.map((entry) => variable(String(entry.item.data.name))),
        );
      } else {
        const target = variable(String(entries[0]!.item.data.name));
        if (block.action === 'CreateList')
          target.value = entries.slice(1).map((_, i) => read(i + 1));
        else if (block.action === 'AppendValue')
          target.value = [
            ...(target.value as unknown[]),
            ...entries.slice(1).map((_, i) => read(i + 1)),
          ];
        else if (block.action === 'SetDictValue')
          target.value = { ...(target.value as object), [String(read(1))]: read(2) };
        else throw new Error(`Unexpected generated action ${block.action}`);
      }
    }
  };
  invoke(main, outputs);
  return outputs.map((box) => box.value);
}

afterEach(() => vi.unstubAllGlobals());

describe('migrated template splitting', () => {
  it('preserves returned nodes, animation dictionaries and variant resets across all data parts', async () => {
    const nodes = Object.fromEntries(
      Array.from({ length: 150 }, (_, index) => [
        String(index),
        {
          name: `node_${index}`,
          type: 'bone' as const,
          data: { item_model: `test:node_${index}`, payload: 'large text '.repeat(70) },
        },
      ]),
    );
    const template = buildCodeTemplate(
      { model_name: 'Large Model', item_material: 'minecraft:stone', nodes },
      {
        nodes: { length: 1, nodes: { one: 'encoded matrix' } },
        wave: { length: 3, nodes: { two: 'another encoded matrix' } },
      },
      { variants: [nodes['0']!], reset: [] },
    );
    const item = { template, templateName: 'Large Model' };
    const parts = await splitDFCodeTemplateItem(item, gzipSync);
    expect(parts.length).toBeGreaterThan(2);
    for (const part of parts) {
      assertCurrentTemplate(part.template, part.templateName);
      expect(getTemplateLength(part.template)).toBeLessThanOrEqual(100);
      const prepared = prepareCodeClientTemplate(part, gzipSync);
      expect(prepared.encodedSizeBytes).toBeLessThanOrEqual(60_000);
      expect(
        new TextEncoder().encode(JSON.stringify(part.template)).byteLength,
      ).toBeLessThanOrEqual(90_000);
    }
    expect(
      execute(
        parts.at(-1)!.template,
        parts.slice(0, -1).map((part) => part.template),
      ),
    ).toEqual(execute(template));
    expect(parts.at(-1)!.template.blocks[0]!.data).toBe('rig.init.Large Model');
    expect(parts.map((part) => part.templateName)).toEqual(
      (await splitDFCodeTemplateItem(item, gzipSync)).map((part) => part.templateName),
    );
    vi.stubGlobal('Language', {
      code: 'de',
      data: {
        'animated_diamondfire.template.data_part': '{name} - Datenteil {index}',
        'animated_diamondfire.template.dispatcher': '{name} - Verteiler {level}.{index}',
        'animated_diamondfire.template.parts.description': 'Alle Datenteile platzieren.',
      },
    });
    expect(await splitDFCodeTemplateItem(item, gzipSync)).toEqual(parts);
    for (const part of parts.slice(0, -1)) {
      expect(part.displayName).toContain('Data Part');
      expect(part.description).toBe('Place every generated Data Part and the Init Rig template.');
    }
  });

  it('keeps a fitting initializer intact and rejects unsafe split boundaries', async () => {
    const template = buildCodeTemplate(
      { model_name: 'Small', item_material: 'minecraft:stone', nodes: {} },
      {},
      {},
    );
    const item = { template, templateName: 'Small' };
    expect(await splitDFCodeTemplateItem(item, gzipSync)).toEqual([item]);
    const unsafe: CodeBlock = {
      id: 'block',
      block: 'if_var',
      action: '=',
      data: 'large'.repeat(30_000),
    };
    await expect(
      splitDFCodeTemplateItem(
        { template: { blocks: [template.blocks[0]!, unsafe] }, templateName: 'Unsafe' },
        gzipSync,
      ),
    ).rejects.toThrow('safe automatic split boundary');
  });

  function animationTemplate(count: number) {
    return buildCodeTemplate(
      { model_name: 'Many Animations', item_material: 'minecraft:stone', nodes: {} },
      Object.fromEntries(
        Array.from({ length: count }, (_, i) => [
          ['nodes', 'animations', 'variants'][i] ?? `animation_${i}`,
          { length: i + 1, nodes: {} },
        ]),
      ),
      {},
    );
  }

  it('keeps a 100-block initializer intact and splits a longer one whose payload already fits', async () => {
    const atLimit = { template: animationTemplate(24), templateName: 'At limit' };
    expect(getTemplateLength(atLimit.template)).toBe(100);
    expect(await splitDFCodeTemplateItem(atLimit, gzipSync)).toEqual([atLimit]);

    const template = animationTemplate(25);
    const before = structuredClone(template);
    expect(getTemplateLength(template)).toBe(104);
    expect(Buffer.byteLength(JSON.stringify(template))).toBeLessThan(90_000);
    expect((gzipSync(JSON.stringify(template)).byteLength * 4) / 3 + 1_000).toBeLessThan(60_000);
    const parts = await splitDFCodeTemplateItem({ template, templateName: 'Over limit' }, gzipSync);
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) {
      assertCurrentTemplate(part.template, part.templateName);
      expect(getTemplateLength(part.template)).toBeLessThanOrEqual(100);
      expect(() => prepareCodeClientTemplate(part, gzipSync)).not.toThrow();
    }
    expect(parts.at(-1)!.template.blocks[0]).toEqual(template.blocks[0]);
    expect(
      execute(
        parts.at(-1)!.template,
        parts.slice(0, -1).map((p) => p.template),
      ),
    ).toEqual(execute(template));
    expect(template).toEqual(before);
  });

  it('bounds dispatcher and root lengths while invoking all data parts once in order', async () => {
    const template = animationTemplate(1_300);
    const parts = await splitDFCodeTemplateItem(
      { template, templateName: 'Dispatchers' },
      gzipSync,
    );
    const dataParts = parts.filter((p) => p.templateName.includes('.part.'));
    const dispatchers = parts.filter((p) => p.templateName.includes('.dispatch.'));
    expect(dataParts.length).toBeGreaterThan(49);
    expect(dispatchers.length).toBeGreaterThan(0);
    for (const part of parts) {
      assertCurrentTemplate(part.template, part.templateName);
      expect(getTemplateLength(part.template)).toBeLessThanOrEqual(100);
      expect(() => prepareCodeClientTemplate(part, gzipSync)).not.toThrow();
    }
    const calls: string[] = [];
    expect(
      execute(
        parts.at(-1)!.template,
        parts.slice(0, -1).map((p) => p.template),
        calls,
      ),
    ).toEqual(execute(template));
    expect(calls.filter((name) => name.includes('.part.'))).toEqual(
      dataParts.map((p) => p.templateName),
    );
    expect(calls.filter((name) => name.includes('.dispatch.'))).toEqual(
      dispatchers.map((p) => p.templateName),
    );
  });

  it('rejects unsupported split boundaries when physical length alone exceeds the limit', async () => {
    const template: CodeTemplate = {
      blocks: [
        animationTemplate(0).blocks[0]!,
        ...Array.from({ length: 50 }, () => ({
          id: 'block',
          block: 'control',
          action: 'PrintDebug',
        })),
      ],
    };
    await expect(
      splitDFCodeTemplateItem({ template, templateName: 'Unsafe length' }, gzipSync),
    ).rejects.toThrow('safe automatic split boundary');
    await expect(
      splitDFCodeTemplateItem({ template, templateName: 'Unsafe length' }, gzipSync),
    ).rejects.toThrow('102 physical blocks');
  });
});
