import type { ImageSourcePropType } from 'react-native';

/**
 * Comic board art painted by scripts/art/generate_tiles.py: blocks in assets/images/tiles/,
 * things on the board in assets/images/elements/, backgrounds in assets/images/backgrounds/.
 * Block images are 192×276: a 192×192 top face, then the cliff side and shadow below it.
 */
export const BLOCK_RATIO = 276 / 192;

export const TILES = {
  grass0: require('@/assets/images/tiles/grass_0.png'),
  grass1: require('@/assets/images/tiles/grass_1.png'),
  grass2: require('@/assets/images/tiles/grass_2.png'),
  wallRock: require('@/assets/images/tiles/wall_rock.png'),
  wallTree: require('@/assets/images/tiles/wall_tree.png'),
  ice: require('@/assets/images/tiles/ice.png'),
  crack: require('@/assets/images/tiles/crack.png'),
  padUp: require('@/assets/images/tiles/pad_up.png'),
  padDown: require('@/assets/images/tiles/pad_down.png'),
  padLeft: require('@/assets/images/tiles/pad_left.png'),
  padRight: require('@/assets/images/tiles/pad_right.png'),
  spikesUp: require('@/assets/images/tiles/spikes_up.png'),
  spikesDown: require('@/assets/images/tiles/spikes_down.png'),
  spring: require('@/assets/images/tiles/spring.png'),
  goalOn: require('@/assets/images/tiles/goal_on.png'),
  goalOff: require('@/assets/images/tiles/goal_off.png'),
  buttonUp: require('@/assets/images/tiles/button_up.png'),
  buttonDown: require('@/assets/images/tiles/button_down.png'),
  gateClosed: require('@/assets/images/tiles/gate_closed.png'),
  gateOpen: require('@/assets/images/tiles/gate_open.png'),
  door: require('@/assets/images/elements/door.png'),
  /** Caustics, the light net on the bottom of shallow water: a 3×3 sheet of one seamless 192 px pattern (see water.tsx). */
  waterCaustics: require('@/assets/images/tiles/water_caustics.png'),
} satisfies Record<string, ImageSourcePropType>;

/** Obstacle art by kind (see wallKind in src/game/blocked.ts). */
export const WALL_TILES = { rock: TILES.wallRock, tree: TILES.wallTree } satisfies Record<
  string,
  ImageSourcePropType
>;

export const SPRITES = {
  star: require('@/assets/images/elements/star.png'),
  key: require('@/assets/images/elements/key.png'),
  crate: require('@/assets/images/elements/crate.png'),
  bee: require('@/assets/images/elements/bee.png'),
  lily: require('@/assets/images/elements/lily.png'),
  lilyPad: require('@/assets/images/elements/lily_pad.png'),
  waterRock: require('@/assets/images/elements/water_rock.png'),
} satisfies Record<string, ImageSourcePropType>;

export const SCENERY = {
  background: require('@/assets/images/backgrounds/scene_bg.jpg'),
} satisfies Record<string, ImageSourcePropType>;

export const PAD_TILES: Record<string, ImageSourcePropType> = {
  '^': TILES.padUp,
  v: TILES.padDown,
  '<': TILES.padLeft,
  '>': TILES.padRight,
};
