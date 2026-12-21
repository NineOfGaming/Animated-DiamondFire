import { localize } from '../lang';
import { isRecord } from '../utils';
import { readSettings } from './projectSettings';
import { type BlueprintProject } from './types';

export function savedMiniMessage(
  project: BlueprintProject,
  uuid: string,
  nativeText: string,
): string | undefined {
  const texts = readSettings(project)?.text_displays;
  const saved = isRecord(texts) ? texts[uuid] : undefined;
  return isRecord(saved) &&
    saved.format !== 'json' &&
    saved.native_text === nativeText &&
    typeof saved.mini_message === 'string'
    ? saved.mini_message
    : undefined;
}

export function saveTextSource(
  project: BlueprintProject,
  uuid: string,
  value: string,
  native: string,
  format: 'json' | 'minimessage',
): void {
  const settings = readSettings(project);
  if (!settings)
    throw new Error(
      localize(
        'error.animated_java.mini_message.this_blueprint_has_no_editable_diamondfire_settings',
      ),
    );
  const texts = isRecord(settings.text_displays) ? settings.text_displays : {};
  texts[uuid] = {
    ...(isRecord(texts[uuid]) ? texts[uuid] : {}),
    format,
    mini_message: value,
    native_text: native,
  };
  settings.text_displays = texts;
  project.saved = false;
}

/** Blockbench 5.2 dispatches these after saving/loading native undo aspects. */
export function installMiniMessageUndo(getProject: () => BlueprintProject | undefined): () => void {
  const capture = ({ save, aspects }: BlockbenchEventMap['create_undo_save']) => {
    if (Reflect.get(aspects, 'diamondfire_text') !== true) return;
    const project = getProject();
    if (project)
      Reflect.set(save, 'diamondfire_text', structuredClone(readSettings(project)?.text_displays));
  };
  const restore = ({ save }: BlockbenchEventMap['load_undo_save']) => {
    if (!Object.hasOwn(save, 'diamondfire_text')) return;
    const project = getProject();
    const settings = project && readSettings(project);
    if (!settings) return;
    const value: unknown = Reflect.get(save, 'diamondfire_text');
    if (value === undefined) delete settings.text_displays;
    else settings.text_displays = structuredClone(value);
  };
  Blockbench.on('create_undo_save', capture);
  Blockbench.on('load_undo_save', restore);
  return () => {
    Blockbench.removeListener('create_undo_save', capture);
    Blockbench.removeListener('load_undo_save', restore);
  };
}
