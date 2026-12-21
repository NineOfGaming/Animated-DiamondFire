import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { compressNumberList } from '../df/serialization';
import { AnimationRuntime } from './animationRuntime';

const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const translated = [1, 0, 0, 7, 0, 1, 0, -3, 0, 0, 1, 2, 0, 0, 0, 1];
const stream = (frames: number[][]) =>
  gzipSync(frames.map((frame) => compressNumberList(frame)).join('')).toString('base64');
const model = 'Test';

function instance(runtime: AnimationRuntime, id: string, count: number) {
  const entities: Record<string, string> = {};
  for (let i = 0; i < count; i++) {
    const name = `node_${i}`,
      uuid = `entity:${id}:${i}`;
    entities[name] = uuid;
    runtime.entities.set(uuid, { tags: { [model]: name, model, model_id: id } });
  }
  runtime.set(`rig.${model}.${id}.entities`, entities);
  return entities;
}
function fixture(count = 1, features: string[] = []) {
  const runtime = new AnimationRuntime();
  runtime.defaultTarget = 'player:caller';
  runtime.set(`rig.${model}.nodes`, [{}]);
  runtime.set(
    `rig.${model}.node_ids`,
    Array.from({ length: count }, (_, i) => `node_${i}`),
  );
  runtime.set(`rig.${model}.anim.clip.length`, 1);
  runtime.set(`rig.${model}.anim.default.length`, 0);
  for (const type of ['locator', 'camera', 'interaction']) {
    runtime.set(`rig.${model}.${type}_ids`, features.includes(type) ? [type] : []);
    if (features.includes(type)) {
      runtime.set(
        `rig.${model}.anim.clip.${type}`,
        stream([
          [1, 2, 3, 4, 5],
          [6, 7, 8, 9, 10],
        ]),
      );
      runtime.set(`rig.${model}.anim.default.${type}`, stream([[1, 2, 3, 4, 5]]));
    }
  }
  for (let i = 0; i < count; i++) {
    runtime.set(`rig.${model}.anim.clip.node_${i}`, stream([identity, translated]));
    runtime.set(`rig.${model}.anim.default.node_${i}`, stream([identity]));
  }
  const entities = instance(runtime, 'one', count);
  return { runtime, entities };
}
const multiply = (left: number[], right: number[]) =>
  Array.from({ length: 16 }, (_, i) => {
    const row = Math.floor(i / 4),
      column = i % 4;
    return Array.from({ length: 4 }, (_, j) => left[row * 4 + j]! * right[j * 4 + column]!).reduce(
      (a, b) => a + b,
      0,
    );
  });

const rotation = ([x = 0, y = 0, z = 0, w = 1]: number[]) => [
  1 - 2 * y * y - 2 * z * z,
  2 * x * y - 2 * z * w,
  2 * x * z + 2 * y * w,
  0,
  2 * x * y + 2 * z * w,
  1 - 2 * x * x - 2 * z * z,
  2 * y * z - 2 * x * w,
  0,
  2 * x * z - 2 * y * w,
  2 * y * z + 2 * x * w,
  1 - 2 * x * x - 2 * y * y,
  0,
  0,
  0,
  0,
  1,
];
const compositions = [
  [1, 1, 1],
  [2, 3, 4],
  [0, -1, 0.5],
].flatMap((scale) =>
  [
    [0, 0, 0, 1],
    [0.2, 0.3, -0.4, 0.5],
  ].flatMap((left) =>
    [
      [0, 0, 0, 1],
      [-0.1, 0.5, 0.2, 0.4],
    ].map((right) => ({ scale, left, right })),
  ),
);

