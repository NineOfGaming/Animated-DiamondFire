import { localize } from '../lang';
import { isRecord } from '../utils';

import { miniMessageToJsonText } from '../df/minimessage';
import { MIN_DIAMONDFIRE_MINECRAFT_VERSION } from './constants';

/** Import fork text and refresh saved MiniMessage previews without changing the caller's model. */
export function migrateForkBlueprint(input: unknown): unknown {
  const settings =
    isRecord(input) && isRecord(input.blueprint_settings) ? input.blueprint_settings : {};
  const addon = isRecord(settings.diamondfire) ? settings.diamondfire : undefined;
  const texts =
    addon?.schema_version === 1 &&
    addon.target_environment === 'diamondfire' &&
    isRecord(addon.text_displays)
      ? addon.text_displays
      : undefined;
  const sourceFor = (element: Record<string, unknown>): string | undefined => {
    if (element.type !== 'animated_java:text_display' || typeof element.text !== 'string') return;
    if (element.textFormat === 'minimessage') return element.text;
    const saved = typeof element.uuid === 'string' ? texts?.[element.uuid] : undefined;
    return isRecord(saved) &&
      saved.format !== 'json' &&
      saved.native_text === element.text &&
      typeof saved.mini_message === 'string'
      ? saved.mini_message
      : undefined;
  };
  if (
    !isRecord(input) ||
    !Array.isArray(input.elements) ||
    !input.elements.some(
      (element) =>
        isRecord(element) &&
        ((element.type === 'animated_java:text_display' && element.textFormat === 'minimessage') ||
          sourceFor(element) !== undefined),
    )
  )
    return input;
  const model: Record<string, unknown> = structuredClone(input);
  const migratedSettings = isRecord(model.blueprint_settings) ? model.blueprint_settings : {};
  const existing = migratedSettings.diamondfire;
  if (existing !== undefined && (!isRecord(existing) || existing.schema_version !== 1)) {
    throw new Error(
      localize(
        'error.animated_java.fork_migration.cannot_migrate_legacy_minimessage_into_an_unknown_diamondfire_settings_schema',
      ),
    );
  }
  const migratedAddon = isRecord(existing)
    ? existing
    : { schema_version: 1, target_environment: 'diamondfire' };
  const migratedTexts = isRecord(migratedAddon.text_displays) ? migratedAddon.text_displays : {};
  const version =
    typeof migratedSettings.target_minecraft_version === 'string'
      ? migratedSettings.target_minecraft_version
      : MIN_DIAMONDFIRE_MINECRAFT_VERSION;
  for (const element of model.elements as unknown[]) {
    if (!isRecord(element)) continue;
    const legacy =
      element.type === 'animated_java:text_display' && element.textFormat === 'minimessage';
    const source = sourceFor(element);
    if (legacy && (typeof element.uuid !== 'string' || source === undefined))
      throw new Error(
        localize(
          'error.animated_java.fork_migration.legacy_minimessage_text_is_missing_its_uuid_or_content',
        ),
      );
    if (source === undefined || typeof element.uuid !== 'string') continue;
    let native: string;
    try {
      native = miniMessageToJsonText(source, version);
    } catch (error) {
      if (legacy) throw error;
      // Keep an editable project and its existing preview when its saved source needs fixing.
      continue;
    }
    const saved = migratedTexts[element.uuid];
    migratedTexts[element.uuid] = {
      ...(isRecord(saved) ? saved : {}),
      mini_message: source,
      native_text: native,
    };
    element.text = native;
    delete element.textFormat;
  }
  migratedAddon.text_displays = migratedTexts;
  migratedSettings.diamondfire = migratedAddon;
  model.blueprint_settings = migratedSettings;
  return model;
}
