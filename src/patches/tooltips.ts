export function registerTooltip(id: string, text: string): { key: string; dispose(): void } {
  const key = `animated_diamondfire.tooltip.${id}`;
  const data = Language.data;
  const previous = Object.getOwnPropertyDescriptor(data, key);
  Reflect.set(data, key, text);
  let active = true;
  return {
    key,
    dispose() {
      if (!active) return;
      active = false;
      if (Reflect.get(data, key) !== text) return;
      if (previous) Object.defineProperty(data, key, previous);
      else Reflect.deleteProperty(data, key);
    },
  };
}
