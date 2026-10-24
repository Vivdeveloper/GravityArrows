import { type ReactNode, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BubbleText } from '@/components/bubble-text';
import { CandyButton } from '@/components/candy-button';
import { Avatar } from '@/components/avatar';
import { BackIcon, CheckIcon, CoinIcon, FootprintsIcon, LevelsIcon, LightbulbIcon, PlayIcon, RestartIcon, StarIcon, TrophyIcon } from '@/components/icons';
import { Overlay, Panel } from '@/components/panel';
import { RewardedAdButton } from '@/components/rewarded-ad-button';
import { StarRow } from '@/components/star-row';
import { HINTS_PER_VIDEO } from '@/ads/config';
import { type ButtonColor, Fonts, Palette } from '@/constants/theme';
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

function StatRow({ label, value, icon, small }: { label: string; value: string; icon?: ReactNode; small?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <View style={styles.statValueWrap}>
        {icon}
        <Text style={[styles.statValue, small && styles.statValueSmall]}>{value}</Text>
      </View>
    </View>
  );
}

/** A round button with its name written underneath, so children who can't read icons yet still know. */
function RoundAction({
  color,
  icon,
  label,
  onPress,
  big,
}: {
  color: ButtonColor;
  icon: ReactNode;
  label: string;
  onPress: () => void;
  /** The main action (Next): a little bigger than the others. */
  big?: boolean;
}) {
  return (
    <View style={styles.action}>
      <CandyButton size={big ? 84 : 72} color={color} accessibilityLabel={label} icon={icon} onPress={onPress} />
      <BubbleText size={18}>{label}</BubbleText>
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
  /** The coins are today's replay bonus (see REPLAY_BONUS in src/save/progress.ts). */
  replayBonus: boolean;
  skin: Skin;
  hasNext: boolean;
  onLevels: () => void;
  onReplay: () => void;
  onNext: () => void;
};

export function LevelCompleteOverlay({ level, stars, moves, timeMs, coinsEarned, replayBonus, skin, hasNext, onLevels, onReplay, onNext }: CompleteProps) {
  const { reduceMotion, earnCoins } = useGame();
  const [doubled, setDoubled] = useState(false);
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
        {coinsEarned > 0 ? (
          <StatRow
            label={replayBonus ? 'Replay bonus' : 'Coins'}
            value={`+${doubled ? coinsEarned * 2 : coinsEarned}`}
            icon={<CoinIcon size={22} />}
          />
        ) : (
          // Nothing earned this time (today's replay bonus is used up). "+0" looked like a bug, so say why.
          <StatRow
            label="Coins"
            value={stars === 3 ? 'More tomorrow!' : 'Get more stars!'}
            icon={stars === 3 ? <CheckIcon size={20} color={Palette.green} /> : <StarIcon size={20} />}
            small
          />
        )}
      </Panel>
      {coinsEarned > 0 && !doubled ? (
        <RewardedAdButton
          label="Double coins"
          placement="double_coins"
          onReward={() => {
            earnCoins(coinsEarned);
            setDoubled(true);
          }}
          style={styles.adButton}
        />
      ) : null}
      <View style={styles.actions}>
        <RoundAction color="purple" label="Levels" icon={<LevelsIcon size={34} />} onPress={onLevels} />
        <RoundAction color="orange" label="Replay" icon={<RestartIcon size={36} />} onPress={onReplay} />
        {hasNext ? <RoundAction big color="green" label="Next" icon={<PlayIcon size={42} />} onPress={onNext} /> : null}
      </View>
    </Overlay>
  );
}

type PauseProps = {
  level: Level;
  skin: Skin;
  starsGot: number;
  moves: number;
  onResume: () => void;
  onRestart: () => void;
  onLevels: () => void;
};

export function PauseOverlay({ level, skin, starsGot, moves, onResume, onRestart, onLevels }: PauseProps) {
  return (
    <Overlay>
      <Ribbon text="Paused" color={Palette.blue} />
      <Panel style={styles.panel}>
        <View style={styles.pauseHeader}>
          <Avatar skin={skin} size={80} tilt={-4} />
          <View style={styles.pauseInfo}>
            <Text style={styles.pauseLevel}>Level {level.id}</Text>
            <Text style={styles.pauseName} numberOfLines={1}>
              {level.name}
            </Text>
            <View style={styles.pauseChips}>
              <View style={styles.pauseChip} accessible accessibilityLabel={`${starsGot} of ${level.stars.length} stars`}>
                <StarIcon size={18} />
                <Text style={styles.pauseChipText}>
                  {starsGot}/{level.stars.length}
                </Text>
              </View>
              <View style={styles.pauseChip} accessible accessibilityLabel={`${moves} moves`}>
                <FootprintsIcon size={18} color={Palette.inkSoft} />
                <Text style={styles.pauseChipText}>{moves}</Text>
              </View>
            </View>
          </View>
        </View>
        {level.intro ? (
          <View style={styles.tipCard}>
            <View style={styles.tipBulb}>
              <LightbulbIcon size={22} />
            </View>
            <Text style={styles.tipText}>{level.intro}</Text>
          </View>
        ) : null}
        <CandyButton color="green" label="Resume" icon={<PlayIcon size={28} />} onPress={onResume} />
      </Panel>
      <View style={styles.actions}>
        <RoundAction color="orange" label="Restart" icon={<RestartIcon size={34} />} onPress={onRestart} />
        <RoundAction color="purple" label="Levels" icon={<LevelsIcon size={32} />} onPress={onLevels} />
      </View>
    </Overlay>
  );
}

