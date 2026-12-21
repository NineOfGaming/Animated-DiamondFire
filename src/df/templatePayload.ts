// Item construction adapted from animated-java-df/src/systems/df/codeclient.ts (AGPL-3.0-or-later).
import { localize } from '../lang';
import { base64, modifiedUtf8Length } from './serialization';
import { getTemplateLength, MAX_TEMPLATE_LENGTH } from './templates/templateLength';
import { completeTemplateFormat } from './templates/templateFormat';
import type { CodeClientTemplateItem } from './templates/types';

export interface PreparedCodeClientTemplate {
  giveCommand: string;
  templateName: string;
  payload: { author: string; name: string; version: number; code: string };
  encodedSizeBytes: number;
}

export const CODECLIENT_TEMPLATE_SAFE_ENCODED_BYTES = 60_000;
const CODECLIENT_TEMPLATE_SAFE_DECODED_BYTES = 90_000;
export type CodeClientTemplateSizeKind =
  | 'minecraft-nbt'
  | 'diamondfire-decoded-data'
  | 'physical-length';
const SIZE_MESSAGES = {
  'minecraft-nbt': 'error.template.size.item',
  'diamondfire-decoded-data': 'error.template.size.decoded',
  'physical-length': 'error.template.size.length',
} as const;
export class CodeClientTemplateSizeError extends Error {
  constructor(
    public readonly templateName: string,
    public readonly size: number,
    public readonly safeMaximum: number,
    public readonly sizeKind: CodeClientTemplateSizeKind,
  ) {
    super(
      localize(SIZE_MESSAGES[sizeKind], {
        name: templateName,
        size,
        maximum: safeMaximum,
      }),
    );
    this.name = 'CodeClientTemplateSizeError';
  }
}

/** Validate physical length, decoded code and the exact item payload before writes or delivery. */
export function prepareCodeClientTemplate(
  item: CodeClientTemplateItem,
  gzip: (value: string) => Uint8Array,
): PreparedCodeClientTemplate {
  const { templateName: name } = item;
  const template = completeTemplateFormat(item.template);
  const length = getTemplateLength(template);
  if (length > MAX_TEMPLATE_LENGTH)
    throw new CodeClientTemplateSizeError(name, length, MAX_TEMPLATE_LENGTH, 'physical-length');
  const serialized = JSON.stringify(template);
  const decodedSize = new TextEncoder().encode(serialized).byteLength;
  if (decodedSize > CODECLIENT_TEMPLATE_SAFE_DECODED_BYTES) {
    throw new CodeClientTemplateSizeError(
      name,
      decodedSize,
      CODECLIENT_TEMPLATE_SAFE_DECODED_BYTES,
      'diamondfire-decoded-data',
    );
  }
  const payload = {
    author: 'Animated DiamondFire',
    name,
    version: 2,
    code: base64(gzip(serialized)),
  };
  const encodedSizeBytes = modifiedUtf8Length(JSON.stringify(payload));
  if (encodedSizeBytes > CODECLIENT_TEMPLATE_SAFE_ENCODED_BYTES) {
    throw new CodeClientTemplateSizeError(
      name,
      encodedSizeBytes,
      CODECLIENT_TEMPLATE_SAFE_ENCODED_BYTES,
      'minecraft-nbt',
    );
  }
  const components: Record<string, unknown> = {
    'minecraft:custom_name': [{ text: item.displayName ?? name, color: '#6DC7E9', italic: false }],
    'minecraft:custom_data': {
      PublicBukkitValues: { 'hypercube:codetemplatedata': JSON.stringify(payload) },
    },
  };
  if (item.description)
    components['minecraft:lore'] = item.description
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((text) => ({ text, color: 'gray', italic: false }));
  return {
    templateName: name,
    payload,
    encodedSizeBytes,
    giveCommand: 'give ' + JSON.stringify({ count: 1, id: 'minecraft:ender_chest', components }),
  };
}
