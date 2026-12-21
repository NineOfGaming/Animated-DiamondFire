import { gzipSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { CodeClientTemplateSizeError, prepareCodeClientTemplate } from '../df/templatePayload';
import { getTemplateLength } from '../df/templates/templateLength';
import type { CodeTemplate } from '../df/templates/types';

const header = { id: 'block', block: 'func', data: 'test' };

describe('physical template length', () => {
  it('counts function headers, ordinary blocks and calls as two physical blocks each', () => {
    expect(getTemplateLength({ blocks: [] })).toBe(0);
    expect(getTemplateLength({ blocks: [header] })).toBe(2);
    expect(
      getTemplateLength({
        blocks: [
          header,
          { id: 'block', block: 'set_var', action: '=' },
          { id: 'block', block: 'entity_action', action: 'Teleport' },
          { id: 'block', block: 'call_func', data: 'other' },
        ],
      }),
    ).toBe(8);
  });

  it.each(['repeat', 'if_entity', 'if_game', 'if_player', 'if_var', 'else'])(
    'counts %s as one block, with separate opening and closing brackets',
    (block) => {
      expect(getTemplateLength({ blocks: [header, { id: 'block', block }] })).toBe(3);
      expect(
        getTemplateLength({
          blocks: [
            header,
            { id: 'block', block },
            { id: 'bracket', direct: 'open', type: 'norm' },
            { id: 'block', block: 'control', action: 'Return' },
            { id: 'bracket', direct: 'close', type: 'norm' },
          ],
        }),
      ).toBe(8);
    },
  );

  it('counts normal and repeat brackets at their physical widths, including nested groups', () => {
    expect(
      getTemplateLength({
        blocks: [
          header,
          { id: 'block', block: 'repeat' },
          { id: 'bracket', direct: 'open', type: 'repeat' },
          { id: 'block', block: 'if_var' },
          { id: 'bracket', direct: 'open', type: 'norm' },
          { id: 'block', block: 'set_var' },
          { id: 'bracket', direct: 'close', type: 'norm' },
          { id: 'bracket', direct: 'close', type: 'repeat' },
        ],
      }),
    ).toBe(12);
  });

  it('allows exactly 100 blocks and rejects an overlong line before compression', () => {
    const template: CodeTemplate = {
      blocks: [
        header,
        ...Array.from({ length: 49 }, () => ({ id: 'block', block: 'set_var', action: '=' })),
      ],
    };
    const gzip = vi.fn(gzipSync);
    expect(() =>
      prepareCodeClientTemplate({ template, templateName: 'At limit' }, gzip),
    ).not.toThrow();
    expect(gzip).toHaveBeenCalledOnce();
    gzip.mockClear();
    template.blocks.push({ id: 'block', block: 'control', action: 'Return' });
    const prepare = () => prepareCodeClientTemplate({ template, templateName: 'Over limit' }, gzip);
    expect(prepare).toThrow('102 physical blocks; maximum 100');
    expect(gzip).not.toHaveBeenCalled();
    try {
      prepare();
    } catch (error) {
      expect(error).toBeInstanceOf(CodeClientTemplateSizeError);
      expect(error).toMatchObject({ sizeKind: 'physical-length', size: 102, safeMaximum: 100 });
    }
  });

  it('still enforces the decoded-data and encoded-item budgets for short lines', () => {
    expect(() =>
      prepareCodeClientTemplate(
        {
          template: { blocks: [{ ...header, data: 'large'.repeat(30_000) }] },
          templateName: 'Large data',
        },
        gzipSync,
      ),
    ).toThrow('decoded code budget');
    expect(() =>
      prepareCodeClientTemplate(
        {
          template: { blocks: [header] },
          templateName: 'Large item',
        },
        () => new Uint8Array(50_000),
      ),
    ).toThrow('safe Minecraft item size budget');
  });
});