describe('encoded animation execution and work counts', () => {
  it('uses DF left-to-right math and nested grouping', () => {
    const runtime = new AnimationRuntime();
    expect(runtime.expression('%math(1+5*3)')).toBe('18');
    expect(runtime.expression('%math(1+%math(5*3))')).toBe('16');
    expect(runtime.expression('%math(0--2.5)')).toBe('2.5');
  });

  it.each(compositions)(
    'composes scale $scale with left $left and right $right',
    ({ scale, left, right }) => {
      const runtime = new AnimationRuntime();
      const actual = runtime
        .run('rig.composeMatrix', [undefined, [2, -3, 4], left, scale, right])
        .get('m')!.value as number[];
      const scaling = [scale[0]!, 0, 0, 0, 0, scale[1]!, 0, 0, 0, 0, scale[2]!, 0, 0, 0, 0, 1];
      const expected = multiply(multiply(rotation(left), scaling), rotation(right));
      expected[3] = 2;
      expected[7] = -3;
      expected[11] = 4;
      expected.forEach((value, i) => expect(actual[i]).toBeCloseTo(value, 10));
      expect(runtime.count('expression:math')).toBe(198);
    },
  );

  it('retains the composer defaults for omitted or incorrectly sized inputs', () => {
    const runtime = new AnimationRuntime();
    expect(runtime.run('rig.composeMatrix', [undefined]).get('m')!.value).toEqual(identity);
    expect(
      runtime.run('rig.composeMatrix', [undefined, [1, 2], [0, 0, 1], [7], []]).get('m')!.value,
    ).toEqual(identity);
  });

  it.each([5, 16])(
    'decodes %i-value streams once and shares their cache across callers',
    (width) => {
      const runtime = new AnimationRuntime();
      const values = Array.from({ length: width }, (_, i) => (i - 4) * 0.125);
      runtime.set(`rig.${model}.anim.clip.node`, stream([values, values.map((value) => -value)]));
      const first = runtime.run('rig.loadAnimation', [undefined, model, 'clip', 'node', 1, width]);
      expect(first.get('result')!.value).toEqual(values);
      const second = runtime.run('rig.loadAnimation', [undefined, model, 'clip', 'node', 2, width]);
      expect(second.get('result')!.value).toEqual(
        values.map((value) => (value === 0 ? 0 : -value)),
      );
      expect(runtime.count('call:rig.decodeMatrices')).toBe(1);
      expect(runtime.count('set:GzipDecompress')).toBe(1);
      expect(runtime.get(`rig.${model}.c.clip.node`) as unknown[]).toHaveLength(2);
    },
  );

  it('retains the encoding boundaries and 0.001 precision', () => {
    const runtime = new AnimationRuntime();
    const values = [-1056.832, -0.001, 0, 0.001, 1040.319];
    runtime.set(`rig.${model}.anim.clip.node`, stream([values]));
    expect(
      runtime.run('rig.loadAnimation', [undefined, model, 'clip', 'node', 1, 5]).get('result')!
        .value,
    ).toEqual(values);
  });

  it.each([1, 10, 64].flatMap((nodes) => [1, 5].map((instances) => ({ nodes, instances }))))(
    'shares decode work across $instances instances of $nodes nodes',
    ({ nodes, instances }) => {
      const { runtime } = fixture(nodes);
      for (let i = 0; i < instances; i++) {
        const id = i === 0 ? 'one' : `extra_${i}`;
        if (i) instance(runtime, id, nodes);
        runtime.run('rig.animate', [id, model, 'clip', 1]);
      }
      expect(runtime.count('frameCalculations')).toBe(instances);
      expect(runtime.count('call:rig.decodeMatrices')).toBe(nodes);
      expect(runtime.writes).toHaveLength(nodes * instances);
    },
  );

  it('accepts a normalized frame in the internal location helper', () => {
    const { runtime } = fixture(0, ['locator']);
    runtime.run('rig.animate.locationNodes', ['one', model, 'clip', 2, 1]);
    expect(runtime.get(`rig.${model}.one.locators.locator.transform`)).toEqual([6, 7, 8, 9, 10]);
    expect(runtime.count('frameCalculations')).toBe(0);
  });

  it.each([0, 1, 2, 7, 20])('normalizes tick %i once for display and location nodes', (tick) => {
    const { runtime, entities } = fixture(4, ['locator', 'camera', 'interaction']);
    runtime.run('rig.animate', ['one', model, 'clip', tick, 3]);
    const frame = tick % 2;
    for (const uuid of Object.values(entities)) {
      expect(runtime.entities.get(uuid)!.matrix).toEqual(frame ? translated : identity);
      expect(runtime.entities.get(uuid)!.interpolation).toBe(3);
    }
    for (const type of ['locator', 'camera', 'interaction']) {
      expect(runtime.get(`rig.${model}.one.${type}s.${type}.transform`)).toEqual(
        frame ? [6, 7, 8, 9, 10] : [1, 2, 3, 4, 5],
      );
    }
    expect(runtime.count('frameCalculations')).toBe(1);
    expect(runtime.targets()).toEqual(['player:caller']);
  });

  it.each(['default', 'players', 'entities', 'empty', 'selectionless'] as const)(
    'executes shared animation work once from %s selection',
    (selection) => {
      const { runtime, entities } = fixture(2);
      if (selection === 'players') runtime.selection = ['player:first', 'player:second'];
      if (selection === 'entities') runtime.selection = Object.values(entities);
      if (selection === 'empty') runtime.selection = [];
      if (selection === 'selectionless') runtime.defaultTarget = undefined;
      const expectedTargets = [...runtime.targets()];
      runtime.run('rig.animate', ['one', model, 'clip', 1]);
      for (const uuid of Object.values(entities))
        expect(runtime.entities.get(uuid)!.matrix).toEqual(translated);
      expect(runtime.count('set:GzipDecompress')).toBe(2);
      expect(runtime.count('frameCalculations')).toBe(1);
      // The existing wrapper does not retain an explicit empty-selection marker.
      if (selection !== 'empty') expect(runtime.targets()).toEqual(expectedTargets);
    },
  );

  it('preserves no-reset output selection, skips identical matrix writes and reuses decoded data', () => {
    const { runtime, entities } = fixture(2);
    runtime.run('rig.animate.noReset', ['one', model, 'clip', 0]);
    expect(runtime.targets()).toEqual(Object.values(entities));
    expect(runtime.writes).toHaveLength(2);
    runtime.run('rig.animate.noReset', ['one', model, 'clip', 0]);
    expect(runtime.writes).toHaveLength(2);
    expect(runtime.targets()).toEqual([]);
    runtime.run('rig.animate.noReset', ['one', model, 'clip', 1]);
    expect(runtime.writes).toHaveLength(4);
    expect(runtime.count('call:rig.decodeMatrices')).toBe(2);
  });

  it('keeps instance offsets out of the model-shared decode cache and observes same-frame removal', () => {
    const { runtime, entities } = fixture();
    const second = instance(runtime, 'two', 1);
    const offset = [2, 0.2, 0, 10, 0, 3, -0.5, -4, 0, 0, 0, 8, 0.1, 0, 0, 1];
    runtime.set(`rig.${model}.one.node_0.offsetMatrix`, offset);
    runtime.run('rig.animate', ['one', model, 'clip', 1]);
    const actual = runtime.entities.get(entities.node_0!)!.matrix!;
    multiply(translated, offset).forEach((value, i) => expect(actual[i]).toBeCloseTo(value, 10));
    runtime.run('rig.animate', ['two', model, 'clip', 1]);
    expect(runtime.entities.get(second.node_0!)!.matrix).toEqual(translated);
    expect(runtime.get(`rig.${model}.c.clip.node_0`)).toEqual([identity, translated]);
    runtime.selection = [entities.node_0!];
    runtime.run('rig.removeOffset', []);
    expect(runtime.get(`rig.${model}.one.node_0.offsetMatrix`)).toBeUndefined();
    runtime.run('rig.animate', ['one', model, 'clip', 1]);
    expect(runtime.entities.get(entities.node_0!)!.matrix).toEqual(translated);
    expect(runtime.count('call:rig.decodeMatrices')).toBe(1);
  });

  it('preserves full offset-matrix products with fewer nested math expressions', () => {
    const { runtime, entities } = fixture();
    runtime.set(`rig.${model}.c.clip.node_0`, [identity, translated]);
    const offset = [1, -0.2, 0, 3, 0.5, 2, 0, -7, 0, 0, 0, 0, 0.1, 0.3, 0, 1];
    runtime.set(`rig.${model}.one.node_0.offsetMatrix`, offset);
    runtime.run('rig.animate.noReset', ['one', model, 'clip', 1]);
    const actual = runtime.entities.get(entities.node_0!)!.matrix!;
    multiply(translated, offset).forEach((value, i) => expect(actual[i]).toBeCloseTo(value, 10));
    expect(runtime.count('expression:math')).toBe(66); // frame count, wrapped index and 64 matrix expressions
  });

  it('keeps default pose and validation behavior', () => {
    const { runtime, entities } = fixture();
    runtime.run('rig.animate', ['one', model, 'default', 400]);
    expect(runtime.entities.get(entities.node_0!)!.matrix).toEqual(identity);
    runtime.selection = ['player:before'];
    const calls = runtime.count('frameCalculations');
    runtime.run('rig.animate.noReset', ['one', 'missing', 'clip', 0]);
    expect(runtime.messages.at(-1)).toContain('does not exist');
    expect(runtime.targets()).toEqual(['player:before']);
    expect(runtime.count('frameCalculations')).toBe(calls);
    runtime.run('rig.animate.noReset', ['one', model, 'missing', 0]);
    expect(runtime.messages.at(-1)).toContain('does not have animation');
    expect(runtime.count('frameCalculations')).toBe(calls);
  });

  it('handles location-only and no-applicable-stream updates without creating display writes', () => {
    const { runtime } = fixture(0, ['locator']);
    runtime.run('rig.animate', ['one', model, 'clip', 1]);
    expect(runtime.get(`rig.${model}.one.locators.locator.transform`)).toEqual([6, 7, 8, 9, 10]);
    expect(runtime.writes).toEqual([]);
    runtime.set(`rig.${model}.anim.empty.length`, 0);
    runtime.run('rig.animate', ['one', model, 'empty', 0]);
    expect(runtime.calls.filter((call) => call.name === 'rig.updateLocator')).toHaveLength(1);
    expect(runtime.writes).toEqual([]);
  });
});
