import type { BlueprintCodec } from '../animatedJava/types';
import { isRecord } from '../utils';
import type { PatchManager } from './patchManager';

/** Recognize saved addon data before AJ's migration can prune unknown settings. */
function containsDiamondFireData(model: unknown): boolean {
  if (!isRecord(model)) return false;
  if (isRecord(model.blueprint_settings) && Object.hasOwn(model.blueprint_settings, 'diamondfire'))
    return true;
  return (
    Array.isArray(model.elements) &&
    model.elements.some(
      (element: unknown) =>
        isRecord(element) &&
        element.type === 'animated_java:text_display' &&
        element.textFormat === 'minimessage',
    )
  );
}

/** This guard uses only Blockbench's codec load boundary, including on unsupported AJ
 * versions. It does not migrate files or enable the version-dependent integration. */
export function installBlueprintOpenGuard(
  patches: PatchManager,
  codec: unknown,
  canOpen: () => boolean,
  notifyBlocked: () => void,
): boolean {
  return patches.wrap<BlueprintCodec, [unknown, ...unknown[]], unknown>(
    'blueprint-open-guard',
    codec,
    'load',
    (original, receiver, args) => {
      if (containsDiamondFireData(args[0]) && !canOpen()) {
        notifyBlocked();
        return;
      }
      return original.apply(receiver, args);
    },
  );
}
