import type { BuildResult, PartialMessage } from 'esbuild';
import { randomUUID } from 'node:crypto';
import { mkdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { errorMessage } from '../src/utils';

/** Validate first, then replace the previous bundle only after the new file is fully written. */
export function publishBundle(
  result: Pick<BuildResult, 'errors' | 'metafile' | 'outputFiles'>,
): PartialMessage[] {
  if (result.errors.length) return [];
  if (!result.metafile)
    return [{ text: 'Build metadata is required to verify the plugin bundle.' }];
  const imports = Object.values(result.metafile.outputs).flatMap((output) => output.imports);
  if (imports.length)
    return [
      {
        text: `The installable plugin must bundle its dependencies. Unresolved imports: ${imports.map((item) => item.path).join(', ')}`,
      },
    ];
  const output = result.outputFiles?.[0];
  if (result.outputFiles?.length !== 1 || !output?.path.endsWith('.js')) {
    return [{ text: 'The installable plugin must be one JavaScript file.' }];
  }
  const temporary = `${output.path}.${process.pid}.${randomUUID()}.tmp`;
  try {
    mkdirSync(dirname(output.path), { recursive: true });
    writeFileSync(temporary, output.contents, { flag: 'wx' });
    renameSync(temporary, output.path);
    return [];
  } catch (error) {
    try {
      unlinkSync(temporary);
    } catch {
      /* A failed write may not have created a temporary file. */
    }
    return [{ text: `Could not write the plugin bundle: ${errorMessage(error)}` }];
  }
}
