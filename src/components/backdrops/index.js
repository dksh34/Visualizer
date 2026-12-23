/**
 * Registry of the marketplace backdrop components.
 * Every component here is driven by the audio engine through
 * <ReactiveBackdrop /> — no pointer/touch input reaches them.
 */
import AcidSquares from './AcidSquares';
import Ballpit from './Ballpit';
import DotField from './DotField';
import DotGrid from './DotGrid';
import Ferrofluid from './Ferrofluid';
import Lightfall from './Lightfall';
import LiquidChrome from './LiquidChrome';
import MagicRings from './MagicRings';
import MicroSlats from './MicroSlats';
import NeonGlyphs from './NeonGlyphs';

export const BACKDROPS = {
  AcidSquares,
  Ballpit,
  DotField,
  DotGrid,
  Ferrofluid,
  Lightfall,
  LiquidChrome,
  MagicRings,
  MicroSlats,
  NeonGlyphs,
};

export default BACKDROPS;
