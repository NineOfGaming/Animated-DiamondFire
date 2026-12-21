import { gunzipSync, gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { prepareCodeClientTemplate } from '../df/templatePayload';
import { DF_EXAMPLE_DEFINITIONS } from '../df/templates/exampleDefinitions';
import { getTemplateLength } from '../df/templates/templateLength';
import { completeTemplateFormat } from '../df/templates/templateFormat';
import { assertCurrentTemplate } from './templateAssertions';
import { PlaybackRuntime } from './playbackRuntime';

const frames = (r: PlaybackRuntime, id = 'one') =>
  r.trace.filter((c) => c.id === id).map((c) => [c.tick, c.clip, c.frame]);

describe('small, independent playback examples', () => {
  it('loads three encoded examples, completes their format and respects all limits', () => {
    const r = new PlaybackRuntime();
    expect(DF_EXAMPLE_DEFINITIONS).toHaveLength(3);
    for (const d of DF_EXAMPLE_DEFINITIONS) {
      const template = r.templates.get(d.functionName)!;
      const payload = JSON.parse(d.codetemplateData.slice(1, -1));
      expect(payload.version).toBe(2);
      const stored = completeTemplateFormat(
        JSON.parse(gunzipSync(Buffer.from(payload.code, 'base64')).toString()),
      );
      assertCurrentTemplate(stored, `${d.functionName} stored`);
      assertCurrentTemplate(template, d.functionName);
      const kind = d.functionName === 'example.rig.loop' ? 'process' : 'func';
      expect(stored.blocks[0]!.block).toBe(kind);
      expect(template.blocks[0]!.block).toBe(kind);
      expect(stored.blocks.slice(1)).toEqual(template.blocks.slice(1));
      const parametersOf = (header: (typeof template.blocks)[number]) =>
        header.args!.items!.filter((entry) => entry.item.id === 'pn_el');
      expect(parametersOf(stored.blocks[0]!)).toEqual(parametersOf(template.blocks[0]!));
      expect(getTemplateLength(template)).toBeLessThanOrEqual(16);
      const prepared = prepareCodeClientTemplate({ template, templateName: d.templateName }, (s) =>
        gzipSync(s),
      );
      expect(prepared.payload.version).toBe(2);
      const parameters = template.blocks[0]!.args!.items!.filter((e) => e.item.id === 'pn_el').map(
        (e) => e.item.data,
      );
      expect(parameters[0]).toMatchObject({ type: 'txt', description: 'Instance ID' });
      expect(parameters.some((p) => p.name === 'loc')).toBe(false);
      expect(template.blocks.filter((b) => b.block === 'call_func').map((b) => b.data)).toEqual([
        'rig.animate',
      ]);
      expect(template.blocks.every((b) => b.block !== 'start_process')).toBe(true);
      for (const b of template.blocks.filter((b) => b.block === 'set_var'))
        expect(b.args!.items![0]!.item.data).toMatchObject({ scope: 'line', name: 'frame' });
    }
  });

  it('uses the valid paper item model for the sequence icon and encoded header', () => {
    const d = DF_EXAMPLE_DEFINITIONS.find((d) => d.functionName === 'example.rig.sequence')!;
    expect(d.icon.model).toBe('minecraft:paper');
    const header = new PlaybackRuntime().templates.get(d.functionName)!.blocks[0]!;
    expect(header.args!.items!.find((e) => e.slot === 0)!.item.data.item).toContain(
      '"minecraft:item_model":"minecraft:paper"',
    );
  });

  it('uses length directly for the final pose and wraps on the next frame', () => {
    const r = new PlaybackRuntime();
    for (const [clip, length, start, end] of [
      ['first', 2, 0, 8],
      ['second', 1, 20, 30],
      ['single', 0, 42, 42],
      ['one_second', 20, 0, 20],
    ] as const) {
      expect(r.animation.get(`rig.Test.anim.${clip}.length`)).toBe(length);
      r.animation.run('rig.animate', ['one', 'Test', clip, length]);
      expect(r.animation.entities.get('entity:Test:one')!.matrix![3]).toBe(end);
      r.animation.run('rig.animate', ['one', 'Test', clip, length + 1]);
      expect(r.animation.entities.get('entity:Test:one')!.matrix![3]).toBe(start);
    }
  });

  it('passes length directly to Range and plays all 21 frames of a 20-tick animation', () => {
    const r = new PlaybackRuntime();
    for (const name of ['example.rig.once', 'example.rig.sequence']) {
      const range = r.templates.get(name)!.blocks.find((block) => block.action === ' Range ')!;
      expect(range.args!.items!.find((entry) => entry.slot === 2)!.item).toMatchObject({
        id: 'var',
        data: { scope: 'unsaved', name: 'rig.%var(model).anim.%var(animation).length' },
      });
    }
    r.play('example.rig.once', ['one', 'Test', 'one_second']);
    r.advance(21);
    expect(r.trace.map((c) => [c.frame, c.pose])).toEqual(
      Array.from({ length: 21 }, (_, tick) => [tick, tick]),
    );
    expect(r.threads).toHaveLength(0);
  });

  it('plays every frame once, waits through the final frame and holds the last pose', () => {
    const r = new PlaybackRuntime();
    r.play('example.rig.once', ['one', 'Test', 'first']);
    r.advance(2);
    expect(frames(r)).toEqual([
      [0, 'first', 0],
      [1, 'first', 1],
      [2, 'first', 2],
    ]);
    expect(r.threads).toHaveLength(1);
    expect(r.trace.every((c) => c.interpolation === 1)).toBe(true);
    r.advance(1);
    expect(r.threads).toHaveLength(0);
    expect(r.animation.entities.get('entity:Test:one')!.matrix![3]).toBe(8);
    expect(r.animation.count('call:rig.decodeMatrices')).toBe(1);
  });

  it('plays a sequence directly, with complete frames and no extra pause between clips', () => {
    const r = new PlaybackRuntime();
    r.play('example.rig.sequence', ['one', 'Test', ['first', 'second', 'single']]);
    r.advance(6);
    expect(frames(r)).toEqual([
      [0, 'first', 0],
      [1, 'first', 1],
      [2, 'first', 2],
      [3, 'second', 0],
      [4, 'second', 1],
      [5, 'single', 0],
    ]);
    expect(r.animation.entities.get('entity:Test:one')!.matrix![3]).toBe(42);
    expect(r.threads).toHaveLength(0);
  });

  it('lets Core wrap loop frames and stops on the next tick through the caller variable', () => {
    const r = new PlaybackRuntime(),
      playing = { value: 1 };
    r.play('example.rig.loop', ['one', 'Test', 'first', playing]);
    r.advance(4);
    expect(r.trace.map((c) => c.frame)).toEqual([0, 1, 2, 3, 4]);
    expect(r.trace.map((c) => c.pose)).toEqual([0, 4, 8, 0, 4]);
    playing.value = 0;
    r.advance(3);
    expect(r.trace).toHaveLength(5);
    expect(r.threads).toHaveLength(0);
    expect(r.animation.entities.get('entity:Test:one')!.matrix![3]).toBe(4);
    expect([...r.animation.globals.keys()].some((key) => /example|runCounter/.test(key))).toBe(
      false,
    );
  });

  it.each(['once', 'sequence', 'loop'])('plays a one-frame %s clip', (mode) => {
    const r = new PlaybackRuntime(),
      playing = { value: 1 };
    r.play(`example.rig.${mode}`, [
      'one',
      'Test',
      mode === 'sequence' ? ['single'] : 'single',
      playing,
    ]);
    r.advance(2);
    expect(r.trace).toHaveLength(mode === 'loop' ? 3 : 1);
    expect(r.trace.every((c) => c.pose === 42)).toBe(true);
    playing.value = 0;
    r.advance(1);
    expect(r.threads).toHaveLength(0);
  });

  it('does not start a loop when the control variable is zero', () => {
    const r = new PlaybackRuntime();
    r.play('example.rig.loop', ['one', 'Test', 'first', { value: 0 }]);
    r.advance(3);
    expect(r.trace).toHaveLength(0);
    expect(r.threads).toHaveLength(0);
  });

  it('handles an empty sequence without starting playback', () => {
    const r = new PlaybackRuntime();
    r.play('example.rig.sequence', ['one', 'Test', []]);
    r.advance();
    expect(r.trace).toHaveLength(0);
    expect(r.threads).toHaveLength(0);
  });

  it('keeps per-call frames and caller controls independent across two instances', () => {
    const r = new PlaybackRuntime(),
      first = { value: 1 },
      second = { value: 1 };
    r.play('example.rig.loop', ['one', 'Test', 'first', first]);
    r.play('example.rig.loop', ['two', 'Test', 'second', second]);
    r.advance(1);
    first.value = 0;
    r.advance(2);
    expect(frames(r, 'one')).toHaveLength(2);
    expect(frames(r, 'two').map((f) => f[2])).toEqual([0, 1, 2, 3]);
    expect(r.threads).toHaveLength(1);
    second.value = 0;
    r.advance(1);
    expect(r.threads).toHaveLength(0);
  });

  it.each([[], ['entity:Test:one', 'entity:Test:two']].map((selection) => ({ selection })))(
    'advances loop counters once with incoming selection $selection',
    ({ selection }) => {
      const r = new PlaybackRuntime(),
        playing = { value: 1 };
      r.animation.selection = selection;
      r.play('example.rig.loop', ['one', 'Test', 'first', playing]);
      r.advance(2);
      expect(r.trace.map((c) => c.frame)).toEqual([0, 1, 2]);
      playing.value = 0;
      r.advance(1);
      expect(r.threads).toHaveLength(0);
    },
  );
});
