// Inline format/editor flow adapted from animated-java-df/src/panels/textDisplayElement (AGPL-3.0-or-later).
import { CodeJar } from 'codejar';
import { MIN_DIAMONDFIRE_MINECRAFT_VERSION } from '../animatedJava/constants';
import {
  installMiniMessageUndo,
  savedMiniMessage,
  saveTextSource,
} from '../animatedJava/miniMessage';
import { environment, onEnvironmentChange, readSettings } from '../animatedJava/projectSettings';
import { selectedTextDisplay, type EditableTextDisplay } from '../animatedJava/textDisplay';
import type { AnimatedJavaApi, BlueprintProject } from '../animatedJava/types';
import {
  jsonTextToMiniMessage,
  miniMessageToJsonText,
  miniMessageToPreviewTextComponent,
} from '../df/minimessage';
import { localize } from '../lang';
import { errorMessage } from '../utils';
import { registerTooltip } from './tooltips';

declare const Prism: typeof import('prismjs');

const grammar = {
  'escape-sequence': /\\[\\<]/,
  tag: {
    pattern: /<\/?(?:\\.|[^<>])+?>/,
    greedy: true,
    inside: {
      punctuation: /^<\/?|\/?>$/,
      keyword: { pattern: /(^<\/?)[^:/>]+/, lookbehind: true },
      string: /([:'"])(?:\\.|(?!\1).)*\1/,
      operator: /:/,
    },
  },
};

function mountEditor(
  project: BlueprintProject,
  node: EditableTextDisplay,
  controls: HTMLElement,
  native: HTMLElement,
): { sync(): void; dispose(): boolean } {
  let active = true;
  let format: 'json' | 'minimessage' = 'json';
  const version = String(
    project.animated_java?.target_minecraft_version ?? MIN_DIAMONDFIRE_MINECRAFT_VERSION,
  );
  const row = controls.cloneNode(false) as HTMLElement;
  row.dataset.diamondfireFormat = '';
  const content = document.createElement('div');
  content.className = 'content';
  const formatTooltip = registerTooltip('text-display-format', localize('text.format.description'));
  const select = new BarSelect('animated_diamondfire:text-display-format-select', {
    name: localize('text.format'),
    icon: 'code',
    description: formatTooltip.key,
    options: {
      minimessage: localize('text.format.minimessage'),
      json: localize('text.format.json'),
    },
  });
  content.append(select.node);
  row.append(content);
  controls.after(row);
  const editorRow = native.cloneNode(false) as HTMLElement;
  editorRow.dataset.diamondfireEditor = '';
  const editorContent = native
    .querySelector<HTMLElement>('.codejar-container')!
    .cloneNode(false) as HTMLElement;
  const editor = native
    .querySelector<HTMLElement>('pre[contenteditable]')!
    .cloneNode(false) as HTMLElement;
  editor.classList.add('language-miniMessage');
  const error = document.createElement('textarea');
  error.readOnly = true;
  error.hidden = true;
  error.setAttribute('aria-label', localize('text.error'));
  error.style.cssText = `
    color: var(--color-error);
    background: var(--color-back);
    padding: 3px 6px;
    overflow: auto;
    font: 14px var(--font-code);
    width: -webkit-fill-available;
    margin: 0 8px 8px;
    border-radius: 0 0 .3em .3em;
    border: 1px solid var(--color-error);
    white-space: pre;
    tab-size: 4;
  `;
  editorContent.append(editor, error);
  editorRow.append(editorContent);
  native.after(editorRow);
  const nativeDisplay = native.style.display;
  const timers = new Set<number>();
  // CodeJar.destroy removes its listeners but leaves debounced work; own only these timeouts.
  const editorWindow = new Proxy(window, {
    get(target, key) {
      if (key === 'setTimeout')
        return (callback: () => void, delay?: number) => {
          const handle = window.setTimeout(() => {
            timers.delete(handle);
            if (active) callback();
          }, delay);
          timers.add(handle);
          return handle;
        };
      const value: unknown = Reflect.get(target, key);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  const jar = CodeJar(
    editor,
    (element) => {
      const text = element.textContent ?? '';
      if (typeof Prism !== 'undefined' && text.length <= 10_000)
        element.innerHTML = Prism.highlight(text, grammar, 'miniMessage');
    },
    { window: editorWindow, preserveIdent: true, history: true },
  );
  editor.style.cssText = `
    background: var(--color-back);
    font-family: var(--font-code);
    font-size: 14px;
    padding: 3px 6px;
    max-height: 20em;
    height: fit-content;
    min-height: 5rem;
    width: 100%;
    outline: none;
    overflow-wrap: unset;
    overflow-y: scroll;
    white-space: pre;
    margin: 8px;
    margin-bottom: 0;
    text-shadow: 0 1px rgba(0,0,0,.3);
    border: 1px solid var(--color-border);
  `;
  const setError = (message: string) => {
    error.hidden = !message;
    error.value = message;
    error.rows = message.split('\n').length + 1;
    editor.style.borderColor = message ? 'var(--color-error)' : 'var(--color-border)';
    editor.style.borderBottomStyle = message ? 'none' : 'solid';
    editor.style.borderRadius = message ? '.3em .3em 0 0' : '';
  };
  const convert = (source: string) => {
    try {
      const text = miniMessageToJsonText(source, version);
      setError('');
      return text;
    } catch (failure) {
      setError(errorMessage(failure));
      try {
        return miniMessageToPreviewTextComponent(source, version).toString(true, version);
      } catch {
        return node.text;
      }
    }
  };
  const edit = (
    source: string,
    nativeText: string,
    mode: 'json' | 'minimessage',
    label: string,
  ) => {
    const aspects: UndoAspects & { diamondfire_text: true } = {
      elements: [node],
      diamondfire_text: true,
    };
    Undo.initEdit(aspects);
    saveTextSource(project, node.uuid, source, nativeText, mode);
    node.text = nativeText;
    node.updateTextMesh();
    Undo.finishEdit(label);
  };
  const commit = () => {
    if (!active || format !== 'minimessage') return;
    const source = jar.toString();
    if (savedMiniMessage(project, node.uuid, node.text) === source) return;
    edit(source, convert(source), 'minimessage', localize('undo.text'));
  };
  jar.onUpdate(commit);
  const onInput = (event: Event) => {
    if (!(event instanceof InputEvent) || !event.isComposing) commit();
  };
  const onKeydown = (event: KeyboardEvent) => {
    if (
      event.key === 'Tab' ||
      ((event.ctrlKey || event.metaKey) && ['z', 'y'].includes(event.key.toLowerCase()))
    )
      event.stopPropagation();
  };
  editor.addEventListener('input', onInput);
  editor.addEventListener('compositionend', commit);
  editor.addEventListener('keydown', onKeydown);
  const label = (mode: string) => {
    select.value = mode;
    for (const item of new Set([...select.nodes, select.node])) {
      const text = item.matches('.bb-select, bb-select')
        ? item
        : item.querySelector('.bb-select, bb-select');
      const name = select.getNameFor(mode);
      if (text && text.textContent !== name) text.textContent = name;
    }
  };
  const sync = () => {
    const source = savedMiniMessage(project, node.uuid, node.text);
    format = source === undefined ? 'json' : 'minimessage';
    label(format);
    native.style.display = format === 'minimessage' ? 'none' : nativeDisplay;
    editorRow.style.display = format === 'minimessage' ? 'flex' : 'none';
    if (source !== undefined) {
      if (jar.toString() !== source) jar.updateCode(source);
      convert(source);
    }
  };
  select.get = () => format;
  select.set = function (value) {
    if (!active || value === format || (value !== 'json' && value !== 'minimessage')) return this;
    try {
      const source =
        value === 'minimessage' ? jsonTextToMiniMessage(node.text, version) : jar.toString();
      const nativeText = value === 'json' ? miniMessageToJsonText(source, version) : node.text;
      edit(source, nativeText, value, localize('undo.text_format'));
      sync();
      if (value === 'json') Blockbench.dispatchEvent('update_selection', undefined);
    } catch {
      label(format);
      Blockbench.showQuickMessage(
        localize(
          'message.patches.text_display_panel.fix_the_current_text_before_changing_its_format',
        ),
        2000,
      );
    }
    return this;
  };
  sync();
  return {
    sync,
    dispose() {
      active = false;
      jar.destroy();
      for (const handle of timers) window.clearTimeout(handle);
      timers.clear();
      editor.removeEventListener('input', onInput);
      editor.removeEventListener('compositionend', commit);
      editor.removeEventListener('keydown', onKeydown);
      native.style.display = nativeDisplay;
      row.remove();
      editorRow.remove();
      select.delete();
      formatTooltip.dispose();
      return format === 'minimessage';
    },
  };
}

/** Observe AJ's public panel mount; leave its JSON editor and private Svelte state untouched. */
export function installTextDisplayPanel(
  api: AnimatedJavaApi,
  getProject: () => BlueprintProject | undefined,
): () => void {
  let disposed = false;
  let queued = false;
  let session:
    | {
        project: BlueprintProject;
        node: EditableTextDisplay;
        native: HTMLElement;
        editor: ReturnType<typeof mountEditor>;
      }
    | undefined;
  let observed: HTMLElement | undefined;
  const style = document.createElement('style');
  style.textContent =
    '[data-diamondfire-editor] .token.punctuation,[data-diamondfire-editor] .token.operator,[data-diamondfire-editor] .token.escape-sequence{color:#89ddff}[data-diamondfire-editor] .token.keyword{color:#c767d7}[data-diamondfire-editor] .token.string{color:#aef941}[data-diamondfire-format] .bar_select{height:28px;margin:2px 0}[data-diamondfire-format] bb-select{height:28px;display:flex;align-items:center;padding-top:0}';
  document.head.append(style);
  const observer = new MutationObserver(() => schedule());
  const refresh = () => {
    if (disposed) return;
    const root = typeof Panels !== 'undefined' ? Panels.element?.node : undefined;
    if (root !== observed) {
      observer.disconnect();
      observed = root;
      if (root) observer.observe(root, { childList: true, subtree: true });
    }
    const project = getProject();
    const node =
      project && environment(project) === 'diamondfire' && readSettings(project)
        ? selectedTextDisplay(api)
        : undefined;
    const controls = root?.querySelector<HTMLElement>(
      '.text-display-toolbar:not([data-diamondfire-format])',
    );
    const native = root?.querySelector<HTMLElement>(
      '.text-display-text-toolbar:not([data-diamondfire-editor])',
    );
    if (
      session &&
      (session.project !== project || session.node !== node || session.native !== native)
    ) {
      const remount = session.editor.dispose() && session.native.isConnected;
      session = undefined;
      if (remount) Blockbench.dispatchEvent('update_selection', undefined);
    }
    if (
      !project ||
      !node ||
      !controls ||
      !native?.querySelector('.codejar-container pre[contenteditable]')
    )
      return;
    if (!session)
      session = { project, node, native, editor: mountEditor(project, node, controls, native) };
    else session.editor.sync();
  };
  const schedule = () => {
    if (queued || disposed) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      refresh();
    });
  };
  const events = ['update_selection', 'select_project', 'undo', 'redo'] as const;
  for (const event of events) Blockbench.on(event, schedule);
  const disposeEnvironment = onEnvironmentChange(schedule);
  const disposeUndo = installMiniMessageUndo(getProject);
  schedule();
  return () => {
    if (disposed) return;
    disposed = true;
    observer.disconnect();
    for (const event of events) Blockbench.removeListener(event, schedule);
    disposeEnvironment();
    disposeUndo();
    const remount = session?.editor.dispose() && session.native.isConnected;
    session = undefined;
    style.remove();
    if (remount) Blockbench.dispatchEvent('update_selection', undefined);
  };
}
