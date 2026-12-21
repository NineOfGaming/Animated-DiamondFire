import { localize } from '../lang';

export const DISPLAY_DEFAULTS = {
  billboard: 'fixed',
  override_brightness: false,
  sky_brightness: 0,
  block_brightness: 0,
  enchanted: false,
  glowing: false,
  override_glow_color: false,
  glow_color: '#ffffff',
  invisible: false,
  shadow_radius: 0,
  shadow_strength: 1,
};

/** AJ display defaults for supported fields; command hooks and unknown settings are omitted. */
export function resolveDisplayConfig(config: Record<string, unknown> = {}) {
  const result: Record<string, unknown> = { ...DISPLAY_DEFAULTS };
  for (const [key, value] of Object.entries(config)) {
    if (value === undefined) continue;
    if (key === 'brightness_override') {
      if (config.sky_brightness === undefined) result.sky_brightness = value;
      if (config.block_brightness === undefined) result.block_brightness = value;
      continue;
    }
    if (!Object.hasOwn(DISPLAY_DEFAULTS, key)) continue;
    if (typeof value !== typeof Reflect.get(DISPLAY_DEFAULTS, key))
      throw new Error(
        localize('error.animated_java.display_config.invalid_display_configuration', { key }),
      );
    result[key] = value;
  }
  if (!['fixed', 'vertical', 'horizontal', 'center'].includes(String(result.billboard)))
    throw new Error(localize('error.animated_java.display_config.invalid_billboard_mode'));
  for (const key of ['sky_brightness', 'block_brightness']) {
    const value = result[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 15)
      throw new Error(
        localize('error.animated_java.display_config.invalid_expected_0_15', { key }),
      );
  }
  for (const key of ['shadow_radius', 'shadow_strength']) {
    const value = result[key];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0)
      throw new Error(localize('error.animated_java.display_config.invalid', { key }));
  }
  if (typeof result.glow_color !== 'string' || !/^#[a-f\d]{6}$/i.test(result.glow_color))
    throw new Error(localize('error.animated_java.display_config.invalid_glow_color'));
  return result;
}
