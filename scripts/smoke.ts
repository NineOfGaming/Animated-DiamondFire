import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { main } from '../package.json';
import { SUPPORTED_ANIMATED_JAVA_VERSION } from '../src/animatedJava/constants';
import { PLUGIN_ID, PLUGIN_TITLE, PLUGIN_VERSION } from '../src/constants';

interface PluginMetadata {
  title: string;
  version: string;
  dependencies: string[];
  onload(): void;
  onunload(): void;
}

let registered: { id: string; metadata: PluginMetadata } | undefined;
const listeners = new Map<string, unknown>();
let actions = 0;
const diagnostics: Array<{ click(): void }> = [];
const messages: string[] = [];
const dependency = {
  id: 'animated_java',
  version: SUPPORTED_ANIMATED_JAVA_VERSION,
  installed: true,
};
const catalogEntry = { id: 'animated_java', version: '1.11.0', installed: false };
const dependencies = [catalogEntry, dependency];
const pluginRegistrations: { animated_java?: typeof dependency } = { animated_java: dependency };
const context = createContext({
  console,
  Buffer,
  TextEncoder,
  TextDecoder,
  queueMicrotask,
  tinycolor: () => {
    throw new Error('The startup check must not invoke the model preview.');
  },
  BBPlugin: {
    register(id: string, metadata: PluginMetadata) {
      registered = { id, metadata };
    },
  },
  Action: class {
    constructor(id: string, options: { click(): void }) {
      actions++;
      if (id === `${PLUGIN_ID}:diagnostics`) diagnostics.push(options);
    }
    delete() {
      actions--;
    }
  },
  Blockbench: {
    on(name: string, callback: unknown) {
      listeners.set(name, callback);
    },
    removeListener(name: string) {
      listeners.delete(name);
    },
    showMessageBox(options: { message: string }) {
      messages.push(options.message);
    },
  },
  MenuBar: { addAction() {} },
  Plugins: { all: dependencies, registered: pluginRegistrations },
});
Reflect.set(context, 'window', context);
runInContext(readFileSync(main, 'utf8'), context);
if (
  registered?.id !== PLUGIN_ID ||
  registered.metadata.title !== PLUGIN_TITLE ||
  registered.metadata.version !== PLUGIN_VERSION ||
  registered.metadata.dependencies.join() !== 'animated_java'
) {
  throw new Error('The bundled plugin has incorrect registration metadata.');
}
for (let pass = 0; pass < 2; pass++) {
  registered.metadata.onload();
  if (actions !== 1 || listeners.size !== 3)
    throw new Error('The bundled plugin did not attach its inactive-dependency diagnostics.');
  await Promise.resolve();
  await Promise.resolve();
  if (!messages.at(-1)?.includes('Do not open or save DiamondFire blueprints'))
    throw new Error('The bundled plugin did not warn about inactive integration and data loss.');
  diagnostics.at(-1)!.click();
  if (!messages.at(-1)?.includes(`Animated Java version: ${dependency.version}`))
    throw new Error(
      'The bundled diagnostics omitted the detected version while the API was unavailable.',
    );
  delete pluginRegistrations.animated_java;
  dependencies.length = 1; // The uninstalled store listing remains visible.
  diagnostics.at(-1)!.click();
  if (!messages.at(-1)?.includes('Animated Java version: unknown'))
    throw new Error('The bundled diagnostics did not report a missing dependency version.');
  dependencies.push(dependency);
  pluginRegistrations.animated_java = dependency;
  registered.metadata.onunload();
  if (actions || listeners.size)
    throw new Error('The bundled plugin left actions or listeners after unload.');
}
console.log(
  'Verified bundled registration, automatic failure warnings, diagnostics and repeated inactive-dependency load/unload.',
);
