import { router } from 'expo-router';
import { memo, useMemo, useRef } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { playSound, TAP_GAP_MS } from '@/audio/feedback';
import { INK } from '@/components/comic-button';
import { LockIcon } from '@/components/icons';
import { ScreenShell } from '@/components/screen-shell';
import { Fonts, MaxContentWidth, Palette } from '@/constants/theme';
import { LEVEL_COUNT, LEVEL_DATA, WORLDS, type World } from '@/game/levels';
import { useGame } from '@/save/game-provider';

const COLUMNS = 5;
const GAP = 8;
const PADDING = 16;
const HEADER = 40;
const HEADER_GAP = 10;
const WORLD_GAP = 22;
const MYSTERY_HEIGHT = 128;
const FOOTER_HEIGHT = 64;

/**
 * Only the worlds the player has reached are listed, then one mystery world (name and levels
 * hidden), then a "more to discover" line: a short list that leaves something to look forward to.
 */
type Item = { kind: 'world'; world: World; index: number } | { kind: 'mystery'; world: World } | { kind: 'more'; worlds: number };

function itemHeight(item: Item, cellHeight: number) {
  return item.kind === 'world' ? worldHeight(item.world, cellHeight) : item.kind === 'mystery' ? MYSTERY_HEIGHT : FOOTER_HEIGHT;
}

/** Every world has a fixed height so the list can jump straight to the current world without measuring. */
function worldHeight(world: World, cellHeight: number) {
  const rows = Math.ceil((world.last - world.first + 1) / COLUMNS);
  return HEADER + HEADER_GAP + rows * cellHeight + (rows - 1) * GAP + WORLD_GAP;
}

type CellProps = { id: number; size: number; height: number; stars: number; locked: boolean; next: boolean; onOpen: (id: number) => void };

/** A light, non-animated level button — there can be hundreds on screen while scrolling. */
const LevelCell = memo(function LevelCell({ id, size, height, stars, locked, next, onOpen }: CellProps) {
  const face = locked ? Palette.locked : next ? Palette.gold : Palette.green;
  const edge = locked ? Palette.lockedDark : next ? Palette.goldDark : Palette.greenDark;
  return (
    <Pressable
      disabled={locked}
      onPress={() => onOpen(id)}
      accessibilityRole="button"
      accessibilityState={{ disabled: locked }}
      accessibilityLabel={locked ? 'Mystery level, locked' : `Level ${id}, ${LEVEL_DATA[id - 1].name}, ${stars} stars`}
      style={({ pressed }) => [
        styles.cell,
        { width: size, height, backgroundColor: face, borderBottomColor: edge },
        pressed && styles.pressed,
      ]}>
      {/* Locked levels keep their number a secret. */}
      <Text
        style={[styles.number, next && styles.numberDark, { fontSize: locked ? size * 0.4 : id >= 1000 ? size * 0.24 : size * 0.3 }]}
        numberOfLines={1}>
        {locked ? '?' : id}
      </Text>
      {locked ? null : (
        <Text style={[styles.stars, { fontSize: size * 0.2 }]}>
          <Text style={styles.starOn}>{'★'.repeat(stars)}</Text>
          <Text style={styles.starOff}>{'★'.repeat(3 - stars)}</Text>
        </Text>
      )}
    </Pressable>
  );
});

type WorldProps = {
  world: World;
  index: number;
  size: number;
  cellHeight: number;
  unlockedLevel: number;
  levelStars: Record<number, number>;
  onOpen: (id: number) => void;
};

const WorldSection = memo(function WorldSection({ world, index, size, cellHeight, unlockedLevel, levelStars, onOpen }: WorldProps) {
  const first = LEVEL_DATA[world.first - 1];
  const locked = world.first > unlockedLevel;
  const ids = Array.from({ length: world.last - world.first + 1 }, (_, i) => world.first + i);
  const earned = ids.reduce((sum, id) => sum + (levelStars[id] ?? 0), 0);

  return (
    <View style={{ height: worldHeight(world, cellHeight) }}>
      <View style={styles.worldHeader}>
        <View style={[styles.worldBadge, { backgroundColor: locked ? Palette.locked : world.color }]}>
          <Text style={styles.worldText} numberOfLines={1}>
            {index + 1}. {world.name}
          </Text>
          <Text style={styles.worldSub}>
            {first.mode === 'gravity' ? 'Gravity' : 'Walk'} · {first.grid[0].length}×{first.grid.length}
          </Text>
        </View>
        <Text style={styles.worldStars}>
          ★ {earned}/{ids.length * 3}
        </Text>
      </View>
      <View style={styles.grid}>
        {ids.map((id) => {
          const stars = levelStars[id] ?? 0;
          return (
            <LevelCell
              key={id}
              id={id}
              size={size}
              height={cellHeight}
              stars={stars}
              locked={id > unlockedLevel}
              next={id === unlockedLevel && !stars}
              onOpen={onOpen}
            />
          );
        })}
      </View>
    </View>
  );
});

