/**
 * The stage as a three.js scene, the same on web and React Native: what
 * `SpatialCanvas` hands `@sudobility/ui/threed`'s `Scene3D` to draw.
 *
 * The stage itself is drawn here rather than in core, being purely visual:
 * a dark background, a floor grid for depth cues, the default half-circle
 * ring so the layout reads even when nothing is playing, and fog so the far
 * side of the stage recedes. Geometry and transforms come from core's
 * `buildInstruments`; the camera from `cameraFor`. No projection or camera
 * maths here.
 *
 * ## Draw calls
 *
 * One `LineSegments` and one `LineBasicMaterial` per TRACK. It was one per
 * stroke: measured on a four-track band, ~645 objects and materials for
 * 6,850 vertices, most of them a single two-vertex segment. Every stroke of
 * an instrument is the same colour, so core merges a model into one geometry
 * and this draws it in one call — four for the band, plus the grid and the
 * ring.
 *
 * "Lights up" is the colour change alone: `LineBasicMaterial` is unlit, so
 * the stage has no lights. A GPU line is one pixel wide, so a sounding
 * instrument is told apart by its lit colour, not by a thicker stroke.
 *
 * Imports `three`, never `three/webgpu`: the classes here are the core ones
 * both renderers draw. (A React Native app resolves the two to one build;
 * see CLAUDE.md.)
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Fog,
  GridHelper,
  Group,
  LineBasicMaterial,
  LineSegments,
  PerspectiveCamera,
  Scene,
} from 'three';
import {
  DEFAULT_FOV_DEG,
  FOG_FAR,
  FOG_NEAR,
  STAGE_PALETTE,
  UNPLUGGED_RADIUS,
} from '@sudobility/music_spatial_core';
import type {
  SpatialCamera,
  SpatialInstrument,
} from '@sudobility/music_spatial_core';

/** The listener's eye: clip planes, as core's projector (`project.ts`). */
export const NEAR_PLANE = 0.05;
export const FAR_PLANE = 100;
/** The floor: a 40 m grid, a line a metre. */
export const GRID_SIZE = 40;
export const GRID_DIVISIONS = 40;
export const RING_SEGMENTS = 48;
export const RING_Y = 0.005;

type Lit = { readonly color: string; readonly litColor: string };

export interface Stage {
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  /** One `LineSegments` per track, in track order. */
  readonly instruments: Group;
  /** Per track: its material and the two colours to swap between on lit. */
  readonly materials: Map<string, { material: LineBasicMaterial } & Lit>;
}

/** The half-circle the instruments start on, as segment pairs on the floor. */
export function stageRing(): Float32Array {
  const points: number[] = [];
  for (let i = 0; i < RING_SEGMENTS; i++) {
    const a0 = (Math.PI * i) / RING_SEGMENTS;
    const a1 = (Math.PI * (i + 1)) / RING_SEGMENTS;
    // Arrangement +x is mirrored into three.js -x (see core's scene.ts);
    // the ring is symmetric, so either sign draws the same half-circle.
    points.push(
      Math.cos(a0) * UNPLUGGED_RADIUS,
      RING_Y,
      Math.sin(a0) * UNPLUGGED_RADIUS,
      Math.cos(a1) * UNPLUGGED_RADIUS,
      RING_Y,
      Math.sin(a1) * UNPLUGGED_RADIUS
    );
  }
  return new Float32Array(points);
}

export function createStage(
  background: string = STAGE_PALETTE.background
): Stage {
  const scene = new Scene();
  const color = new Color(background);
  scene.background = color;
  scene.fog = new Fog(color, FOG_NEAR, FOG_FAR);

  scene.add(
    new GridHelper(
      GRID_SIZE,
      GRID_DIVISIONS,
      STAGE_PALETTE.gridMajor,
      STAGE_PALETTE.gridMinor
    )
  );

  const ring = new BufferGeometry();
  ring.setAttribute('position', new BufferAttribute(stageRing(), 3));
  scene.add(
    new LineSegments(ring, new LineBasicMaterial({ color: STAGE_PALETTE.ring }))
  );

  const instruments = new Group();
  scene.add(instruments);
  // The aspect is the surface's to keep (`Scene3D` fits a perspective camera).
  const camera = new PerspectiveCamera(
    DEFAULT_FOV_DEG,
    1,
    NEAR_PLANE,
    FAR_PLANE
  );
  return { scene, camera, instruments, materials: new Map() };
}

/**
 * Replaces the instruments: on a change of the tracks or the arrangement
 * only. The geometries are core's, cached per model, so the GPU's copies are
 * released here and uploaded again on the next draw, not rebuilt.
 */
export function setStageInstruments(
  stage: Stage,
  instruments: readonly SpatialInstrument[],
  sounding: ReadonlySet<string>
): void {
  for (const child of stage.instruments.children) {
    const line = child as LineSegments;
    line.geometry.dispose();
    (line.material as LineBasicMaterial).dispose();
  }
  stage.instruments.clear();
  stage.materials.clear();
  for (const instrument of instruments) {
    const lit = sounding.has(instrument.trackId);
    const material = new LineBasicMaterial({
      color: lit ? instrument.litColor : instrument.color,
    });
    const line = new LineSegments(instrument.geometry, material);
    line.position.set(...instrument.position);
    line.rotation.set(...instrument.rotation);
    line.scale.setScalar(instrument.scale);
    stage.instruments.add(line);
    stage.materials.set(instrument.trackId, {
      material,
      color: instrument.color,
      litColor: instrument.litColor,
    });
  }
}

/** A note starting or stopping recolours the materials; nothing is rebuilt. */
export function setStageLit(stage: Stage, sounding: ReadonlySet<string>): void {
  for (const [trackId, entry] of stage.materials) {
    entry.material.color.set(
      sounding.has(trackId) ? entry.litColor : entry.color
    );
  }
}

export function setStageBackground(stage: Stage, background: string): void {
  const color = new Color(background);
  stage.scene.background = color;
  (stage.scene.fog as Fog).color = color;
}

/** Stands the camera where core's `cameraFor` puts the listener. */
export function setStageCamera(stage: Stage, camera: SpatialCamera): void {
  stage.camera.position.set(...camera.position);
  stage.camera.rotation.set(...camera.rotation);
}

export function disposeStage(stage: Stage): void {
  setStageInstruments(stage, [], new Set());
}
