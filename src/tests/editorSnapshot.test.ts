import { afterEach, describe, expect, it, vi } from 'vitest';
import { captureEditor } from '../animatedJava/editorState';
import type { ExportApi } from '../animatedJava/exportTypes';

class Vector {
  constructor(public values: number[]) {}
  clone() {
    return new Vector([...this.values]);
  }
  copy(other: Vector) {
    this.values = [...other.values];
    return this;
  }
}
afterEach(() => vi.unstubAllGlobals());

describe('editor export snapshot', () => {
  it('retains the original preparation error when editor recovery also fails', () => {
    const preparationError = new Error('cannot select default variant');
    const recoveryError = new Error('cannot restore texture previews');
    const api = {
      Variant: {
        selected: undefined,
        getDefault: () => ({
          select() {
            throw preparationError;
          },
        }),
      },
      textureSlots: {
        savePreviews: () => () => {
          throw recoveryError;
        },
      },
    } as unknown as ExportApi;
    const project = { locked: false, animations: [] } as unknown as ModelProject;
    vi.stubGlobal('Blockbench', {});
    vi.stubGlobal('Animator', { selected: undefined, showDefaultPose: vi.fn() });
    vi.stubGlobal('Timeline', {
      time: 0,
      playing: false,
      selected: [],
      pause: vi.fn(),
      setTime: vi.fn(),
    });
    vi.stubGlobal('Texture', { all: [] });
    vi.stubGlobal('Preview', { all: [] });
    vi.stubGlobal('Canvas', {
      scene: { quaternion: new Vector([0, 0, 0, 1]), updateMatrixWorld: vi.fn() },
    });
    let failure: unknown;
    try {
      captureEditor(api, project);
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeInstanceOf(AggregateError);
    const [original, recovery] = (failure as AggregateError).errors;
    expect(original).toBe(preparationError);
    expect(recovery).toBeInstanceOf(AggregateError);
    expect((recovery as AggregateError).errors).toContain(recoveryError);
    expect(project.locked).toBe(false);
  });

  it.each([false, true])(
    'restores clip/item selection, playback flags, keyframes and outliner selection (original clip selected: %s)',
    (hadSelection) => {
      const quaternion = new Vector([0, 0, 0, 1]);
      const keyframe = { uuid: 'selected-keyframe' };
      const timeline = {
        time: 4,
        playing: false,
        selected: [keyframe],
        pause: vi.fn(),
        setTime: vi.fn((time: number) => {
          timeline.time = time;
        }),
        clear: vi.fn(),
        start: vi.fn(),
      };
      const original = {
        selected: hadSelection,
        playing: 'locked',
        select: vi.fn(() => {
          timeline.time = 0;
        }),
      };
      const sampled = { selected: false, playing: false, select: vi.fn() };
      class Clip {
        static selected: typeof original | typeof sampled | null = hadSelection ? original : null;
      }
      class Item {
        static selected: typeof original | typeof sampled | null = hadSelection ? original : null;
      }
      const selectedNode = {
        selected: true,
        unselect() {
          this.selected = false;
        },
        markAsSelected() {
          this.selected = true;
        },
      };
      const sampledNode = {
        selected: false,
        unselect() {
          this.selected = false;
        },
        markAsSelected() {
          this.selected = true;
        },
      };
      const project = { locked: false, animations: [original, sampled] } as unknown as ModelProject;
      const selectedVariant = { select: vi.fn() };
      const api = {
        Variant: { selected: selectedVariant, getDefault: () => selectedVariant },
        textureSlots: { savePreviews: () => vi.fn() },
      } as unknown as ExportApi;
      vi.stubGlobal('Blockbench', { Animation: Clip });
      vi.stubGlobal('AnimationItem', Item);
      vi.stubGlobal('Animator', {
        get selected() {
          return Clip.selected ?? undefined;
        },
        preview: vi.fn(),
        showDefaultPose: vi.fn(),
      });
      vi.stubGlobal('Canvas', { scene: { quaternion, updateMatrixWorld() {} } });
      vi.stubGlobal('Preview', { all: [] });
      vi.stubGlobal('Texture', { all: [] });
      vi.stubGlobal('Timeline', timeline);
      vi.stubGlobal('Group', { all: [] });
      vi.stubGlobal('Outliner', { elements: [selectedNode, sampledNode] });
      const restore = captureEditor(api, project);
      Clip.selected = sampled;
      Item.selected = sampled;
      original.selected = false;
      original.playing = 'false';
      sampled.selected = true;
      sampled.playing = true;
      timeline.selected = [];
      selectedNode.selected = false;
      sampledNode.selected = true;
      restore();
      expect(Clip.selected).toBe(hadSelection ? original : null);
      expect(Item.selected).toBe(hadSelection ? original : null);
      expect(original.selected).toBe(hadSelection);
      expect(original.playing).toBe('locked');
      expect(sampled.selected).toBe(false);
      expect(sampled.playing).toBe(false);
      expect(timeline.time).toBe(4);
      expect(timeline.selected).toEqual([keyframe]);
      expect(selectedNode.selected).toBe(true);
      expect(sampledNode.selected).toBe(false);
      expect(project.locked).toBe(false);
    },
  );

  it.each([false, true])(
    'restores variant, texture previews/IDs, timeline, scene, camera and project lock (preview failure: %s)',
    (failPreview) => {
      const selected = { uuid: 'selected', isDefault: false, select: vi.fn(), unselect: vi.fn() };
      const api = {
        Variant: { selected, getDefault: () => ({ select: vi.fn() }) },
        textureSlots: {
          savePreviews: () => () => {
            if (failPreview) throw new Error('preview restore failed');
          },
        },
      } as unknown as ExportApi;
      const scene = { quaternion: new Vector([0, 0, 0, 1]), updateMatrixWorld: vi.fn() };
      const camera = { position: new Vector([1, 2, 3]), quaternion: new Vector([0, 0, 0, 1]) };
      const controls = { target: new Vector([4, 5, 6]), update: vi.fn() };
      const texture = { id: 'original-id' };
      const project = { locked: false } as ModelProject;
      const timeline = { time: 4, playing: true, pause: vi.fn(), setTime: vi.fn(), start: vi.fn() };
      vi.stubGlobal('Canvas', { scene });
      vi.stubGlobal('Blockbench', {});
      vi.stubGlobal('Preview', { all: [{ camera, controls }] });
      vi.stubGlobal('Texture', { all: [texture] });
      vi.stubGlobal('Timeline', timeline);
      vi.stubGlobal('Animator', { selected: undefined, showDefaultPose: vi.fn() });
      const restore = captureEditor(api, project);
      expect(project.locked).toBe(true);
      texture.id = 'render-id';
      scene.quaternion.values = [1, 0, 0, 0];
      camera.position.values = [20, 30, 40];
      controls.target.values = [0, 0, 0];
      if (failPreview) expect(restore).toThrow('restore');
      else restore();
      restore();
      expect(selected.select).toHaveBeenCalledOnce();
      expect(texture.id).toBe('original-id');
      expect(project.locked).toBe(false);
      expect(scene.quaternion.values).toEqual([0, 0, 0, 1]);
      expect(camera.position.values).toEqual([1, 2, 3]);
      expect(controls.target.values).toEqual([4, 5, 6]);
      expect(timeline.setTime).toHaveBeenCalledWith(4);
      expect(timeline.start).toHaveBeenCalledOnce();
    },
  );
});
