# Supported features

Animated DiamondFire supports Animated Java 1.12.0 on Blockbench 5.2.3 or later.  
Minecraft export targets start at 26.3 in DiamondFire mode.

Permutation Sets use Animated Java's native preparation, validation and resource-pack compiler.

| Feature                            | Support                                                                                                                                                                                                    |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cube rigs                          | Textured bones/cubes, default poses and generated resource packs.                                                                                                                                          |
| Vanilla displays                   | Item displays with display modes, block displays with block states, and text displays.                                                                                                                     |
| Locators, cameras and interactions | Position, rotation and animation through the rig helpers.                                                                                                                                                  |
| Groups and null objects            | Their transforms affect their child nodes.                                                                                                                                                                 |
| Variants                           | Texture Slots, display settings and excluded nodes. `rig.setVariant` applies a variant; `default` restores the default appearance.                                                                         |
| Item-model tints                   | Supported tint sources are included in generated resource packs.                                                                                                                                           |
| Animations                         | Position, rotation and scale sampled at 20 frames per second, including animation exclusions. Use `rig.animate` to apply an animation frame.                                                               |
| Text editing                       | Inline MiniMessage or JSON/SNBT, with undo/redo, highlighting and color previews, including gradients, rainbows, transitions and pride palettes. Existing fork MiniMessage text is imported automatically. |
| Resource packs                     | Folder and ZIP output. Vanilla assets do not require a generated pack.                                                                                                                                     |
| Large models                       | Model templates split automatically into data parts to fit the 100-block physical code-line limit and template payload limits. Place every received template.                                              |
| Export All                         | Exports each open Blueprint using its selected target environment.                                                                                                                                         |
| Helpers                            | All 31 helpers, category batches or individual choices under **Animated Java → DiamondFire**.                                                                                                              |

## Current limitations

- Blueprint migration requires the addon to preserve DiamondFire settings and saved MiniMessage sources.  
  When the addon is running but integration is inactive, it warns automatically and blocks recognized DiamondFire files at the available Blueprint codec's load boundary.  
  A missing, disabled or non-executing addon cannot provide that protection; saving after an unprotected migration can lose that data.

- Blueprint Collections cannot currently be exported to DiamondFire.
- Minecraft command hooks and timeline function, sound, particle, variant and texture events are not exported.
- Player-head tags support a name, UUID or texture and the hat setting.  
  Additional player-profile fields are not exported.
- Invalid text syntax needs fixing before export.  
  The inline text editor shows the error.
- Automatic splitting cannot divide one node item or one bone's compressed animation stream.  
  An individual item or stream that exceeds the size limit needs to be reduced.
