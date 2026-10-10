import { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BubbleText } from '@/components/bubble-text';
import { CandyButton } from '@/components/candy-button';
import { Avatar } from '@/components/avatar';
import { CoinIcon, HomeIcon, PlayIcon, RestartIcon, TrophyIcon } from '@/components/icons';
import { Overlay, Panel } from '@/components/panel';
import { StarRow } from '@/components/star-row';
import { Fonts, Palette } from '@/constants/theme';
import type { Skin } from '@/game/skins';
import { LEVEL_COUNT } from '@/game/levels';
import type { Level } from '@/game/types';
import { useGame } from '@/save/game-provider';

function Ribbon({ text, color = Palette.red }: { text: string; color?: string }) {
  return (
    <View style={[styles.ribbon, { backgroundColor: color }]}>
      <BubbleText size={28} outline="#7A1F1A">
        {text}
      </BubbleText>
    </View>
  );
}

function StatRow({ label, value, icon }: { label: string; value: string; icon?: ReactNode }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <View style={styles.statValueWrap}>
        {icon}
        <Text style={styles.statValue}>{value}</Text>
      </View>
    </View>
  );
}

export function formatTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

type CompleteProps = {
  level: Level;
  stars: number;
  moves: number;
  timeMs: number;
  coinsEarned: number;
  skin: Skin;
  hasNext: boolean;
  onHome: () => void;
  onReplay: () => void;
  onNext: () => void;
};

export function LevelCompleteOverlay({ level, stars, moves, timeMs, coinsEarned, skin, hasNext, onHome, onReplay, onNext }: CompleteProps) {
  const { reduceMotion } = useGame();
  return (
    <Overlay>
      <StarRow stars={stars} size={64} animate={!reduceMotion} arc />
      <Ribbon text={hasNext ? 'Level Complete!' : 'You Did It All!'} />
      <Panel style={styles.panel}>
        <View style={styles.heroRow}>
          <Avatar skin={skin} size={110} tilt={-5} />
        </View>
        {!hasNext ? (
          <View style={styles.trophyRow}>
            <TrophyIcon size={34} color={Palette.goldDark} />
            <Text style={styles.message}>All {LEVEL_COUNT} levels beaten. You are a Gravity Arrows champion!</Text>
          </View>
        ) : null}
        <StatRow label="Time" value={formatTime(timeMs)} />
        <StatRow label="Moves" value={`${moves}`} />
        <StatRow label="Best is" value={`${level.par} moves`} />
        <StatRow label="Coins" value={`+${coinsEarned}`} icon={<CoinIcon size={22} />} />
      </Panel>
      <View style={styles.buttons}>
        <CandyButton size={72} color="blue" accessibilityLabel="Home" icon={<HomeIcon size={36} />} onPress={onHome} />
        <CandyButton size={72} color="orange" accessibilityLabel="Play again" icon={<RestartIcon size={36} />} onPress={onReplay} />
        {hasNext ? (
          <CandyButton size={72} color="green" accessibilityLabel="Next level" icon={<PlayIcon size={36} />} onPress={onNext} />
        ) : null}
      </View>
    </Overlay>
  );
}

export function OutOfMovesOverlay({ skin, onRetry, onLevels }: { skin: Skin; onRetry: () => void; onLevels: () => void }) {
  return (
    <Overlay>
      <Ribbon text="Out of Moves!" color={Palette.orange} />
      <Panel style={styles.panel}>
        <View style={styles.heroRow}>
          <Avatar skin={skin} size={100} tilt={4} />
        </View>
        <Text style={styles.message}>So close! Every try makes you better. Let&apos;s go again!</Text>
      </Panel>
      <View style={styles.buttons}>
        <CandyButton color="green" label="Try Again" icon={<RestartIcon size={28} />} onPress={onRetry} style={styles.wide} />
      </View>
      <CandyButton color="blue" label="Levels" onPress={onLevels} style={styles.wide} />
    </Overlay>
  );
}

type PauseProps = {
  level: Level;
  onResume: () => void;
  onRestart: () => void;
  onLevels: () => void;
  onHome: () => void;
};

export function PauseOverlay({ level, onResume, onRestart, onLevels, onHome }: PauseProps) {
  return (
    <Overlay>
      <Ribbon text="Paused" color={Palette.blue} />
      <Panel style={[styles.panel, styles.menu]}>
        <Text style={styles.levelName}>
          Level {level.id}: {level.name}
        </Text>
        {level.intro ? <Text style={styles.tip}>Tip: {level.intro}</Text> : null}
        <CandyButton color="green" label="Resume" icon={<PlayIcon size={26} />} onPress={onResume} />
        <CandyButton color="orange" label="Restart" icon={<RestartIcon size={26} />} onPress={onRestart} />
        <CandyButton color="purple" label="Levels" onPress={onLevels} />
        <CandyButton color="blue" label="Home" icon={<HomeIcon size={26} />} onPress={onHome} />
      </Panel>
    </Overlay>
  );
}

export function IntroOverlay({ level, skin, onClose }: { level: Level; skin: Skin; onClose: () => void }) {
  return (
    <Overlay>
      <Ribbon text={level.id === 1 ? "Let's Play!" : 'New Idea!'} color={Palette.purple} />
      <Panel style={styles.panel}>
        <View style={styles.introRow}>
          <Avatar skin={skin} size={84} tilt={-4} />
          <Text style={[styles.message, styles.introText]}>{level.intro}</Text>
        </View>
      </Panel>
      <View style={styles.buttons}>
        <CandyButton color="green" label="Got it!" onPress={onClose} style={styles.wide} />
      </View>
    </Overlay>
  );
}

const styles = StyleSheet.create({
  ribbon: {
    paddingHorizontal: 22,
    paddingVertical: 6,
    borderRadius: 18,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    marginTop: 8,
    marginBottom: -14,
    zIndex: 2,
    transform: [{ rotate: '-3deg' }],
  },
  panel: { width: '100%', paddingTop: 26, gap: 8 },
  menu: { gap: 6 },
  heroRow: { alignItems: 'center', marginBottom: 4 },
  trophyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  stat: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  statLabel: { fontFamily: Fonts.bold, fontSize: 18, color: Palette.inkSoft },
  statValueWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statValue: { fontFamily: Fonts.heavy, fontSize: 20, color: Palette.ink },
  buttons: { flexDirection: 'row', gap: 16, marginTop: 16, justifyContent: 'center' },
  wide: { minWidth: 220, marginTop: 4 },
  message: { fontFamily: Fonts.bold, fontSize: 19, color: Palette.ink, textAlign: 'center', flexShrink: 1 },
  levelName: { fontFamily: Fonts.heavy, fontSize: 20, color: Palette.ink, textAlign: 'center' },
  tip: { fontFamily: Fonts.regular, fontSize: 16, color: Palette.inkSoft, textAlign: 'center', marginBottom: 6 },
  introRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  introText: { flex: 1, textAlign: 'left' },
});
