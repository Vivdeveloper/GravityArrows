import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { starStamp } from '@/components/animations';
import { StarIcon } from '@/components/icons';

type Props = {
  stars: number;
  size?: number;
  /** Drop the earned stars in one by one (callers pass false when Reduce motion is on). */
  animate?: boolean;
  /** Lift the middle star like a crown (Level Complete style). */
  arc?: boolean;
};

export function StarRow({ stars, size = 16, animate, arc }: Props) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${stars} of 3 stars`}>
      {[0, 1, 2].map((i) => {
        const earned = i < stars;
        const s = arc && i === 1 ? size * 1.25 : size;
        const icon = (
          <StarIcon size={s} color={earned ? '#FFC93C' : 'rgba(255,255,255,0.5)'} stroke={earned ? '#E09A12' : 'rgba(23,59,108,0.35)'} />
        );
        return (
          <View key={i} style={arc && i !== 1 ? { marginTop: size * 0.35 } : undefined}>
            {animate && earned ? (
              <Animated.View entering={starStamp(250 + i * 300)}>{icon}</Animated.View>
            ) : (
              icon
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 2 },
});
