import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

it('registers a desktop addon with the supported dependency declaration without loading AJ or a new format', async () => {
  const register = vi.fn();
  vi.stubGlobal('window', {});
  vi.stubGlobal('BBPlugin', { register });
  await import('../index');
  expect(register).toHaveBeenCalledExactlyOnceWith(
    'animated_diamondfire',
    expect.objectContaining({
      title: 'Animated DiamondFire',
      variant: 'desktop',
      min_version: '5.2.3',
      dependencies: ['animated_java'],
      onload: expect.any(Function),
      onunload: expect.any(Function),
    }),
  );
});
