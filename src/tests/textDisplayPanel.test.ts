// @vitest-environment jsdom
import { TextComponent } from 'book-and-quill';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { savedMiniMessage } from '../animatedJava/miniMessage';
import {
  initializeSettings,
  readSettings,
  selectEnvironment,
} from '../animatedJava/projectSettings';
import { miniMessageToJsonText } from '../df/minimessage';
import { serializeNodeForDF } from '../df/nodes';
import { installTextDisplayPanel } from '../patches/textDisplayPanel';
import { apiFixture, defaultMatrix, projectFixture, saveMiniMessage } from './fixtures';

function panelFixture() {
  const language: Record<string, string> = {};
  vi.stubGlobal('Language', { data: language });
  const project = projectFixture();
  initializeSettings(project);
  project.animated_java!.target_minecraft_version = '1.21.4';
  const node = { uuid: 'text', text: '{"text":"Hello","color":"red"}', updateTextMesh: vi.fn() };
  const selected = [node];
  const api = apiFixture();
  Reflect.set(api.TextDisplay, 'selected', selected);
  const root = document.createElement('div');
  document.body.append(root);
  const renderNative = () => {
    root.innerHTML =
      '<div class="toolbar text-display-toolbar svelte-native"><div class="content">native controls</div></div>' +
      '<div class="toolbar text-display-text-toolbar svelte-native" style="margin-bottom:16px"><div class="content codejar-container svelte-native"><pre contenteditable="true" class="language-snbtTextComponent svelte-native"></pre></div></div>';
    root.querySelector('pre')!.textContent = node.text;
  };
  renderNative();
  const events = new Map<string, Set<(value?: unknown) => void>>();
  const emit = (name: string, value?: unknown) => {
    for (const callback of events.get(name) ?? []) callback(value);
  };
  const quick = vi.fn();
  vi.stubGlobal('Blockbench', {
    on(name: string, callback: (value?: unknown) => void) {
      if (!events.has(name)) events.set(name, new Set());
      events.get(name)!.add(callback);
    },
    removeListener(name: string, callback: (value?: unknown) => void) {
      events.get(name)?.delete(callback);
    },
    dispatchEvent: emit,
    showQuickMessage: quick,
    showMessageBox: vi.fn(),
  });
  vi.stubGlobal('Panels', { element: { node: root } });
  class Select {
    static all: Select[] = [];
    node = document.createElement('div');
    nodes = [this.node];
    value = '';
    delete = vi.fn();
    description: string;
    constructor(
      public id: string,
      public options: { options: Record<string, string>; description: string },
    ) {
      this.description = language[options.description] ?? '';
      this.node.innerHTML = '<bb-select></bb-select>';
      Select.all.push(this);
    }
    getNameFor(value: string) {
      return this.options.options[value] ?? value;
    }
    get(): string {
      return this.value;
    }
    set(value: string): this {
      this.value = value;
      return this;
    }
  }
  vi.stubGlobal('BarSelect', Select);
  let before = {};
  const undo = {
    initEdit: vi.fn((aspects: unknown) => {
      before = {};
      emit('create_undo_save', { save: before, aspects });
    }),
    finishEdit: vi.fn(),
  };
  vi.stubGlobal('Undo', undo);
  const dispose = installTextDisplayPanel(api, () => project);
  const editor = () => root.querySelector<HTMLElement>('[data-diamondfire-editor] pre')!;
  const native = () =>
    root.querySelector<HTMLElement>('.text-display-text-toolbar:not([data-diamondfire-editor])')!;
  const type = (text: string) => {
    editor().textContent = text;
    editor().dispatchEvent(new InputEvent('input', { bubbles: true }));
  };
  return {
    project,
    node,
    selected,
    root,
    renderNative,
    events,
    emit,
    quick,
    Select,
    undo,
    dispose,
    editor,
    native,
    type,
    before: () => before,
  };
}

