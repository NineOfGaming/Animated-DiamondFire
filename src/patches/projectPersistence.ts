import type {
  AnimatedJavaApi,
  BlueprintCodec,
  BlueprintFormat,
  BlueprintProject,
} from '../animatedJava/types';
import { isRecord } from '../utils';

import { migrateForkBlueprint } from '../animatedJava/forkMigration';
import { environment, initializeSettings } from '../animatedJava/projectSettings';
import { PatchManager } from './patchManager';

/** AJ's DFU deletes unknown keys. Capture before load (before DFU), restore at parse. */
export function patchProjectPersistence(
  patches: PatchManager,
  api: AnimatedJavaApi,
  getProject: () => BlueprintProject | undefined,
): boolean {
  const codec = api.BLUEPRINT_CODEC.get();
  const format = api.BLUEPRINT_FORMAT.get();
  if (!codec || !format) return false;
  const pending: Array<{ value: unknown; exists: boolean }> = [];
  const setup = patches.wrap<BlueprintFormat, [BlueprintProject, boolean?], void>(
    'project.setup',
    format,
    'onSetup',
    (original, receiver, args) => {
      original.apply(receiver, args);
      // Loaded projects receive settings only after parsing, never during the migration's setup.
      if (args[1] && pending.length === 0) initializeSettings(args[0]);
    },
  );
  const load = patches.wrap<BlueprintCodec, [unknown, ...unknown[]], unknown>(
    'codec.load',
    codec,
    'load',
    (original, receiver, args) => {
      args = [migrateForkBlueprint(args[0]), ...args.slice(1)];
      const settings = isRecord(args[0]) ? args[0].blueprint_settings : undefined;
      const exists = isRecord(settings) && Object.hasOwn(settings, 'diamondfire');
      const value: unknown =
        exists && isRecord(settings) ? structuredClone(settings.diamondfire) : undefined;
      pending.push({ exists, value });
      try {
        return original.apply(receiver, args);
      } finally {
        pending.pop();
        // DFU can mutate the caller's model in place; preserve that object as well.
        if (exists && isRecord(settings)) settings.diamondfire = value;
      }
    },
  );
  const parse = patches.wrap<BlueprintCodec, [unknown, ...unknown[]], unknown>(
    'codec.parse',
    codec,
    'parse',
    (original, receiver, args) => {
      const result = original.apply(receiver, args);
      const project = getProject();
      if (!project?.animated_java) return result;
      const captured = pending.at(-1);
      if (captured?.exists) project.animated_java.diamondfire = structuredClone(captured.value);
      initializeSettings(project);
      if (environment(project) === 'diamondfire') {
        project.animated_java.enable_plugin_mode = false;
        project.pluginMode?.set(false);
      }
      return result;
    },
  );
  return setup && load && parse;
}
