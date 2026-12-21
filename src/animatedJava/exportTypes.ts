import type { PreparedCodeClientTemplate } from '../df/templatePayload';
import type { AnimatedJavaApi } from './types';

export interface VariantInstance {
  uuid: string;
  isDefault: boolean;
  name?: string;
  slotTextures?: Map<string, string>;
  onApplyFunction?: string;
  select(): void;
  unselect(): void;
}

export interface ExportApi extends Omit<AnimatedJavaApi, 'Variant'> {
  Variant: {
    all: VariantInstance[];
    selected: VariantInstance | undefined;
    getDefault(): VariantInstance;
  };
  textureSlots: { savePreviews(): () => void };
}

export interface RenderedNode {
  uuid: string;
  name: string;
  storage_name: string;
  type: string;
  item?: string;
  item_display?: string;
  block?: string;
  text?: string;
  mini_message?: string;
  line_width?: number;
  background_color?: string;
  background_alpha?: number;
  align?: string;
  shadow?: boolean;
  see_through?: boolean;
  width?: number;
  height?: number;
  config?: Record<string, unknown>;
  parent?: string;
  base_scale?: number;
  default_transform: RenderedTransform;
  configs?: {
    default?: Record<string, unknown>;
    variants?: Record<string, Record<string, unknown>>;
  };
  on_summon_function?: string;
  itemModelProperties?: { tints?: unknown[] };
}

export interface RenderedTransform {
  matrix?: number[] | { elements: number[] };
  function?: string;
  function_execute_condition?: string;
  pos?: number[];
  head_rot?: number[];
}

export interface RenderedAnimation {
  name: string;
  duration: number;
  frames: Array<{ time: number; node_transforms: Record<string, RenderedTransform> }>;
  modified_nodes?: Record<string, RenderedNode>;
}

export interface RenderedRig {
  nodes: Record<string, RenderedNode>;
  variants: Record<string, RenderedVariant>;
  texture_slots?: Record<string, RenderedTextureSlot>;
  textures?: Record<string, { uuid: string }>;
  [key: string]: unknown;
}

export interface RenderedVariant {
  name?: string;
  is_default?: boolean;
  models: Record<string, { item_model: string }>;
  slot_textures?: Record<string, string>;
  excluded_nodes?: string[];
  on_apply_function?: string;
}

export interface RenderedTextureSlot {
  name: string;
  index: number;
  textures: Array<{ id: string; name: string }>;
  bones: string[];
}

export interface ExportPaths {
  modelExportFolder: string;
  textureExportFolder: string;
  displayItemPath: string;
}

export interface BlueprintExportHost {
  modelName: string;
  displayItem: string;
  targetVersion: string;
  defaultVariantUuid: string;
  paths: ExportPaths;
  debug: boolean;
  checkpoint(): void;
  captureEditor(): () => void;
  renderRig(modelFolder: string, textureFolder: string): unknown;
  renderAnimations(rig: unknown): Promise<RenderedAnimation[]>;
  prepareResourcePack(): string;
  compileResourcePack(
    version: string,
    options: {
      rig: RenderedRig;
      resourcePackFolder: string;
      modelExportFolder: string;
      textureExportFolder: string;
      displayItemPath: string;
      debugMode: boolean;
    },
  ): Promise<unknown>;
  gzip(value: string): Uint8Array;
  connectCodeClient(): Promise<void>;
  sendTemplates(templates: readonly PreparedCodeClientTemplate[]): Promise<void>;
  phase(label: string): void;
  completed(resourcePackUpdated: boolean): void;
}
