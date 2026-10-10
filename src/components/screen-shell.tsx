import { router } from 'expo-router';
import { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BubbleText } from '@/components/bubble-text';
import { CandyButton } from '@/components/candy-button';
import { BackIcon, CoinIcon } from '@/components/icons';
import { SkyBackground } from '@/components/sky-background';
import { Fonts, MaxContentWidth, Palette } from '@/constants/theme';
import { useGame } from '@/save/game-provider';

type Props = {
  title: string;
  children: ReactNode;
  showCoins?: boolean;
};

/** Sky background + back button + title ribbon used by the menu screens. */
export function ScreenShell({ title, children, showCoins }: Props) {
  return (
    <View style={styles.root}>
      <SkyBackground />
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
        <View style={styles.header}>
          <CandyButton
            size={50}
            depth={5}
            color="blue"
            accessibilityLabel="Back"
            icon={<BackIcon size={26} />}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          />
          <View style={styles.title}>
            <BubbleText size={30}>{title}</BubbleText>
          </View>
          {showCoins ? <CoinBadge /> : <View style={{ width: 50 }} />}
        </View>
        <View style={styles.content}>{children}</View>
      </SafeAreaView>
    </View>
  );
}

function CoinBadge() {
  const { save } = useGame();
  return (
    <View style={styles.coins} accessible accessibilityLabel={`${save.coins} coins`}>
      <CoinIcon size={26} />
      <Text style={styles.coinText}>{save.coins}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.skyBottom },
  safe: { flex: 1, alignItems: 'center' },
  header: {
    width: '100%',
    maxWidth: MaxContentWidth,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 6,
    gap: 8,
  },
  title: { flex: 1, alignItems: 'center' },
  content: { flex: 1, width: '100%', maxWidth: MaxContentWidth },
  coins: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(23,59,108,0.55)',
    borderRadius: 20,
    paddingLeft: 4,
    paddingRight: 12,
    paddingVertical: 4,
    minWidth: 50,
  },
  coinText: { fontFamily: Fonts.heavy, color: Palette.white, fontSize: 18 },
});
