import { localize } from '../lang';
type Method<This, Args extends unknown[], Result> = (this: This, ...args: Args) => Result;

interface PatchFailure {
  id: string;
  reason: string;
}

/** Ownership checks keep later plugins' wrappers intact. Retained wrappers become pass-through. */
export class PatchManager {
  private readonly cleanups = new Map<string, () => void>();
  private readonly failedTargets = new Map<string, string>();

  get failures(): readonly PatchFailure[] {
    return [...this.failedTargets].map(([id, reason]) => ({ id, reason }));
  }

  add(id: string, cleanup: () => void): boolean {
    if (this.cleanups.has(id)) return false;
    this.cleanups.set(id, cleanup);
    return true;
  }

  wrap<This, Args extends unknown[], Result>(
    id: string,
    target: unknown,
    key: PropertyKey,
    intercept: (original: Method<This, Args, Result>, receiver: This, args: Args) => Result,
  ): boolean {
    const fail = (reason: string): false => {
      this.failedTargets.set(id, reason);
      return false;
    };
    if (this.cleanups.has(id))
      return fail(localize('error.patches.patch_manager.patch_is_already_applied'));
    if ((typeof target !== 'object' && typeof target !== 'function') || target === null) {
      return fail(localize('error.patches.patch_manager.target_does_not_exist'));
    }
    const descriptor = Object.getOwnPropertyDescriptor(target, key);
    if (descriptor && !('value' in descriptor))
      return fail(localize('error.patches.patch_manager.is_an_accessor', { value: String(key) }));
    if (descriptor?.writable === false)
      return fail(localize('error.patches.patch_manager.is_readonly', { value: String(key) }));
    const value: unknown = Reflect.get(target, key);
    if (typeof value !== 'function')
      return fail(
        localize('error.patches.patch_manager.is_not_a_function', { value: String(key) }),
      );
    const original = value as Method<This, Args, Result>;
    let active = true;
    const wrapper: Method<This, Args, Result> = function (...args) {
      return active ? intercept(original, this, args) : original.apply(this, args);
    };
    if (!Reflect.set(target, key, wrapper))
      return fail(
        localize('error.patches.patch_manager.cannot_be_replaced', { value: String(key) }),
      );
    this.failedTargets.delete(id);
    this.add(id, () => {
      active = false;
      if (Reflect.get(target, key) !== wrapper) return;
      if (descriptor) Object.defineProperty(target, key, descriptor);
      else Reflect.deleteProperty(target, key);
    });
    return true;
  }

  dispose(): void {
    const cleanups = [...this.cleanups.values()].reverse();
    this.cleanups.clear();
    this.failedTargets.clear();
    for (const cleanup of cleanups) {
      try {
        cleanup();
      } catch (error) {
        console.error('[DiamondFire] Cleanup failed', error);
      }
    }
  }
}