/** The next world, still a secret: how many levels and when it opens, but not its name. */
function MysteryWorld({ world }: { world: World }) {
  return (
    <View style={styles.mystery} accessible accessibilityLabel={`Mystery world, beat level ${world.first - 1} to open it`}>
      <View style={styles.mysteryCard}>
        <Text style={styles.mysteryMark}>?</Text>
        <View style={styles.mysteryText}>
          <Text style={styles.mysteryTitle}>Mystery World</Text>
          <Text style={styles.mysterySub}>
            {world.last - world.first + 1} secret levels · beat level {world.first - 1} to open!
          </Text>
        </View>
        <LockIcon size={26} />
      </View>
    </View>
  );
}

export default function LevelSelectScreen() {
  const { save } = useGame();
  const lastOpen = useRef(0);
  const { width } = useWindowDimensions();
  const size = Math.floor((Math.min(width, MaxContentWidth) - PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS);
  const cellHeight = Math.round(size * 0.9);
  const current = Math.min(save.unlockedLevel, LEVEL_COUNT);
  const currentWorld = Math.max(0, WORLDS.findIndex((w) => current >= w.first && current <= w.last));

  const items = useMemo<Item[]>(() => {
    const reached = WORLDS.filter((w) => w.first <= save.unlockedLevel).length;
    const list: Item[] = WORLDS.slice(0, reached).map((world, index) => ({ kind: 'world', world, index }));
    if (reached < WORLDS.length) list.push({ kind: 'mystery', world: WORLDS[reached] });
    if (reached + 1 < WORLDS.length) list.push({ kind: 'more', worlds: WORLDS.length - reached - 1 });
    return list;
  }, [save.unlockedLevel]);

  const offsets = useMemo(() => {
    const out: number[] = [];
    let y = PADDING;
    for (const item of items) {
      out.push(y);
      y += itemHeight(item, cellHeight);
    }
    return out;
  }, [items, cellHeight]);

  const onOpen = (id: number) => {
    // A quick double tap would open the level twice.
    const now = Date.now();
    if (now - lastOpen.current < TAP_GAP_MS) return;
    lastOpen.current = now;
    playSound('tap', save.settings);
    router.push({ pathname: '/play/[id]', params: { id: String(id) } });
  };

  return (
    <ScreenShell title="Select Level">
      <FlatList
        data={items}
        keyExtractor={(item) => (item.kind === 'more' ? 'more' : `${item.kind}-${item.world.first}`)}
        contentContainerStyle={styles.scroll}
        initialScrollIndex={currentWorld}
        getItemLayout={(_, index) => ({ length: itemHeight(items[index], cellHeight), offset: offsets[index], index })}
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        windowSize={5}
        renderItem={({ item }) =>
          item.kind === 'world' ? (
            <WorldSection
              world={item.world}
              index={item.index}
              size={size}
              cellHeight={cellHeight}
              unlockedLevel={save.unlockedLevel}
              levelStars={save.levelStars}
              onOpen={onOpen}
            />
          ) : item.kind === 'mystery' ? (
            <MysteryWorld world={item.world} />
          ) : (
            <Text style={styles.more}>
              + {item.worlds} more {item.worlds === 1 ? 'world' : 'worlds'} to discover… keep playing!
            </Text>
          )
        }
      />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: PADDING, paddingTop: PADDING, paddingBottom: 40 },
  worldHeader: { height: HEADER, marginBottom: HEADER_GAP, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  worldBadge: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 3,
    borderColor: INK,
    flexShrink: 1,
  },
  worldText: { fontFamily: Fonts.heavy, fontSize: 18, color: Palette.white, flexShrink: 1 },
  worldSub: { fontFamily: Fonts.bold, fontSize: 12, color: 'rgba(255,255,255,0.9)' },
  worldStars: { fontFamily: Fonts.heavy, fontSize: 16, color: Palette.outline, marginLeft: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  cell: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 3,
    borderColor: INK,
    borderBottomWidth: 7,
    // Keep a transform at rest: removing one on release crashes React Native 0.86.
    transform: [{ translateY: 0 }],
  },
  pressed: { transform: [{ translateY: 3 }], borderBottomWidth: 4 },
  number: { fontFamily: Fonts.heavy, color: Palette.white, textShadowColor: 'rgba(0,0,0,0.25)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },
  numberDark: { color: Palette.ink, textShadowColor: 'transparent' },
  stars: { letterSpacing: 1, marginTop: -2 },
  starOn: { color: '#FFD23F' },
  starOff: { color: 'rgba(255,255,255,0.45)' },
  mystery: { height: MYSTERY_HEIGHT, paddingBottom: WORLD_GAP, justifyContent: 'center' },
  mysteryCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: INK,
    borderStyle: 'dashed',
    backgroundColor: 'rgba(30,40,70,0.55)',
    paddingHorizontal: 16,
  },
  mysteryMark: { fontFamily: Fonts.heavy, fontSize: 52, color: Palette.gold, textShadowColor: INK, textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 },
  mysteryText: { flex: 1, gap: 2 },
  mysteryTitle: { fontFamily: Fonts.heavy, fontSize: 20, color: Palette.white },
  mysterySub: { fontFamily: Fonts.bold, fontSize: 14, color: 'rgba(255,255,255,0.9)' },
  more: { height: FOOTER_HEIGHT, textAlign: 'center', textAlignVertical: 'center', fontFamily: Fonts.heavy, fontSize: 16, color: Palette.outline },
});
