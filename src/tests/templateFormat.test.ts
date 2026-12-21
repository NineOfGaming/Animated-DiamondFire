import { gunzipSync, gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { prepareCodeClientTemplate } from '../df/templatePayload';
import { completeTemplateFormat } from '../df/templates/templateFormat';
import type { CodeTemplate } from '../df/templates/types';
import { assertCurrentTemplate } from './templateAssertions';

describe('current template serialization', () => {
  it('fills required fields and nested item versions while retaining inversion and explicit targets', () => {
    const template: CodeTemplate = {
      blocks: [
        {
          id: 'block',
          block: 'func',
          data: 'test',
          args: {
            items: [
              {
                slot: 1,
                item: {
                  id: 'pn_el',
                  data: {
                    name: 'ticks',
                    type: 'num',
                    default_value: { id: 'num', data: { name: '1' } },
                  },
                },
              },
            ],
          },
        },
        {
          id: 'block',
          block: 'if_var',
          action: '=',
          attribute: 'NOT',
          args: {
            items: [
              { slot: 0, item: { id: 'var', data: { name: 'value', scope: 'line' } } },
              { slot: 1, item: { id: 'num', data: { name: '0' } } },
            ],
          },
        },
        { id: 'bracket', direct: 'open', type: 'norm' },
        {
          id: 'block',
          block: 'entity_action',
          action: 'SetGlowing',
          target: 'LastEntity',
          args: {
            items: [
              {
                slot: 26,
                item: {
                  id: 'bl_tag',
                  data: {
                    block: 'entity_action',
                    action: 'SetGlowing',
                    tag: 'Glowing',
                    option: 'Enable',
                    variable: { id: 'var', data: { name: 'glow', scope: 'line' } },
                  },
                },
              },
            ],
          },
        },
        { id: 'bracket', direct: 'close', type: 'norm' },
        { id: 'block', block: 'call_func', data: 'other' },
      ],
    };
    const before = structuredClone(template);
    const current = completeTemplateFormat(template);
    assertCurrentTemplate(current);
    expect(current.blocks[1]!.attribute).toBe('NOT');
    expect(current.blocks[3]!.target).toBe('LastEntity');
    expect(current.blocks[3]!.attribute).toBe('');
    expect(current.blocks[5]!.args).toEqual({ items: [] });
    expect(template).toEqual(before);
    expect(completeTemplateFormat(current)).toEqual(current);
  });

  it('preserves explicit newer item formats and their Minecraft mapping data', () => {
    const item = {
      version: 1,
      id: 'snd',
      data: { mappingVersion: 0, sound: 'minecraft:block.note_block.pling', pitch: 1, vol: 1 },
    };
    const template = {
      blocks: [
        {
          id: 'block',
          block: 'func',
          data: 'test',
          args: {
            items: [
              {
                slot: 1,
                item: { id: 'pn_el', data: { name: 'sound', type: 'snd', default_value: item } },
              },
            ],
          },
        },
      ],
    };
    const current = completeTemplateFormat(template);
    assertCurrentTemplate(current);
    expect(current.blocks[0]!.args!.items![0]!.item.data.default_value).toEqual(item);
  });

  it('serializes completed fields into the delivered payload without mutating its input', () => {
    const template: CodeTemplate = { blocks: [{ id: 'block', block: 'func', data: 'test' }] };
    const prepared = prepareCodeClientTemplate({ template, templateName: 'test' }, gzipSync);
    expect(prepared.payload.version).toBe(2);
    const item = JSON.parse(prepared.giveCommand.slice(5));
    expect(
      JSON.parse(
        item.components['minecraft:custom_data'].PublicBukkitValues['hypercube:codetemplatedata'],
      ),
    ).toEqual(prepared.payload);
    const delivered = JSON.parse(
      gunzipSync(Buffer.from(prepared.payload.code, 'base64')).toString(),
    );
    assertCurrentTemplate(delivered);
    expect(delivered.blocks[0].args).toEqual({ items: [] });
    expect(template.blocks[0]).not.toHaveProperty('args');
  });

  it('rejects the incorrect default field instead of accepting an ignored parameter default', () => {
    const template: CodeTemplate = {
      blocks: [
        {
          id: 'block',
          block: 'func',
          data: 'test',
          args: {
            items: [
              {
                slot: 1,
                item: {
                  version: 0,
                  id: 'pn_el',
                  data: {
                    name: 'ticks',
                    type: 'num',
                    default: { version: 0, id: 'num', data: { name: '1' } },
                  },
                },
              },
            ],
          },
        },
      ],
    };
    expect(() => assertCurrentTemplate(template)).toThrow();
    const parameter = template.blocks[0]!.args!.items![0]!.item.data;
    parameter.default_value = parameter.default;
    delete parameter.default;
    expect(() => assertCurrentTemplate(template)).not.toThrow();
  });
});
