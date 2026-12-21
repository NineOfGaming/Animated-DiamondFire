# Building and contributing

## Build from source

Install [Bun](https://bun.sh), then run these commands in the project folder:

```sh
bun install --frozen-lockfile
bun run build
```

The plugin is written to `dist/animated_diamondfire.js`.  
Load that file in Blockbench 5.2.3 or later alongside Animated Java 1.12.0.

The addon targets only the latest stable Animated Java release.  
The supported version is set in `src/animatedJava/constants.ts`; other versions leave integration inactive.  

## During development

`bun run dev` builds immediately and automatically rebuilds when source files or imported assets change.  
It also restarts when the build configuration changes.  
Reload the file plugin in Blockbench after each successful build.  
Stop the watcher with Ctrl+C.

| Command                | Purpose                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------- |
| `bun run check`        | Run formatting checks, type checking, tests, build and a startup check of the built plugin. |
| `bun run test`         | Run the automated tests.                                                                    |
| `bun run test:watch`   | Rerun tests as files change.                                                                |
| `bun run typecheck`    | Check TypeScript types.                                                                     |
| `bun run format`       | Format source files and public documentation.                                               |
| `bun run format:check` | Check formatting without changing files.                                                    |
| `bun run test:bundle`  | Check registration and load/unload of an already-built plugin.                              |

The automated tests use mocked Blockbench/Animated Java objects.  
UI and in-game changes also need testing in Blockbench and Minecraft.

## Project layout

- `package.json`: package details, scripts, dependencies and shared Blockbench plugin metadata.
- `src/animatedJava/`: integration with Animated Java and its project/export data.
- `src/patches/`: runtime hooks, settings, menus and text editing.
- `src/df/`: DiamondFire conversion, templates, helpers and CodeClient delivery.
- `src/assets/`: images embedded in the plugin. The menu card uses `diamondfire.png`; its width is set by `DIAMONDFIRE_IMAGE_WIDTH_PX` in `src/patches/blueprintSettings.ts`.
- `src/lang/`: UI translations. See [translations.md](translations.md) to add a language.
- `src/tests/`: automated tests and fixtures.
- `scripts/`: build, watch and bundle-check tools.
