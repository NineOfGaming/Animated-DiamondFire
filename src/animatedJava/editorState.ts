import { localize } from '../lang';
import type { ExportApi } from './exportTypes';

interface PreviewControls {
  target: THREE.Vector3;
  update(): void;
}

/** Capture before AJ's renderer changes the pose, texture IDs or scene/view angle. */
export function captureEditor(api: ExportApi, project: ModelProject): () => void {
  const selectedVariant = api.Variant.selected;
  const restoreSlots = api.textureSlots.savePreviews();
  const selectedAnimation = Animator.selected;
  const animationClass: unknown = Reflect.get(Blockbench, 'Animation');
  const animationItemClass = typeof AnimationItem === 'function' ? AnimationItem : undefined;
  const selectedClip: unknown =
    typeof animationClass === 'function' ? Reflect.get(animationClass, 'selected') : undefined;
  const selectedItem = animationItemClass?.selected;
  const animationStates = (project.animations ?? []).map((animation) => ({
    animation,
    selected: animation.selected,
    playing: Reflect.get(animation, 'playing'),
  }));
  const outlinerNodes: Array<Group | OutlinerElement> = [
    ...(typeof Group === 'undefined' ? [] : Group.all),
    ...(typeof Outliner === 'undefined' ? [] : Outliner.elements),
  ];
  const selectedNodes = outlinerNodes.filter((node) => node.selected);
  const selectedKeyframes = Array.isArray(Timeline.selected) ? [...Timeline.selected] : undefined;
  const time = Timeline.time;
  const playing = Timeline.playing;
  const sceneQuaternion = Canvas.scene.quaternion.clone();
  const textureIds = Texture.all.map((texture) => ({ texture, id: texture.id }));
  const wasLocked = project.locked;
  const views = Preview.all
    .filter((preview) => !preview.offscreen)
    .map((preview) => {
      const controls = preview.controls as PreviewControls;
      return {
        preview,
        controls,
        target: controls.target.clone(),
        position: preview.camera.position.clone(),
        quaternion: preview.camera.quaternion.clone(),
      };
    });
  let restored = false;
  const restore = () => {
    if (restored) return;
    restored = true;
    const errors: unknown[] = [];
    const attempt = (restorePart: () => void) => {
      try {
        restorePart();
      } catch (error) {
        errors.push(error);
      }
    };
    attempt(() => {
      selectedVariant ? selectedVariant.select() : api.Variant.selected?.unselect();
    });
    attempt(restoreSlots);
    attempt(() => {
      selectedAnimation?.select();
      for (const state of animationStates) {
        state.animation.selected = state.selected;
        Reflect.set(state.animation, 'playing', state.playing);
      }
      if (typeof animationClass === 'function')
        Reflect.set(animationClass, 'selected', selectedClip ?? null);
      if (animationItemClass) animationItemClass.selected = selectedItem ?? null;
      Timeline.setTime(time);
      if (selectedAnimation) Animator.preview();
      else {
        const clear: unknown = Reflect.get(Timeline, 'clear');
        if (typeof clear === 'function') clear.call(Timeline);
        Animator.showDefaultPose();
      }
      if (playing) Timeline.start();
    });
    attempt(() => {
      for (const node of outlinerNodes) if (node.selected) node.unselect(false);
      for (const node of selectedNodes) node.markAsSelected(false);
      if (selectedKeyframes)
        Timeline.selected.splice(0, Timeline.selected.length, ...selectedKeyframes);
      if (typeof updateSelection === 'function') updateSelection();
    });
    attempt(() => {
      for (const { texture, id } of textureIds) texture.id = id;
    });
    attempt(() => {
      Canvas.scene.quaternion.copy(sceneQuaternion);
      Canvas.scene.updateMatrixWorld(true);
    });
    for (const view of views)
      attempt(() => {
        view.controls.update(); // Drain any pending camera rotation from a failed AJ render.
        view.controls.target.copy(view.target);
        view.preview.camera.position.copy(view.position);
        view.preview.camera.quaternion.copy(view.quaternion);
        view.controls.update();
      });
    project.locked = wasLocked;
    if (errors.length)
      throw new AggregateError(
        errors,
        localize(
          'error.animated_java.blueprint_export.failed_to_restore_part_of_the_editor_state_after_export',
        ),
      );
  };
  try {
    project.locked = true;
    Timeline.pause();
    api.Variant.getDefault().select();
  } catch (error) {
    try {
      restore();
    } catch (restoreError) {
      throw new AggregateError(
        [error, restoreError],
        localize('error.df.exporter.export_failed_and_part_of_the_editor_state_could_not'),
      );
    }
    throw error;
  }
  return restore;
}
