import { currentBlueprint, currentProject, discoverAnimatedJava } from './animatedJava/api';
import { BlueprintExporter } from './animatedJava/blueprintExport';
import { COLLECTION_FORMAT_ID, collectionExportIssue } from './animatedJava/collectionGuard';
import { BLUEPRINT_CODEC_ID, BLUEPRINT_FORMAT_ID } from './animatedJava/constants';
import type { CompatibilityReport } from './animatedJava/compatibility';
import { initializeSettings } from './animatedJava/projectSettings';
import type { AnimatedJavaApi, BlueprintProject } from './animatedJava/types';
import { CodeClientSocket } from './df/codeclient';
import { HelperLibraryExporter } from './df/helperExport';
import { DF_EXAMPLE_DEFINITIONS } from './df/templates/exampleDefinitions';
import { localize } from './lang';
import { patchBlueprintSettings } from './patches/blueprintSettings';
import { installBlueprintOpenGuard } from './patches/blueprintOpenGuard';
import { installDiamondFireMenu } from './patches/diamondFireMenu';
import { patchExportActions, patchExportApi, type ExportRouting } from './patches/exportActions';
import { PatchManager } from './patches/patchManager';
import { isRecord } from './utils';
import { patchProjectPersistence } from './patches/projectPersistence';
import { installTextDisplayPanel } from './patches/textDisplayPanel';

export class DiamondFireAddon {
  private readonly lifecycle = new PatchManager();
  private integration = new PatchManager();
  private readonly dependencyHooks = new PatchManager();
  private readonly openGuard = new PatchManager();
  private observedCodec: unknown;
  private protectedCodec: unknown;
  private guardInstalled = false;
  private observedApi: AnimatedJavaApi | undefined;
  private api: AnimatedJavaApi | undefined;
  private active = false;
  private integrationError: string | undefined;
  private pluginsReady = false;
  private loadCycle = 0;
  private warningQueued = false;
  private lastWarning: string | undefined;
  private failureDialog: ReturnType<typeof Blockbench.showMessageBox> | undefined;

  load(): void {
    if (this.active) return;
    this.active = true;
    const cycle = ++this.loadCycle;
    this.pluginsReady = false;
    this.lastWarning = undefined;
    const loaded = () => {
      // Blockbench clears disabled only after dispatching loaded_plugin during re-enable.
      // Other plugin changes can also recreate AJ's handlers.
      queueMicrotask(() => {
        if (this.active && cycle === this.loadCycle) this.refresh();
      });
    };
    const unloaded = ({ plugin }: BlockbenchEventMap['unloaded_plugin']) => {
      if (plugin.id === 'animated_java') {
        this.detach();
        this.openGuard.dispose();
        this.observedCodec = undefined;
        this.guardInstalled = false;
        this.dependencyHooks.dispose();
        this.observedApi = undefined;
      }
      queueMicrotask(() => {
        if (this.active && cycle === this.loadCycle) this.refresh();
      });
    };
    const selected = () => this.refresh();
    Blockbench.on('loaded_plugin', loaded);
    Blockbench.on('unloaded_plugin', unloaded);
    Blockbench.on('select_project', selected);
    this.lifecycle.add('events', () => {
      Blockbench.removeListener('loaded_plugin', loaded);
      Blockbench.removeListener('unloaded_plugin', unloaded);
      Blockbench.removeListener('select_project', selected);
    });
    const diagnostic = new Action('animated_diamondfire:diagnostics', {
      name: localize('diagnostics.action'),
      icon: 'fact_check',
      click: () => this.showDiagnostics(),
    });
    MenuBar.addAction(diagnostic, 'tools');
    this.lifecycle.add('diagnostic', () => diagnostic.delete());
    this.refresh();
    const ready = () => {
      if (!this.active || cycle !== this.loadCycle) return;
      this.pluginsReady = true;
      this.refresh();
    };
    void Promise.resolve(Plugins.loading_promise).then(ready, (error: unknown) => {
      if (!this.active || cycle !== this.loadCycle) return;
      console.warn('[DiamondFire] Plugin loading did not complete', error);
      ready();
    });
  }

