import { describe, expect, it } from 'vitest';
import { inspectAnimatedJava } from '../animatedJava/compatibility';
import { SUPPORTED_ANIMATED_JAVA_VERSION } from '../animatedJava/constants';
import { apiFixture } from './fixtures';

describe('compatibility', () => {
  const plugin = { id: 'animated_java', version: SUPPORTED_ANIMATED_JAVA_VERSION };
  it('requires the supported version, enabled plugin, API and live handlers', () => {
    const api = apiFixture();
    expect(inspectAnimatedJava(api, plugin).compatible).toBe(true);
    expect(inspectAnimatedJava(api).compatible).toBe(false);
    expect(inspectAnimatedJava(api, { ...plugin, disabled: true }).compatible).toBe(false);
    expect(inspectAnimatedJava(api, { ...plugin, version: '1.10.2' }).compatible).toBe(false);
    expect(inspectAnimatedJava(undefined, plugin).compatible).toBe(false);
    expect(inspectAnimatedJava({ ...api, renderRig: null }, plugin).capabilities.renderRig).toBe(
      false,
    );
    expect(
      inspectAnimatedJava({ ...api, BLUEPRINT_CODEC: { get: () => undefined } }, plugin).compatible,
    ).toBe(false);
    expect(
      inspectAnimatedJava(
        {
          ...api,
          BLUEPRINT_CODEC: {
            get: () => {
              throw new Error();
            },
          },
        },
        plugin,
      ).compatible,
    ).toBe(false);
  });

  it('accepts the supported release and reports that version', () => {
    const report = inspectAnimatedJava(apiFixture(), plugin);
    expect(report.compatible).toBe(true);
    expect(report.version).toBe(SUPPORTED_ANIMATED_JAVA_VERSION);
  });

  it.each([
    '1.11.0',
    '1.11.1',
    '1.12.0-beta.1',
    '1.12.0+local',
    '1.12.1',
    '1.13.0',
    '2.0.0',
    'unknown',
  ])('leaves integration inactive for an unsupported version: %s', (version) => {
    const report = inspectAnimatedJava(apiFixture(), { ...plugin, version });
    expect(report.compatible).toBe(false);
    expect(report.version).toBe(version);
    expect(report.reason).toBe(
      `Requires Animated Java ${SUPPORTED_ANIMATED_JAVA_VERSION}; found ${version}.`,
    );
    expect(report.api).toBeUndefined();
    expect(report.candidate).toBeUndefined();
  });

  it('still rejects missing required APIs on the supported release', () => {
    const api = apiFixture();
    expect(inspectAnimatedJava({ ...api, renderRig: undefined }, plugin).compatible).toBe(false);
    expect(inspectAnimatedJava({ ...api, exportProject: undefined }, plugin).compatible).toBe(
      false,
    );
  });

  it('treats a failing API accessor as unavailable without breaking addon startup', () => {
    const api = apiFixture();
    Object.defineProperty(api, 'renderRig', {
      get() {
        throw new Error('API not ready');
      },
    });
    const report = inspectAnimatedJava(api, plugin);
    expect(report.compatible).toBe(false);
    expect(report.capabilities.renderRig).toBe(false);
  });

  it('requires the current release collection and Permutation Set APIs', () => {
    const api = apiFixture();
    expect(inspectAnimatedJava({ ...api, exportCollection: undefined }, plugin).compatible).toBe(
      false,
    );
    expect(inspectAnimatedJava({ ...api, palettes: undefined }, plugin).compatible).toBe(false);
    const palettes = { ...api.palettes, regenerateAllSets: undefined };
    const report = inspectAnimatedJava({ ...api, palettes }, plugin);
    expect(report.compatible).toBe(false);
    expect(report.capabilities['palettes.regenerateAllSets']).toBe(false);
  });
});