const settle = async () => {
  for (let i = 0; i < 6; i++) await Promise.resolve();
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('fork-shaped inline text format editor (native panel fixture, real CodeJar/parser)', () => {
  it('retains sprite/head components when editing and switching between native text and MiniMessage', async () => {
    const { project, node, Select, type, editor, dispose } = panelFixture();
    project.animated_java!.target_minecraft_version = '1.21.9';
    try {
      await settle();
      const select = Select.all.at(-1)!;
      select.set('minimessage');
      const source = '<gold>A <sprite:items:item/diamond><head:Example:false>B';
      type(source);
      await settle();
      expect(savedMiniMessage(project, node.uuid, node.text)).toBe(source);
      const native = TextComponent.fromString(node.text, { minecraftVersion: '1.21.9' }).toJSON();
      expect(native).toMatchObject({
        extra: [
          { text: 'A ', color: 'gold' },
          { object: 'atlas', atlas: 'items', sprite: 'item/diamond', color: 'gold' },
          { object: 'player', player: { name: 'Example', hat: false }, color: 'gold' },
          { text: 'B', color: 'gold' },
        ],
      });
      select.set('json');
      await settle();
      select.set('minimessage');
      await settle();
      expect(editor().textContent).toBe(
        "<gold>A <sprite:'items':'item/diamond'/><head:'Example':false/>B",
      );
      expect(TextComponent.fromString(node.text, { minecraftVersion: '1.21.9' }).toJSON()).toEqual(
        native,
      );
    } finally {
      dispose();
    }
  });

  it('edits MiniMessage inline with live native preview and converts back through the same format selector', async () => {
    const fixture = panelFixture();
    const { Select, root, native, editor, type, node, project, undo, dispose } = fixture;
    try {
      await settle();
      const select = Select.all.at(-1)!;
      expect(select.options.options).toEqual({ minimessage: 'MiniMessage', json: 'JSON / SNBT' });
      expect(select.description).toBe('Text display text format');
      expect(select.get()).toBe('json');
      expect(native().style.display).toBe('');
      select.set('minimessage');
      await settle();
      expect(select.get()).toBe('minimessage');
      expect(editor().textContent).toBe('<red>Hello');
      expect(native().style.display).toBe('none');
      type('<bold><gradient:red:blue>DiamondFire');
      await settle();
      expect(editor().textContent).toBe('<bold><gradient:red:blue>DiamondFire');
      expect(node.text).toBe(miniMessageToJsonText(editor().textContent!, '1.21.4'));
      expect(savedMiniMessage(project, node.uuid, node.text)).toBe(editor().textContent);
      expect(node.updateTextMesh).toHaveBeenCalledTimes(2);
      expect(undo.initEdit).toHaveBeenLastCalledWith(
        expect.objectContaining({ diamondfire_text: true }),
      );
      expect(root.querySelectorAll('[data-diamondfire-format]')).toHaveLength(1);
      expect(Blockbench.showMessageBox).not.toHaveBeenCalled();
      select.set('json');
      await settle();
      expect(select.get()).toBe('json');
      expect(savedMiniMessage(project, node.uuid, node.text)).toBeUndefined();
      expect(native().style.display).toBe('');
    } finally {
      dispose();
    }
    expect(
      root.querySelectorAll('[data-diamondfire-format], [data-diamondfire-editor]'),
    ).toHaveLength(0);
    expect([...fixture.events.values()].every((callbacks) => callbacks.size === 0)).toBe(true);
    expect(Select.all.every((select) => select.delete.mock.calls.length === 1)).toBe(true);
  });

  it('retains invalid drafts with inline errors, refuses conversion/export, and repairs live', async () => {
    const { project, node, root, Select, type, native, quick, dispose } = panelFixture();
    try {
      await settle();
      const select = Select.all.at(-1)!;
      select.set('minimessage');
      type('<shadow:#ffffff:2>Hello');
      await settle();
      expect(savedMiniMessage(project, node.uuid, node.text)).toBe('<shadow:#ffffff:2>Hello');
      const error = root.querySelector<HTMLTextAreaElement>('[data-diamondfire-editor] textarea')!;
      expect(error.hidden).toBe(false);
      expect(error.value).toContain('alpha');
      select.set('json');
      expect(select.get()).toBe('minimessage');
      expect(native().style.display).toBe('none');
      expect(quick).toHaveBeenCalledWith('Fix the current text before changing its format.', 2000);
      expect(() =>
        serializeNodeForDF(
          {
            uuid: 'text',
            type: 'text_display',
            name: 'text',
            storage_name: 'text',
            base_scale: 1,
            default_transform: { matrix: defaultMatrix },
            text: node.text,
            mini_message: savedMiniMessage(project, node.uuid, node.text)!,
            line_width: 100,
            background_color: '#00000000',
            background_alpha: 0,
            align: 'center',
            shadow: false,
            see_through: false,
          },
          undefined,
          'minecraft:stone',
          '1.21.4',
        ),
      ).toThrow();
      type('<green>Repaired');
      await settle();
      expect(error.hidden).toBe(true);
      select.set('json');
      expect(select.get()).toBe('json');
    } finally {
      dispose();
    }
  });

  it('restores exact source and mode on native undo/redo and preserves text record extensions', async () => {
    const { project, node, Select, editor, type, emit, before, dispose } = panelFixture();
    try {
      await settle();
      Select.all.at(-1)!.set('minimessage');
      const initialNative = node.text;
      const texts = readSettings(project)!.text_displays as Record<string, Record<string, unknown>>;
      texts.text!.extension = { keep: true };
      type('<gradient:red:blue>New source');
      expect((readSettings(project)!.text_displays as typeof texts).text!.extension).toEqual({
        keep: true,
      });
      const after = structuredClone(readSettings(project)!.text_displays);
      node.text = initialNative;
      emit('load_undo_save', { save: before() });
      emit('undo');
      await settle();
      expect(editor().textContent).toBe('<red>Hello');
      node.text = miniMessageToJsonText('<gradient:red:blue>New source', '1.21.4');
      emit('load_undo_save', { save: { diamondfire_text: after } });
      emit('redo');
      await settle();
      expect(editor().textContent).toBe('<gradient:red:blue>New source');
    } finally {
      dispose();
    }
  });

  it('lets AJ remount its JSON editor after a format change and restores the editor mode on undo', async () => {
    const {
      Select,
      node,
      emit,
      events,
      root,
      editor,
      native,
      renderNative,
      type,
      before,
      dispose,
    } = panelFixture();
    try {
      await settle();
      // AJ's update_selection subscriber remounts its component asynchronously.
      events.get('update_selection')!.add(() => queueMicrotask(renderNative));
      Select.all.at(-1)!.set('minimessage');
      type('<blue>Inline source');
      Select.all.at(-1)!.set('json');
      const text = node.text;
      await settle();
      expect(Select.all.at(-1)!.get()).toBe('json');
      expect(native().querySelector('pre')!.textContent).toBe(text);
      const undo = before();
      emit('load_undo_save', { save: undo });
      emit('undo');
      await settle();
      expect(Select.all.at(-1)!.get()).toBe('minimessage');
      expect(editor().textContent).toBe('<blue>Inline source');
      expect(root.querySelectorAll('[data-diamondfire-format]')).toHaveLength(1);
    } finally {
      dispose();
    }
  });

  it('follows native remounts, hides outside DiamondFire, restores saved source and cancels owned editor timers', async () => {
    const { project, node, root, renderNative, Select, native, editor, events, dispose } =
      panelFixture();
    try {
      await settle();
      Select.all.at(-1)!.set('minimessage');
      const firstSelect = Select.all.at(-1)!;
      renderNative();
      await settle();
      expect(firstSelect.delete).toHaveBeenCalledOnce();
      expect(root.querySelectorAll('[data-diamondfire-format]')).toHaveLength(1);
      expect(editor().textContent).toBe('<red>Hello');
      selectEnvironment(project, 'datapack');
      await settle();
      expect(root.querySelector('[data-diamondfire-format]')).toBeNull();
      expect(native().style.display).toBe('');
      node.text = saveMiniMessage(project, node.uuid, '<gold>Reopened', '1.21.4');
      selectEnvironment(project, 'diamondfire');
      await settle();
      expect(editor().textContent).toBe('<gold>Reopened');
      const clear = vi.spyOn(window, 'clearTimeout');
      editor().dispatchEvent(new KeyboardEvent('keyup', { key: 'x' }));
      dispose();
      expect(clear).toHaveBeenCalled();
      expect([...events.values()].every((callbacks) => callbacks.size === 0)).toBe(true);
      expect(native().style.display).toBe('');
    } finally {
      dispose();
    }
  });
});
