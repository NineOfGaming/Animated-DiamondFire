import {
  diamondFireMinecraftVersion,
  environment,
  readSettings,
  selectEnvironment,
} from '../animatedJava/projectSettings';
import { type BlueprintProject } from '../animatedJava/types';
import diamondFireImage from '../assets/diamondfire.png';
import { localize } from '../lang';
import { isRecord } from '../utils';
import { PatchManager } from './patchManager';

const DIAMONDFIRE_IMAGE_WIDTH_PX = 90;

interface Page {
  condition?: () => boolean;
}
function isImageOption(element: Element): element is HTMLElement {
  return (
    element instanceof HTMLElement &&
    element.tagName === 'DIV' &&
    element.classList.contains('box-select-item') &&
    element.querySelector('.box-select-image') instanceof HTMLImageElement &&
    element.querySelector('.box-select-label') instanceof HTMLElement
  );
}

interface Sidebar {
  page_menu: Record<string, HTMLElement>;
}
export interface SettingsDialog {
  id: string;
  object: HTMLElement;
  pages: Record<string, Page>;
  sidebar: Sidebar;
  cancel(): void;
}

function isSettingsDialog(value: unknown): value is SettingsDialog {
  if (!isRecord(value) || value.id !== 'animated_java_blueprint_settings') return false;
  const sidebar = value.sidebar;
  return (
    value.object instanceof HTMLElement &&
    isRecord(value.pages) &&
    isRecord(sidebar) &&
    isRecord(sidebar.page_menu) &&
    typeof value.cancel === 'function'
  );
}

