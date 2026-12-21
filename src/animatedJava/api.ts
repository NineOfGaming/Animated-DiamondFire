import { localize } from '../lang';
import { isRecord } from '../utils';

import { inspectAnimatedJava, type CompatibilityReport } from './compatibility';
import { BLUEPRINT_FORMAT_ID } from './constants';
import type { ExportApi } from './exportTypes';
import type { AnimatedJavaApi, BlueprintProject } from './types';

export function discoverAnimatedJava(): CompatibilityReport {
  const exposed: unknown = Reflect.get(window, 'AnimatedJava');
  // The catalog can contain a separate store entry with an older version than a loaded file.
  const plugin =
    Plugins.registered?.animated_java ??
    Plugins.all.find(
      (candidate) => candidate.id === 'animated_java' && candidate.installed !== false,
    );
  return inspectAnimatedJava(exposed, plugin);
}

export function currentBlueprint(): BlueprintProject | undefined {
  const project = currentProject();
  return project?.format.id === BLUEPRINT_FORMAT_ID ? project : undefined;
}

export function currentProject(): BlueprintProject | undefined {
  return typeof Project !== 'undefined' && Project && typeof Project.format?.id === 'string'
    ? (Project as BlueprintProject)
    : undefined;
}

export function requireExportApi(api: AnimatedJavaApi): ExportApi {
  const variant: unknown = api.Variant;
  const slots: unknown = Reflect.get(api, 'textureSlots');
  if (
    typeof variant !== 'function' ||
    !Array.isArray(Reflect.get(variant, 'all')) ||
    typeof Reflect.get(variant, 'getDefault') !== 'function' ||
    !isRecord(slots) ||
    typeof slots.savePreviews !== 'function'
  ) {
    throw new Error(
      localize(
        'error.animated_java.blueprint_export.this_animated_java_build_lacks_the_required_variant_texture_preview',
      ),
    );
  }
  return api as unknown as ExportApi;
}
