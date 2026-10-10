import { type ReactNode } from 'react';
import { View } from 'react-native';

import { INK } from './comic-button';

const OFFSETS = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
];

/** Draws an icon in white with a thick ink outline by stacking ink copies behind it. */
export function InkIcon({ render, stroke = 2.5 }: { render: (color: string) => ReactNode; stroke?: number }) {
  return (
    <View>
      {OFFSETS.map(([dx, dy]) => (
        <View
          key={`${dx},${dy}`}
          style={{ position: 'absolute', transform: [{ translateX: dx * stroke }, { translateY: dy * stroke }] }}>
          {render(INK)}
        </View>
      ))}
      <View style={{ position: 'absolute', transform: [{ translateY: stroke * 1.4 }] }}>{render(INK)}</View>
      {/* positioned last so it paints above the outline copies on every platform */}
      <View style={{ position: 'relative' }}>{render('#FFFFFF')}</View>
    </View>
  );
}
