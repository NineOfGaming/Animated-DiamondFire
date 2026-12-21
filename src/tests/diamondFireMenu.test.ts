// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DF_BASE_HELPER_DEFINITIONS } from '../df/templates/helperDefinitions';
import { DF_EXAMPLE_DEFINITIONS } from '../df/templates/exampleDefinitions';
import { localize } from '../lang';
import { HELPER_CATEGORIES, installDiamondFireMenu } from '../patches/diamondFireMenu';
import { registerTooltip } from '../patches/tooltips';

interface Entry {
  id: string;
  name: string;
  description?: string;
  menu_node?: HTMLElement;
  children?: Entry[];
  click?(): void;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('DiamondFire helper menu', () => {
  it('offers all, category and grouped individual templates in the native AJ menu, then removes only its own entries', () => {
    const actions: Array<{ delete: ReturnType<typeof vi.fn> }> = [];
    const language: Record<string, string> = { native: 'Native text' };
    vi.stubGlobal('Language', { data: language });
    vi.stubGlobal(
      'tl',
      (key: string, _variables?: unknown, fallback = key) => language[key] ?? fallback,
    );
    vi.stubGlobal(
      'Action',
      class {
        delete = vi.fn();
        description: string;
        menu_node = document.createElement('li');
        constructor(
          public id: string,
          options: { description: string },
        ) {
          Object.assign(this, options);
          // Installed Blockbench's BarItem resolves descriptions before Action assigns the title.
          this.description = tl(options.description, [], '');
          this.menu_node.title = this.description;
          actions.push(this);
        }
      },
    );
    const original = { id: 'native', name: 'Native' };
    const menu = {
      structure: [original] as Entry[],
      hide: vi.fn(),
      addAction(entry: Entry) {
        this.structure.push(entry);
      },
      removeAction(id: string) {
        this.structure = this.structure.filter((entry) => entry.id !== id);
      },
    };
    const tools = vi.fn();
    vi.stubGlobal('MenuBar', {
      menus: { 'animated_java:menubar/main': menu },
      open: menu,
      addAction: tools,
    });
    const helpers = vi.fn(async (_names?: readonly string[]) => true);
    const dispose = installDiamondFireMenu(
      helpers,
      vi.fn(async () => true),
    );
    const root = menu.structure[1]!;
    expect(root.name).toBe('DiamondFire');
    const [all, ...rest] = root.children!;
    expect(root.children).toHaveLength(HELPER_CATEGORIES.length + 3);
    expect(all!.name).toBe('Get All Templates (31)');
    expect(all!.menu_node!.title).toContain('Includes these templates:');
    for (const definition of DF_BASE_HELPER_DEFINITIONS)
      expect(all!.menu_node!.title).toContain(`- ${definition.displayName}`);
    all!.click!();
    expect(helpers).toHaveBeenLastCalledWith();
    for (const [index, details] of HELPER_CATEGORIES.entries()) {
      const names = DF_BASE_HELPER_DEFINITIONS.filter(
        (item) => item.category === details.category,
      ).map((item) => item.functionName);
      expect(rest[index]!.name).toBe(
        localize(`menu.templates.${details.category}.name`, { count: names.length }),
      );
      expect(rest[index]!.menu_node!.title).toContain('Includes these');
      for (const definition of DF_BASE_HELPER_DEFINITIONS.filter(
        (item) => item.category === details.category,
      )) {
        expect(rest[index]!.menu_node!.title).toContain(`- ${definition.displayName}`);
      }
      rest[index]!.click!();
      expect(helpers).toHaveBeenLastCalledWith(names);
    }
    const examples = rest.at(-1)!;
    for (const definition of DF_EXAMPLE_DEFINITIONS) {
      const button = examples.children!.find((item) => item.name === definition.displayName)!;
      expect(button.menu_node!.title).toBe(definition.description);
    }
    const specific = rest.at(-2)!;
    expect(specific.name).toBe('Get Specific Template');
    expect(specific.children!.map((group) => group.name)).toEqual(
      HELPER_CATEGORIES.map((group) => localize(`menu.templates.${group.category}.group`)),
    );
    const leaves = specific.children!.flatMap((group) => group.children!);
    expect(leaves).toHaveLength(31);
    for (const definition of DF_BASE_HELPER_DEFINITIONS) {
      const leaf = leaves.find((leaf) => leaf.name === definition.displayName)!;
      expect(leaf.menu_node!.title).toBe(
        definition.description
          .replace(/\\n|\/n/g, '\n')
          .split(/\r?\n/)
          .map((line) => line.replace(/[ \t]+/g, ' ').trim())
          .join('\n')
          .trim(),
      );
      expect(leaf.menu_node!.title).not.toBe('');
      leaf.click!();
      expect(helpers).toHaveBeenLastCalledWith([definition.functionName]);
    }
    expect(tools).not.toHaveBeenCalled();
    dispose();
    expect(menu.structure).toEqual([original]);
    expect(actions.every((action) => action.delete.mock.calls.length === 1)).toBe(true);
    expect(menu.hide).toHaveBeenCalledOnce();
    expect(language).toEqual({ native: 'Native text' });
    helpers.mockClear();
    all!.click!();
    expect(helpers).not.toHaveBeenCalled();
  });

  it('restores previous tooltip entries and preserves entries replaced by another plugin', () => {
    const language = {
      'animated_diamondfire.tooltip.previous': 'Previous value',
      native: 'Native text',
    };
    vi.stubGlobal('Language', { data: language });
    const previous = registerTooltip('previous', 'Addon value');
    const replaced = registerTooltip('replaced', 'Addon value');
    Reflect.set(language, replaced.key, 'Another plugin');
    previous.dispose();
    replaced.dispose();
    previous.dispose();
    expect(language).toEqual({
      'animated_diamondfire.tooltip.previous': 'Previous value',
      'animated_diamondfire.tooltip.replaced': 'Another plugin',
      native: 'Native text',
    });
  });

  it('uses translated menu labels and hover descriptions while exporting the original function IDs', () => {
    const language: Record<string, string> = {
      'animated_diamondfire.menu.templates.all': '{count} Vorlagen abrufen',
      'animated_diamondfire.menu.templates.core.name': '{count} Kernvorlagen abrufen',
      'animated_diamondfire.menu.templates.core.tooltip': 'Enthält diese Kernvorlagen:',
      'animated_diamondfire.helper.RigSpawn.name': 'Erzeugen',
      'animated_diamondfire.helper.RigSpawn.description': 'Erzeugt eine Instanz.',
      'animated_diamondfire.menu.examples.name': 'Beispiele',
      'animated_diamondfire.menu.examples.tooltip': 'Enthält diese Beispielvorlagen:',
      'animated_diamondfire.helper.ExampleRigOnce.name': 'Einmal abspielen',
      'animated_diamondfire.helper.ExampleRigOnce.description':
        'Spielt eine Animation ab.\nBenötigt Core.',
    };
    const original = { ...language };
    vi.stubGlobal('Language', { code: 'de', data: language });
    vi.stubGlobal(
      'Action',
      class {
        description: string;
        constructor(
          public id: string,
          options: { description: string },
        ) {
          Object.assign(this, options);
          this.description = language[options.description] ?? '';
        }
        delete() {}
      },
    );
    const menu = {
      structure: [] as Entry[],
      addAction(entry: Entry) {
        this.structure.push(entry);
      },
      removeAction(id: string) {
        this.structure = this.structure.filter((item) => item.id !== id);
      },
    };
    vi.stubGlobal('MenuBar', { menus: { 'animated_java:menubar/main': menu } });
    const send = vi.fn(async (_names?: readonly string[]) => true);
    const sendExamples = vi.fn(async (_names?: readonly string[]) => true);
    const dispose = installDiamondFireMenu(send, sendExamples);
    try {
      const entries = menu.structure[0]!.children!;
      expect(entries[0]!.name).toBe('31 Vorlagen abrufen');
      expect(entries[1]!.name).toBe(
        `${DF_BASE_HELPER_DEFINITIONS.filter((item) => item.category === 'core').length} Kernvorlagen abrufen`,
      );
      expect(entries[1]!.description).toContain('Enthält diese Kernvorlagen:');
      expect(entries[1]!.description).toContain('- Erzeugen');
      const leaves = entries
        .find((e) => e.id === 'animated_diamondfire:specific-templates')!
        .children!.flatMap((group) => group.children!);
      const spawn = leaves.find((item) => item.name === 'Erzeugen')!;
      expect(spawn.description).toBe('Erzeugt eine Instanz.');
      spawn.click!();
      expect(send).toHaveBeenLastCalledWith(['rig.spawn']);
      const examples = entries.at(-1)!;
      expect(examples.name).toBe('Beispiele');
      expect(examples.children).toHaveLength(4);
      const exampleList = [
        'Enthält diese Beispielvorlagen:',
        'Einmal abspielen',
        ...DF_EXAMPLE_DEFINITIONS.slice(1).map((definition) => definition.displayName),
      ]
        .map((line, index) => (index ? `- ${line}` : line))
        .join('\n');
      expect(examples.children![0]!.description).toBe(exampleList);
      expect(language[examples.description!]).toBe(exampleList);
      examples.children![0]!.click!();
      expect(sendExamples).toHaveBeenLastCalledWith();
      for (const [i, definition] of DF_EXAMPLE_DEFINITIONS.entries()) {
        const entry = examples.children![i + 1]!;
        entry.click!();
        expect(sendExamples).toHaveBeenLastCalledWith([definition.functionName]);
      }
      expect(examples.children![1]!.name).toBe('Einmal abspielen');
      expect(examples.children![1]!.description).toBe('Spielt eine Animation ab.\nBenötigt Core.');
      expect(send).toHaveBeenCalledOnce();
      sendExamples.mockClear();
      dispose();
      examples.children![0]!.click!();
      expect(sendExamples).not.toHaveBeenCalled();
    } finally {
      dispose();
    }
    expect(language).toEqual(original);
  });
});