/** Only the private BoxSelect needs DOM bridging; never reach into Svelte's compiled closures. */
export function extendBlueprintSettings(
  dialog: SettingsDialog,
  project: BlueprintProject,
): () => void {
  if (!readSettings(project))
    throw new Error(
      localize('error.patches.blueprint_settings.unsupported_diamondfire_project_settings'),
    );
  const patches = new PatchManager();
  const root = dialog.object;
  const content = root.querySelector<HTMLElement>('.dialog_content');
  if (!content) {
    throw new Error(
      localize(
        'error.patches.blueprint_settings.animated_java_settings_dialog_structure_has_changed',
      ),
    );
  }
  for (const key of ['datapack', 'rig', 'eventFunctions', 'plugin']) {
    const page = dialog.pages[key];
    if (typeof page?.condition !== 'function')
      throw new Error(localize('error.patches.blueprint_settings.missing_page_condition', { key }));
  }
  const selector = content.querySelectorAll('.box-select-container');
  if (
    selector.length !== 1 ||
    selector[0]!.children.length !== 2 ||
    [...selector[0]!.children].some((item) => !isImageOption(item))
  ) {
    throw new Error(
      localize(
        'error.patches.blueprint_settings.animated_java_target_environment_selector_has_changed_no_ui_was',
      ),
    );
  }
  let disposed = false;
  let observer: MutationObserver | undefined;
  const tiles = new Set<HTMLElement>();
  const nativeListeners = new Map<HTMLElement, () => void>();
  const tileCleanups = new Set<() => void>();
  const syncVersionInput = () => {
    if (disposed || environment(project) !== 'diamondfire') return;
    if (!content.querySelector('[data-diamondfire-option]')) return;
    // AJ's General page has three text fields: name, ID and Minecraft version.
    const inputs = content.querySelectorAll<HTMLInputElement>('input[type="text"]');
    if (inputs.length !== 3) return;
    const input = inputs[2]!;
    if (input.matches(':disabled') || input.closest('[inert]')) return;
    const version = diamondFireMinecraftVersion(input.value);
    if (input.value === version) return;
    input.value = version;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const afterClick = () => queueMicrotask(syncVersionInput);
  patches.add('ui.resources', () => {
    disposed = true;
    observer?.disconnect();
    content.removeEventListener('change', syncVersionInput);
    content.removeEventListener('focusout', syncVersionInput);
    content.removeEventListener('click', afterClick);
    for (const [element, listener] of nativeListeners)
      element.removeEventListener('click', listener, true);
    for (const cleanup of tileCleanups) cleanup();
    for (const tile of tiles) tile.remove();
    nativeListeners.clear();
    tileCleanups.clear();
    tiles.clear();
  });
  const requirePatch = (applied: boolean) => {
    if (applied) return;
    patches.dispose();
    throw new Error(
      localize(
        'error.patches.blueprint_settings.settings_hooks_cannot_be_wrapped_safely_ui_changes_were_rolled',
      ),
    );
  };
  for (const key of ['datapack', 'rig', 'eventFunctions', 'plugin']) {
    const page = dialog.pages[key]!;
    requirePatch(
      patches.wrap<Page, [], boolean>(
        `page.${key}`,
        page,
        'condition',
        (original, receiver, args) =>
          environment(project) !== 'diamondfire' && original.apply(receiver, args),
      ),
    );
  }
  const sync = () => {
    if (disposed) return;
    for (const key of ['datapack', 'rig', 'eventFunctions', 'plugin']) {
      const item = dialog.sidebar.page_menu[key];
      const condition = dialog.pages[key]?.condition;
      if (item && condition) item.style.display = condition() ? '' : 'none';
    }
    const containers = content.querySelectorAll<HTMLElement>('.box-select-container');
    if (containers.length !== 1) return;
    const container = containers[0]!;
    let tile = container.querySelector<HTMLElement>('[data-diamondfire-option]');
    const native = [...container.children].filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement && !child.hasAttribute('data-diamondfire-option'),
    );
    // Fail closed for an unexpected private BoxSelect shape; the diagnostic reports this.
    if (native.length !== 2 || native.some((item) => !isImageOption(item))) return;
    const datapack = native[0]!;
    const plugin = native[1]!;
    if (!tile) {
      for (const [item, target] of [
        [datapack, 'datapack'],
        [plugin, 'plugin'],
      ] as const) {
        if (nativeListeners.has(item)) continue;
        const listener = () => {
          selectEnvironment(project, target);
          // DiamondFire already uses AJ's datapack value, so this click may not rerender Svelte.
          sync();
        };
        item.addEventListener('click', listener, true);
        nativeListeners.set(item, listener);
      }
      // Svelte scopes the card, label and image styles. Keep those classes on the clone.
      // cloneNode copies markup without copying AJ's native event listeners or private state.
      tile = datapack.cloneNode(true) as HTMLElement;
      tile.dataset.diamondfireOption = '';
      tile.classList.remove('selected');
      tile.setAttribute('role', 'button');
      tile.tabIndex = 0;
      const image = tile.querySelector<HTMLImageElement>('.box-select-image')!;
      image.src = diamondFireImage;
      image.alt = 'DiamondFire';
      image.style.width = `${DIAMONDFIRE_IMAGE_WIDTH_PX}px`;
      tile.querySelector<HTMLElement>('.box-select-label')!.textContent = 'DiamondFire';
      const mountedTile = tile;
      const onTile = () => {
        datapack.click(); // Update AJ's private bound value through its real handler.
        selectEnvironment(project, 'diamondfire');
        sync();
      };
      const onKeydown = (event: KeyboardEvent) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        mountedTile.click();
      };
      tile.addEventListener('click', onTile);
      tile.addEventListener('keydown', onKeydown);
      tileCleanups.add(() => {
        mountedTile.removeEventListener('click', onTile);
        mountedTile.removeEventListener('keydown', onKeydown);
      });
      container.prepend(tile);
      tiles.add(tile);
    }
    const selected = environment(project);
    for (const [item, target] of [
      [datapack, 'datapack'],
      [plugin, 'plugin'],
      [tile, 'diamondfire'],
    ] as const) {
      const active = selected === target;
      if (item.classList.contains('selected') !== active) item.classList.toggle('selected', active);
      if (target === 'diamondfire') {
        item.setAttribute('aria-pressed', String(active));
      }
    }
  };
  observer = new MutationObserver(sync);
  observer.observe(content, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class'],
  });
  content.addEventListener('change', syncVersionInput);
  content.addEventListener('focusout', syncVersionInput);
  content.addEventListener('click', afterClick);
  sync();
  syncVersionInput();
  return () => patches.dispose();
}

export function patchBlueprintSettings(
  patches: PatchManager,
  prototype: object,
  getProject: () => BlueprintProject | undefined,
  reportError: (message: string) => void,
): boolean {
  const sessions = new Map<SettingsDialog, () => void>();
  patches.add('settings.sessions', () => {
    for (const [dialog, cleanup] of sessions) {
      // Use AJ's close path to unmount its components and clear its condition timer.
      try {
        dialog.cancel();
      } catch (error) {
        console.warn('[DiamondFire] Could not close settings dialog', error);
      } finally {
        cleanup();
      }
    }
    sessions.clear();
  });
  const show = patches.wrap<Dialog, [HTMLElement?], Dialog>(
    'dialog.show',
    prototype,
    'show',
    (original, receiver, args) => {
      const result = original.apply(receiver, args);
      if (!isSettingsDialog(receiver) || sessions.has(receiver)) return result;
      const project = getProject();
      if (!project) return result;
      try {
        sessions.set(receiver, extendBlueprintSettings(receiver, project));
      } catch (error) {
        reportError(String(error));
      }
      return result;
    },
  );
  const hide = patches.wrap<Dialog, [], Dialog>(
    'dialog.hide',
    prototype,
    'hide',
    (original, receiver, args) => {
      const result = original.apply(receiver, args);
      if (isSettingsDialog(receiver)) {
        sessions.get(receiver)?.();
        sessions.delete(receiver);
      }
      return result;
    },
  );
  return show && hide;
}
