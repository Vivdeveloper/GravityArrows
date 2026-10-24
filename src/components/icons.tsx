import Svg, { Circle, Path, Rect } from 'react-native-svg';

import type { Direction } from '@/game/types';

type IconProps = { size?: number; color?: string };

const ROTATION: Record<Direction, number> = { up: 0, right: 90, down: 180, left: 270 };

/**
 * Rotates points around the icon centre in JS. (SVG rotation props become an invalid
 * `transform-origin` DOM attribute on web, so geometry is pre-rotated instead.)
 */
function rotated(points: [number, number][], deg: number, cx = 24, cy = 24): string {
  const a = (deg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return points
    .map(([x, y], i) => {
      const dx = x - cx;
      const dy = y - cy;
      const rx = cx + dx * cos - dy * sin;
      const ry = cy + dx * sin + dy * cos;
      return `${i === 0 ? 'M' : 'L'}${rx.toFixed(2)} ${ry.toFixed(2)}`;
    })
    .join(' ') + ' Z';
}

const ARROW_POINTS: [number, number][] = [[24, 5], [42, 24], [31, 24], [31, 42], [17, 42], [17, 24], [6, 24]];

export function ArrowIcon({
  direction,
  size = 40,
  color = '#fff',
  stroke = 'rgba(0,0,0,0.18)',
  strokeWidth = 2,
}: IconProps & { direction: Direction; stroke?: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path
        d={rotated(ARROW_POINTS, ROTATION[direction])}
        fill={color}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function StarIcon({ size = 24, color = '#FFC93C', stroke = '#E09A12' }: IconProps & { stroke?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path
        d="M24 3.5 L30.2 16.6 L44.5 18.4 L34 28.3 L36.7 42.5 L24 35.5 L11.3 42.5 L14 28.3 L3.5 18.4 L17.8 16.6 Z"
        fill={color}
        stroke={stroke}
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <Path d="M17 19 Q20 14 24 12" stroke="rgba(255,255,255,0.75)" strokeWidth={3} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

export function CoinIcon({ size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Circle cx={24} cy={24} r={20} fill="#FFC93C" stroke="#E09A12" strokeWidth={4} />
      <Circle cx={24} cy={24} r={12} fill="none" stroke="#FFE68A" strokeWidth={3} />
      <Path d="M24 15 L26.6 21 L33 21.6 L28 25.8 L29.6 32 L24 28.6 L18.4 32 L20 25.8 L15 21.6 L21.4 21 Z" fill="#F2B21E" />
    </Svg>
  );
}

/** A wooden treasure chest with gold bands; `open` shows the lid up and coins inside. */
export function ChestIcon({ size = 48, open = false }: IconProps & { open?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {open ? (
        <>
          <Path d="M8 10 H40 L37 20 H11 Z" fill="#B8692C" stroke="#13202E" strokeWidth={2.5} strokeLinejoin="round" />
          <Circle cx={18} cy={21} r={4.5} fill="#FFC93C" stroke="#E09A12" strokeWidth={1.8} />
          <Circle cx={26} cy={19.5} r={4.5} fill="#FFC93C" stroke="#E09A12" strokeWidth={1.8} />
          <Circle cx={32} cy={22} r={4} fill="#FFC93C" stroke="#E09A12" strokeWidth={1.8} />
        </>
      ) : (
        <Path d="M7 22 Q7 10 24 10 Q41 10 41 22 Z" fill="#B8692C" stroke="#13202E" strokeWidth={2.5} strokeLinejoin="round" />
      )}
      <Rect x={7} y={22} width={34} height={18} rx={3} fill="#9A5420" stroke="#13202E" strokeWidth={2.5} />
      <Rect x={12} y={22} width={5} height={18} fill="#FFC93C" stroke="#13202E" strokeWidth={1.5} />
      <Rect x={31} y={22} width={5} height={18} fill="#FFC93C" stroke="#13202E" strokeWidth={1.5} />
      <Rect x={20} y={20} width={8} height={9} rx={2} fill="#FFE68A" stroke="#13202E" strokeWidth={2} />
      <Circle cx={24} cy={24.5} r={1.6} fill="#13202E" />
    </Svg>
  );
}

export function KeyIcon({ size = 24, color = '#FFC93C' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Circle cx={15} cy={24} r={9} fill={color} stroke="#B8790A" strokeWidth={3} />
      <Circle cx={15} cy={24} r={3.5} fill="#B8790A" />
      <Path d="M23 21 H42 V27 H38 V33 H33 V27 H23 Z" fill={color} stroke="#B8790A" strokeWidth={3} strokeLinejoin="round" />
    </Svg>
  );
}

export function LockIcon({ size = 24, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path d="M15 22 V16 a9 9 0 0 1 18 0 V22" stroke={color} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Rect x={9} y={21} width={30} height={22} rx={6} fill={color} />
      <Circle cx={24} cy={31} r={3.5} fill="rgba(0,0,0,0.25)" />
    </Svg>
  );
}

export function HomeIcon({ size = 32, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path d="M24 7 L43 23 H37 V41 H28 V30 H20 V41 H11 V23 H5 Z" fill={color} strokeLinejoin="round" />
    </Svg>
  );
}

export function RestartIcon({ size = 32, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path d="M38 24 A14 14 0 1 1 30 11.3" stroke={color} strokeWidth={6} fill="none" strokeLinecap="round" />
      <Path d="M26 4 L38 10 L28 19 Z" fill={color} strokeLinejoin="round" />
    </Svg>
  );
}

export function PlayIcon({ size = 32, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path d="M14 8 L40 24 L14 40 Z" fill={color} stroke={color} strokeWidth={4} strokeLinejoin="round" />
    </Svg>
  );
}

/** A 2x2 grid of level tiles, for the "Levels" button. */
export function LevelsIcon({ size = 32, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Rect x={7} y={7} width={15} height={15} rx={4} fill={color} />
      <Rect x={26} y={7} width={15} height={15} rx={4} fill={color} />
      <Rect x={7} y={26} width={15} height={15} rx={4} fill={color} />
      <Rect x={26} y={26} width={15} height={15} rx={4} fill={color} />
    </Svg>
  );
}

export function PauseIcon({ size = 28, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Rect x={11} y={9} width={9} height={30} rx={3} fill={color} />
      <Rect x={28} y={9} width={9} height={30} rx={3} fill={color} />
    </Svg>
  );
}

export function BackIcon({ size = 28, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path d="M30 9 L15 24 L30 39" stroke={color} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function GearIcon({ size = 32, color = '#fff' }: IconProps) {
  const teeth = Array.from({ length: 8 }, (_, i) => i * 45);
  const tooth: [number, number][] = [[20, 3], [28, 3], [28, 13], [20, 13]];
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {teeth.map((deg) => (
        <Path key={deg} d={rotated(tooth, deg)} fill={color} strokeLinejoin="round" />
      ))}
      <Circle cx={24} cy={24} r={14} fill={color} />
      <Circle cx={24} cy={24} r={5.5} fill="rgba(0,0,0,0.22)" />
    </Svg>
  );
}

export function ShirtIcon({ size = 32, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path
        d="M17 6 Q24 12 31 6 L44 13 L39 23 L34 21 V42 H14 V21 L9 23 L4 13 Z"
        fill={color}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function TrophyIcon({ size = 32, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path d="M13 6 H35 V18 a11 11 0 0 1 -22 0 Z" fill={color} />
      <Path d="M13 10 H6 Q6 22 15 23 M35 10 H42 Q42 22 33 23" stroke={color} strokeWidth={4} fill="none" />
      <Rect x={21} y={28} width={6} height={8} fill={color} />
      <Rect x={14} y={36} width={20} height={6} rx={2} fill={color} />
    </Svg>
  );
}

export function QuestionIcon({ size = 32, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path
        d="M16 17 a8 8 0 1 1 12 7 q-4 2.5 -4 7"
        stroke={color}
        strokeWidth={6.5}
        fill="none"
        strokeLinecap="round"
      />
      <Circle cx={24} cy={40} r={4} fill={color} />
    </Svg>
  );
}

export function SoundIcon({ size = 28, color = '#2F8CEB' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path d="M6 18 H14 L25 8 V40 L14 30 H6 Z" fill={color} strokeLinejoin="round" />
      <Path d="M31 17 Q36 24 31 31 M36 12 Q45 24 36 36" stroke={color} strokeWidth={4} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

export function MusicIcon({ size = 28, color = '#2F8CEB' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path d="M18 34 V10 L40 5 V29" stroke={color} strokeWidth={5} fill="none" strokeLinejoin="round" />
      <Circle cx={13} cy={35} r={7} fill={color} />
      <Circle cx={35} cy={30} r={7} fill={color} />
    </Svg>
  );
}

export function VibrateIcon({ size = 28, color = '#2F8CEB' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Rect x={15} y={5} width={18} height={38} rx={4} fill={color} />
      <Rect x={18} y={10} width={12} height={24} rx={1.5} fill="#fff" />
      <Path d="M8 16 V32 M40 16 V32 M3 20 V28 M45 20 V28" stroke={color} strokeWidth={3.5} strokeLinecap="round" />
    </Svg>
  );
}

export function MotionIcon({ size = 28, color = '#2F8CEB' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Circle cx={31} cy={24} r={11} fill={color} />
      <Path d="M5 16 H16 M3 24 H14 M5 32 H16" stroke={color} strokeWidth={4} strokeLinecap="round" />
    </Svg>
  );
}

export function TrashIcon({ size = 28, color = '#F0533F' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Rect x={8} y={10} width={32} height={5} rx={2} fill={color} />
      <Rect x={19} y={5} width={10} height={6} rx={2} fill={color} />
      <Path d="M11 17 H37 L34 43 H14 Z" fill={color} />
    </Svg>
  );
}

export function CheckIcon({ size = 24, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path d="M10 25 L20 35 L39 13" stroke={color} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function FootprintsIcon({ size = 28, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path d="M13 16 C8 16 8 30 12 33 C16 35 19 30 18 24 C17 18 16 16 13 16 Z" fill={color} />
      <Circle cx={8} cy={11} r={2.4} fill={color} />
      <Circle cx={12.5} cy={9} r={2.4} fill={color} />
      <Circle cx={17} cy={10.5} r={2.2} fill={color} />
      <Path d="M33 24 C28 24 28 38 32 41 C36 43 39 38 38 32 C37 26 36 24 33 24 Z" fill={color} />
      <Circle cx={28} cy={19} r={2.4} fill={color} />
      <Circle cx={32.5} cy={17} r={2.4} fill={color} />
      <Circle cx={37} cy={18.5} r={2.2} fill={color} />
    </Svg>
  );
}

export function StopwatchIcon({ size = 28, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Rect x={19} y={3} width={10} height={6} rx={2} fill={color} />
      <Rect x={22} y={7} width={4} height={6} fill={color} />
      <Circle cx={24} cy={28} r={16} fill={color} />
      <Circle cx={24} cy={28} r={12.5} fill="#2F8CEB" />
      <Path d="M24 28 L24 19" stroke={color} strokeWidth={3.5} strokeLinecap="round" />
      <Path d="M24 28 L31 31" stroke={color} strokeWidth={3} strokeLinecap="round" />
      <Circle cx={24} cy={28} r={2.6} fill={color} />
    </Svg>
  );
}

export function LightbulbIcon({ size = 28, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path d="M24 5 C14 5 9 12 9 19 C9 25 13 28 16 32 L16 35 H32 L32 32 C35 28 39 25 39 19 C39 12 34 5 24 5 Z" fill={color} />
      <Rect x={17} y={37} width={14} height={4} rx={2} fill={color} />
      <Rect x={19} y={42} width={10} height={3.5} rx={1.75} fill={color} />
      <Path d="M18 17 Q19 12 24 11" stroke="rgba(0,0,0,0.18)" strokeWidth={3} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

export function BellIcon({ size = 28, color = '#2F8CEB' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path d="M24 6 C16 6 12 12 12 19 V28 L7 35 H41 L36 28 V19 C36 12 32 6 24 6 Z" fill={color} strokeLinejoin="round" />
      <Circle cx={24} cy={40} r={4.5} fill={color} />
    </Svg>
  );
}
