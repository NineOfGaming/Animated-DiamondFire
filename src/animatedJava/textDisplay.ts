import { isRecord } from '../utils';
import { type AnimatedJavaApi } from './types';

export type EditableTextDisplay = OutlinerElement & { text: string; updateTextMesh(): void };

/** AJ exposes selection and preview updates on the TextDisplay class. */
export function selectedTextDisplay(api: AnimatedJavaApi): EditableTextDisplay | undefined {
  const selected: unknown = Reflect.get(api.TextDisplay, 'selected');
  const node: unknown = Array.isArray(selected) ? selected[0] : undefined;
  return isRecord(node) &&
    typeof node.uuid === 'string' &&
    typeof node.text === 'string' &&
    typeof node.updateTextMesh === 'function'
    ? (node as unknown as EditableTextDisplay)
    : undefined;
}
