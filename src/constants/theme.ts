export const Fonts = {
  regular: 'Fredoka_500Medium',
  bold: 'Fredoka_600SemiBold',
  heavy: 'Fredoka_700Bold',
} as const;

export const Palette = {
  skyTop: '#3FA9F5',
  skyBottom: '#BDE9FF',
  grass: '#62C83E',
  grassDark: '#3E9B2A',
  dirt: '#B5793F',
  dirtDark: '#8A5528',
  water: '#4FC3F7',
  waterDark: '#2196D9',
  ink: '#1D3557',
  inkSoft: '#46597A',
  cream: '#FFF8E7',
  creamDark: '#EADBB8',
  white: '#FFFFFF',
  outline: '#173B6C',
  gold: '#FFC93C',
  goldDark: '#E09A12',
  blue: '#2F8CEB',
  blueDark: '#1C62B8',
  red: '#F0533F',
  redDark: '#B8352A',
  green: '#4CC94C',
  greenDark: '#2E9433',
  purple: '#8E5CF0',
  purpleDark: '#6438C2',
  orange: '#FF9F2E',
  orangeDark: '#D9741A',
  pink: '#FF5FA8',
  pinkDark: '#D33D84',
  locked: '#9AA6B8',
  lockedDark: '#6F7B8E',
  portal: '#5CE1FF',
} as const;

export type ButtonColor = 'blue' | 'red' | 'green' | 'purple' | 'orange' | 'pink' | 'gold' | 'locked';

export const ButtonColors: Record<ButtonColor, { face: string; edge: string; text: string }> = {
  blue: { face: Palette.blue, edge: Palette.blueDark, text: Palette.white },
  red: { face: Palette.red, edge: Palette.redDark, text: Palette.white },
  green: { face: Palette.green, edge: Palette.greenDark, text: Palette.white },
  purple: { face: Palette.purple, edge: Palette.purpleDark, text: Palette.white },
  orange: { face: Palette.orange, edge: Palette.orangeDark, text: Palette.white },
  pink: { face: Palette.pink, edge: Palette.pinkDark, text: Palette.white },
  gold: { face: Palette.gold, edge: Palette.goldDark, text: Palette.ink },
  locked: { face: Palette.locked, edge: Palette.lockedDark, text: Palette.white },
};

export const MaxContentWidth = 520;
