# Animated DiamondFire

Animated DiamondFire is a Blockbench plugin that adds DiamondFire export support to Animated Java.  
Export your models and animations as code templates, then use the included functions to spawn models and play animations in your plot.

Join the [Discord server](https://discord.gg/vpWfwa28Sm).

## Requirements

- [Blockbench](https://blockbench.net) **5.2.3 or later**.
- [Animated Java](https://animated-java.dev) **1.12.0**.
- [CodeClient](https://modrinth.com/mod/codeclient), with its [API enabled](https://github.com/DFOnline/CodeClient/wiki/API).

---

Basic knowledge of Blockbench and Animated Java is recommended.

For general Blockbench usage, see the [Blockbench Wiki](https://www.blockbench.net/wiki/).  
For Animated Java usage, see the [Animated Java documentation](https://animated-java.dev/docs/welcome).

## Installation

1. Install **Animated Java 1.12.0** in Blockbench.  
   If this build is not available in Blockbench's plugin list yet, download `animated_java.js` from its [GitHub release](https://github.com/Animated-Java/animated-java/releases/tag/v1.12.0) and install it using **Load Plugin from File**.
2. Download `animated_diamondfire.js` from the [latest release](https://github.com/NineOfGaming/Animated-DiamondFire/releases/latest).
3. Open **File → Plugins** and choose **Load Plugin from File**.
4. Select the downloaded `animated_diamondfire.js` to install the plugin.

Keep Animated DiamondFire enabled when opening its blueprints.  
Without it, Animated Java can discard DiamondFire settings and saved MiniMessage sources during blueprint migration.  
If the plugin reports an integration failure, close affected blueprints without saving and resolve the failure before reopening them.

## Select the DiamondFire target

Open **Blueprint Settings → General** and select **DiamondFire**.

The project name is `<model_id>` in the helper calls below.

## Export to DiamondFire

1. Enable **CodeClient API** in CodeClient's configuration, then restart Minecraft.
2. Join your DiamondFire plot and enter dev mode.
3. In Animated Java, use the **Export** button.
4. Place the template items that arrive in your inventory.  
   Large models may arrive as several data parts and an initializer; place all of them.
5. Load the generated resource pack in Minecraft if your model uses one.

To install the rig helpers, open **Animated Java → DiamondFire**.  
**Only the templates in the Core category are required.**  
The other categories are only needed when you use their specific features, such as variants, locators or cameras, and each works with Core.  
Use **Get All Templates** if you want the complete library.

Optional examples for playing an animation once, looping it or playing a sequence are available under **Animated Java → DiamondFire → Examples**.  
See the [playback examples](docs/playback-examples.md) for the calls and loop controls.

**(Make sure you have enough room in your inventory)**

## Use the model in-game

### Initialize the model

Call this function in your plot's setup code before spawning the model:

```text
rig.init.rig(<model_id>)
```

`<model_id>` is the project name from Blockbench.  
This loads the exported model and its animations for use by the helpers.

### Spawn an instance

```text
rig.spawn(<entities_return_variable>, <instance_id>, <model_id>, <location>)
```

- `<entities_return_variable>`: a variable to receive a list of the spawned entities.
- `<instance_id>`: a unique string ID for this instance.
- `<model_id>`: the model ID you initialized.
- `<location>`: a location value.

You can spawn the same model more than once by giving each instance a different ID.  
Spawning automatically applies the animation `default` at frame `0`.

### Animate it

```text
rig.animate(<instance_id>, <model_id>, <animation_name>, <frame>, <interpolation_ticks>)
```

`<animation_name>` is the exported animation's name.  
`<frame>` is its frame index, starting at `0`.  
To play the animation, call this repeatedly while increasing the frame number.

`<interpolation_ticks>` is the interpolation time in ticks, default is `1`.  
Match it to your update interval, or use `0` to disable interpolation.

The length of an animation can be accessed with the variable `rig.<model_id>.anim.<animation_name>.length`.

### Remove the instance

```text
rig.remove(<instance_id>, <model_id>)
```

This also purges all variables of this instance so it is highly recommended to remove instances this way.

### Change variants

```text
rig.setVariant(<instance_id>, <model_id>, <variant_name>)
```

`<variant_name>` is the name of a variant from your Blueprint.  
Use `default` to restore the model's default appearance.

### Locators

Locator variables can be accessed via `rig.<model_id>.<instance_id>.locators.<locator_name>.location`.

### The stack count shown on each function icon is a quick usage hint

- `1`: Setup functions.  
  Use these once during a rig's lifecycle, usually while initializing or spawning it.
- `2`: Runtime helpers.  
  These are the functions you will call regularly while the rig is active.
- `3`: Internal helpers.  
  These are used internally and usually do not need to be called directly.

## Text displays

Select a text display and choose **MiniMessage** in its **Text Format** selector to edit directly in the panel.  
Choose **JSON / SNBT** to return to Animated Java's native text format.

## Crediting

**If you publish a plot using Animated DiamondFire, you must give credit.**

## License

[AGPL-3.0-or-later](LICENSE).  
See [third-party notices](THIRD_PARTY_NOTICES.md) for attribution and bundled-library licenses.
