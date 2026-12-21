import { localize } from '../lang';
import { isRecord } from '../utils';
import { BLUEPRINT_FORMAT_ID, SUPPORTED_ANIMATED_JAVA_VERSION } from './constants';
import { type AnimatedJavaApi, type PluginRecord } from './types';

const CAPABILITIES = [
  'renderRig',
  'renderProjectAnimations',
  'resourcepackCompiler',
  'exportProject',
  'exportAll',
  'exportCollection',
  'exportActiveCollectionTab',
  'palettes.regenerateAllSets',
  'palettes.getGeneratedSource',
  'palettes.findPaletteExportErrors',
  'Variant',
  'TextDisplay',
  'VanillaItemDisplay',
  'VanillaBlockDisplay',
  'Interaction',
  'hashRig',
  'hashAnimations',
  'BLUEPRINT_FORMAT',
  'BLUEPRINT_CODEC',
] as const;

export interface CompatibilityReport {
  compatible: boolean;
  version: string | undefined;
  reason: string;
  capabilities: Record<string, boolean>;
  api?: AnimatedJavaApi;
  candidate?: AnimatedJavaApi;
}

export function inspectAnimatedJava(value: unknown, plugin?: PluginRecord): CompatibilityReport {
  const capabilities = Object.fromEntries(
    CAPABILITIES.map((key) => {
      try {
        let member: unknown = value;
        for (const part of key.split('.')) member = isRecord(member) ? member[part] : undefined;
        return [
          key,
          key === 'BLUEPRINT_FORMAT' || key === 'BLUEPRINT_CODEC'
            ? isRecord(member) &&
              typeof member.get === 'function' &&
              typeof member.onCreated === 'function' &&
              typeof member.onDeleted === 'function'
            : typeof member === 'function',
        ];
      } catch {
        return [key, false];
      }
    }),
  );
  const fail = (reason: string): CompatibilityReport => ({
    compatible: false,
    version: plugin?.version,
    reason,
    capabilities,
  });
  if (!plugin || plugin.disabled)
    return fail(
      localize(
        'error.animated_java.compatibility.official_animated_java_is_missing_disabled_or_still_loading',
      ),
    );
  if (plugin.version !== SUPPORTED_ANIMATED_JAVA_VERSION)
    return fail(
      localize('error.animated_java.compatibility.requires_animated_java_found', {
        SUPPORTED_VERSION: SUPPORTED_ANIMATED_JAVA_VERSION,
        version: plugin.version,
      }),
    );
  if (!Object.values(capabilities).every(Boolean))
    return fail(
      localize(
        'error.animated_java.compatibility.animated_java_has_not_exposed_all_required_capabilities',
      ),
    );
  const api = value as AnimatedJavaApi;
  try {
    const format = api.BLUEPRINT_FORMAT.get();
    const codec = api.BLUEPRINT_CODEC.get();
    if (
      format?.id !== BLUEPRINT_FORMAT_ID ||
      typeof format.onSetup !== 'function' ||
      typeof codec?.load !== 'function' ||
      typeof codec.parse !== 'function'
    ) {
      return {
        ...fail(
          localize(
            'error.animated_java.compatibility.animated_java_blueprint_handlers_are_not_ready_or_have_changed',
          ),
        ),
        candidate: api,
      };
    }
  } catch {
    return {
      ...fail(
        localize(
          'error.animated_java.compatibility.animated_java_blueprint_handler_discovery_failed',
        ),
      ),
      candidate: api,
    };
  }
  return {
    compatible: true,
    version: plugin.version,
    reason: localize('diagnostics.available', { version: plugin.version }),
    capabilities,
    api,
    candidate: api,
  };
}
