import { context, type BuildOptions } from 'esbuild';
import { readFileSync } from 'node:fs';
import { main as outputFile } from '../package.json';
import { SUPPORTED_ANIMATED_JAVA_VERSION } from '../src/animatedJava/constants';
import { PLUGIN_TITLE, PLUGIN_VERSION } from '../src/constants';
import { publishBundle } from './publishBundle';

const watchMode = process.argv.includes('--watch');

const options: BuildOptions = {
  absWorkingDir: process.cwd(),
  entryPoints: ['./src/index.ts'],
  tsconfig: './tsconfig.json',
  outfile: outputFile,
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: 'chrome120',
  packages: 'bundle',
  loader: { '.png': 'dataurl' },
  legalComments: 'inline',
  banner: {
    js:
      `/* ${PLUGIN_TITLE} addon v${PLUGIN_VERSION} | Requires Animated Java ${SUPPORTED_ANIMATED_JAVA_VERSION} */\n` +
      ['generic-stream', 'codejar']
        .map(
          (name) =>
            '/* Bundled ' +
            name +
            ' license:\n' +
            readFileSync(`node_modules/${name}/LICENSE`, 'utf8') +
            '\n*/',
        )
        .join('\n'),
  },
  metafile: true,
  plugins: [
    {
      name: 'blockbench-libraries',
      setup(build) {
        build.onResolve({ filter: /^tinycolor2$/ }, () => ({
          path: 'tinycolor',
          namespace: 'blockbench-global',
        }));
        build.onLoad({ filter: /.*/, namespace: 'blockbench-global' }, () => ({
          contents: 'export default tinycolor;',
          loader: 'js',
        }));
      },
    },
    {
      name: 'build-status',
      setup(build) {
        let started = 0;
        build.onStart(() => {
          started = performance.now();
          console.log('[Animated DF] Building...');
        });
        build.onEnd((result) => {
          const errors = publishBundle(result);
          const elapsed = Math.round(performance.now() - started);
          const warnings = result.warnings.length;
          const errorCount = result.errors.length + errors.length;
          if (errorCount > 0) {
            console.error(
              `[Animated DF] Build failed: ${errorCount} error(s), ${warnings} warning(s).${watchMode ? ' Watching for changes.' : ''}`,
            );
          } else {
            console.log(
              `[Animated DF] Built ${outputFile} in ${elapsed}ms (${warnings} warning(s)).`,
            );
          }
          return errors.length ? { errors } : undefined;
        });
      },
    },
  ],
};
if (watchMode) console.log('[Animated DF] Starting watch mode...');
const build = await context(options);
if (watchMode) {
  await build.watch();
  console.log(
    '[Animated DF] Watching source files and imported assets. Press Ctrl+C to stop.',
  );
  console.log(
    '[Animated DF] Reload the file plugin in Blockbench after each successful build.',
  );
} else {
  try {
    await build.rebuild();
  } finally {
    await build.dispose();
  }
}
