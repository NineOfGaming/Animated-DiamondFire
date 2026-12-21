# Playback examples

Each template demonstrates one task on an existing rig instance.  
Initialize and spawn your instance in your plot's setup code using the [Core calls](../README.md#use-the-model-in-game).

Get the examples from **Animated Java → DiamondFire → Examples**.  
Place the examples you want alongside Core and your exported model templates.

## Play once

```text
example.rig.once(<instance_id>, <model_id>, <animation_name>)
```

- `<instance_id>`: the existing instance's String ID.
- `<model_id>`: the project name used in the model export.
- `<animation_name>`: the exported animation's name as a String.

A Range repeat runs from `0` through `rig.<model_id>.anim.<animation_name>.length`, including both ends.  
Each frame calls `rig.animate` with one tick of interpolation, then waits one tick.  
The final pose stays visible after the function returns.

## Loop

Set a Game variable to Number `1` and pass it as the last argument to **Start Process**.  
Choose **With no targets** to keep the loop running independently of the player who started it.

```text
example.rig.loop(<instance_id>, <model_id>, <animation_name>, <control_variable>)
```

The calling line continues while the process plays one frame per tick.  
Set the same Game variable to Number `0` to stop the loop on the next tick.  
Use a separate control variable for each independently controlled instance.

## Play a sequence

Create a List of animation-name Strings in the order you want to play them:

```text
example.rig.sequence(<instance_id>, <model_id>, <animation_list>)
```

A For Each repeat visits the animation names.  
Inside it, a Range repeat plays every frame of the current animation before moving to the next.  
The sequence runs once and holds its final pose.
