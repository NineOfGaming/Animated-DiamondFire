# Third-party notices

DiamondFire export code was adapted from the [animated-java-df fork](https://github.com/NineOfGaming/animated-java-df/tree/b20155eac813643a76007ca62ac32410d5dd38a7/src/systems/df) under AGPL-3.0-or-later:

- `src/df/templates/`: template builder, helper catalog, function headers, icons and types.
- `src/df/serialization.ts`: matrix encoding.
- `src/df/blueprintTemplate.ts`: rig-to-template orchestration.
- `src/df/animations.ts`: animation naming and sparse pose accumulation.
- `src/df/variants.ts`: variant node-list construction.
- `src/df/nodes.ts` and `src/df/minimessage.ts`: complete node conversion and MiniMessage conversion/parsing.
- `src/df/codeclient.ts` and `src/df/templatePayload.ts`: CodeClient transport and template-item construction.
- `src/patches/diamondFireMenu.ts` and `src/patches/textDisplayPanel.ts`: native menu layout and inline text-format editor flow.

The source repository's complete copyright notice and license are preserved unchanged in [animated-java-df-LICENSE.txt](docs/licenses/animated-java-df-LICENSE.txt).

Animated Java and Blockbench are runtime dependencies; neither is bundled with this addon.

The bundle includes [book-and-quill](https://github.com/SnaveSutit/book-and-quill) 1.1.0 (AGPL-3.0, [license](docs/licenses/book-and-quill-LICENSE.txt)) and [generic-stream](https://github.com/SnaveSutit/generic-stream) 3.0.1 (MIT, [license](docs/licenses/generic-stream-LICENSE.txt)).  
The inline editor uses [CodeJar](https://github.com/antonmedv/codejar) 3.7.0 (MIT, [license](docs/licenses/codejar-LICENSE.txt)).
