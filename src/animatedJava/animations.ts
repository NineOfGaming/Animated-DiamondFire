import { localize } from '../lang';
import { isRecord } from '../utils';
import type { RenderedAnimation } from './exportTypes';
import { type AnimatedJavaApi } from './types';

export function validateAnimationSources(animations: readonly BBAnimation[]): void {
  for (const animation of animations) {
    if (!Number.isFinite(animation.length) || animation.length < 0)
      throw new Error(
        localize('error.animated_java.animations.animation_has_an_invalid_length', {
          name: animation.name,
        }),
      );
  }
}

/** AJ uses seconds for frame.time, 20 samples per second and frame counts for duration. */
function readRenderedAnimations(value: unknown): RenderedAnimation[] {
  if (!Array.isArray(value))
    throw new Error(
      localize('error.animated_java.animations.animated_java_returned_incompatible_animation_data'),
    );
  for (const animation of value) {
    if (
      !isRecord(animation) ||
      typeof animation.name !== 'string' ||
      !Array.isArray(animation.frames) ||
      !Number.isInteger(animation.duration) ||
      animation.duration !== animation.frames.length ||
      animation.frames.length === 0
    ) {
      throw new Error(
        localize(
          'error.animated_java.animations.animated_java_returned_an_invalid_animation_duration_or_frame_list',
        ),
      );
    }
    for (const [tick, frame] of animation.frames.entries()) {
      if (
        !isRecord(frame) ||
        typeof frame.time !== 'number' ||
        !Number.isFinite(frame.time) ||
        Math.abs(frame.time - tick / 20) > 0.00001 ||
        !isRecord(frame.node_transforms)
      ) {
        throw new Error(
          localize('error.animated_java.animations.animation_has_an_incompatible_frame_at_tick', {
            name: animation.name,
            tick,
          }),
        );
      }
      for (const transform of Object.values(frame.node_transforms)) {
        if (!isRecord(transform))
          throw new Error(
            localize('error.animated_java.animations.animation_has_an_invalid_node_transform', {
              name: animation.name,
            }),
          );
      }
    }
  }
  return value as RenderedAnimation[];
}

/** On renderer failure, an empty pass reaches AJ's normal interpolation-store reset without sampling. */
export async function renderBlueprintAnimations(
  api: Pick<AnimatedJavaApi, 'renderProjectAnimations'>,
  project: ModelProject,
  rig: unknown,
): Promise<RenderedAnimation[]> {
  if (!project.animations.length) return [];
  let rendered: unknown;
  try {
    rendered = await api.renderProjectAnimations(project, rig);
  } catch (error) {
    try {
      await api.renderProjectAnimations({ animations: [] }, rig);
    } catch (recoveryError) {
      throw new AggregateError(
        [error, recoveryError],
        localize(
          'error.animated_java.animations.animation_rendering_failed_and_animated_java_could_not_reset_its',
        ),
      );
    }
    throw error;
  }
  const animations = readRenderedAnimations(rendered);
  if (animations.length !== project.animations.length)
    throw new Error(
      localize('error.animated_java.animations.animated_java_did_not_render_every_animation'),
    );
  return animations;
}
