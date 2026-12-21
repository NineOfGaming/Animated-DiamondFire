import type { CodeClientTransport } from '../df/codeclient';
import { exportBlueprint } from '../df/exporter';
import { localize } from '../lang';
import { errorMessage, isRecord } from '../utils';
import { renderBlueprintAnimations, validateAnimationSources } from './animations';
import { requireExportApi } from './api';
import { BLUEPRINT_FORMAT_ID, MIN_DIAMONDFIRE_MINECRAFT_VERSION } from './constants';
import { captureEditor } from './editorState';
import { blueprintExportPaths, requiredStringSetting } from './exportPaths';
import type { BlueprintExportHost } from './exportTypes';
import { savedMiniMessage } from './miniMessage';
import { environment, readSettings } from './projectSettings';
import { prepareResourcePack } from './resourcePack';
import { renderBlueprintRig } from './rig';
import { type AnimatedJavaApi, type BlueprintProject } from './types';
import { validateVariantSources } from './variants';

// AJ's file-writing compiler cannot be cancelled; retain exclusion across addon reloads until it settles.
const EXPORT_LOCK = Symbol.for('animated_diamondfire:static_export');
const BATCH_LOCK = Symbol.for('animated_diamondfire:batch_export');

function progressDialog() {
  const label = document.createElement('p');
  label.textContent = localize('label.animated_java.blueprint_export.preparing_diamondfire_export');
  const dialog = new Dialog({
    id: 'animated_diamondfire_export_progress',
    title: localize('label.animated_java.blueprint_export.exporting_diamondfire_model'),
    width: 500,
    lines: [label],
    buttons: [],
    cancel_on_click_outside: false,
    onCancel: () => false,
    onConfirm: () => false,
    onButton: () => false,
  }).show();
  return {
    phase: (text: string) => {
      label.textContent = text;
    },
    close: () => {
      dialog.hide();
      dialog.delete();
    },
  };
}

function nextPaint(signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const aborted = () => {
      cancelAnimationFrame(frame);
      reject(
        new Error(
          localize(
            'error.animated_java.blueprint_export.export_cancelled_because_the_addon_unloaded',
          ),
        ),
      );
    };
    const frame = requestAnimationFrame(() => {
      signal.removeEventListener('abort', aborted);
      resolve();
    });
    signal.addEventListener('abort', aborted, { once: true });
    if (signal.aborted) {
      signal.removeEventListener('abort', aborted);
      aborted();
    }
  });
}

export class BlueprintExporter {
  private operation: { abort: AbortController; cleanup: () => void } | undefined;
  private batch: AbortController | undefined;
  private disposed = false;

  constructor(
    private readonly api: AnimatedJavaApi,
    private readonly codeClient: CodeClientTransport,
    private readonly nativeExport = api.exportProject,
  ) {}

  async exportAll(debug = false): Promise<boolean> {
    if (
      this.disposed ||
      this.operation ||
      this.batch ||
      Reflect.get(window, BATCH_LOCK) ||
      Reflect.get(window, EXPORT_LOCK)
    )
      return false;
    const abort = new AbortController();
    this.batch = abort;
    Reflect.set(window, BATCH_LOCK, abort);
    const selected = Project;
    let count = 0;
    try {
      for (const project of ModelProject.all.filter(
        (project) => project.format.id === BLUEPRINT_FORMAT_ID,
      )) {
        if (abort.signal.aborted) return false;
        project.select();
        await nextPaint(abort.signal);
        const result =
          environment(project as BlueprintProject) === 'diamondfire'
            ? await this.export(debug, abort.signal)
            : await this.nativeExport.call(this.api, { debugMode: debug });
        if (!result) return false;
        count++;
      }
      if (!abort.signal.aborted)
        Blockbench.showQuickMessage(
          localize('message.animated_java.blueprint_export.exported_blueprints', { count }),
          2000,
        );
      return !abort.signal.aborted;
    } catch (error) {
      if (!abort.signal.aborted) console.error('[Animated DiamondFire] Batch export failed', error);
      return false;
    } finally {
      this.batch = undefined;
      if (Reflect.get(window, BATCH_LOCK) === abort) Reflect.deleteProperty(window, BATCH_LOCK);
      if (selected && ModelProject.all.includes(selected)) selected.select();
    }
  }

