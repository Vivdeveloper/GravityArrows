import { type ReactNode, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { ADS_ENABLED } from '@/ads/config';
import { CandyButton } from '@/components/candy-button';
import { BellIcon, MotionIcon, MusicIcon, SoundIcon, TrashIcon, VibrateIcon } from '@/components/icons';
import { Panel } from '@/components/panel';
import { ScreenShell } from '@/components/screen-shell';
import { Fonts, Palette } from '@/constants/theme';
import { REMINDER_EVERY_HOURS } from '@/notifications/schedule';
import { askReminderPermission } from '@/notifications/reminders';
import { useGame } from '@/save/game-provider';
import type { Settings } from '@/save/progress';

function ToggleRow({ icon, label, hint, value, onChange }: { icon: ReactNode; label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable
      style={styles.row}
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      accessibilityHint={hint}>
      <View style={styles.icon}>{icon}</View>
      <View style={styles.labelWrap}>
        <Text style={styles.label}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: '#C9D1DE', true: Palette.blue }}
        thumbColor={Palette.white}
        ios_backgroundColor="#C9D1DE"
        importantForAccessibility="no"
        accessibilityElementsHidden
      />
    </Pressable>
  );
}

export default function SettingsScreen() {
  const { save, updateSettings, resetProgress } = useGame();
  const [confirmReset, setConfirmReset] = useState(false);
  const set = (key: keyof Settings) => (value: boolean) => updateSettings({ [key]: value });

  return (
    <ScreenShell title="Settings">
      <ScrollView contentContainerStyle={styles.scroll}>
        <Panel style={styles.panel}>
          <ToggleRow icon={<SoundIcon />} label="Sound" value={save.settings.sound} onChange={set('sound')} />
          <View style={styles.divider} />
          <ToggleRow icon={<MusicIcon />} label="Music" value={save.settings.music} onChange={set('music')} />
          <View style={styles.divider} />
          <ToggleRow icon={<VibrateIcon />} label="Vibration" value={save.settings.vibration} onChange={set('vibration')} />
          <View style={styles.divider} />
          <ToggleRow
            icon={<MotionIcon />}
            label="Reduce motion"
            hint="Turns off sliding and bouncing animations"
            value={save.settings.reducedMotion}
            onChange={set('reducedMotion')}
          />
          <View style={styles.divider} />
          <ToggleRow
            icon={<BellIcon />}
            label="Play reminders"
            hint={`A friendly nudge every ${REMINDER_EVERY_HOURS} hours in the daytime`}
            value={save.settings.reminders}
            onChange={(on) => {
              updateSettings({ reminders: on });
              if (on) askReminderPermission();
            }}
          />
        </Panel>

        <Panel style={styles.panel}>
          <Text style={styles.sectionTitle}>For grown-ups</Text>
          <Text style={styles.body}>
            {ADS_ENABLED
              ? 'Gravity Arrows has no purchases, no accounts and no links out of the app. Ads only play when a player chooses to watch a video for coins; they are family-safe and never personalised.'
              : 'Gravity Arrows has no ads, no purchases, no accounts and no links out of the app.'}
          </Text>
          <Text style={styles.sectionTitle}>Privacy</Text>
          <Text style={styles.body}>
            {ADS_ENABLED
              ? 'This game does not collect personal information. It goes online to check Google Play for updates, to send anonymous game statistics and crash reports (Google Firebase) and to load optional videos from Google AdMob, which is told the player is a child: no personalised ads and no advertising ID. Progress is saved only on this device.'
              : 'This game does not collect personal information. It goes online only to check Google Play for updates and to send anonymous game statistics and crash reports (Google Firebase), which help us fix bugs and improve levels. No advertising ID is used and nothing is used for ads. Stars, coins, skins and settings are saved only on this device and are deleted when the app is removed.'}
          </Text>
          {confirmReset ? (
            <View style={styles.confirm}>
              <Text style={styles.body}>
                Erase all stars, coins and skins? This can&apos;t be undone. Press and hold Erase to confirm.
              </Text>
              <View style={styles.confirmButtons}>
                <CandyButton color="blue" label="Keep" onPress={() => setConfirmReset(false)} style={{ flex: 1 }} />
                {/* A long press keeps small children from wiping progress by tapping around. */}
                <CandyButton
                  color="red"
                  label="Hold to erase"
                  accessibilityHint="Press and hold to erase all progress"
                  onLongPress={async () => {
                    await resetProgress();
                    setConfirmReset(false);
                  }}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          ) : (
            <Pressable style={styles.row} onPress={() => setConfirmReset(true)} accessibilityRole="button" accessibilityLabel="Reset progress">
              <View style={styles.icon}>
                <TrashIcon />
              </View>
              <Text style={[styles.label, { color: Palette.red }]}>Reset progress</Text>
            </Pressable>
          )}
        </Panel>
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40, gap: 14 },
  panel: { paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
  icon: { width: 36, alignItems: 'center' },
  labelWrap: { flex: 1 },
  label: { fontFamily: Fonts.bold, fontSize: 20, color: Palette.ink },
  hint: { fontFamily: Fonts.regular, fontSize: 13, color: Palette.inkSoft },
  divider: { height: 2, backgroundColor: Palette.creamDark, borderRadius: 1 },
  sectionTitle: { fontFamily: Fonts.heavy, fontSize: 20, color: Palette.ink, marginTop: 6 },
  body: { fontFamily: Fonts.regular, fontSize: 15, color: Palette.inkSoft, lineHeight: 21, marginVertical: 6 },
  confirm: { gap: 4, paddingBottom: 8 },
  confirmButtons: { flexDirection: 'row', gap: 10 },
});
