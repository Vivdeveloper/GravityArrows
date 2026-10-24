import type { ImageSourcePropType } from 'react-native';

export type Skin = {
  id: string;
  name: string;
  /** Coins needed to unlock (0 = free). Coins are only earned by playing — there are no purchases. */
  price: number;
  /**
   * Video-only skins: unlocked by watching this many opt-in videos instead of coins (price is 0).
   * Hidden while ads are off, unless already owned.
   */
  videos?: number;
  /** Comic-style portrait shown inside an inked panel. Variants are made by scripts/art/make_skins.py. */
  image: ImageSourcePropType;
  /** Card colour behind the portrait on the Skins screen. */
  background: string;
};

const YELLOW = '#FFF1B8';
const PINK = '#FFE0EF';
const BLUE = '#DDEEFF';
const GREEN = '#E2F8D8';
const CREAM = '#FFF4E6';
const GOLD = '#FFF6D6';

export const SKINS: Skin[] = [
  // Free friends: two boys and two girls.
  { id: 'leo', name: 'Leo', price: 0, image: require('@/assets/images/avatars/leo.jpg'), background: YELLOW },
  { id: 'mia', name: 'Mia', price: 0, image: require('@/assets/images/avatars/mia.jpg'), background: PINK },
  { id: 'kofi', name: 'Kofi', price: 0, image: require('@/assets/images/avatars/kofi.jpg'), background: YELLOW },
  { id: 'zara', name: 'Zara', price: 0, image: require('@/assets/images/avatars/zara.jpg'), background: PINK },

  { id: 'max', name: 'Max', price: 100, image: require('@/assets/images/avatars/max.jpg'), background: BLUE },
  { id: 'leo_blue', name: 'Blue Leo', price: 100, image: require('@/assets/images/avatars/leo_blue.jpg'), background: YELLOW },
  { id: 'mia_mint', name: 'Mint Mia', price: 100, image: require('@/assets/images/avatars/mia_mint.jpg'), background: PINK },
  { id: 'sam', name: 'Sam', price: 120, image: require('@/assets/images/avatars/sam.jpg'), background: BLUE },
  { id: 'lily', name: 'Lily', price: 120, image: require('@/assets/images/avatars/lily.jpg'), background: PINK },
  { id: 'jay', name: 'Jay', price: 120, image: require('@/assets/images/avatars/jay.jpg'), background: YELLOW },
  { id: 'dino', name: 'Dino', price: 150, image: require('@/assets/images/avatars/dino.jpg'), background: GREEN },
  { id: 'ruby', name: 'Ruby', price: 150, image: require('@/assets/images/avatars/ruby.jpg'), background: PINK },
  { id: 'eli', name: 'Eli', price: 150, image: require('@/assets/images/avatars/eli.jpg'), background: BLUE },
  { id: 'leo_green', name: 'Green Leo', price: 180, image: require('@/assets/images/avatars/leo_green.jpg'), background: YELLOW },
  { id: 'mia_sun', name: 'Sunny Mia', price: 180, image: require('@/assets/images/avatars/mia_sun.jpg'), background: PINK },
  { id: 'kitty', name: 'Kitty', price: 200, image: require('@/assets/images/avatars/kitty.jpg'), background: CREAM },
  { id: 'robo', name: 'Robo', price: 200, image: require('@/assets/images/avatars/robo.jpg'), background: GOLD },
  { id: 'rory', name: 'Rory', price: 220, image: require('@/assets/images/avatars/rory.jpg'), background: YELLOW },
  { id: 'amara', name: 'Amara', price: 220, image: require('@/assets/images/avatars/amara.jpg'), background: PINK },
  { id: 'theo', name: 'Theo', price: 250, image: require('@/assets/images/avatars/theo.jpg'), background: BLUE },
  { id: 'malik', name: 'Malik', price: 250, image: require('@/assets/images/avatars/malik.jpg'), background: BLUE },
  { id: 'dino_purple', name: 'Grape Dino', price: 300, image: require('@/assets/images/avatars/dino_purple.jpg'), background: GREEN },
  { id: 'kitty_pink', name: 'Pink Kitty', price: 300, image: require('@/assets/images/avatars/kitty_pink.jpg'), background: CREAM },
  { id: 'mia_sky', name: 'Sky Mia', price: 320, image: require('@/assets/images/avatars/mia_sky.jpg'), background: PINK },
  { id: 'leo_purple', name: 'Purple Leo', price: 320, image: require('@/assets/images/avatars/leo_purple.jpg'), background: YELLOW },
  { id: 'robo_red', name: 'Rocket Robo', price: 350, image: require('@/assets/images/avatars/robo_red.jpg'), background: GOLD },
  { id: 'dino_blue', name: 'Ocean Dino', price: 380, image: require('@/assets/images/avatars/dino_blue.jpg'), background: GREEN },
  { id: 'kitty_blue', name: 'Blue Kitty', price: 400, image: require('@/assets/images/avatars/kitty_blue.jpg'), background: CREAM },
  { id: 'robo_blue', name: 'Ice Robo', price: 420, image: require('@/assets/images/avatars/robo_blue.jpg'), background: GOLD },
  { id: 'leo_yellow', name: 'Sunny Leo', price: 450, image: require('@/assets/images/avatars/leo_yellow.jpg'), background: YELLOW },
  { id: 'dino_red', name: 'Lava Dino', price: 500, image: require('@/assets/images/avatars/dino_red.jpg'), background: GREEN },
  { id: 'kitty_mint', name: 'Mint Kitty', price: 500, image: require('@/assets/images/avatars/kitty_mint.jpg'), background: CREAM },
  { id: 'robo_green', name: 'Leaf Robo', price: 550, image: require('@/assets/images/avatars/robo_green.jpg'), background: GOLD },
  { id: 'dino_pink', name: 'Candy Dino', price: 600, image: require('@/assets/images/avatars/dino_pink.jpg'), background: GREEN },
  { id: 'max_gold', name: 'Golden Max', price: 700, image: require('@/assets/images/avatars/max_gold.jpg'), background: BLUE },
  { id: 'dino_orange', name: 'Tiger Dino', price: 800, image: require('@/assets/images/avatars/dino_orange.jpg'), background: GREEN },
  { id: 'robo_pink', name: 'Disco Robo', price: 900, image: require('@/assets/images/avatars/robo_pink.jpg'), background: GOLD },
  { id: 'robo_silver', name: 'Silver Robo', price: 1000, image: require('@/assets/images/avatars/robo_silver.jpg'), background: GOLD },

  // Video-only friends (see docs/ads.md).
  { id: 'kitty_star', name: 'Star Kitty', price: 0, videos: 3, image: require('@/assets/images/avatars/kitty_star.jpg'), background: CREAM },
  { id: 'dino_gold', name: 'Gold Dino', price: 0, videos: 4, image: require('@/assets/images/avatars/dino_gold.jpg'), background: GREEN },
  { id: 'robo_teal', name: 'Sea Robo', price: 0, videos: 5, image: require('@/assets/images/avatars/robo_teal.jpg'), background: BLUE },
];

export const FREE_SKIN_IDS = SKINS.filter((s) => s.price === 0 && !s.videos).map((s) => s.id);

export function getSkin(id: string): Skin {
  return SKINS.find((s) => s.id === id) ?? SKINS[0];
}
