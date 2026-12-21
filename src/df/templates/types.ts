// Adapted from animated-java-df/src/systems/df/types.ts (AGPL-3.0-or-later).
export interface CodeItem {
  version?: number;
  id: string;
  data: Record<string, unknown>;
}

export interface CodeItemEntry {
  item: CodeItem;
  slot: number;
}

export interface CodeBlock {
  id: string;
  block?: string;
  args?: { items?: CodeItemEntry[] };
  data?: string;
  action?: string;
  [key: string]: unknown;
}

export interface CodeTemplate {
  blocks: CodeBlock[];
}

export interface CodeClientTemplateItem {
  template: CodeTemplate;
  templateName: string;
  displayName?: string | undefined;
  description?: string | undefined;
}
