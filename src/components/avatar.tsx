import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import type { Skin } from '@/game/skins';

const INK = '#141414';

type Props = {
  skin: Skin;
  /** Total footprint in px, including the offset shadow. */
  size: number;
  /** Slight comic-panel tilt in degrees. */
  tilt?: number;
};

/** The player's portrait framed like a comic-book panel: thick ink border and a hard drop shadow. */
export function Avatar({ skin, size, tilt = 0 }: Props) {
  const shadow = Math.max(2, Math.round(size * 0.06));
  const border = Math.max(2, Math.round(size * 0.045));
  const panel = size - shadow;
  const radius = panel * 0.22;

  return (
    <View
      // Always a transform (0deg when flat): switching between a transform and none crashes
      // React Native 0.86 ("Cannot read property 'forEach' of null" in processTransform).
      style={{ width: size, height: size, transform: [{ rotate: `${tilt}deg` }] }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <View style={[styles.shadow, { width: panel, height: panel, left: shadow, top: shadow, borderRadius: radius }]} />
      <View
        style={[
          styles.panel,
          { width: panel, height: panel, borderRadius: radius, borderWidth: border, backgroundColor: skin.background },
        ]}>
        <Image source={skin.image} style={styles.image} contentFit="cover" transition={0} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { position: 'absolute', backgroundColor: INK },
  panel: { position: 'absolute', left: 0, top: 0, borderColor: INK, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
});
