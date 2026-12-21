import { localize } from '../lang';
import { isRecord } from '../utils';
import { MIN_DIAMONDFIRE_MINECRAFT_VERSION } from './constants';
import { type BlueprintProject } from './types';

export type TargetEnvironment = 'datapack' | 'plugin' | 'diamondfire';
const environmentListeners = new Set<() => void>();
export function onEnvironmentChange(listener: () => void): () => void {
  environmentListeners.add(listener);
  return () => {
    environmentListeners.delete(listener);
  };
}
export interface DiamondFireSettings {
  schema_version: 1;
  target_environment: TargetEnvironment;
  [key: string]: unknown;
}

export function readSettings(project: BlueprintProject): DiamondFireSettings | undefined {
  const value = project.animated_java?.diamondfire;
  if (
    !isRecord(value) ||
    value.schema_version !== 1 ||
    !['datapack', 'plugin', 'diamondfire'].includes(String(value.target_environment))
  )
    return undefined;
  return value as DiamondFireSettings;
}

export function environment(project: BlueprintProject): TargetEnvironment {
  const settings = readSettings(project);
  // The upstream boolean remains authoritative for the two native environments.
  if (settings?.target_environment === 'diamondfire') return 'diamondfire';
  return project.animated_java?.enable_plugin_mode === true ? 'plugin' : 'datapack';
}

/** Leave invalid input for AJ's validator; raise released versions below DiamondFire's minimum. */
export function diamondFireMinecraftVersion(value: unknown): string {
  if (typeof value !== 'string' || !value) return MIN_DIAMONDFIRE_MINECRAFT_VERSION;
  if (!/^\d+(?:\.\d+){1,2}$/.test(value)) return value;
  const current = value.split('.').map(Number);
  const minimum = MIN_DIAMONDFIRE_MINECRAFT_VERSION.split('.').map(Number);
  for (let index = 0; index < Math.max(current.length, minimum.length); index++) {
    const difference = (current[index] ?? 0) - (minimum[index] ?? 0);
    if (difference < 0) return MIN_DIAMONDFIRE_MINECRAFT_VERSION;
    if (difference > 0) return value;
  }
  return value;
}

function applyDiamondFireMinecraftVersion(project: BlueprintProject): void {
  const settings = project.animated_java;
  if (!settings) return;
  const version = diamondFireMinecraftVersion(settings.target_minecraft_version);
  if (settings.target_minecraft_version === version) return;
  settings.target_minecraft_version = version;
  project.saved = false;
}

export function initializeSettings(project: BlueprintProject): void {
  const aj = project.animated_java;
  if (!aj) return;
  if (Object.hasOwn(aj, 'diamondfire')) {
    if (readSettings(project)?.target_environment === 'diamondfire')
      applyDiamondFireMinecraftVersion(project);
    return;
  }
  aj.diamondfire = { schema_version: 1, target_environment: 'diamondfire' };
  aj.enable_plugin_mode = false;
  project.pluginMode?.set(false);
  applyDiamondFireMinecraftVersion(project);
  project.saved = false;
  for (const listener of environmentListeners) listener();
}

export function selectEnvironment(project: BlueprintProject, target: TargetEnvironment): void {
  if (!project.animated_java)
    throw new Error(
      localize('error.animated_java.project_settings.not_an_animated_java_blueprint'),
    );
  initializeSettings(project);
  const settings = readSettings(project);
  if (!settings)
    throw new Error(
      localize(
        'error.animated_java.project_settings.unsupported_diamondfire_settings_schema_settings_were_preserved',
      ),
    );
  if (target === 'diamondfire') applyDiamondFireMinecraftVersion(project);
  if (
    settings.target_environment !== target ||
    project.animated_java.enable_plugin_mode !== (target === 'plugin')
  ) {
    settings.target_environment = target;
    project.animated_java.enable_plugin_mode = target === 'plugin';
    project.pluginMode?.set(target === 'plugin');
    project.saved = false;
    for (const listener of environmentListeners) listener();
  }
}