  async export(debug = false, batch?: AbortSignal): Promise<boolean> {
    if (
      this.disposed ||
      this.operation ||
      Reflect.get(window, EXPORT_LOCK) ||
      (Reflect.get(window, BATCH_LOCK) &&
        (!batch || batch !== this.batch?.signal || Reflect.get(window, BATCH_LOCK) !== this.batch))
    ) {
      Blockbench.showQuickMessage(
        localize('message.animated_java.blueprint_export.a_diamondfire_export_is_already_running'),
        2500,
      );
      return false;
    }
    const abort = new AbortController();
    Reflect.set(window, EXPORT_LOCK, abort);
    let restoreEditor: (() => void) | undefined;
    let progress: ReturnType<typeof progressDialog> | undefined;
    let renderingScene = false;
    const cleanup = () => {
      // AJ's asynchronous render stages may still mutate the scene after unload.
      if (renderingScene) {
        progress?.close();
        progress = undefined;
        return;
      }
      try {
        restoreEditor?.();
      } finally {
        restoreEditor = undefined;
        progress?.close();
        progress = undefined;
      }
    };
    this.operation = { abort, cleanup };
    try {
      if (Dialog.open?.id === 'animated_java_blueprint_settings') Dialog.open.cancel();
      const project = Project;
      if (!project)
        throw new Error(localize('error.animated_java.blueprint_export.no_blueprint_is_selected'));
      const addonProject = project as BlueprintProject;
      const settings = addonProject.animated_java;
      if (!settings || !readSettings(addonProject))
        throw new Error(
          localize(
            'error.animated_java.blueprint_export.this_project_has_no_supported_diamondfire_settings',
          ),
        );
      validateAnimationSources(project.animations);
      if (settings.collection)
        throw new Error(
          localize(
            'error.animated_java.blueprint_export.linked_blueprint_collections_are_not_supported_by_the_diamondfire_exporter',
          ),
        );
      const api = requireExportApi(this.api);
      validateVariantSources(api.Variant.all, Texture.all);
      const targetVersion = requiredStringSetting(settings, 'target_minecraft_version');
      if (!/^\d+(?:\.\d+){1,2}$/.test(targetVersion))
        throw new Error(
          localize('export.error.invalid_minecraft_version', {
            version: MIN_DIAMONDFIRE_MINECRAFT_VERSION,
          }),
        );
      if (compareVersions(MIN_DIAMONDFIRE_MINECRAFT_VERSION, targetVersion))
        throw new Error(
          localize('export.error.minecraft_version_too_old', {
            version: MIN_DIAMONDFIRE_MINECRAFT_VERSION,
          }),
        );
      for (const cube of Cube.all) {
        if (!cube.export) continue;
        const rotations = cube.rotation.filter((value) => value !== 0);
        if (
          compareVersions('1.21.11', targetVersion) &&
          (rotations.length > 1 ||
            rotations.some(
              (value) =>
                Math.abs(value) > 45 ||
                (compareVersions('1.21.6', targetVersion) && value % 22.5 !== 0),
            ))
        ) {
          throw new Error(
            localize(
              'error.animated_java.blueprint_export.cube_has_a_rotation_unsupported_by_minecraft',
              { name: cube.name, targetVersion },
            ),
          );
        }
      }
      const path = requireNativeModule('path');
      const modelName = project.name;
      const paths = blueprintExportPaths(
        requiredStringSetting(settings, 'blueprint_id'),
        requiredStringSetting(settings, 'display_item'),
        modelName,
        path,
      );
      const compression = requireNativeModule('zlib');
      progress = progressDialog();
      const checkpoint = () => {
        if (abort.signal.aborted)
          throw new Error(
            localize(
              'error.animated_java.blueprint_export.export_cancelled_because_the_addon_unloaded',
            ),
          );
        if (Project !== project)
          throw new Error(
            localize(
              'error.animated_java.blueprint_export.the_selected_project_changed_during_export',
            ),
          );
      };
      await nextPaint(abort.signal);
      const host: BlueprintExportHost = {
        modelName,
        displayItem: String(settings.display_item),
        targetVersion,
        defaultVariantUuid: api.Variant.getDefault().uuid,
        paths,
        debug,
        checkpoint,
        captureEditor: () => {
          restoreEditor = captureEditor(api, project);
          return () => {
            restoreEditor?.();
            restoreEditor = undefined;
          };
        },
        renderRig: async (models, textures) => {
          renderingScene = true;
          try {
            const raw = await renderBlueprintRig(api, models, textures, checkpoint);
            if (!isRecord(raw) || !isRecord(raw.nodes)) return raw;
            return {
              ...raw,
              nodes: Object.fromEntries(
                Object.entries(raw.nodes).map(([uuid, node]) => {
                  if (
                    !isRecord(node) ||
                    node.type !== 'text_display' ||
                    typeof node.text !== 'string'
                  )
                    return [uuid, node];
                  const miniMessage = savedMiniMessage(addonProject, uuid, node.text);
                  return [
                    uuid,
                    miniMessage === undefined ? node : { ...node, mini_message: miniMessage },
                  ];
                }),
              ),
            };
          } finally {
            renderingScene = false;
          }
        },
        renderAnimations: async (rig) => {
          renderingScene = true;
          try {
            return await renderBlueprintAnimations(api, project, rig);
          } finally {
            renderingScene = false;
          }
        },
        prepareResourcePack: () => prepareResourcePack(settings, project.save_path, path),
        compileResourcePack: async (version, options) => {
          await api.resourcepackCompiler(version, options);
        },
        gzip: (value) => new Uint8Array(compression.gzipSync(value)),
        connectCodeClient: () => this.codeClient.connect(abort.signal),
        sendTemplates: (templates) =>
          this.codeClient.sendGiveCommands(
            templates.map((item) => item.giveCommand),
            abort.signal,
          ),
        phase: (label) => {
          progress?.phase(label);
        },
        completed: (resourcePackUpdated) => {
          if (resourcePackUpdated) {
            Reflect.set(project, 'last_used_blueprint_id', settings.blueprint_id);
            project.saved = false;
          }
        },
      };
      const result = await exportBlueprint(host);
      cleanup();
      if (result.debugData) console.debug('[Animated DiamondFire] Export debug', result.debugData);
      if (!batch)
        Blockbench.showQuickMessage(
          localize('message.animated_java.blueprint_export.project_exported'),
          2000,
        );
      return true;
    } catch (error) {
      console.error('[Animated DiamondFire] Export failed', error);
      if (!abort.signal.aborted) {
        cleanup();
        Blockbench.showMessageBox({
          title: localize('label.animated_java.blueprint_export.diamondfire_export_failed'),
          message: errorMessage(error),
          buttons: [localize('common.close')],
        });
      }
      return false;
    } finally {
      try {
        cleanup();
      } catch (error) {
        console.error('[Animated DiamondFire] Editor cleanup failed', error);
      }
      this.operation = undefined;
      if (Reflect.get(window, EXPORT_LOCK) === abort) Reflect.deleteProperty(window, EXPORT_LOCK);
    }
  }

  dispose(): void {
    this.disposed = true;
    this.batch?.abort();
    this.operation?.abort.abort();
    this.operation?.cleanup();
  }
}
