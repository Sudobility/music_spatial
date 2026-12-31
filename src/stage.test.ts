import { Color, LineBasicMaterial, LineSegments } from 'three';
import { describe, expect, it } from 'vitest';
import {
  buildInstruments,
  cameraFor,
  instrumentSegmentCount,
  STAGE_PALETTE,
} from '@sudobility/music_spatial_core';
import {
  effectiveUnpluggedArrangement,
  trackSpatialModel,
} from '@sudobility/music_types';
import type { Score } from '@sudobility/music_types';
import { twoTrackScore } from '@sudobility/music_types/test';
import {
  createStage,
  setStageBackground,
  setStageCamera,
  setStageInstruments,
  setStageLit,
  stageRing,
} from './stage';

/** The four-track band the draw-call audit was measured on: piano, bass,
 *  string ensemble, drum kit. */
function bandScore(): Score {
  const base = twoTrackScore();
  const [template] = base.tracks;
  const band = [
    { id: 'piano', name: 'Piano', clef: 'treble', midiProgram: 0 },
    { id: 'bass', name: 'Bass', clef: 'bass', midiProgram: 33 },
    { id: 'strings', name: 'Strings', clef: 'treble', midiProgram: 48 },
    { id: 'kit', name: 'Drums', clef: 'percussion', midiProgram: 0 },
  ] as const;
  return { ...base, tracks: band.map(t => ({ ...template, ...t })) };
}

function bandInstruments(sounding: ReadonlySet<string> = new Set()) {
  const score = bandScore();
  return {
    score,
    instruments: buildInstruments(
      score.tracks,
      effectiveUnpluggedArrangement(score).tracks,
      sounding
    ),
  };
}

const hex = (material: LineBasicMaterial) => material.color.getHexString();
/** A CSS colour as three.js reads it. */
const css = (color: string) => new Color(color).getHexString();

describe('the stage scene', () => {
  it('draws a four-track band as four LineSegments and four materials — one per track, not one per stroke', () => {
    const { score, instruments } = bandInstruments();
    const stage = createStage();
    setStageInstruments(stage, instruments, new Set());

    const lines = stage.instruments.children as LineSegments[];
    expect(lines).toHaveLength(4);
    expect(lines.every(line => line instanceof LineSegments)).toBe(true);
    expect(new Set(lines.map(line => line.material)).size).toBe(4);
    expect(lines.map(line => line.geometry)).toEqual(
      instruments.map(instrument => instrument.geometry)
    );
    // The whole scene: the grid, the ring and the instruments' group.
    expect(stage.scene.children).toHaveLength(3);

    // What merging bought: this many objects + materials before, at one
    // per stroke. (The audit measured ~645 for this band; the exact figure
    // tracks the authored models.)
    const strokes = score.tracks.reduce(
      (n, track) => n + trackSpatialModel(track).model.strokes.length,
      0
    );
    const segments = score.tracks.reduce(
      (n, track) => n + instrumentSegmentCount(trackSpatialModel(track).model),
      0
    );
    expect(strokes).toBeGreaterThan(100);
    expect(segments).toBeGreaterThanOrEqual(strokes);
  });

  it('stands each instrument where core put it', () => {
    const { instruments } = bandInstruments();
    const stage = createStage();
    setStageInstruments(stage, instruments, new Set());
    stage.instruments.children.forEach((line, i) => {
      const instrument = instruments[i];
      expect(line.position.toArray()).toEqual([...instrument.position]);
      expect(line.rotation.toArray().slice(0, 3)).toEqual([
        ...instrument.rotation,
      ]);
      expect(line.scale.toArray()).toEqual(Array(3).fill(instrument.scale));
    });
  });

  it('colours a sounding track lit and the rest at base', () => {
    const { instruments } = bandInstruments();
    const stage = createStage();
    setStageInstruments(stage, instruments, new Set(['bass']));
    const bass = instruments.find(i => i.trackId === 'bass')!;
    const piano = instruments.find(i => i.trackId === 'piano')!;
    expect(hex(stage.materials.get('bass')!.material)).toBe(css(bass.litColor));
    expect(hex(stage.materials.get('piano')!.material)).toBe(css(piano.color));
    expect(bass.litColor).not.toBe(bass.color);
  });

  it('recolours on a note without rebuilding anything', () => {
    const { instruments } = bandInstruments();
    const stage = createStage();
    setStageInstruments(stage, instruments, new Set());
    const before = [...stage.instruments.children];
    const material = stage.materials.get('piano')!.material;
    const piano = instruments.find(i => i.trackId === 'piano')!;

    setStageLit(stage, new Set(['piano']));
    expect(hex(material)).toBe(css(piano.litColor));
    setStageLit(stage, new Set());
    expect(hex(material)).toBe(css(piano.color));

    expect(stage.instruments.children).toEqual(before);
    expect(stage.materials.get('piano')!.material).toBe(material);
  });

  it('replaces the instruments when the roster changes', () => {
    const { instruments } = bandInstruments();
    const stage = createStage();
    setStageInstruments(stage, instruments, new Set());
    setStageInstruments(stage, instruments.slice(0, 2), new Set());
    expect(stage.instruments.children).toHaveLength(2);
    expect([...stage.materials.keys()]).toEqual(['piano', 'bass']);
  });

  it('has the shared palette, fog in the background colour, and a 48-segment ring', () => {
    const stage = createStage();
    const shown = () => [
      (stage.scene.background as Color).getHexString(),
      stage.scene.fog!.color.getHexString(),
    ];
    expect(shown()).toEqual(Array(2).fill(css(STAGE_PALETTE.background)));
    setStageBackground(stage, '#204060');
    expect(shown()).toEqual(['204060', '204060']);
    // 48 segments, two points each, three numbers a point.
    expect(stageRing()).toHaveLength(48 * 2 * 3);
  });

  it('stands the camera at the listener', () => {
    const stage = createStage();
    const camera = cameraFor({ x: 1, z: 0.5, facingDeg: 15 });
    setStageCamera(stage, camera);
    expect(stage.camera.position.toArray()).toEqual([...camera.position]);
    expect(stage.camera.rotation.toArray().slice(0, 3)).toEqual([
      ...camera.rotation,
    ]);
    expect(stage.camera.fov).toBe(70);
  });
});
