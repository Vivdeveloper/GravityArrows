import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { rewardedAdsAvailable, showRewardedAd } from '@/ads/rewarded';
import { CandyButton } from '@/components/candy-button';
import { INK } from '@/components/comic-button';
import { CoinIcon } from '@/components/icons';
import { Fonts, Palette } from '@/constants/theme';
import { trackAdReward, type AdPlacement } from '@/telemetry/firebase';

type Props = {
  label: string;
  /** Which reward this is, for analytics. */
  placement: AdPlacement;
  onReward: () => void;
  /** Shown after the label (a coin by default). */
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Opt-in "watch a video for a reward" button. It is clearly labelled as an ad, never
 * plays on its own, and renders nothing while ads are switched off.
 */
export function RewardedAdButton({ label, placement, onReward, icon = <CoinIcon size={24} />, style }: Props) {
  const [busy, setBusy] = useState(false);
  // Closing the popup (or leaving the screen) while a video loads cancels it, so it never pops up later.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  if (!rewardedAdsAvailable()) return null;

  const watch = async () => {
    setBusy(true);
    const earned = await showRewardedAd(() => mounted.current);
    if (!mounted.current) return;
    setBusy(false);
    if (!earned) return;
    trackAdReward(placement);
    onReward();
  };

  return (
    <CandyButton
      color="purple"
      disabled={busy}
      onPress={watch}
      accessibilityLabel={`Advertisement: ${label}`}
      style={style}>
      <View style={styles.row}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>AD</Text>
        </View>
        <Text style={styles.label}>{label}</Text>
        {icon}
      </View>
    </CandyButton>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10 },
  badge: { backgroundColor: Palette.gold, borderRadius: 6, borderWidth: 2, borderColor: INK, paddingHorizontal: 5 },
  badgeText: { fontFamily: Fonts.heavy, fontSize: 12, color: INK },
  label: { fontFamily: Fonts.heavy, fontSize: 17, color: Palette.white },
});
