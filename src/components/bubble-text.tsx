import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { Fonts, Palette } from '@/constants/theme';

type Props = {
  children: string | number;
  size?: number;
  color?: string;
  outline?: string;
  /** Outline thickness in px. */
  stroke?: number;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
};

const OFFSETS = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
];

/** Chunky cartoon text with a solid outline and drop shadow, like a game title. */
export function BubbleText({ children, size = 28, color = Palette.white, outline = Palette.outline, stroke, style, numberOfLines }: Props) {
  const w = stroke ?? Math.max(2, Math.round(size / 11));
  const base: TextStyle = { fontFamily: Fonts.heavy, fontSize: size, lineHeight: size * 1.2, textAlign: 'center' };
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={String(children)}>
      {/* drop shadow */}
      <Text
        importantForAccessibility="no"
        numberOfLines={numberOfLines}
        style={[base, style, styles.layer, { color: outline, opacity: 0.35, transform: [{ translateY: w * 1.6 }] }]}>
        {children}
      </Text>
      {OFFSETS.map(([dx, dy]) => (
        <Text
          key={`${dx},${dy}`}
          importantForAccessibility="no"
          numberOfLines={numberOfLines}
          style={[base, style, styles.layer, { color: outline, transform: [{ translateX: dx * w }, { translateY: dy * w }] }]}>
          {children}
        </Text>
      ))}
      <Text importantForAccessibility="no" numberOfLines={numberOfLines} style={[base, style, { color }]}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, top: 0 },
});
