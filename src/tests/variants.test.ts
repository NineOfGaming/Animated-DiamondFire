import { gunzipSync, gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { RenderedRig } from '../animatedJava/exportTypes';
import { readVariantTextureData, validateVariantSources } from '../animatedJava/variants';
import { buildBlueprintTemplate } from '../df/blueprintTemplate';
import { buildHelperTemplate } from '../df/templates/baseTemplates';
import { buildCodeTemplate, type DFTemplateNode } from '../df/templates/codeTemplateBuilder';
import { DF_BASE_HELPER_DEFINITIONS } from '../df/templates/helperDefinitions';
import { completeTemplateFormat } from '../df/templates/templateFormat';
import { serializeVariants, withSlotTextures } from '../df/variants';
import { slotRigFixture } from './fixtures';

function appearances() {
  const rig = slotRigFixture();
  const { slots, variants, defaultVariant } = readVariantTextureData(rig, 'default');
  const nodes: Record<string, DFTemplateNode> = Object.fromEntries(
    Object.entries(rig.nodes).map(([uuid, node]) => [
      uuid,
      {
        name: node.name,
        type: 'bone',
        data: { item_model: `test:blueprint/model/${node.name}` },
      },
    ]),
  );
  return { rig, nodes, slots, variants, defaultVariant };
}

describe('AJ 1.11 Texture Slot and variant contracts', () => {
  it('uses renderer texture names/global indices and preserves source metadata', () => {
    const { rig, nodes, slots, variants, defaultVariant } = appearances();
    const before = JSON.stringify(rig);
    expect(
      withSlotTextures(nodes.bone!, 'bone', defaultVariant, slots).customModelDataStrings,
    ).toEqual(['red', '']);
    expect(
      withSlotTextures(nodes.detail!, 'detail', defaultVariant, slots).customModelDataStrings,
    ).toEqual(['', 'white']);
    const data = serializeVariants(nodes, slots, variants);
    expect(data.blue!.find((node) => node.name === 'body')?.customModelDataStrings).toEqual([
      'blue',
      '',
    ]);
    expect(data.blue!.find((node) => node.name === 'detail')?.customModelDataStrings).toEqual([
      '',
      'white',
    ]);
    expect(data.gold!.find((node) => node.name === 'body')?.customModelDataStrings).toEqual([
      'red',
      '',
    ]);
    expect(data.gold!.find((node) => node.name === 'detail')?.customModelDataStrings).toEqual([
      '',
      'gold',
    ]);
    expect(data.excluded!.map((node) => node.name)).toEqual(['detail']);
    expect(data).not.toHaveProperty('default');
    expect(JSON.stringify(rig)).toBe(before);
  });

  it('writes real custom-model-data item components and keeps AJ item-model identifiers', () => {
    const { template, variantNames } = buildBlueprintTemplate(
      slotRigFixture(),
      'default',
      'Model',
      'minecraft:white_dye',
      (value) => gzipSync(value),
      (value) => Buffer.from(value).toString('base64'),
    );
    const items = template.blocks
      .flatMap((block) => block.args?.items ?? [])
      .filter((entry) => entry.item.id === 'item')
      .map((entry) => String(entry.item.data.item));
    expect(
      items.some((item) => item.includes('"minecraft:custom_model_data":{strings:["blue",""]}')),
    ).toBe(true);
    expect(
      items.some((item) => item.includes('"minecraft:custom_model_data":{strings:["","gold"]}')),
    ).toBe(true);
    expect(
      items.some((item) => item.includes('"minecraft:item_model":"test:blueprint/test/body"')),
    ).toBe(true);
    expect(items.some((item) => item.includes('"hypercube:adf_texture_slots":"true"'))).toBe(true);
    expect(variantNames).toEqual(['blue', 'gold', 'excluded']);
  });

  it.each([
    'missing-texture',
    'duplicate-index',
    'duplicate-texture',
    'bad-name',
    'legacy-models',
  ] as const)('rejects incompatible %s data', (kind) => {
    const rig: RenderedRig = slotRigFixture();
    if (kind === 'missing-texture') Reflect.deleteProperty(rig.textures!, '1');
    if (kind === 'duplicate-index') rig.texture_slots!.trim!.index = 0;
    if (kind === 'duplicate-texture')
      rig.texture_slots!.shirt!.textures.push({ id: '0', name: 'other-name' });
    if (kind === 'bad-name') rig.variants.blue!.name = 'default';
    if (kind === 'legacy-models')
      rig.variants.blue!.models.bone = { item_model: 'test:legacy/blue' };
    expect(() => readVariantTextureData(rig, 'default')).toThrow();
  });

  it('validates source references without pruning the user’s slot lists or variant choices', () => {
    const red = { uuid: 'red', name: 'red.png' };
    const slot = { uuid: 'shirt', name: 'shirt', is_texture_slot: true, slot_textures: ['red'] };
    const variant = {
      uuid: 'blue',
      isDefault: false,
      name: 'blue',
      onApplyFunction: 'IGNORED_APPLY',
      slotTextures: new Map([['shirt', 'red']]),
      select() {},
      unselect() {},
    };
    const textures = [red, slot] as unknown as Texture[];
    expect(() => validateVariantSources([variant], textures)).not.toThrow();
    variant.slotTextures.set('shirt', 'gone');
    expect(() => validateVariantSources([variant], textures)).toThrow('missing texture');
    expect(variant.slotTextures.get('shirt')).toBe('gone');
    expect(slot.slot_textures).toEqual(['red']);
    slot.slot_textures.push('gone');
    expect(() => validateVariantSources([variant], textures)).toThrow(
      'missing, nested or duplicate',
    );
    expect(slot.slot_textures).toEqual(['red', 'gone']);
  });
});

describe('variant helper and template compatibility', () => {
  it('stores the Texture Slot guard directly in the encoded helper', () => {
    const definition = DF_BASE_HELPER_DEFINITIONS.find(
      (item) => item.functionName === 'rig.applyVariantNodes',
    )!;
    const template = buildHelperTemplate(definition, (value) =>
      gunzipSync(Buffer.from(value, 'base64')).toString(),
    );
    const index = template.blocks.findIndex(
      (block) =>
        block.action === 'GetItemTag' &&
        block.args?.items?.some((entry) => entry.item.data.name === 'adf_texture_slots'),
    );
    expect(index).toBeGreaterThan(0);
    expect(template.blocks[index + 1]).toMatchObject({
      block: 'if_var',
      action: '!=',
      args: {
        items: [
          expect.objectContaining({
            item: { version: 0, id: 'var', data: { name: 'adf.slotItem', scope: 'line' } },
          }),
          expect.objectContaining({ item: { version: 0, id: 'txt', data: { name: 'true' } } }),
        ],
      },
    });
    expect(template.blocks[index + 3]?.action).toBe('SetModelDataStrs');
    const payload = JSON.parse(definition.codetemplateData.slice(1, -1)) as { code: string };
    const stored = completeTemplateFormat(
      JSON.parse(gunzipSync(Buffer.from(payload.code, 'base64')).toString()),
    );
    expect(stored.blocks[index]).toEqual(template.blocks[index]);
    expect(stored.blocks[index + 1]).toEqual(template.blocks[index + 1]);
    expect(
      stored.blocks.filter((block: { action?: string }) => block.action === 'SetModelDataStrs'),
    ).toHaveLength(1);
  });

  it('keeps reserved clip/variant names from overwriting the initializer output variables', () => {
    const template = buildCodeTemplate(
      { model_name: 'Model', item_material: 'minecraft:stone', nodes: {} },
      { nodes: { length: 1, nodes: {} } },
      { variants: [], animations: [] },
    );
    const assignments = template.blocks.filter((block) => block.action === 'SetDictValue');
    expect(assignments.map((block) => block.args?.items?.[1]?.item.data.name)).toEqual([
      'nodes',
      'variants',
      'animations',
    ]);
    for (const block of assignments) {
      expect(['nodes', 'animations', 'variants']).not.toContain(
        block.args?.items?.[2]?.item.data.name,
      );
    }
  });
});