  private showDiagnostics(): void {
    this.refresh(false);
    const report = discoverAnimatedJava();
    Blockbench.showMessageBox({
      title: localize('diagnostics.title'),
      message: [
        localize('diagnostics.version', {
          version: report.version || localize('common.unknown'),
        }),
        report.reason,
        localize('diagnostics.runtime', {
          status: localize(this.api ? 'diagnostics.attached' : 'diagnostics.inactive'),
        }),
        ...(this.integrationError ? [this.integrationError] : []),
        ...Object.entries(report.capabilities).map(
          ([name, available]) => `${available ? '✓' : '✗'} ${name}`,
        ),
      ].join('\n\n'),
      buttons: [localize('common.close')],
    });
  }

  private updateOpenGuard(report: CompatibilityReport): void {
    let codec: unknown;
    try {
      codec = typeof Codecs === 'undefined' ? undefined : Reflect.get(Codecs, BLUEPRINT_CODEC_ID);
      codec ??= report.candidate?.BLUEPRINT_CODEC.get();
    } catch {
      codec = undefined;
    }
    if (codec === this.observedCodec && this.guardInstalled) return;
    this.openGuard.dispose();
    this.observedCodec = codec;
    this.guardInstalled =
      isRecord(codec) &&
      typeof codec.load === 'function' &&
      installBlueprintOpenGuard(
        this.openGuard,
        codec,
        () =>
          this.active &&
          !this.integrationError &&
          this.protectedCodec === codec &&
          this.api === discoverAnimatedJava().api &&
          this.api !== undefined,
        () => this.showFailureWarning(true),
      );
  }

  private queueFailureWarning(): void {
    if (!this.active || !this.pluginsReady || this.warningQueued) return;
    this.warningQueued = true;
    const cycle = this.loadCycle;
    queueMicrotask(() => {
      if (cycle !== this.loadCycle) return;
      this.warningQueued = false;
      if (!this.active) return;
      // Handler replacement is synchronous; check again after its queued refreshes.
      this.refresh(false);
      this.showFailureWarning();
    });
  }

  private showFailureWarning(blocked = false): void {
    if (!this.active) return;
    const report = discoverAnimatedJava();
    if (
      !blocked &&
      this.api &&
      report.api === this.api &&
      !this.integrationError &&
      this.protectedCodec === this.observedCodec
    )
      return;
    const reason = report.compatible
      ? (this.integrationError ?? localize('integration.failure.not_ready'))
      : report.reason;
    if (!blocked && this.lastWarning === reason) return;
    this.lastWarning = reason;
    this.closeFailureWarning();
    const cycle = this.loadCycle;
    this.failureDialog = Blockbench.showMessageBox(
      {
        title: localize('integration.failure.title'),
        message: [
          blocked
            ? localize('integration.failure.open_blocked')
            : localize('integration.failure.inactive'),
          reason,
          localize('integration.failure.data_loss'),
          localize('integration.failure.recovery'),
        ].join('\n\n'),
        buttons: [localize('common.close'), localize('diagnostics.action')],
      },
      (result) => {
        if (!this.active || cycle !== this.loadCycle) return;
        this.failureDialog = undefined;
        if (result === 1) this.showDiagnostics();
      },
    );
  }

  private closeFailureWarning(): void {
    this.failureDialog?.hide();
    this.failureDialog = undefined;
  }

