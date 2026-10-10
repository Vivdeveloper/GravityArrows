import { type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { Halftone, INK } from '@/components/comic-button';
import { Fonts } from '@/constants/theme';

/** A comic-book panel: flat colour, halftone dots, thick ink border and a hard drop shadow. */
export function ComicPanel({
  color,
  tilt = 0,
  radius = 18,
  style,
  children,
}: {
  color: string;
  tilt?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <View style={[{ transform: [{ rotate: `${tilt}deg` }] }, style]}>
      <View style={[styles.shadow, { borderRadius: radius }]} />
      <View style={[styles.panel, { backgroundColor: color, borderRadius: radius }]}>
        <Halftone radius={radius} opacity={0.28} />
        {children}
      </View>
    </View>
  );
}

/** Spiky "POW!" burst drawn behind a featured object. */
export function Starburst({ size, color = '#FFFFFF', points = 12 }: { size: number; color?: string; points?: number }) {
  const c = 50;
  const coords = Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 === 0 ? 48 : 34;
    const a = (Math.PI * i) / points - Math.PI / 2;
    return `${c + r * Math.cos(a)},${c + r * Math.sin(a)}`;
  }).join(' ');
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Polygon points={coords} fill={color} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
    </Svg>
  );
}

/** Speech bubble with a little tail pointing up at the speaker. */
export function SpeechBubble({ children }: { children: string }) {
  return (
    <View style={styles.bubbleWrap}>
      <View style={styles.tailOuter} />
      <View style={styles.tailInner} />
      <View style={styles.bubble}>
        <Text style={styles.bubbleText}>{children}</Text>
      </View>
    </View>
  );
}

/** Tilted sound-effect tag, e.g. "ZAP!". */
export function SoundTag({ text, color = '#FFD21F', tilt = -8 }: { text: string; color?: string; tilt?: number }) {
  return (
    <View style={[styles.tag, { backgroundColor: color, transform: [{ rotate: `${tilt}deg` }] }]}>
      <Text style={styles.tagText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: -6,
    bottom: -6,
    backgroundColor: INK,
  },
  panel: {
    flexGrow: 1,
    borderWidth: 4,
    borderColor: INK,
    overflow: 'hidden',
    padding: 10,
  },
  bubbleWrap: { marginTop: 10 },
  tailOuter: {
    position: 'absolute',
    top: -12,
    left: 22,
    width: 0,
    height: 0,
    borderLeftWidth: 9,
    borderRightWidth: 9,
    borderBottomWidth: 14,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: INK,
  },
  tailInner: {
    position: 'absolute',
    top: -6,
    left: 26,
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderBottomWidth: 9,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#FFFFFF',
    zIndex: 2,
  },
  bubble: {
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: INK,
    borderRadius: 14,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  bubbleText: { fontFamily: Fonts.bold, fontSize: 14, lineHeight: 18, color: INK },
  tag: {
    borderWidth: 3,
    borderColor: INK,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  tagText: { fontFamily: Fonts.heavy, fontSize: 14, color: INK, letterSpacing: 0.5 },
});
