import type { ImageSourcePropType } from 'react-native';

/**
 * Comic block art painted by scripts/art/generate_tiles.py.
 * Block images are 192×276: a 192×192 top face, then the cliff side and shadow below it.
 */
export const BLOCK_RATIO = 276 / 192;

export const TILES = {
  floorA: require('@/assets/images/tiles/floor_a.png'),
  floorB: require('@/assets/images/tiles/floor_b.png'),
  grass0: require('@/assets/images/tiles/grass_0.png'),
  grass1: require('@/assets/images/tiles/grass_1.png'),
  grass2: require('@/assets/images/tiles/grass_2.png'),
  wall: require('@/assets/images/tiles/wall.png'),
  wallRock: require('@/assets/images/tiles/wall_rock.png'),
  wallBush: require('@/assets/images/tiles/wall_bush.png'),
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
  door: require('@/assets/images/tiles/door.png'),
  swirl1: require('@/assets/images/tiles/swirl_1.png'),
  swirl2: require('@/assets/images/tiles/swirl_2.png'),
  swirl3: require('@/assets/images/tiles/swirl_3.png'),
  swirl4: require('@/assets/images/tiles/swirl_4.png'),
} satisfies Record<string, ImageSourcePropType>;

export const SPRITES = {
  star: require('@/assets/images/tiles/star.png'),
  key: require('@/assets/images/tiles/key.png'),
  crate: require('@/assets/images/tiles/crate.png'),
  bee: require('@/assets/images/tiles/bee.png'),
  lily: require('@/assets/images/tiles/lily.png'),
} satisfies Record<string, ImageSourcePropType>;

export const SCENERY = {
  background: require('@/assets/images/tiles/scene_bg.jpg'),
} satisfies Record<string, ImageSourcePropType>;

export const PAD_TILES: Record<string, ImageSourcePropType> = {
  '^': TILES.padUp,
  v: TILES.padDown,
  '<': TILES.padLeft,
  '>': TILES.padRight,
};

export const SWIRL_TILES: Record<string, ImageSourcePropType> = {
  '1': TILES.swirl1,
  '2': TILES.swirl2,
  '3': TILES.swirl3,
  '4': TILES.swirl4,
};
