/**
 * The 2D instrument icon for the map overlay's markers, drawn with
 * `react-native-svg` from `music_types`' `trackInstrumentIcon` art — the
 * same shapes the web package's `InstrumentGlyph` and the app's own
 * `InstrumentIcon` draw, so a cello on the map is the cello everywhere else.
 * The exception is a vocal track: the stage draws it as a singer
 * (`performerForTrack`), so the map marks it with that singer's silhouette.
 *
 * The colour is passed, never inherited: `currentColor` is an SVG idea
 * react-native-svg does not resolve.
 */
import Svg, { Circle, Path } from 'react-native-svg';
import {
  ICON_STROKE_WIDTH,
  ICON_VIEWBOX,
  trackInstrumentIcon,
} from '@sudobility/music_types';
import { performerForTrack } from '@sudobility/music_spatial_core';
import type { InstrumentGlyphProps } from './InstrumentGlyph.types';

/** A light grey that reads on the dark stage, as the map's default. */
const DEFAULT_COLOR = '#e6e9ee';

export function InstrumentGlyph({
  track,
  color = DEFAULT_COLOR,
  size = 20,
}: InstrumentGlyphProps) {
  // A vocal track stands on the stage as a singer, and is marked as one.
  const art = performerForTrack(track)?.icon ?? trackInstrumentIcon(track);
  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${ICON_VIEWBOX} ${ICON_VIEWBOX}`}
      fill="none"
      stroke={color}
      strokeWidth={ICON_STROKE_WIDTH}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {art.shapes.map((shape, i) =>
        shape.kind === 'path' ? (
          <Path key={i} d={shape.d} />
        ) : (
          <Circle key={i} cx={shape.cx} cy={shape.cy} r={shape.r} />
        )
      )}
    </Svg>
  );
}
