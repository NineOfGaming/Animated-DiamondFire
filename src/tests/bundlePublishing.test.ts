import type { BuildResult } from 'esbuild';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { publishBundle } from '../../scripts/publishBundle';

let directory: string;
let outputPath: string;
beforeEach(() => {
  const temporaryRoot = path.resolve('.tmp');
  mkdirSync(temporaryRoot, { recursive: true });
  directory = mkdtempSync(path.join(temporaryRoot, 'bundle-test-'));
  outputPath = path.join(directory, 'plugin.js');
  writeFileSync(outputPath, 'previous valid plugin');
});
afterEach(() => {
  for (const file of readdirSync(directory)) unlinkSync(path.join(directory, file));
  rmdirSync(directory);
});

function result(): Pick<BuildResult, 'errors' | 'metafile' | 'outputFiles'> {
  return {
    errors: [],
    metafile: {
      inputs: {},
      outputs: {
        [outputPath]: {
          bytes: 10,
          inputs: {},
          imports: [],
          exports: [],
          entryPoint: 'src/index.ts',
        },
      },
    },
    outputFiles: [
      {
        path: outputPath,
        contents: new TextEncoder().encode('new valid plugin'),
        text: 'new valid plugin',
        hash: 'test',
      },
    ],
  };
}

describe('validated bundle publishing', () => {
  it('replaces a valid bundle and leaves no staging file', () => {
    expect(publishBundle(result())).toEqual([]);
    expect(readFileSync(outputPath, 'utf8')).toBe('new valid plugin');
    expect(readdirSync(directory)).toEqual(['plugin.js']);
  });

  it.each(['external-import', 'missing-metadata', 'multiple-files', 'build-error'] as const)(
    'preserves the previous bundle after %s',
    (failure) => {
      const build = result();
      if (failure === 'external-import')
        build.metafile!.outputs[outputPath]!.imports.push({
          path: 'codejar',
          kind: 'require-call',
          external: true,
        });
      if (failure === 'missing-metadata') build.metafile = undefined;
      if (failure === 'multiple-files')
        build.outputFiles!.push({
          ...build.outputFiles![0]!,
          path: path.join(directory, 'extra.js'),
        });
      if (failure === 'build-error')
        build.errors.push({
          id: '',
          pluginName: '',
          text: 'syntax error',
          location: null,
          notes: [],
          detail: undefined,
        });
      const errors = publishBundle(build);
      expect(errors.length).toBe(failure === 'build-error' ? 0 : 1);
      expect(readFileSync(outputPath, 'utf8')).toBe('previous valid plugin');
      expect(readdirSync(directory)).toEqual(['plugin.js']);
    },
  );

  it('cleans its staging file when replacing the target fails', () => {
    const blockedPath = path.join(directory, 'blocked.js');
    mkdirSync(blockedPath);
    const build = result();
    build.outputFiles![0]!.path = blockedPath;
    try {
      expect(publishBundle(build)[0]?.text).toContain('Could not write');
      expect(readFileSync(outputPath, 'utf8')).toBe('previous valid plugin');
      expect(readdirSync(directory).sort()).toEqual(['blocked.js', 'plugin.js']);
    } finally {
      rmdirSync(blockedPath);
    }
  });
});
