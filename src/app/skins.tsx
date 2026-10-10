import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { buzz, playSound } from '@/audio/feedback';
import { REWARDED_COINS } from '@/ads/config';
import { Avatar } from '@/components/avatar';
import { CheckIcon, CoinIcon } from '@/components/icons';
import { RewardedAdButton } from '@/components/rewarded-ad-button';
import { ScreenShell } from '@/components/screen-shell';
import { Fonts, MaxContentWidth, Palette } from '@/constants/theme';
import { SKINS, type Skin } from '@/game/skins';
import { useGame } from '@/save/game-provider';
import { COINS_PER_STAR } from '@/save/progress';

export default function SkinsScreen() {
  const { save, buySkin, selectSkin, earnCoins } = useGame();
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((Math.min(width, MaxContentWidth) - 32 - 12) / 2);

  const onPick = (skin: Skin) => {
    if (save.ownedSkins.includes(skin.id)) {
      selectSkin(skin.id);
      playSound('tap', save.settings);
    } else if (buySkin(skin.id)) {
      playSound('star', save.settings);
      buzz('success', save.settings);
    } else {
      playSound('bump', save.settings);
    }
  };

  return (
    <ScreenShell title="Skins" showCoins>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.hint}>Earn {COINS_PER_STAR} coins for every new star, then pick a new friend!</Text>
        <RewardedAdButton
          label={`Watch a video +${REWARDED_COINS}`}
          onReward={() => earnCoins(REWARDED_COINS)}
          style={styles.adButton}
        />
        <View style={styles.grid}>
          {SKINS.map((skin) => {
            const owned = save.ownedSkins.includes(skin.id);
            const selected = save.selectedSkin === skin.id;
            const affordable = save.coins >= skin.price;
            return (
              <Pressable
                key={skin.id}
                onPress={() => onPick(skin)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={
                  selected
                    ? `${skin.name}, wearing`
                    : owned
                      ? `${skin.name}, tap to wear`
                      : `${skin.name}, costs ${skin.price} coins${affordable ? '' : ', not enough coins yet'}`
                }
                style={[
                  styles.card,
                  { width: cardWidth, backgroundColor: skin.background },
                  selected && styles.selected,
                ]}>
                {selected ? (
                  <View style={styles.check}>
                    <CheckIcon size={20} />
                  </View>
                ) : null}
                <Avatar skin={skin} size={cardWidth * 0.72} tilt={selected ? -3 : 0} />
                <Text style={styles.name}>{skin.name}</Text>
                {owned ? (
                  <Text style={styles.status}>{selected ? 'Wearing' : 'Tap to wear'}</Text>
                ) : (
                  <View style={[styles.price, !affordable && styles.priceLocked]}>
                    <CoinIcon size={22} />
                    <Text style={styles.priceText}>{skin.price}</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  adButton: { alignSelf: 'center', marginBottom: 12 },
  scroll: { padding: 16, paddingBottom: 40, gap: 12 },
  hint: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: Palette.ink,
    textAlign: 'center',
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderRadius: 16,
    padding: 10,
    overflow: 'hidden',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: {
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    paddingVertical: 10,
    gap: 4,
  },
  selected: { borderColor: Palette.gold, borderWidth: 5 },
  check: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Palette.green,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  name: { fontFamily: Fonts.heavy, fontSize: 20, color: Palette.ink },
  status: { fontFamily: Fonts.bold, fontSize: 14, color: Palette.inkSoft, minHeight: 30, textAlignVertical: 'center' },
  price: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.blue,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  priceLocked: { backgroundColor: Palette.locked },
  priceText: { fontFamily: Fonts.heavy, fontSize: 18, color: Palette.white },
});
