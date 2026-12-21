import {
  author,
  bugs,
  homepage,
  icon,
  min_blockbench_version,
  repository,
  tags,
  variant,
} from '../package.json';
import { PLUGIN_ID, PLUGIN_TITLE, PLUGIN_VERSION } from './constants';
import { localize } from './lang';
import { DiamondFireAddon } from './plugin';

const addon = new DiamondFireAddon();
const metadata = {
  title: PLUGIN_TITLE,
  author: author.name,
  description: localize('plugin.description'),
  icon,
  version: PLUGIN_VERSION,
  variant: variant as BBPlugin['variant'],
  min_version: min_blockbench_version,
  tags: tags.slice(0, 3) as [string, string?, string?],
  website: homepage,
  repository: repository.url.replace(/\.git$/, ''),
  bug_tracker: bugs.url,
  dependencies: ['animated_java'],
  await_loading: true,
  onload: () => addon.load(),
  onunload: () => addon.unload(),
};
BBPlugin.register(PLUGIN_ID, metadata);
