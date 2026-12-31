/** `InstrumentGlyph`'s props: one interface for web and React Native. */
import type { Track } from '@sudobility/music_types';

export interface InstrumentGlyphProps {
  readonly track: Pick<Track, 'clef' | 'midiProgram'>;
  /**
   * The stroke colour. Web defaults to `currentColor`, the host's text
   * colour. React Native cannot inherit one (react-native-svg does not
   * resolve `currentColor`) and defaults to a light grey.
   */
  readonly color?: string;
  readonly size?: number;
  /** A class for the `<svg>`. Web only: react-native-svg takes no class. */
  readonly className?: string;
}
