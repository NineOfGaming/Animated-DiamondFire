// Animation naming and sparse-pose accumulation adapted from animated-java-df/src/systems/df/dfexporter.ts (AGPL-3.0-or-later).
import type {
  RenderedAnimation,
  RenderedNode,
  RenderedTransform,
} from '../animatedJava/exportTypes';
import { localize } from '../lang';
import { errorMessage } from '../utils';
import { compressMatrix, compressNumberList } from './serialization';
import type { RawAnimationData } from './templates/codeTemplateBuilder';

export function encodeNodeTransform(
  node: RenderedNode,
  transform: RenderedTransform,
  label: string,
): string {
  if (['locator', 'camera', 'interaction'].includes(node.type)) {
    if (transform.pos?.length !== 3 || transform.head_rot?.length !== 2)
      throw new Error(localize('error.df.animations.missing_location_rotation_for', { label }));
    return compressNumberList([...transform.pos, ...transform.head_rot]);
  }
  return encodeTransform(transform, label);
}

function encodeTransform(transform: RenderedTransform, label: string): string {
  const raw = transform.matrix;
  const matrix = Array.isArray(raw) ? raw : raw?.elements;
  if (!matrix)
    throw new Error(localize('error.df.animations.the_transform_for_is_missing', { label }));
  try {
    return compressMatrix(matrix);
  } catch (cause) {
    throw new Error(
      localize('error.df.animations.invalid_transform_for', { label, detail: errorMessage(cause) }),
      { cause },
    );
  }
}

export function serializeAnimations(
  animations: readonly RenderedAnimation[],
  nodes: Record<string, RenderedNode>,
  gzipBase64: (value: string) => string,
) {
  const data: RawAnimationData = Object.create(null) as RawAnimationData;
  const names = new Set(['default']);
  const nameMapping: Array<{ source: string; exported: string }> = [];
  for (const animation of animations) {
    const trimmed = animation.name.trim();
    const withoutPrefix = trimmed.startsWith('animation.model.')
      ? trimmed.slice('animation.model.'.length)
      : trimmed;
    const baseName = withoutPrefix || trimmed || 'animation';
    if (/[\x00-\x1f%]/.test(baseName))
      throw new Error(
        localize(
          'error.df.animations.animation_contains_control_characters_or_percent_codes_that_diamondfire_cannot',
          { name: animation.name },
        ),
      );
    let name = baseName;
    let suffix = 2;
    while (names.has(name)) name = `${baseName}_${suffix++}`;
    names.add(name);
    nameMapping.push({ source: animation.name, exported: name });
    const encoded: Record<string, string> = Object.create(null) as Record<string, string>;
    for (const [uuid, node] of Object.entries(nodes)) {
      if (node.type === 'struct' || node.type === 'null_object') continue;
      if (animation.modified_nodes && !Object.hasOwn(animation.modified_nodes, uuid)) continue;
      const label = localize(node.type === 'bone' ? 'error.context.bone' : 'error.context.node', {
        name: node.name,
      });
      let last = encodeNodeTransform(node, node.default_transform, label);
      const frames: string[] = [];
      for (const frame of animation.frames) {
        const transform = frame.node_transforms[uuid];
        if (transform)
          last = encodeNodeTransform(
            node,
            transform,
            localize('error.context.animation', { label, name: animation.name }),
          );
        frames.push(last);
      }
      encoded[node.name] = gzipBase64(frames.join(''));
    }
    data[name] = { length: animation.duration, nodes: encoded };
  }
  return { data, nameMapping };
}
