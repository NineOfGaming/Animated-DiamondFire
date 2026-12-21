import { gunzipSync, gzipSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { renderBlueprintAnimations, validateAnimationSources } from '../animatedJava/animations';
import type { RenderedAnimation } from '../animatedJava/exportTypes';
import { readVanillaDisplay } from '../animatedJava/vanillaDisplays';
import { serializeAnimations } from '../df/animations';
import { buildBlueprintTemplate } from '../df/blueprintTemplate';
import { defaultMatrix, rigFixture, vanillaRigFixture } from './fixtures';

const gzipBase64 = (value: string) => gzipSync(value).toString('base64');
function decodePoses(value: string) {
  const encoded = gunzipSync(Buffer.from(value, 'base64')).toString();
  expect(encoded.length % 48).toBe(0);
  return Array.from({ length: encoded.length / 48 }, (_, frame) =>
    Array.from({ length: 16 }, (_, element) => {
      const i = frame * 48 + element * 3;
      return (
        (encoded.charCodeAt(i) -
          64 +
          (encoded.charCodeAt(i + 1) - 64) * 128 +
          (encoded.charCodeAt(i + 2) - 64) * 16384) /
        1000
      );
    }),
  );
}

function sourceAnimation() {
  return {
    name: 'animation.model.wave',
    length: 0.15,
    animators: {},
    selected: false,
    playing: false,
    start_delay: '',
    loop_delay: '',
    anim_time_update: '',
    blend_weight: '',
  };
}
function renderedAnimation(): RenderedAnimation {
  const turned = [0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 2, 0, 10, 20, 30, 1];
  return {
    name: 'animation.model.wave',
    duration: 4,
    frames: [
      { time: 0, node_transforms: { bone: { matrix: [...defaultMatrix] } } },
      { time: 0.05, node_transforms: {} },
      { time: 0.1, node_transforms: { bone: { matrix: { elements: turned } } } },
      { time: 0.15, node_transforms: {} },
    ],
  };
}

describe('DiamondFire animation serialization (migrated sparse pose accumulation)', () => {
  it('exports default and animated transforms for vanilla displays under structural groups', () => {
    const rig = vanillaRigFixture();
    const animation = renderedAnimation();
    animation.frames[2]!.node_transforms = { item: animation.frames[2]!.node_transforms.bone! };
    const { data } = serializeAnimations([animation], rig.nodes, gzipBase64);
    expect(Object.keys(data.wave!.nodes)).toEqual(['diamond', 'stairs']);
    expect(decodePoses(data.wave!.nodes.diamond!)[2]).toEqual([
      0, -1, 0, 10, 1, 0, 0, 20, 0, 0, 2, 30, 0, 0, 0, 1,
    ]);
    expect(decodePoses(data.wave!.nodes.stairs!)[2]).toEqual([
      1, 0, 0, 2, 0, 1, 0, 3, 0, 0, 1, 4, 0, 0, 0, 1,
    ]);
    const { template, requiresResourcePack, nodeCount } = buildBlueprintTemplate(
      rig,
      'default',
      'Model',
      'minecraft:white_dye',
      (value) => gzipSync(value),
      (value) => Buffer.from(value).toString('base64'),
      [animation],
    );
    expect(requiresResourcePack).toBe(false);
    expect(nodeCount).toBe(2);
    const spawn = template.blocks.find(
      (block) => block.args?.items?.[0]?.item.data.name === 'default',
    );
    expect(
      spawn?.args?.items
        ?.filter((entry) => entry.item.id === 'txt')
        .map((entry) => entry.item.data.name),
    ).toEqual(['diamond', expect.any(String), 'stairs', expect.any(String)]);
  });

  it('normalizes vanilla block states without changing the rendered/source node', () => {
    const node = {
      ...vanillaRigFixture().nodes.block,
      block: 'oak_stairs[ facing = east, half = top ]',
    };
    const before = JSON.stringify(node);
    expect(readVanillaDisplay(node)).toEqual({
      type: 'block_display',
      block: 'oak_stairs[facing=east,half=top]',
    });
    expect(JSON.stringify(node)).toBe(before);
  });

  it('encodes every tick, carries sparse poses forward and retains translation, rotation and scale', () => {
    const animation = renderedAnimation();
    const before = JSON.stringify(animation);
    const rig = rigFixture();
    Reflect.set(rig.nodes, 'still', { ...rig.nodes.bone, uuid: 'still', name: 'still' });
    const { data, nameMapping } = serializeAnimations([animation], rig.nodes, gzipBase64);
    const poses = decodePoses(data.wave!.nodes.body!);
    expect(data.wave!.length).toBe(4);
    expect(poses).toEqual([
      [1, 0, 0, 2, 0, 1, 0, 3, 0, 0, 1, 4, 0, 0, 0, 1],
      [1, 0, 0, 2, 0, 1, 0, 3, 0, 0, 1, 4, 0, 0, 0, 1],
      [0, -1, 0, 10, 1, 0, 0, 20, 0, 0, 2, 30, 0, 0, 0, 1],
      [0, -1, 0, 10, 1, 0, 0, 20, 0, 0, 2, 30, 0, 0, 0, 1],
    ]);
    expect(decodePoses(data.wave!.nodes.still!)).toEqual(Array.from({ length: 4 }, () => poses[0]));
    expect(nameMapping).toEqual([{ source: 'animation.model.wave', exported: 'wave' }]);
    expect(JSON.stringify(animation)).toBe(before);
  });

  it('reserves the spawn pose and resolves exported name collisions without renaming source clips', () => {
    const animations = ['animation.model.walk', 'walk', 'default', '__proto__'].map((name) => ({
      ...renderedAnimation(),
      name,
    }));
    const { data, nameMapping } = serializeAnimations(animations, rigFixture().nodes, gzipBase64);
    expect(Object.keys(data)).toEqual(['walk', 'walk_2', 'default_2', '__proto__']);
    expect(nameMapping.map((item) => item.exported)).toEqual(Object.keys(data));
    expect(animations.map((item) => item.name)).toEqual([
      'animation.model.walk',
      'walk',
      'default',
      '__proto__',
    ]);
  });

  it('adds clips alongside the real bind pose in the existing initializer format', () => {
    const { template, animationNames } = buildBlueprintTemplate(
      rigFixture(),
      'default',
      'Model',
      'minecraft:white_dye',
      (value) => gzipSync(value),
      (value) => Buffer.from(value).toString('base64'),
      [renderedAnimation()],
    );
    const entries = template.blocks
      .filter((block) => block.action === 'CreateList')
      .map((block) => block.args?.items ?? [])
      .filter((items) => ['default', 'wave'].includes(String(items[0]?.item.data.name)));
    expect(entries.map((items) => [items[0]?.item.data.name, items[1]?.item.data.name])).toEqual([
      ['default', '1'],
      ['wave', '4'],
    ]);
    expect(animationNames).toEqual([{ source: 'animation.model.wave', exported: 'wave' }]);
  });
});

describe('AJ 1.11 animation adapter contracts', () => {
  it('uses the exposed sampler with its receiver and validates its 20 Hz sparse frames', async () => {
    const animation = renderedAnimation();
    const project = { animations: [sourceAnimation()] } as unknown as ModelProject;
    const rig = rigFixture();
    const api = {
      renderProjectAnimations: vi.fn(async function (
        this: object,
        candidate: unknown,
        input: unknown,
      ) {
        expect(this).toBe(api);
        expect(candidate).toBe(project);
        expect(input).toBe(rig);
        return [animation];
      }),
    };
    expect(await renderBlueprintAnimations(api, project, rig)).toEqual([animation]);
    expect(api.renderProjectAnimations).toHaveBeenCalledOnce();
  });

  it.each(['duration', 'rate', 'count'] as const)(
    'rejects incompatible %s output',
    async (kind) => {
      const animation = renderedAnimation();
      if (kind === 'duration') animation.duration = 3;
      if (kind === 'rate') animation.frames[1]!.time = 0.1;
      const api = {
        renderProjectAnimations: vi.fn(async () => (kind === 'count' ? [] : [animation])),
      };
      await expect(
        renderBlueprintAnimations(
          api,
          { animations: [sourceAnimation()] } as unknown as ModelProject,
          rigFixture(),
        ),
      ).rejects.toThrow();
    },
  );

  it('keeps sampled poses while ignoring unsupported frame/node events and preserving the sampler output', async () => {
    const baseline = serializeAnimations([renderedAnimation()], rigFixture().nodes, gzipBase64);
    const animation = renderedAnimation();
    Object.assign(animation.frames[0]!, {
      function: 'IGNORED_FRAME',
      function_execute_condition: 'IGNORED_CONDITION',
      variants: ['IGNORED_VARIANT'],
      texture_slots: { slot: 'IGNORED_TEXTURE' },
    });
    animation.frames[0]!.node_transforms.bone!.function = 'IGNORED_NODE';
    const before = JSON.stringify(animation);
    const api = { renderProjectAnimations: vi.fn(async () => [animation]) };
    const output = await renderBlueprintAnimations(
      api,
      { animations: [sourceAnimation()] } as unknown as ModelProject,
      rigFixture(),
    );
    expect(serializeAnimations(output, rigFixture().nodes, gzipBase64)).toEqual(baseline);
    expect(JSON.stringify(animation)).toBe(before);
  });

  it('reaches the native interpolation reset with an empty pass after sampling fails, then rethrows the original error', async () => {
    const error = new Error('bad keyframe');
    let interpolation = true;
    const api = {
      renderProjectAnimations: vi.fn(async (project: unknown) => {
        interpolation = false;
        if ((project as ModelProject).animations.length) throw error;
        interpolation = true;
        return [];
      }),
    };
    const rig = rigFixture();
    await expect(
      renderBlueprintAnimations(
        api,
        { animations: [sourceAnimation()] } as unknown as ModelProject,
        rig,
      ),
    ).rejects.toBe(error);
    expect(interpolation).toBe(true);
    expect(api.renderProjectAnimations).toHaveBeenLastCalledWith({ animations: [] }, rig);
  });

  it('retains both errors when native reset also fails', async () => {
    const error = new Error('bad keyframe');
    const resetError = new Error('reset failed');
    const api = {
      renderProjectAnimations: vi
        .fn()
        .mockRejectedValueOnce(error)
        .mockRejectedValueOnce(resetError),
    };
    await expect(
      renderBlueprintAnimations(
        api,
        { animations: [sourceAnimation()] } as unknown as ModelProject,
        rigFixture(),
      ),
    ).rejects.toMatchObject({ errors: [error, resetError] });
  });

  it('allows unsupported optional effects/timing metadata and keeps source validation for invalid lengths', () => {
    const animation = sourceAnimation();
    expect(() => validateAnimationSources([animation as unknown as BBAnimation])).not.toThrow();
    for (const key of ['start_delay', 'loop_delay', 'anim_time_update', 'blend_weight']) {
      expect(() =>
        validateAnimationSources([{ ...animation, [key]: '2' } as unknown as BBAnimation]),
      ).not.toThrow();
    }
    expect(() =>
      validateAnimationSources([{ ...animation, anim_time_update: '0' } as unknown as BBAnimation]),
    ).not.toThrow();
    expect(() =>
      validateAnimationSources([
        {
          ...animation,
          start_delay: '0.0',
          loop_delay: '0.0',
          blend_weight: '1.0',
        } as unknown as BBAnimation,
      ]),
    ).not.toThrow();
    expect(() =>
      validateAnimationSources([
        { ...animation, excluded_nodes: [{ value: 'bone' }] } as unknown as BBAnimation,
      ]),
    ).not.toThrow();
    expect(() =>
      validateAnimationSources([
        {
          ...animation,
          animators: { effects: { keyframes: [{ channel: 'function' }] } },
        } as unknown as BBAnimation,
      ]),
    ).not.toThrow();
    expect(() =>
      validateAnimationSources([{ ...animation, length: -1 } as unknown as BBAnimation]),
    ).toThrow('length');
  });
});
