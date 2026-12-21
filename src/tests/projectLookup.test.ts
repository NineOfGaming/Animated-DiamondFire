import { afterEach, describe, expect, it, vi } from 'vitest';
import { currentBlueprint, currentProject, discoverAnimatedJava } from '../animatedJava/api';
import { apiFixture, projectFixture } from './fixtures';

afterEach(() => vi.unstubAllGlobals());

describe('current project lookup at runtime boundaries', () => {
  it.each([undefined, null, {}, { format: undefined }, { format: null }, { format: {} }])(
    'ignores a missing or partially initialized Project: %j',
    (project) => {
      vi.stubGlobal('Project', project);
      expect(currentProject()).toBeUndefined();
      expect(currentBlueprint()).toBeUndefined();
    },
  );

  it('returns the existing Blueprint or native project without changing it', () => {
    const blueprint = projectFixture();
    vi.stubGlobal('Project', blueprint);
    expect(currentProject()).toBe(blueprint);
    expect(currentBlueprint()).toBe(blueprint);
    const native = { format: { id: 'java_block' }, saved: true };
    vi.stubGlobal('Project', native);
    expect(currentProject()).toBe(native);
    expect(currentBlueprint()).toBeUndefined();
  });
});

describe('Animated Java plugin discovery', () => {
  it('uses the loaded registration instead of an older store entry with the same ID', () => {
    const catalog = { id: 'animated_java', version: '1.11.0', installed: false, source: 'store' };
    const loaded = { id: 'animated_java', version: '1.12.0', installed: true, source: 'file' };
    vi.stubGlobal('window', { AnimatedJava: apiFixture() });
    vi.stubGlobal('Plugins', { all: [catalog, loaded], registered: { animated_java: loaded } });
    const report = discoverAnimatedJava();
    expect(report.compatible).toBe(true);
    expect(report.version).toBe('1.12.0');
  });

  it('keeps the registered version even if the store lists a newer release', () => {
    const catalog = { id: 'animated_java', version: '1.12.0', installed: false };
    const loaded = { id: 'animated_java', version: '1.11.0', installed: true };
    vi.stubGlobal('window', { AnimatedJava: apiFixture() });
    vi.stubGlobal('Plugins', { all: [catalog, loaded], registered: { animated_java: loaded } });
    const report = discoverAnimatedJava();
    expect(report.version).toBe('1.11.0');
    expect(report.compatible).toBe(false);
  });

  it('does not bypass a disabled registration using another catalog entry', () => {
    const loaded = { id: 'animated_java', version: '1.12.0', installed: true, disabled: true };
    vi.stubGlobal('window', { AnimatedJava: apiFixture() });
    vi.stubGlobal('Plugins', {
      all: [{ id: 'animated_java', version: '1.11.0', installed: true }],
      registered: { animated_java: loaded },
    });
    const report = discoverAnimatedJava();
    expect(report.version).toBe('1.12.0');
    expect(report.compatible).toBe(false);
  });

  it('ignores uninstalled catalog entries when falling back to the installed list', () => {
    const catalog = { id: 'animated_java', version: '1.11.0', installed: false };
    const loaded = { id: 'animated_java', version: '1.12.0', installed: true };
    vi.stubGlobal('window', { AnimatedJava: apiFixture() });
    vi.stubGlobal('Plugins', { all: [catalog, loaded], registered: {} });
    expect(discoverAnimatedJava().version).toBe('1.12.0');
    vi.stubGlobal('Plugins', { all: [catalog], registered: {} });
    const report = discoverAnimatedJava();
    expect(report.version).toBeUndefined();
    expect(report.compatible).toBe(false);
  });
});