/** The free hints for this level are used up: offer an opt-in video for more, or just keep playing. */
export function MoreHintsOverlay({ skin, onReward, onClose }: { skin: Skin; onReward: () => void; onClose: () => void }) {
  return (
    <Overlay>
      <Ribbon text="More hints?" color={Palette.purple} />
      <Panel style={styles.panel}>
        <View style={styles.introRow}>
          <Avatar skin={skin} size={84} tilt={-4} />
          <View style={styles.stuckText}>
            <Text style={[styles.message, styles.introText]}>{"You've used the free hint here."}</Text>
            <Text style={styles.stuckTip}>
              Watch a short video to get {HINTS_PER_VIDEO === 1 ? 'another one' : `${HINTS_PER_VIDEO} more`}, or try on your own!
            </Text>
          </View>
        </View>
      </Panel>
      <RewardedAdButton
        label={HINTS_PER_VIDEO === 1 ? 'Get a hint' : `Get ${HINTS_PER_VIDEO} hints`}
        placement="hints"
        icon={<LightbulbIcon size={24} color="#FFD21F" />}
        onReward={onReward}
        style={styles.adButton}
      />
      <View style={styles.actions}>
        <RoundAction big color="green" label="Keep playing" icon={<PlayIcon size={42} />} onPress={onClose} />
      </View>
    </Overlay>
  );
}

/** No way to the portal is left (a crate is jammed, say). Friendly, never "you lose": undo or start again. */
export function StuckOverlay({ skin, onUndo, onRestart }: { skin: Skin; onUndo: () => void; onRestart: () => void }) {
  return (
    <Overlay>
      <Ribbon text="Oops, stuck!" color={Palette.orange} />
      <Panel style={styles.panel}>
        <View style={styles.introRow}>
          <Avatar skin={skin} size={84} tilt={4} />
          <View style={styles.stuckText}>
            <Text style={[styles.message, styles.introText]}>{"The portal can't be reached from here."}</Text>
            <Text style={styles.stuckTip}>Go back a step and try another way!</Text>
          </View>
        </View>
      </Panel>
      <View style={styles.actions}>
        <RoundAction big color="purple" label="Undo" icon={<BackIcon size={40} />} onPress={onUndo} />
        <RoundAction color="orange" label="Restart" icon={<RestartIcon size={34} />} onPress={onRestart} />
      </View>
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
  statValueSmall: { fontSize: 16, color: Palette.inkSoft },
  buttons: { flexDirection: 'row', gap: 16, marginTop: 16, justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 22, marginTop: 18, justifyContent: 'center', alignItems: 'flex-end' },
  action: { alignItems: 'center', gap: 4 },
  pauseHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 2 },
  pauseInfo: { flex: 1, gap: 2 },
  pauseLevel: { fontFamily: Fonts.heavy, fontSize: 26, color: Palette.ink },
  pauseName: { fontFamily: Fonts.bold, fontSize: 17, color: Palette.inkSoft },
  pauseChips: { flexDirection: 'row', gap: 8, marginTop: 4 },
  pauseChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.white,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pauseChipText: { fontFamily: Fonts.heavy, fontSize: 16, color: Palette.ink },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFF1C2',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#F5D77A',
    padding: 10,
    marginBottom: 6,
  },
  tipBulb: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipText: { flex: 1, fontFamily: Fonts.bold, fontSize: 16, lineHeight: 21, color: Palette.ink },
  wide: { minWidth: 220, marginTop: 4 },
  adButton: { marginTop: 14 },
  message: { fontFamily: Fonts.bold, fontSize: 19, color: Palette.ink, textAlign: 'center', flexShrink: 1 },
  introRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  introText: { flex: 1, textAlign: 'left' },
  stuckText: { flex: 1, gap: 4 },
  stuckTip: { fontFamily: Fonts.bold, fontSize: 16, color: Palette.inkSoft },
});
