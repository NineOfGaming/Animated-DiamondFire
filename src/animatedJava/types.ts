export interface BlueprintProject {
  format: { id: string };
  animated_java?: Record<string, unknown>;
  pluginMode?: { get(): boolean; set(value: boolean): void };
  saved: boolean;
}

interface Handler<T> {
  get(): T | null | undefined;
  onCreated(callback: (value: T) => void): () => boolean;
  onDeleted(callback: (value: T) => void): () => boolean;
}

export interface BlueprintCodec {
  load(model: unknown, ...args: unknown[]): unknown;
  parse(model: unknown, ...args: unknown[]): unknown;
}

export interface BlueprintFormat {
  id: string;
  onSetup?(project: BlueprintProject, newModel?: boolean): void;
}

export interface PaletteApi {
  regenerateAllSets(): Promise<void>;
  getGeneratedSource(texture: unknown): { set: unknown } | undefined;
  findPaletteExportErrors(sets: unknown[]): Promise<string[]>;
}

/** Entry points for the supported AJ release; stage results are checked at adapter boundaries. */
export interface AnimatedJavaApi {
  BLUEPRINT_FORMAT: Handler<BlueprintFormat>;
  BLUEPRINT_CODEC: Handler<BlueprintCodec>;
  renderRig(modelFolder: string, textureFolder: string): unknown;
  renderProjectAnimations(project: unknown, rig: unknown): Promise<unknown>;
  resourcepackCompiler(version: string, options: unknown): Promise<unknown>;
  hashRig(rig: unknown): string;
  hashAnimations(animations: unknown): string;
  Variant: abstract new (...args: never[]) => object;
  TextDisplay: abstract new (...args: never[]) => object;
  VanillaItemDisplay: abstract new (...args: never[]) => object;
  VanillaBlockDisplay: abstract new (...args: never[]) => object;
  Interaction: abstract new (...args: never[]) => object;
  exportProject(options?: { debugMode?: boolean }): Promise<boolean>;
  exportAll(debug?: boolean): Promise<boolean>;
  exportCollection(...args: unknown[]): Promise<boolean>;
  exportActiveCollectionTab(...args: unknown[]): Promise<boolean>;
  palettes: PaletteApi;
}

export interface PluginRecord {
  id: string;
  version: string;
  disabled?: boolean;
  source?: string;
}
