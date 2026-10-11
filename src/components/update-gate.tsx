import { useEffect, useState } from 'react';
import { AppState, BackHandler, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { BubbleText } from '@/components/bubble-text';
import { CandyButton } from '@/components/candy-button';
import { Overlay, Panel } from '@/components/panel';
import { Fonts, Palette } from '@/constants/theme';
import { getSkin } from '@/game/skins';
import { useGame } from '@/save/game-provider';
import { isUpdateRequired, startForcedUpdate } from '@/update/play-update';

/**
 * Blocks the game with an "update needed" popup whenever Google Play has a newer
 * version. It can't be dismissed; it goes away once the new version is installed.
 */
export function UpdateGate({ onBlockingChange }: { onBlockingChange?: (blocking: boolean) => void }) {
  const { save } = useGame();
  const [required, setRequired] = useState(false);
  const [starting, setStarting] = useState(false);

  // Lets the app hide everything behind the popup from TalkBack.
  useEffect(() => onBlockingChange?.(required), [required, onBlockingChange]);

  // Check on launch and every time the app comes back (e.g. after cancelling Play's update screen).
  useEffect(() => {
    let alive = true;
    const check = () =>
      isUpdateRequired().then((needed) => {
        if (alive) setRequired(needed);
      });
    check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  // The Android back button can't close the popup.
  useEffect(() => {
    if (!required) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [required]);

  if (!required) return null;

  const update = async () => {
    setStarting(true);
    await startForcedUpdate();
    setStarting(false);
  };

  return (
    <Overlay>
      <View style={styles.ribbon}>
        <BubbleText size={28} outline={Palette.greenDark}>
          New Update!
        </BubbleText>
      </View>
      <Panel style={styles.panel}>
        <View style={styles.hero}>
          <Avatar skin={getSkin(save.selectedSkin)} size={100} tilt={-4} />
        </View>
        <Text style={styles.message}>A new version of Gravity Arrows is ready!</Text>
        <Text style={styles.hint}>Ask a grown-up to update the game to keep playing. Your stars and coins are safe.</Text>
      </Panel>
      <CandyButton color="green" label={starting ? 'Opening…' : 'Update Now'} disabled={starting} onPress={update} style={styles.button} />
    </Overlay>
  );
}

const styles = StyleSheet.create({
  ribbon: {
    paddingHorizontal: 22,
    paddingVertical: 6,
    borderRadius: 18,
    borderWidth: 4,
    borderColor: Palette.white,
    backgroundColor: Palette.green,
    marginTop: 8,
    marginBottom: -14,
    zIndex: 2,
    transform: [{ rotate: '-3deg' }],
  },
  panel: { width: '100%', paddingTop: 26, gap: 8 },
  hero: { alignItems: 'center', marginBottom: 4 },
  message: { fontFamily: Fonts.heavy, fontSize: 20, color: Palette.ink, textAlign: 'center' },
  hint: { fontFamily: Fonts.regular, fontSize: 16, color: Palette.inkSoft, textAlign: 'center', lineHeight: 22 },
  button: { minWidth: 220, marginTop: 16 },
});
