import { describe, expect, it, vi } from 'vitest';
import { PatchManager } from '../patches/patchManager';

describe('PatchManager', () => {
  it('preserves arguments, receiver and returned promise identity; prevents duplicates and restores the descriptor', () => {
    const promise = Promise.resolve(12);
    const original = vi.fn(function (this: { count: number }, increment: number) {
      this.count += increment;
      return promise;
    });
    const target = { count: 2, method: original };
    const descriptor = Object.getOwnPropertyDescriptor(target, 'method');
    const patches = new PatchManager();
    expect(
      patches.wrap<typeof target, [number], Promise<number>>(
        'test',
        target,
        'method',
        (fn, receiver, args) => fn.apply(receiver, args),
      ),
    ).toBe(true);
    expect(patches.wrap('test', target, 'method', () => 0)).toBe(false);
    expect(target.method(5)).toBe(promise);
    expect(target.count).toBe(7);
    patches.dispose();
    patches.dispose();
    expect(Object.getOwnPropertyDescriptor(target, 'method')).toEqual(descriptor);
  });

  it('preserves another plugin wrapper and deactivates a wrapper retained by it', () => {
    const target = { method: (number: number) => number + 1 };
    const patches = new PatchManager();
    patches.wrap<object, [number], number>(
      'test',
      target,
      'method',
      (fn, receiver, args) => fn.apply(receiver, args) * 2,
    );
    const ours = target.method;
    const theirs = (number: number) => ours(number) + 10;
    target.method = theirs;
    expect(target.method(2)).toBe(16);
    patches.dispose();
    expect(target.method).toBe(theirs);
    expect(target.method(2)).toBe(13);
  });

  it('rejects missing, readonly and accessor targets without invoking getters', () => {
    const patches = new PatchManager();
    const get = vi.fn(() => () => 1);
    const target = Object.defineProperties(
      {},
      {
        readonly: { value: () => 1 },
        accessor: { get },
      },
    );
    for (const key of ['missing', 'readonly', 'accessor']) {
      expect(patches.wrap(key, target, key, () => 1)).toBe(false);
    }
    expect(get).not.toHaveBeenCalled();
    expect(patches.failures).toEqual([
      { id: 'missing', reason: 'missing is not a function' },
      { id: 'readonly', reason: 'readonly is readonly' },
      { id: 'accessor', reason: 'accessor is an accessor' },
    ]);
  });

  it('cleans up in reverse order even after a failed cleanup, and propagates original errors', () => {
    const patches = new PatchManager();
    const calls: number[] = [];
    const error = new Error('original');
    const target = {
      method() {
        throw error;
      },
    };
    patches.wrap('method', target, 'method', (fn, receiver, args) => fn.apply(receiver, args));
    expect(() => target.method()).toThrow(error);
    patches.add('first', () => calls.push(1));
    patches.add('second', () => {
      calls.push(2);
      throw error;
    });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    patches.dispose();
    expect(calls).toEqual([2, 1]);
    log.mockRestore();
  });
});
