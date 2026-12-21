// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  environment,
  initializeSettings,
  readSettings,
  selectEnvironment,
} from '../animatedJava/projectSettings';
import { extendBlueprintSettings, type SettingsDialog } from '../patches/blueprintSettings';
import { projectFixture } from './fixtures';

function dialogFixture(project = projectFixture()) {
  initializeSettings(project);
  const object = document.createElement('div');
  object.innerHTML = '<div class="dialog_content"></div><ul class="dialog_sidebar_pages"></ul>';
  document.body.append(object);
  const content = object.querySelector<HTMLElement>('.dialog_content')!;
  const pages: SettingsDialog['pages'] = {
    general: {},
    resourcepack: { condition: () => project.pluginMode?.get() === false },
    datapack: { condition: () => project.pluginMode?.get() === false },
    rig: { condition: () => project.pluginMode?.get() === false },
    eventFunctions: { condition: () => project.pluginMode?.get() === false },
    plugin: { condition: () => project.pluginMode?.get() === true },
  };
  const page_menu: Record<string, HTMLElement> = {};
  const list = object.querySelector('ul')!;
  for (const page of Object.keys(pages)) {
    const item = document.createElement('li');
    page_menu[page] = item;
    list.append(item);
  }
  let privateSelection = project.animated_java!.enable_plugin_mode ? 'plugin' : 'datapack';
  let privateVersion = String(project.animated_java!.target_minecraft_version);
  const renderGeneral = () => {
    content.replaceChildren();
    const options = document.createElement('div');
    options.className = 'box-select-container';
    const nativeItems = new Map<HTMLElement, string>();
    for (const target of ['datapack', 'plugin']) {
      const item = document.createElement('div');
      item.className = 'box-select-item svelte-card-scope';
      if (privateSelection === target) item.classList.add('selected');
      const image = document.createElement('img');
      image.className = 'box-select-image svelte-card-scope';
      image.src = `data:image/png;base64,${target}`;
      image.alt = target;
      const label = document.createElement('div');
      label.className = 'box-select-label svelte-card-scope';
      label.textContent = target;
      item.append(image, label);
      nativeItems.set(item, target);
      item.addEventListener('click', () => {
        // Svelte does not rerender when a primitive state value is assigned the same value.
        if (privateSelection === target) return;
        privateSelection = target;
        project.pluginMode?.set(target === 'plugin');
        for (const [element, value] of nativeItems)
          element.classList.toggle('selected', value === target);
      });
      options.append(item);
    }
    content.append(options);
    for (const value of ['My Blueprint', 'test:model', privateVersion]) {
      const input = document.createElement('input');
      input.type = 'text';
      input.value = value;
      content.append(input);
    }
    const versionInput = content.querySelectorAll<HTMLInputElement>('input')[2]!;
    versionInput.addEventListener('input', () => {
      privateVersion = versionInput.value;
    });
    const reset = document.createElement('button');
    reset.dataset.resetVersion = '';
    reset.addEventListener('click', () => {
      privateVersion = '26.2';
      versionInput.value = privateVersion;
    });
    content.append(reset);
  };
  const sidebar = {
    pages,
    page_menu,
    page: 'general',
    onPageSwitch(page: string) {
      // Mirrors AJ's General onDestroy commit and remounting of the requested page.
      project.animated_java!.enable_plugin_mode = privateSelection === 'plugin';
      project.animated_java!.target_minecraft_version = privateVersion;
      privateSelection = project.animated_java!.enable_plugin_mode ? 'plugin' : 'datapack';
      if (page === 'general') renderGeneral();
      else content.replaceChildren(document.createElement('article'));
    },
    setPage(page: string) {
      this.onPageSwitch(page);
      this.page = page;
      for (const [key, item] of Object.entries(page_menu))
        item.classList.toggle('selected', key === page);
    },
  };
  renderGeneral();
  const dialog = {
    id: 'animated_java_blueprint_settings',
    object,
    pages,
    sidebar,
    cancel: vi.fn(),
  } satisfies SettingsDialog;
  return {
    dialog,
    project,
    content,
    privateSelection: () => privateSelection,
    privateVersion: () => privateVersion,
  };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe('settings dialog bridge (source-shaped DOM fixture)', () => {
  it("does not edit AJ 1.12's collection-managed version field", () => {
    const { dialog, project, content } = dialogFixture();
    const input = content.querySelectorAll<HTMLInputElement>('input[type="text"]')[2]!;
    const managed = document.createElement('div');
    managed.setAttribute('inert', '');
    input.replaceWith(managed);
    managed.append(input);
    input.value = '26.2';
    const cleanup = extendBlueprintSettings(dialog, project);
    try {
      input.dispatchEvent(new Event('change', { bubbles: true }));
      expect(input.value).toBe('26.2');
    } finally {
      cleanup();
    }
  });

  it("keeps AJ's version binding at the DiamondFire minimum and allows older native targets", async () => {
    const project = projectFixture();
    initializeSettings(project);
    selectEnvironment(project, 'datapack');
    project.animated_java!.target_minecraft_version = '26.2';
    const { dialog, content, privateVersion } = dialogFixture(project);
    const cleanup = extendBlueprintSettings(dialog, project);
    const versionInput = () => content.querySelectorAll<HTMLInputElement>('input[type="text"]')[2]!;
    const enterVersion = (value: string) => {
      versionInput().value = value;
      versionInput().dispatchEvent(new Event('input', { bubbles: true }));
      versionInput().dispatchEvent(new Event('change', { bubbles: true }));
    };
    try {
      expect(versionInput().value).toBe('26.2');
      content.querySelector<HTMLElement>('[data-diamondfire-option]')!.click();
      await Promise.resolve();
      expect(versionInput().value).toBe('26.3');
      expect(privateVersion()).toBe('26.3');
      dialog.sidebar.setPage('resourcepack');
      expect(project.animated_java!.target_minecraft_version).toBe('26.3');
      const paths = Array.from({ length: 3 }, () => {
        const input = document.createElement('input');
        input.type = 'text';
        content.append(input);
        return input;
      });
      content.click();
      await Promise.resolve();
      expect(paths.map((input) => input.value)).toEqual(['', '', '']);
      dialog.sidebar.setPage('general');
      await Promise.resolve();
      enterVersion('1.21.4');
      expect(privateVersion()).toBe('26.3');
      enterVersion('26.4');
      expect(privateVersion()).toBe('26.4');
      content.querySelector<HTMLButtonElement>('[data-reset-version]')!.click();
      await Promise.resolve();
      expect(privateVersion()).toBe('26.3');
      const datapack = [...content.querySelectorAll<HTMLElement>('.box-select-item')].find(
        (item) => item.querySelector('.box-select-label')?.textContent === 'datapack',
      )!;
      datapack.click();
      enterVersion('26.2');
      expect(privateVersion()).toBe('26.2');
      dialog.sidebar.setPage('resourcepack');
      expect(project.animated_java!.target_minecraft_version).toBe('26.2');
    } finally {
      cleanup();
    }
  });

  it('switches DiamondFire to Datapack when AJ already holds datapack and produces no DOM update', async () => {
    const { dialog, project, content, privateSelection } = dialogFixture();
    const cleanup = extendBlueprintSettings(dialog, project);
    const settleDom = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
    const clickDatapack = () => {
      const datapack = [...content.querySelectorAll<HTMLElement>('.box-select-item')].find(
        (item) => item.querySelector('.box-select-label')?.textContent === 'datapack',
      )!;
      const df = content.querySelector<HTMLElement>('[data-diamondfire-option]')!;
      expect(privateSelection()).toBe('datapack');
      datapack.querySelector<HTMLElement>('.box-select-label')!.click();
      expect(readSettings(project)?.target_environment).toBe('datapack');
      expect(datapack.classList.contains('selected')).toBe(true);
      expect(df.classList.contains('selected')).toBe(false);
      expect(dialog.sidebar.page_menu.datapack!.style.display).toBe('');
    };
    try {
      await settleDom();
      clickDatapack();
      content.querySelector<HTMLElement>('[data-diamondfire-option]')!.click();
      await settleDom();
      clickDatapack();
      content.querySelector<HTMLElement>('[data-diamondfire-option]')!.click();
      dialog.sidebar.setPage('resourcepack');
      dialog.sidebar.setPage('general');
      await settleDom();
      clickDatapack();
    } finally {
      cleanup();
    }
  });

  it('injects a selected third option, keeps resource packs and hides native export pages', async () => {
    const { dialog, project, content, privateSelection } = dialogFixture();
    const cleanup = extendBlueprintSettings(dialog, project);
    const df = content.querySelector<HTMLElement>('[data-diamondfire-option]')!;
    expect(df.classList.contains('selected')).toBe(true);
    expect(df.tagName).toBe('DIV');
    expect(df.classList.contains('svelte-card-scope')).toBe(true);
    expect(df.hasAttribute('style')).toBe(false);
    expect(df.querySelector('.box-select-label.svelte-card-scope')?.textContent).toBe(
      'DiamondFire',
    );
    const image = df.querySelector<HTMLImageElement>('img.box-select-image.svelte-card-scope')!;
    expect(image.alt).toBe('DiamondFire');
    expect(image.getAttribute('src')).toContain('diamondfire.png'); // Vite resolves the test asset URL.
    expect(df.getAttribute('role')).toBe('button');
    expect(df.tabIndex).toBe(0);
    expect(dialog.pages.resourcepack!.condition!()).toBe(true);
    for (const key of ['datapack', 'rig', 'eventFunctions', 'plugin'])
      expect(dialog.pages[key]!.condition!()).toBe(false);
    const [first, datapack, plugin] = content.querySelectorAll<HTMLElement>('.box-select-item');
    expect(first).toBe(df);
    expect(
      [...content.querySelectorAll('.box-select-label')].map((label) => label.textContent),
    ).toEqual(['DiamondFire', 'datapack', 'plugin']);
    plugin!.click();
    await Promise.resolve();
    expect(environment(project)).toBe('plugin');
    expect(dialog.pages.plugin!.condition!()).toBe(true);
    expect(dialog.pages.resourcepack!.condition!()).toBe(false);
    df.click();
    await Promise.resolve();
    expect(privateSelection()).toBe('datapack');
    expect(environment(project)).toBe('diamondfire');
    expect(df.classList.contains('selected')).toBe(true);
    expect(datapack!.classList.contains('selected')).toBe(false);
    datapack!.click();
    await Promise.resolve();
    expect(environment(project)).toBe('datapack');
    expect(dialog.pages.datapack!.condition!()).toBe(true);
    df.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    expect(environment(project)).toBe('diamondfire');
    cleanup();
    expect(content.querySelector('[data-diamondfire-option]')).toBeNull();
    expect(dialog.sidebar.pages.diamondfire).toBeUndefined();
    expect(dialog.pages.datapack!.condition!()).toBe(true);
    expect(readSettings(project)?.target_environment).toBe('diamondfire');
  });

  it('leaves native settings content and navigation in place without adding a DiamondFire page', async () => {
    const { dialog, project, content } = dialogFixture();
    const originalSwitch = dialog.sidebar.onPageSwitch;
    Object.defineProperty(dialog.sidebar, 'onPageSwitch', { writable: false });
    const originalPages = Object.keys(dialog.sidebar.pages);
    const originalMenu = { ...dialog.sidebar.page_menu };
    const nativeInput = document.createElement('input');
    content.append(nativeInput);
    const nativeInputs = [...content.querySelectorAll('input')];
    const cleanup = extendBlueprintSettings(dialog, project);
    expect(dialog.sidebar.onPageSwitch).toBe(originalSwitch);
    expect(Object.keys(dialog.sidebar.pages)).toEqual(originalPages);
    expect(dialog.sidebar.page_menu).toEqual(originalMenu);
    expect([...content.querySelectorAll('input')]).toEqual(nativeInputs);
    expect(content.querySelector('[data-diamondfire-page]')).toBeNull();
    dialog.sidebar.setPage('resourcepack');
    expect(content.querySelector('article')).not.toBeNull();
    dialog.sidebar.setPage('general');
    await Promise.resolve();
    expect(content.querySelectorAll('[data-diamondfire-option]')).toHaveLength(1);
    expect(
      content
        .querySelector('.box-select-container')!
        .firstElementChild!.hasAttribute('data-diamondfire-option'),
    ).toBe(true);
    cleanup();
    expect(dialog.sidebar.onPageSwitch).toBe(originalSwitch);
    expect(content.querySelector('[data-diamondfire-page]')).toBeNull();
    expect(
      [...content.children].some(
        (item) => item instanceof HTMLElement && item.style.display === 'none',
      ),
    ).toBe(false);
  });

  it('rejects incompatible dialogs before injecting elements', () => {
    const { dialog, project } = dialogFixture();
    delete dialog.pages.rig;
    expect(() => extendBlueprintSettings(dialog, project)).toThrow('Missing rig');
    expect(dialog.object.querySelector('[data-diamondfire-option]')).toBeNull();
    expect(dialog.sidebar.pages.diamondfire).toBeUndefined();
  });

  it('rolls back partial injection when another plugin makes a hook readonly', () => {
    const { dialog, project, content } = dialogFixture();
    const originalCondition = dialog.pages.datapack!.condition;
    Object.defineProperty(dialog.pages.rig!, 'condition', { writable: false });
    expect(() => extendBlueprintSettings(dialog, project)).toThrow('rolled back');
    expect(dialog.pages.datapack!.condition).toBe(originalCondition);
    expect(content.querySelector('[data-diamondfire-option]')).toBeNull();
    expect(dialog.sidebar.pages.diamondfire).toBeUndefined();
    expect(dialog.sidebar.page_menu.diamondfire).toBeUndefined();
  });
});
