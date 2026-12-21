// Menu layout adapted from animated-java-df/src/interface/animatedJavaBarItem.ts (AGPL-3.0-or-later).
import type { CustomMenuItem } from 'blockbench-types/generated/interface/menu';
import { DF_EXAMPLE_DEFINITIONS } from '../df/templates/exampleDefinitions';
import {
  DF_BASE_HELPER_DEFINITIONS,
  type DFBaseTemplateCategory,
} from '../df/templates/helperDefinitions';
import { helperText, localize } from '../lang';
import { registerTooltip } from './tooltips';

export const HELPER_CATEGORIES: ReadonlyArray<{ category: DFBaseTemplateCategory; icon: string }> =
  [
    { category: 'core', icon: 'check_circle' },
    { category: 'helpers', icon: 'construction' },
    { category: 'variants', icon: 'palette' },
    { category: 'locators', icon: 'place' },
    { category: 'cameras', icon: 'videocam' },
    { category: 'interactions', icon: 'touch_app' },
    { category: 'offsets', icon: 'extension' },
  ];

export function installDiamondFireMenu(
  exportHelpers: (names?: readonly string[]) => Promise<boolean>,
  exportExamples?: (names?: readonly string[]) => Promise<boolean>,
): () => void {
  const menu = MenuBar.menus?.['animated_java:menubar/main'];
  if (
    !menu ||
    !Array.isArray(menu.structure) ||
    typeof menu.addAction !== 'function' ||
    typeof menu.removeAction !== 'function'
  ) {
    throw new Error(localize('error.patches.diamond_fire_menu.animated_java_menu_is_unavailable'));
  }
  const actions: Action[] = [];
  const tooltips: ReturnType<typeof registerTooltip>[] = [];
  let active = true;
  const tooltip = (id: string, text: string) => {
    const entry = registerTooltip(`base-templates.${id}`, text);
    tooltips.push(entry);
    return entry.key;
  };
  const action = (
    id: string,
    name: string,
    icon: string,
    click: () => void,
    description: string,
  ) => {
    const item = new Action(`animated_diamondfire:${id}`, {
      name,
      icon,
      description,
      category: 'animated_java',
      click: () => {
        if (active) click();
      },
    });
    actions.push(item);
    return item;
  };
  const sets = HELPER_CATEGORIES.map((details) => {
    const definitions = DF_BASE_HELPER_DEFINITIONS.filter(
      (definition) => definition.category === details.category,
    );
    const description = [
      localize(`menu.templates.${details.category}.tooltip`),
      ...definitions.map((definition) => `- ${helperText(definition, 'name')}`),
    ].join('\n');
    return { ...details, definitions, description: tooltip(details.category, description) };
  });
  const allDescription = [
    localize('menu.templates.all.tooltip'),
    ...sets.flatMap((details) => [
      '',
      localize(`menu.templates.${details.category}.section`, { count: details.definitions.length }),
      ...details.definitions.map((definition) => `- ${helperText(definition, 'name')}`),
    ]),
  ].join('\n');
  const all = action(
    'df-base-templates-all',
    localize('menu.templates.all', { count: DF_BASE_HELPER_DEFINITIONS.length }),
    'all_inclusive',
    () => {
      void exportHelpers();
    },
    tooltip('all', allDescription),
  );
  const categories = sets.map((details) =>
    action(
      `df-base-templates-${details.category}`,
      localize(`menu.templates.${details.category}.name`, { count: details.definitions.length }),
      details.icon,
      () => {
        void exportHelpers(details.definitions.map((definition) => definition.functionName));
      },
      details.description,
    ),
  );
  const specific: CustomMenuItem = {
    id: 'animated_diamondfire:specific-templates',
    name: localize('menu.templates.specific'),
    icon: 'description',
    searchable: false,
    children: sets.map((details) => ({
      id: `animated_diamondfire:specific-${details.category}`,
      name: localize(`menu.templates.${details.category}.group`),
      icon: details.icon,
      searchable: false,
      description: details.description,
      children: details.definitions.map((definition) =>
        action(
          `df-base-template-${definition.templateName}`,
          helperText(definition, 'name'),
          'description',
          () => {
            void exportHelpers([definition.functionName]);
          },
          tooltip(`template.${definition.templateName}`, helperText(definition, 'description')),
        ),
      ),
    })),
  };
  const root: CustomMenuItem = {
    id: 'animated_diamondfire:diamondfire',
    name: 'DiamondFire',
    icon: 'diamond',
    searchable: false,
    children: [all, ...categories, specific],
  };
  if (exportExamples && Array.isArray(root.children)) {
    const description = tooltip(
      'examples',
      [
        localize('menu.examples.tooltip'),
        ...DF_EXAMPLE_DEFINITIONS.map((definition) => `- ${helperText(definition, 'name')}`),
      ].join('\n'),
    );
    root.children.push({
      id: 'animated_diamondfire:examples',
      name: localize('menu.examples.name'),
      icon: 'play_circle',
      searchable: false,
      description,
      children: [
        action(
          'df-examples-all',
          localize('menu.examples.all', { count: DF_EXAMPLE_DEFINITIONS.length }),
          'all_inclusive',
          () => {
            void exportExamples();
          },
          description,
        ),
        ...DF_EXAMPLE_DEFINITIONS.map((definition) =>
          action(
            `df-example-${definition.templateName}`,
            helperText(definition, 'name'),
            'description',
            () => {
              void exportExamples([definition.functionName]);
            },
            tooltip(`example.${definition.templateName}`, helperText(definition, 'description')),
          ),
        ),
      ],
    });
  }
  menu.addAction(root);
  return () => {
    if (!active) return;
    active = false;
    if (Array.isArray(menu.structure) && menu.structure.includes(root)) menu.removeAction(root.id!);
    if (MenuBar.open === menu) menu.hide();
    for (const item of actions) item.delete();
    for (const entry of tooltips) entry.dispose();
  };
}