  private refresh(notify = true): void {
    if (!this.active) return;
    const report = discoverAnimatedJava();
    this.updateOpenGuard(report);
    const candidate = report.candidate;
    if (candidate !== this.observedApi) {
      this.dependencyHooks.dispose();
      this.observedApi = candidate;
      if (candidate) {
        const created = () => {
          // Handler creation is published during a synchronous patch pass, before actions exist.
          queueMicrotask(() => {
            if (this.active && this.observedApi === candidate) this.refresh();
          });
        };
        const deleted = () => {
          this.detach();
          this.queueFailureWarning();
        };
        for (const [name, handler] of [
          ['format', candidate.BLUEPRINT_FORMAT],
          ['codec', candidate.BLUEPRINT_CODEC],
        ] as const) {
          this.dependencyHooks.add(`${name}.created`, handler.onCreated(created));
          this.dependencyHooks.add(`${name}.deleted`, handler.onDeleted(deleted));
        }
      }
    }
    if (!report.api) {
      this.detach();
      if (notify) this.queueFailureWarning();
      return;
    }
    if (this.api === report.api && this.protectedCodec === report.api.BLUEPRINT_CODEC.get()) {
      if (notify && (this.integrationError || this.protectedCodec !== this.observedCodec))
        this.queueFailureWarning();
      return;
    }
    this.detach();
    this.integrationError = undefined;
    try {
      const codeClient = new CodeClientSocket();
      this.integration.add('codeclient', () => codeClient.close());
      const helpers = new HelperLibraryExporter(codeClient);
      this.integration.add('helper-exporter', () => helpers.dispose());
      const examples = new HelperLibraryExporter(codeClient, DF_EXAMPLE_DEFINITIONS);
      this.integration.add('example-exporter', () => examples.dispose());
      const persistence = patchProjectPersistence(this.integration, report.api, currentBlueprint);
      const ui = patchBlueprintSettings(
        this.integration,
        Dialog.prototype,
        currentBlueprint,
        (message) => {
          this.integrationError = message;
          console.warn('[DiamondFire] Settings integration unavailable:', message);
          this.queueFailureWarning();
        },
      );
      const exporter = new BlueprintExporter(report.api, codeClient);
      this.integration.add('blueprint-exporter', () => exporter.dispose());
      this.integration.add(
        'text-display-panel',
        installTextDisplayPanel(report.api, currentBlueprint),
      );
      const getProjects = () =>
        ModelProject.all.filter(
          (project) => project.format.id === BLUEPRINT_FORMAT_ID,
        ) as BlueprintProject[];
      const notify = (message?: string) =>
        Blockbench.showMessageBox({
          title: localize('label.plugin.diamondfire_export'),
          message: message ?? localize('export.error.unsupported_route'),
          buttons: [localize('common.close')],
        });
      const routing: ExportRouting = {
        exportBlueprint: (debug) => exporter.export(debug),
        exportAll: (debug) => exporter.exportAll(debug),
        isCollectionActive: () => currentProject()?.format.id === COLLECTION_FORMAT_ID,
        collectionIssue: (candidate) => {
          try {
            const files = requireNativeModule('fs', {
              optional: false,
              message: localize('label.plugin.check_collection_members_before_exporting'),
            });
            if (!files) return localize('export.error.collection_file_access');
            return collectionExportIssue(
              candidate,
              currentProject(),
              ModelProject.all as BlueprintProject[],
              files,
              requireNativeModule('path'),
            );
          } catch (error) {
            return String(error);
          }
        },
      };
      const exports = patchExportActions(
        this.integration,
        BarItems,
        currentBlueprint,
        getProjects,
        notify,
        routing,
      );
      const apiExports = patchExportApi(
        this.integration,
        report.api,
        currentBlueprint,
        getProjects,
        notify,
        routing,
      );
      if (!persistence || !ui || !exports || !apiExports) {
        const failedGroups = [
          !persistence && localize('diagnostics.patch.persistence'),
          !ui && localize('diagnostics.patch.settings'),
          (!exports || !apiExports) && localize('diagnostics.patch.exports'),
        ].filter(Boolean);
        throw new Error(
          localize('error.plugin.required_runtime_patches_failed_integration_was_rolled_back', {
            value: failedGroups.join(', '),
          }),
        );
      }
      this.api = report.api;
      this.protectedCodec = report.api.BLUEPRINT_CODEC.get();
      this.integration.add(
        'diamondfire-menu',
        installDiamondFireMenu(
          (names) => helpers.export(names),
          (names) => examples.export(names),
        ),
      );
      for (const project of ModelProject.all) {
        if (project.format.id === BLUEPRINT_FORMAT_ID)
          initializeSettings(project as BlueprintProject);
      }
      this.lastWarning = undefined;
      this.closeFailureWarning();
    } catch (error) {
      const failures = this.integration.failures.map(({ id, reason }) => `${id}: ${reason}`);
      this.detach();
      this.integrationError = [String(error), ...failures].join('\n');
      console.warn('[DiamondFire]', this.integrationError);
      if (notify) this.queueFailureWarning();
    }
  }

  private detach(): void {
    this.integration.dispose();
    this.integration = new PatchManager();
    this.api = undefined;
    this.protectedCodec = undefined;
  }

  unload(): void {
    this.active = false;
    this.pluginsReady = false;
    this.warningQueued = false;
    this.closeFailureWarning();
    this.dependencyHooks.dispose();
    this.observedApi = undefined;
    this.detach();
    this.openGuard.dispose();
    this.observedCodec = undefined;
    this.guardInstalled = false;
    this.lifecycle.dispose();
  }
}
