import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { CHEST_COINS } from '@/ads/config';
import { buzz, playSound } from '@/audio/feedback';
import { BubbleText } from '@/components/bubble-text';
import { CandyButton } from '@/components/candy-button';
import { INK } from '@/components/comic-button';
import { ChestIcon, CoinIcon } from '@/components/icons';
import { Overlay, Panel } from '@/components/panel';
import { RewardedAdButton } from '@/components/rewarded-ad-button';
import { Fonts, Palette } from '@/constants/theme';
import { useGame } from '@/save/game-provider';
import { chestReady } from '@/save/progress';

/**
 * The daily treasure chest on the home screen: free coins once a day, or double after an
 * opt-in video (the video button only shows while ads are on). Hidden once today's chest is open.
 */
export function DailyChest({ top, right }: { top: number; right: number }) {
  const { save, reduceMotion, openChest } = useGame();
  const [open, setOpen] = useState(false);
  const bob = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(bob);
      bob.set(0);
      return;
    }
    bob.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(bob);
  }, [reduceMotion, bob]);

  // Android Back closes the popup instead of leaving the app.
  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [open]);

  const wiggle = useAnimatedStyle(() => {
    const t = bob.value * Math.PI * 2;
    return { transform: [{ translateY: Math.sin(t) * 4 }, { rotate: `${Math.sin(t * 2) * 5}deg` }] };
  });

  if (!chestReady(save)) return null;

  const collect = (doubled: boolean) => {
    openChest(doubled);
    playSound('star', save.settings);
    buzz('success', save.settings);
    setOpen(false);
  };

  return (
    <>
      <Animated.View style={[styles.button, { top, right }, wiggle]}>
        <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel="Daily treasure chest" hitSlop={10}>
          <ChestIcon size={64} />
          <View style={styles.tag}>
            <Text style={styles.tagText}>FREE</Text>
          </View>
        </Pressable>
      </Animated.View>
      {open ? (
        <Overlay>
          <View style={styles.ribbon}>
            <BubbleText size={28} outline="#7A4A00">
              Daily treasure!
            </BubbleText>
          </View>
          <Panel style={styles.panel}>
            <ChestIcon size={110} open />
            <View style={styles.amount}>
              <CoinIcon size={30} />
              <Text style={styles.amountText}>+{CHEST_COINS}</Text>
            </View>
            <Text style={styles.tip}>A new chest comes every day!</Text>
          </Panel>
          <RewardedAdButton
            label={`Double it! +${CHEST_COINS * 2}`}
            placement="chest"
            onReward={() => collect(true)}
            style={styles.adButton}
          />
          <CandyButton color="green" label={`Collect +${CHEST_COINS}`} onPress={() => collect(false)} style={styles.collect} />
        </Overlay>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: { position: 'absolute', zIndex: 5, alignItems: 'center' },
  tag: {
    alignSelf: 'center',
    marginTop: -8,
    backgroundColor: Palette.red,
    borderRadius: 10,
    borderWidth: 2.5,
    borderColor: INK,
    paddingHorizontal: 7,
  },
  tagText: { fontFamily: Fonts.heavy, fontSize: 12, color: Palette.white },
  ribbon: {
    backgroundColor: Palette.gold,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: INK,
    paddingHorizontal: 22,
    paddingVertical: 6,
    marginBottom: -14,
    zIndex: 1,
  },
  panel: { width: '100%', paddingTop: 26, alignItems: 'center', gap: 6 },
  amount: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amountText: { fontFamily: Fonts.heavy, fontSize: 32, color: Palette.ink },
  tip: { fontFamily: Fonts.bold, fontSize: 16, color: Palette.inkSoft },
  adButton: { marginTop: 14 },
  collect: { marginTop: 12, minWidth: 220 },
});
