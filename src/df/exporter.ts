import type { BlueprintExportHost } from '../animatedJava/exportTypes';
import { localize } from '../lang';
import { buildBlueprintTemplate } from './blueprintTemplate';
import { base64 } from './serialization';
import { prepareCodeClientTemplate } from './templatePayload';
import { splitDFCodeTemplateItem } from './templates/codeTemplateSplitter';

/** Validates and builds the entire template before the file-writing resource-pack stage. */
export async function exportBlueprint(host: BlueprintExportHost) {
  host.checkpoint();
  const restore = host.captureEditor();
  let failed = false;
  let exportError: unknown;
  let animationNames: Array<{ source: string; exported: string }> = [];
  let debugData: Record<string, unknown> | undefined;
  let variantNames: string[] = [];
  let resourcePackUpdated = false;
  let templateCount = 0;
  let splitPartCount = 1;
  try {
    host.phase(localize('message.df.exporter.rendering_rig'));
    const rawRig = await host.renderRig(
      host.paths.modelExportFolder,
      host.paths.textureExportFolder,
    );
    host.checkpoint();
    host.phase(localize('message.df.exporter.rendering_animations'));
    const animations = await host.renderAnimations(rawRig);
    host.checkpoint();
    host.phase(localize('message.df.exporter.building_diamondfire_template'));
    const {
      rig,
      template,
      nodeCount,
      animationNames: names,
      variantNames: variants,
      requiresResourcePack,
    } = buildBlueprintTemplate(
      rawRig,
      host.defaultVariantUuid,
      host.modelName,
      host.displayItem,
      host.gzip,
      base64,
      animations,
    );
    animationNames = names;
    variantNames = variants;
    const split = await splitDFCodeTemplateItem(
      { template, templateName: host.modelName, displayName: `Init Rig ${host.modelName}` },
      host.gzip,
    );
    splitPartCount = split.length;
    const templates = split.map((item) => prepareCodeClientTemplate(item, host.gzip));
    const prepared = templates.at(-1)!;
    templateCount = templates.length;
    const resourcePackFolder = requiresResourcePack ? host.prepareResourcePack() : undefined;
    if (host.debug)
      debugData = {
        modelName: host.modelName,
        nodeCount,
        animationNames,
        variantNames,
        requiresResourcePack,
        splitPartCount,
        targetVersion: host.targetVersion,
        paths: { ...host.paths, resourcePackFolder },
        payload: prepared.payload,
        template,
      };
    host.checkpoint();
    host.phase(localize('message.df.exporter.connecting_to_codeclient'));
    await host.connectCodeClient();
    host.checkpoint();
    if (resourcePackFolder !== undefined) {
      host.phase(localize('message.df.exporter.compiling_resource_pack'));
      await host.compileResourcePack(host.targetVersion, {
        rig,
        resourcePackFolder,
        modelExportFolder: host.paths.modelExportFolder,
        textureExportFolder: host.paths.textureExportFolder,
        displayItemPath: host.paths.displayItemPath,
        debugMode: host.debug,
      });
      resourcePackUpdated = true;
    }
    host.checkpoint();
    host.phase(localize('message.df.exporter.sending_model_to_codeclient'));
    await host.sendTemplates(templates);
    host.checkpoint();
  } catch (error) {
    failed = true;
    exportError = error;
    throw error;
  } finally {
    try {
      restore();
    } catch (restoreError) {
      if (failed)
        throw new AggregateError(
          [exportError, restoreError],
          localize('error.df.exporter.export_failed_and_part_of_the_editor_state_could_not'),
        );
      throw restoreError;
    }
  }
  host.checkpoint();
  host.completed(resourcePackUpdated);
  return {
    animationNames,
    variantNames,
    resourcePackUpdated,
    templateCount,
    splitPartCount,
    debugData,
  };
}
