import assert from 'node:assert/strict';
import { gzipSync, gunzipSync } from 'node:zlib';
import { compressNumberList } from '../df/serialization';
import { buildHelperTemplate } from '../df/templates/baseTemplates';
import { buildCodeTemplate, type RawAnimationData } from '../df/templates/codeTemplateBuilder';
import { DF_EXAMPLE_DEFINITIONS } from '../df/templates/exampleDefinitions';
import type { CodeBlock, CodeItem } from '../df/templates/types';
import { AnimationRuntime } from './animationRuntime';

type Cell = { value: unknown };
type Frame = Map<string, Cell>;
type Thread = { run: Generator<number>; at: number };

/** Run the generated initializer, encoded helpers and playback examples with a bounded
 * tick scheduler. Spawning and Minecraft rendering are outside this fixture. */
export class PlaybackRuntime {
  readonly animation = new AnimationRuntime();
  readonly templates = new Map(
    DF_EXAMPLE_DEFINITIONS.map((d) => [
      d.functionName,
      buildHelperTemplate(d, (s) => gunzipSync(Buffer.from(s, 'base64')).toString()),
    ]),
  );
  readonly threads: Thread[] = [];
  readonly trace: Array<{
    tick: number;
    id: string;
    clip: string;
    frame: number;
    interpolation: number;
    pose: number | undefined;
  }> = [];
  tick = 0;
  private steps = 0;

  constructor() {
    const r = this.animation;
    const clips: RawAnimationData = {};
    for (const [clip, frames] of Object.entries({
      first: [0, 4, 8],
      second: [20, 30],
      single: [42],
      one_second: Array.from({ length: 21 }, (_, tick) => tick),
    })) {
      const matrices = frames.map((x) => [1, 0, 0, x, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
      clips[clip] = {
        length: frames.length,
        nodes: { node: gzipSync(matrices.map(compressNumberList).join('')).toString('base64') },
      };
    }
    r.templates.set(
      'rig.init.Test',
      buildCodeTemplate(
        {
          model_name: 'Test',
          item_material: 'minecraft:stone',
          nodes: { node: { name: 'node', type: 'item_display' } },
        },
        clips,
        {},
      ),
    );
    r.run('rig.init.rig', ['Test']);
    for (const id of ['one', 'two']) {
      const uuid = `entity:Test:${id}`;
      r.entities.set(uuid, { tags: { Test: 'node', model: 'Test', model_id: id } });
      r.set(`rig.Test.${id}.entities`, { node: uuid });
    }
  }
  private reference(item: CodeItem, frame: Frame): Cell {
    const key = this.animation.expression(item.data.name, frame);
    const storage = item.data.scope === 'unsaved' ? this.animation.globals : frame;
    if (!storage.has(key)) storage.set(key, { value: undefined });
    return storage.get(key)!;
  }
  private read(item: CodeItem, frame: Frame): unknown {
    if (item.id === 'var') return structuredClone(this.reference(item, frame).value);
    if (item.id === 'num') return Number(this.animation.expression(item.data.name, frame));
    throw new Error(`Unsupported playback item ${item.id}`);
  }
  private *execute(blocks: CodeBlock[], from: number, to: number, frame: Frame): Generator<number> {
    for (let i = from; i < to; i++) {
      assert.ok(++this.steps < 10_000, 'Playback exceeded execution bound');
      const b = blocks[i]!;
      const items = (b.args?.items ?? [])
        .filter((e) => e.item.id !== 'bl_tag')
        .sort((a, b) => a.slot - b.slot)
        .map((e) => e.item);
      const get = (index: number) => this.read(items[index]!, frame);
      if (b.block === 'repeat') {
        assert.equal(blocks[i + 1]?.direct, 'open');
        let depth = 1,
          close = i + 2;
        for (; close < to; close++) {
          if (blocks[close]!.id === 'bracket') depth += blocks[close]!.direct === 'open' ? 1 : -1;
          if (!depth) break;
        }
        assert.ok(close < to);
        if (b.action === 'ForEach') {
          for (const value of get(1) as unknown[]) {
            this.reference(items[0]!, frame).value = structuredClone(value);
            yield* this.execute(blocks, i + 2, close, frame);
          }
        } else if (b.action === ' Range ') {
          const last = Number(get(2));
          for (let value = Number(get(1)); value <= last; value++) {
            this.reference(items[0]!, frame).value = value;
            yield* this.execute(blocks, i + 2, close, frame);
          }
        } else if (b.action === 'While') {
          assert.equal(b.subAction, '=');
          while (get(0) === get(1)) yield* this.execute(blocks, i + 2, close, frame);
        } else throw new Error(`Unsupported repeat ${b.action}`);
        i = close;
      } else if (b.block === 'select_obj') {
        assert.equal(b.action, 'Reset');
        this.animation.selection = null;
      } else if (b.block === 'set_var') {
        const writes = this.animation.selection?.length ?? 1;
        for (let target = 0; target < writes; target++) {
          if (b.action === '=') this.reference(items[0]!, frame).value = get(1);
          else if (b.action === '+=')
            this.reference(items[0]!, frame).value = Number(get(0)) + Number(get(1));
          else throw new Error(`Unsupported assignment ${b.action}`);
        }
      } else if (b.block === 'call_func') {
        assert.equal(b.data, 'rig.animate');
        const args = items.map((item) => this.read(item, frame));
        this.animation.run('rig.animate', args);
        const [id, , clip, index, interpolation] = args;
        this.trace.push({
          tick: this.tick,
          id: String(id),
          clip: String(clip),
          frame: Number(index),
          interpolation: Number(interpolation),
          pose: this.animation.entities.get(`entity:Test:${id}`)?.matrix?.[3],
        });
      } else if (b.block === 'control') {
        assert.equal(b.action, 'Wait');
        yield Number(get(0));
      } else throw new Error(`Unsupported example block ${b.block}`);
    }
  }
  play(name: string, args: unknown[]) {
    const template = this.templates.get(name)!;
    assert.ok(template, `Unknown example ${name}`);
    const frame: Frame = new Map();
    const parameters = template.blocks[0]!.args!.items!.filter((e) => e.item.id === 'pn_el').sort(
      (a, b) => a.slot - b.slot,
    );
    parameters.forEach((p, i) =>
      frame.set(
        String(p.item.data.name),
        p.item.data.type === 'var' ? (args[i] as Cell) : { value: structuredClone(args[i]) },
      ),
    );
    this.threads.push({
      at: this.tick,
      run: this.execute(template.blocks, 1, template.blocks.length, frame),
    });
  }
  advance(ticks = 0) {
    const target = this.tick + ticks;
    while (true) {
      this.threads.sort((a, b) => a.at - b.at);
      const thread = this.threads[0];
      if (!thread || thread.at > target) break;
      this.threads.shift();
      this.tick = thread.at;
      const next = thread.run.next();
      if (!next.done) {
        assert.equal(next.value, 1, 'Playback must wait one tick per frame');
        thread.at = this.tick + next.value;
        this.threads.push(thread);
      }
    }
    this.tick = target;
  }
}
