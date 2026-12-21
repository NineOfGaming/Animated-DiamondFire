import { localize } from '../lang';
import { errorMessage } from '../utils';
import type { CodeClientTransport } from './codeclient';
import { prepareCodeClientTemplate } from './templatePayload';
import { buildHelperTemplate } from './templates/baseTemplates';
import {
  DF_BASE_HELPER_DEFINITIONS,
  type DFTemplateLibraryDefinition,
} from './templates/helperDefinitions';

// Keep concurrent deliveries excluded across reloads until the outstanding send settles.
const HELPER_EXPORT_LOCK = Symbol.for('animated_diamondfire:helper_export');

export class HelperLibraryExporter {
  private disposed = false;
  private operation: AbortController | undefined;

  constructor(
    private readonly codeClient: CodeClientTransport,
    private readonly definitions: readonly DFTemplateLibraryDefinition[] = DF_BASE_HELPER_DEFINITIONS,
  ) {}

  async export(functionNames?: readonly string[]): Promise<boolean> {
    if (this.disposed) return false;
    if (Reflect.get(window, HELPER_EXPORT_LOCK)) {
      Blockbench.showQuickMessage(
        localize('message.df.helper_export.a_rig_helper_export_is_already_running'),
        2500,
      );
      return false;
    }
    const abort = new AbortController();
    this.operation = abort;
    Reflect.set(window, HELPER_EXPORT_LOCK, abort);
    let startedSending = false;
    try {
      const compression = requireNativeModule('zlib');
      const checkpoint = () => {
        if (abort.signal.aborted)
          throw new Error(
            localize('error.df.helper_export.helper_export_cancelled_because_the_addon_unloaded'),
          );
      };
      const templates = this.definitions
        .filter((item) => !functionNames || functionNames.includes(item.functionName))
        .map((definition) => {
          const template = buildHelperTemplate(definition, (value) =>
            compression.gunzipSync(Buffer.from(value, 'base64')).toString('utf8'),
          );
          const type = template.blocks[0]!.block === 'process' ? 'Process' : 'Function';
          return prepareCodeClientTemplate(
            {
              template,
              templateName: definition.templateName,
              displayName: `${type} » ${definition.functionName}`,
            },
            (value) => new Uint8Array(compression.gzipSync(value)),
          );
        });
      if (!templates.length || (functionNames && templates.length !== new Set(functionNames).size))
        throw new Error(localize('error.df.helper_export.select_existing_rig_helper_functions'));
      checkpoint();
      Blockbench.showQuickMessage(
        localize('message.df.helper_export.connecting_to_codeclient_to_send_rig_helpers', {
          length: templates.length,
        }),
        2500,
      );
      await this.codeClient.connect(abort.signal);
      checkpoint();
      startedSending = true;
      await this.codeClient.sendGiveCommands(
        templates.map((item) => item.giveCommand),
        abort.signal,
      );
      checkpoint();
      Blockbench.showQuickMessage(localize('message.df.helper_export.templates_sent'), 2000);
      return true;
    } catch (error) {
      if (!abort.signal.aborted) {
        console.error('[Animated DiamondFire] Helper export failed', error);
        Blockbench.showMessageBox({
          title: localize('label.df.helper_export.rig_helper_export_failed'),
          message: [
            errorMessage(error),
            ...(startedSending ? [localize('helpers.error.partial_delivery')] : []),
          ].join('\n\n'),
          buttons: [localize('common.close')],
        });
      }
      return false;
    } finally {
      this.operation = undefined;
      if (Reflect.get(window, HELPER_EXPORT_LOCK) === abort)
        Reflect.deleteProperty(window, HELPER_EXPORT_LOCK);
    }
  }

  dispose(): void {
    this.disposed = true;
    this.operation?.abort();
  }
}
