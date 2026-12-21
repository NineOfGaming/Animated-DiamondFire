// @vitest-environment jsdom
import { gunzipSync, gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { currentBlueprint } from '../animatedJava/api';
import { HelperLibraryExporter } from '../df/helperExport';
import { prepareCodeClientTemplate } from '../df/templatePayload';
import { buildHelperTemplate } from '../df/templates/baseTemplates';
import { DF_BASE_HELPER_DEFINITIONS } from '../df/templates/helperDefinitions';
import { DF_EXAMPLE_DEFINITIONS } from '../df/templates/exampleDefinitions';
import { getTemplateLength } from '../df/templates/templateLength';
import { completeTemplateFormat } from '../df/templates/templateFormat';
import { assertCurrentTemplate } from './templateAssertions';
import type { CodeTemplate } from '../df/templates/types';
import { patchBlueprintSettings } from '../patches/blueprintSettings';
import { PatchManager } from '../patches/patchManager';

const decode = (value: string) => gunzipSync(Buffer.from(value, 'base64')).toString('utf8');

function buildHelperTemplates(gunzipBase64: (value: string) => string) {
  return DF_BASE_HELPER_DEFINITIONS.map((definition) => ({
    name: definition.templateName,
    functionName: definition.functionName,
    template: buildHelperTemplate(definition, gunzipBase64),
  }));
}

function helperDesktopFixture() {
  const commands: string[] = [];
  const delivery = {
    connect: vi.fn(async (_signal?: AbortSignal) => {}),
    sendGiveCommands: vi.fn(async (batch: readonly string[], _signal?: AbortSignal) => {
      commands.push(...batch);
    }),
  };
  const compression = {
    gzipSync: vi.fn((value: string) => gzipSync(value)),
    gunzipSync: vi.fn((value: Uint8Array) => gunzipSync(value)),
  };
  const pick = vi.fn((): string | undefined => 'C:\\templates');
  const messages = vi.fn();
  const quickMessage = vi.fn();
  vi.stubGlobal('Blockbench', {
    pickDirectory: pick,
    showMessageBox: messages,
    showQuickMessage: quickMessage,
  });
  vi.stubGlobal('requireNativeModule', (name: string) => {
    if (name === 'zlib') return compression;
    throw new Error(`Unexpected module: ${name}`);
  });
  return { commands, delivery, compression, pick, messages, quickMessage };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('encoded rig helper templates (real gzip)', () => {
  it('loads the current-format catalog, synchronizes its metadata and resolves literal helper calls', () => {
    const templates = buildHelperTemplates(decode);
    expect(templates).toHaveLength(31);
    const names = new Set(templates.map((item) => item.functionName));
    expect(names.size).toBe(templates.length);
    expect(new Set(templates.map((item) => item.name)).size).toBe(templates.length);
    for (const [index, result] of templates.entries()) {
      expect(getTemplateLength(result.template), result.functionName).toBeLessThanOrEqual(100);
      const definition = DF_BASE_HELPER_DEFINITIONS[index]!;
      const payload = JSON.parse(definition.codetemplateData.slice(1, -1)) as {
        code: string;
        version: number;
      };
      expect(payload.version).toBe(2);
      const original = JSON.parse(decode(payload.code)) as CodeTemplate;
      const currentSource = completeTemplateFormat(original);
      assertCurrentTemplate(currentSource, `${result.functionName} stored source`);
      assertCurrentTemplate(result.template, result.functionName);
      expect(result.template.blocks.slice(1)).toEqual(currentSource.blocks.slice(1));
      const functionIndex = original.blocks.findIndex((block) => block.block === 'func');
      const header = result.template.blocks[functionIndex]!;
      expect(header.data).toBe(definition.functionName);
      expect(header.args?.items?.find((item) => item.slot === 0)?.item.data.item).toContain(
        'Animated DiamondFire',
      );
      expect(
        header.args?.items?.filter(
          (item) => item.item.id === 'bl_tag' && item.item.data.tag === 'Is Hidden',
        ),
      ).toEqual([
        expect.objectContaining({
          slot: 26,
          item: expect.objectContaining({
            data: expect.objectContaining({ option: definition.hidden ? 'True' : 'False' }),
          }),
        }),
      ]);
      const prepared = prepareCodeClientTemplate(
        { template: result.template, templateName: result.name },
        (value) => gzipSync(value),
      );
      expect(JSON.parse(decode(prepared.payload.code))).toEqual(result.template);
      expect(prepared.payload.version).toBe(2);
      for (const block of result.template.blocks) {
        if (block.block === 'call_func' && block.data && !block.data.includes('%'))
          expect(names.has(block.data), block.data).toBe(true);
      }
    }
    expect(names.has('rig.spawn')).toBe(true);
    expect(names.has('rig.loadAnimation')).toBe(true);
    expect(names.has('rig.decodeMatrices')).toBe(true);
  });

  it('uses String instance IDs and the current parameter-default field throughout the catalog', () => {
    const instances: string[] = [];
    const defaults: Record<string, unknown> = {};
    for (const { functionName, template } of buildHelperTemplates(decode)) {
      for (const entry of template.blocks[0]!.args!.items!) {
        if (entry.item.id !== 'pn_el') continue;
        const parameter = entry.item.data;
        expect(parameter.description).not.toBe('Entity ID');
        expect(parameter).not.toHaveProperty('default');
        if (parameter.description === 'Instance ID') {
          expect(parameter.type, functionName).toBe('txt');
          instances.push(functionName);
        }
        if (parameter.default_value)
          defaults[`${functionName}.${parameter.name}`] = parameter.default_value;
      }
    }
    expect(instances).toHaveLength(18);
    expect(defaults).toMatchObject({
      'rig.spawn.suppressDupeWarning': { version: 0, id: 'num', data: { name: '0' } },
      'rig.animate.interp': { version: 0, id: 'num', data: { name: '1' } },
      'rig.setVariant.variant': { version: 0, id: 'txt', data: { name: 'default' } },
      'rig.loadAnimation.valueCount': { version: 0, id: 'num', data: { name: '16' } },
    });
    expect(Object.keys(defaults)).toHaveLength(11);
  });

  it('forwards instance IDs between helpers as String parameters', () => {
    const templates = buildHelperTemplates(decode);
    const parameters = new Map(
      templates.map(({ functionName, template }) => [
        functionName,
        template.blocks[0]!.args!.items!.filter((entry) => entry.item.id === 'pn_el')
          .sort((a, b) => a.slot - b.slot)
          .map((entry) => entry.item.data),
      ]),
    );
    let forwarded = 0;
    for (const { functionName, template } of templates) {
      for (const block of template.blocks) {
        if (block.block !== 'call_func' || !block.data) continue;
        const index = parameters
          .get(block.data)
          ?.findIndex((parameter) => parameter.description === 'Instance ID');
        if (index === undefined || index < 0) continue;
        const argument = block.args!.items!.find((entry) => entry.slot === index)!.item;
        expect(argument.id).toBe('var');
        const source = parameters
          .get(functionName)!
          .find((parameter) => parameter.name === argument.data.name);
        expect(source?.type, `${functionName} -> ${block.data}`).toBe('txt');
        forwarded++;
      }
    }
    expect(forwarded).toBeGreaterThan(0);
  });

  it('rejects invalid metadata, compressed code, missing headers and reserved parameters', () => {
    const definition = DF_BASE_HELPER_DEFINITIONS[0]!;
    const withTemplate = (template: unknown) => ({
      ...definition,
      codetemplateData: JSON.stringify({
        code: gzipSync(JSON.stringify(template)).toString('base64'),
      }),
    });
    expect(() => buildHelperTemplate({ ...definition, codetemplateData: '{}' }, decode)).toThrow(
      'metadata',
    );
    expect(() =>
      buildHelperTemplate({ ...definition, codetemplateData: '{"code":"bad"}' }, decode),
    ).toThrow('compressed code');
    expect(() => buildHelperTemplate(withTemplate({ blocks: [] }), decode)).toThrow(
      'function or process block',
    );
    expect(() =>
      buildHelperTemplate(
        withTemplate({
          blocks: [
            {
              id: 'block',
              block: 'func',
              args: {
                items: [{ slot: 0, item: { id: 'param', data: {} } }],
              },
            },
          ],
        }),
        decode,
      ),
    ).toThrow('slot 0');
  });
});

describe('CodeClient rig helper export (mocked Blockbench/transport)', () => {
  it('exports exactly the selected example with English metadata', async () => {
    const { delivery, commands } = helperDesktopFixture();
    vi.stubGlobal('Language', {
      code: 'de',
      data: {
        'animated_diamondfire.helper.ExampleRigSequence.name': 'Abfolge',
      },
    });
    const exporter = new HelperLibraryExporter(delivery, DF_EXAMPLE_DEFINITIONS);
    expect(await exporter.export(['example.rig.sequence'])).toBe(true);
    expect(commands).toHaveLength(1);
    expect(commands[0]).toContain('Function');
    expect(commands[0]).toContain('example.rig.sequence');
    expect(commands[0]).not.toContain('Abfolge');
    const item = JSON.parse(commands[0]!.slice(5));
    const payload = JSON.parse(
      item.components['minecraft:custom_data'].PublicBukkitValues['hypercube:codetemplatedata'],
    );
    expect(payload.name).toBe('ExampleRigSequence');
    expect(payload.version).toBe(2);
    const template = JSON.parse(decode(payload.code)) as CodeTemplate;
    assertCurrentTemplate(template);
    expect(template.blocks[0]).toMatchObject({ block: 'func', data: 'example.rig.sequence' });
    expect(JSON.stringify(template.blocks[0])).toContain('Play Sequence');
    expect(JSON.stringify(template.blocks[0])).not.toContain('Abfolge');
    commands.length = 0;
    expect(await exporter.export()).toBe(true);
    expect(commands).toHaveLength(3);
    expect(
      commands.map((c) => JSON.parse(c.slice(5)).components['minecraft:custom_name'][0].text),
    ).toEqual([
      'Function » example.rig.once',
      'Process » example.rig.loop',
      'Function » example.rig.sequence',
    ]);
    expect(commands.some((c) => c.includes('RigSpawn'))).toBe(false);
    commands.length = 0;
    expect(await new HelperLibraryExporter(delivery).export()).toBe(true);
    expect(commands).toHaveLength(31);
    expect(commands.some((c) => c.includes('ExampleRig'))).toBe(false);
  });

  it('exports Loop Animation as a standalone process with a Game variable control', async () => {
    const { delivery, commands } = helperDesktopFixture();
    const exporter = new HelperLibraryExporter(delivery, DF_EXAMPLE_DEFINITIONS);
    expect(await exporter.export(['example.rig.loop'])).toBe(true);
    expect(commands).toHaveLength(1);
    const item = JSON.parse(commands[0]!.slice(5));
    const payload = JSON.parse(
      item.components['minecraft:custom_data'].PublicBukkitValues['hypercube:codetemplatedata'],
    );
    const template = JSON.parse(decode(payload.code)) as CodeTemplate;
    assertCurrentTemplate(template);
    const header = template.blocks[0]!;
    expect(header).toMatchObject({ block: 'process', data: 'example.rig.loop' });
    const items = header.args!.items!;
    expect(items.find((entry) => entry.slot === 26)!.item.data).toMatchObject({
      block: 'process',
      tag: 'Is Hidden',
      option: 'False',
    });
    expect(
      items.filter((entry) => entry.item.id === 'pn_el').map((entry) => entry.item.data.type),
    ).toEqual(['txt', 'txt', 'txt', 'var']);
  });

  it('rejects helper names in an example-only export before connecting', async () => {
    const { delivery } = helperDesktopFixture();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(
      await new HelperLibraryExporter(delivery, DF_EXAMPLE_DEFINITIONS).export(['rig.spawn']),
    ).toBe(false);
    expect(delivery.connect).not.toHaveBeenCalled();
  });

  it('keeps imported helpers entirely English while Blockbench feedback follows the selected language', async () => {
    const { delivery, commands, quickMessage } = helperDesktopFixture();
    const english = buildHelperTemplates(decode);
    vi.stubGlobal('Language', {
      code: 'de',
      data: {
        'animated_diamondfire.template.function': 'Funktion » {name}',
        'animated_diamondfire.helper.RigSpawn.name': 'Erzeugen',
        'animated_diamondfire.helper.RigSpawn.description': 'Erzeugt eine Instanz.',
        'animated_diamondfire.message.df.helper_export.templates_sent': 'Vorlagen gesendet.',
      },
    });
    expect(buildHelperTemplates(decode)).toEqual(english);
    expect(await new HelperLibraryExporter(delivery).export(['rig.spawn'])).toBe(true);
    const item = JSON.parse(commands[0]!.slice(5));
    expect(item.components['minecraft:custom_name'][0].text).toBe('Function » rig.spawn');
    const payload = JSON.parse(
      item.components['minecraft:custom_data'].PublicBukkitValues['hypercube:codetemplatedata'],
    );
    expect(payload.name).toBe('RigSpawn');
    expect(payload.version).toBe(2);
    const template = JSON.parse(decode(payload.code)) as CodeTemplate;
    const header = template.blocks.find((block) => block.block === 'func')!;
    expect(header.data).toBe('rig.spawn');
    const icon = header.args!.items!.find((entry) => entry.slot === 0)!.item.data.item;
    expect(icon).toContain('text:"Spawn"');
    expect(icon).toContain('Spawns an instance of the rig');
    expect(icon).not.toContain('Erzeug');
    expect(
      header.args!.items!.some((entry) => entry.item.id === 'pn_el' || entry.item.id === 'param'),
    ).toBe(true);
    expect(quickMessage).toHaveBeenLastCalledWith('Vorlagen gesendet.', 2000);
  });

  it.each(['rig.spawn', 'rig.applyVariantNodes', 'rig.spawn.locator'])(
    'sends selected helper %s without the rest of the library and rejects unknown names before connecting',
    async (functionName) => {
      const { commands, delivery } = helperDesktopFixture();
      const exporter = new HelperLibraryExporter(delivery);
      expect(await exporter.export([functionName])).toBe(true);
      expect(delivery.sendGiveCommands.mock.calls[0]![0]).toHaveLength(1);
      const item = JSON.parse(commands[0]!.slice(5));
      const payload = JSON.parse(
        item.components['minecraft:custom_data'].PublicBukkitValues['hypercube:codetemplatedata'],
      );
      const template = JSON.parse(decode(payload.code)) as CodeTemplate;
      expect(template.blocks.find((block) => block.block === 'func')?.data).toBe(functionName);
      if (functionName === 'rig.applyVariantNodes')
        expect(
          template.blocks.some(
            (block) =>
              block.action === 'GetItemTag' &&
              block.args?.items?.some((entry) => entry.item.data.name === 'adf_texture_slots'),
          ),
        ).toBe(true);
      delivery.connect.mockClear();
      vi.spyOn(console, 'error').mockImplementation(() => {});
      expect(await exporter.export(['missing'])).toBe(false);
      expect(delivery.connect).not.toHaveBeenCalled();
    },
  );
  it.each([...new Set(DF_BASE_HELPER_DEFINITIONS.map((definition) => definition.category))])(
    'sends exactly the selected %s category without adding dependencies',
    async (category) => {
      const { commands, delivery } = helperDesktopFixture();
      const selected = DF_BASE_HELPER_DEFINITIONS.filter(
        (definition) => definition.category === category,
      ).map((definition) => definition.functionName);
      expect(await new HelperLibraryExporter(delivery).export(selected)).toBe(true);
      const received = commands.map((command) => {
        const item = JSON.parse(command.slice(5));
        const payload = JSON.parse(
          item.components['minecraft:custom_data'].PublicBukkitValues['hypercube:codetemplatedata'],
        );
        return (JSON.parse(decode(payload.code)) as CodeTemplate).blocks[0]!.data;
      });
      expect(received).toEqual(selected);
    },
  );
  it('shows a success toast and a failure dialog with the settings hook active and no project format', async () => {
    const { delivery, messages, quickMessage } = helperDesktopFixture();
    vi.stubGlobal('Project', {});
    class MessageDialog {
      id = 'message_box';
      show() {
        return this;
      }
      hide() {
        return this;
      }
    }
    const originalShow = MessageDialog.prototype.show;
    const getProject = vi.fn(currentBlueprint);
    const reportError = vi.fn();
    const patches = new PatchManager();
    expect(patchBlueprintSettings(patches, MessageDialog.prototype, getProject, reportError)).toBe(
      true,
    );
    messages.mockImplementation(() => new MessageDialog().show());
    vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const exporter = new HelperLibraryExporter(delivery);
      expect(await exporter.export()).toBe(true);
      expect(quickMessage).toHaveBeenLastCalledWith('Templates sent.', 2000);
      expect(messages).not.toHaveBeenCalled();
      delivery.connect.mockRejectedValueOnce(new Error('CodeClient offline'));
      expect(await exporter.export()).toBe(false);
      expect(messages).toHaveBeenLastCalledWith(
        expect.objectContaining({ title: 'Template Export Failed' }),
      );
      expect(getProject).not.toHaveBeenCalled();
      expect(reportError).not.toHaveBeenCalled();
    } finally {
      patches.dispose();
    }
    expect(MessageDialog.prototype.show).toBe(originalShow);
  });

  it('sends the complete catalog in one batch without requiring a project, folder or filesystem', async () => {
    const { commands, delivery, pick, messages, quickMessage } = helperDesktopFixture();
    expect(await new HelperLibraryExporter(delivery).export()).toBe(true);
    expect(delivery.sendGiveCommands).toHaveBeenCalledOnce();
    expect(pick).not.toHaveBeenCalled();
    expect(commands).toHaveLength(31);
    const functions = new Set(
      commands.map((command) => {
        const item = JSON.parse(command.slice(5));
        const payload = JSON.parse(
          item.components['minecraft:custom_data'].PublicBukkitValues['hypercube:codetemplatedata'],
        );
        const template = JSON.parse(decode(payload.code)) as CodeTemplate;
        return template.blocks.find((block) => block.block === 'func')?.data;
      }),
    );
    expect(functions).toEqual(new Set(DF_BASE_HELPER_DEFINITIONS.map((item) => item.functionName)));
    expect(messages).not.toHaveBeenCalled();
    expect(quickMessage).toHaveBeenLastCalledWith('Templates sent.', 2000);
  });

  it('reports connection failure without sending or reporting success', async () => {
    const { delivery, messages } = helperDesktopFixture();
    delivery.connect.mockRejectedValueOnce(new Error('offline'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await new HelperLibraryExporter(delivery).export()).toBe(false);
    expect(delivery.sendGiveCommands).not.toHaveBeenCalled();
    expect(messages).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ title: 'Template Export Failed' }),
    );
  });

  it.each(['invalid', 'oversized'] as const)(
    'rejects an %s final helper before creating any output',
    async (kind) => {
      const { compression, delivery, messages } = helperDesktopFixture();
      let decoded = 0;
      compression.gunzipSync.mockImplementation((value) =>
        ++decoded === DF_BASE_HELPER_DEFINITIONS.length
          ? Buffer.from(
              kind === 'invalid'
                ? '{}'
                : JSON.stringify({
                    blocks: [{ id: 'block', block: 'func' }],
                    oversized: 'x'.repeat(100_000),
                  }),
            )
          : gunzipSync(value),
      );
      vi.spyOn(console, 'error').mockImplementation(() => {});
      expect(await new HelperLibraryExporter(delivery).export()).toBe(false);
      expect(delivery.connect).not.toHaveBeenCalled();
      expect(delivery.sendGiveCommands).not.toHaveBeenCalled();
      expect(messages).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Template Export Failed' }),
      );
    },
  );

  it('enforces the encoded item-size limit before creating output', async () => {
    const { compression, delivery, messages } = helperDesktopFixture();
    compression.gzipSync.mockReturnValueOnce(Buffer.alloc(45_000));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await new HelperLibraryExporter(delivery).export()).toBe(false);
    expect(delivery.connect).not.toHaveBeenCalled();
    expect(delivery.sendGiveCommands).not.toHaveBeenCalled();
    expect(messages).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Template Export Failed',
        message: expect.stringContaining('safe Minecraft item size'),
      }),
    );
  });

  it('reports partial delivery as failure and permits an explicit retry', async () => {
    const { delivery, messages, commands } = helperDesktopFixture();
    delivery.sendGiveCommands.mockRejectedValueOnce(new Error('disconnected'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const exporter = new HelperLibraryExporter(delivery);
    expect(await exporter.export()).toBe(false);
    expect(messages).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        title: 'Template Export Failed',
        message: expect.stringContaining('Some template items may already have arrived'),
      }),
    );
    expect(await exporter.export()).toBe(true);
    expect(commands).toHaveLength(31);
  });

  it('prevents concurrent exports across reloads and suppresses completion if unloaded during delivery', async () => {
    const { delivery, messages, pick } = helperDesktopFixture();
    let finish: (() => void) | undefined;
    delivery.sendGiveCommands.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const exporter = new HelperLibraryExporter(delivery);
    const task = exporter.export();
    await vi.waitFor(() => expect(delivery.sendGiveCommands).toHaveBeenCalledOnce());
    expect(await exporter.export()).toBe(false);
    exporter.dispose();
    const replacement = new HelperLibraryExporter(delivery, DF_EXAMPLE_DEFINITIONS);
    expect(await replacement.export()).toBe(false);
    expect(pick).not.toHaveBeenCalled();
    finish!();
    expect(await task).toBe(false);
    expect(delivery.sendGiveCommands).toHaveBeenCalledOnce();
    expect(messages).not.toHaveBeenCalled();
    expect(await exporter.export()).toBe(false);
    expect(await replacement.export()).toBe(true);
  });
});
