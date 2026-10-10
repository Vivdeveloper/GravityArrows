import { type ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ImageSourcePropType } from 'react-native';

import { Avatar } from '@/components/avatar';
import { LightbulbIcon } from '@/components/icons';
import { BLOCK_RATIO, SPRITES, TILES } from '@/components/game/tile-images';
import { BubbleText } from '@/components/bubble-text';
import { INK } from '@/components/comic-button';
import { ComicPanel, SoundTag, SpeechBubble, Starburst } from '@/components/comic-panel';
import { Panel } from '@/components/panel';
import { ScreenShell } from '@/components/screen-shell';
import { Fonts, MaxContentWidth, Palette } from '@/constants/theme';
import { getSkin } from '@/game/skins';
import { useGame } from '@/save/game-provider';

const ICON = 44;

const STEPS = [
  { color: Palette.red, text: 'Swipe to move. Hold to keep running!' },
  { color: Palette.orange, text: 'Collect all the stars' },
  { color: Palette.green, text: 'Reach the glowing portal' },
];

const ART = 58;

function Block({ source }: { source: ImageSourcePropType }) {
  return <Image source={source} style={{ width: ART / BLOCK_RATIO, height: ART }} resizeMode="contain" />;
}

function Sprite({ source }: { source: ImageSourcePropType }) {
  return <Image source={source} style={{ width: ART, height: ART }} resizeMode="contain" />;
}

const DEMO = ICON + 6;

/** One square of the example maze: the painted tile's top face, with something standing on it. */
function DemoTile({ floor, children }: { floor: ImageSourcePropType; children?: ReactNode }) {
  return (
    <View style={styles.demoTile}>
      <Image source={floor} style={styles.demoFloor} resizeMode="stretch" />
      {children}
    </View>
  );
}

const THINGS = [
  { art: <Sprite source={SPRITES.star} />, title: 'Stars', sound: 'SHINY!', color: '#FFC93C', text: 'Grab every star before the portal opens.' },
  { art: <Block source={TILES.goalOn} />, title: 'Portal', sound: 'WHOOSH!', color: '#36B8F5', text: 'Your goal! It glows when all stars are found.' },
  { art: <Block source={TILES.wallRock} />, title: 'Rocks & trees', sound: 'THUD!', color: '#8D99AE', text: 'Rocks, bushes and trees block the way. Go around.' },
  { art: <Sprite source={SPRITES.key} />, title: 'Keys', sound: 'CLICK!', color: '#FF9F1C', text: 'Each key unlocks one wooden door.' },
  { art: <Block source={TILES.buttonUp} />, title: 'Buttons', sound: 'BOOP!', color: '#FF5A5F', text: 'Step on one to flip the purple gates.' },
  { art: <Block source={TILES.gateClosed} />, title: 'Gates', sound: 'CLANG!', color: '#9B5CF0', text: 'Closed gates block you. Open ones let you pass.' },
  { art: <Sprite source={SPRITES.crate} />, title: 'Crates', sound: 'BONK!', color: '#C98A4B', text: 'Walk into a crate to push it.' },
  { art: <Block source={TILES.ice} />, title: 'Ice', sound: 'WHEEE!', color: '#5CC8F2', text: 'Slippery! You slide until something stops you.' },
  { art: <Block source={TILES.crack} />, title: 'Cracks', sound: 'CRUNCH!', color: '#E07A3A', text: 'Breaks after you step off. Cross it only once!' },
  { art: <Block source={TILES.padRight} />, title: 'Arrow pads', sound: 'ZOOM!', color: '#4CC94C', text: 'Push you the way the arrow points.' },
  { art: <Block source={TILES.spikesUp} />, title: 'Spikes', sound: 'OUCH!', color: '#7B8496', text: 'Pop up every 3rd move. Step back and wait!' },
  { art: <Block source={TILES.spring} />, title: 'Springs', sound: 'BOING!', color: '#F2B21E', text: 'Bounce over the next tile, even water!' },
  { art: <Sprite source={SPRITES.bee} />, title: 'Bees', sound: 'BZZZ!', color: '#FFD23F', text: 'Fly left and right each move. Wait for them to pass.' },
];

export default function HowToPlayScreen() {
  const { save } = useGame();
  const skin = getSkin(save.selectedSkin);
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((Math.min(width, MaxContentWidth) - 32 - 18) / 2);

  return (
    <ScreenShell title="How to Play">
      <ScrollView contentContainerStyle={styles.scroll}>
        <Panel style={styles.panel}>
          <View style={styles.demo} accessible accessibilityLabel="Hero, path, star, portal">
            <DemoTile floor={TILES.grass1}>
              <Avatar skin={skin} size={ICON} />
            </DemoTile>
            <DemoTile floor={TILES.grass0} />
            <DemoTile floor={TILES.grass1} />
            <DemoTile floor={TILES.grass2}>
              <Image source={SPRITES.star} style={{ width: ICON - 4, height: ICON - 4 }} />
            </DemoTile>
            <DemoTile floor={TILES.goalOn} />
          </View>
          {STEPS.map((step, i) => (
            <View key={step.text} style={styles.step}>
              <View style={[styles.num, { backgroundColor: step.color }]}>
                <Text style={styles.numText}>{i + 1}</Text>
              </View>
              <Text style={styles.stepText}>{step.text}</Text>
            </View>
          ))}
        </Panel>

        <Panel style={styles.panel}>
          <Text style={styles.heading}>Gravity mode</Text>
          <View style={styles.gravityRow}>
            <View style={styles.gravityIcons}>
              <Image source={SPRITES.crate} style={{ width: 44, height: 44 }} />
            </View>
            <Text style={[styles.body, styles.wrap]}>
              In the Sky Islands, each swipe points gravity that way. You slide until you hit something, and crates fall
              too! Use walls and crates to stop exactly where you need.
            </Text>
          </View>
        </Panel>

        <View style={styles.caption}>
          <BubbleText size={24} color={INK} outline="#FFFFFF" stroke={0}>
            THINGS YOU WILL FIND!
          </BubbleText>
        </View>
        <View style={styles.grid}>
          {THINGS.map((t, i) => (
            <ComicPanel
              key={t.title}
              color={t.color}
              tilt={i % 2 === 0 ? -1.5 : 1.5}
              style={{ width: cardWidth }}>
              <View style={styles.tag}>
                <SoundTag text={t.sound} tilt={i % 2 === 0 ? -10 : 8} />
              </View>
              <View style={styles.burst} accessible accessibilityLabel={t.title}>
                <Starburst size={ART + 34} />
                <View style={styles.burstArt}>{t.art}</View>
              </View>
              <BubbleText size={22} outline={INK} stroke={3}>
                {t.title}
              </BubbleText>
              <SpeechBubble>{t.text}</SpeechBubble>
            </ComicPanel>
          ))}
        </View>

        <Panel style={styles.panel}>
          <Text style={styles.heading}>Earn stars</Text>
          <Text style={styles.body}>
            Every level you finish gives you a star. Use fewer moves to get all 3! You can take as many moves as you
            like.
          </Text>
          <View style={styles.gravityRow}>
            <View style={[styles.gravityIcons, { backgroundColor: '#FFE9A8' }]}>
              <LightbulbIcon size={34} color="#E0A100" />
            </View>
            <Text style={[styles.body, styles.wrap]}>Stuck? Tap the yellow lightbulb and an arrow shows you where to go!</Text>
          </View>
        </Panel>
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40, gap: 14 },
  panel: { gap: 10 },
  demo: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#E9F7DF',
    borderRadius: 18,
    padding: 8,
  },
  demoTile: {
    width: DEMO,
    height: DEMO,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    overflow: 'hidden',
  },
  // Tile art is a square top face with the cliff side below it; show just the top.
  demoFloor: { position: 'absolute', top: 0, left: 0, width: DEMO, height: DEMO * BLOCK_RATIO },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  num: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: Fonts.heavy, color: Palette.white, fontSize: 22 },
  stepText: { fontFamily: Fonts.bold, fontSize: 20, color: Palette.ink, flexShrink: 1 },
  heading: { fontFamily: Fonts.heavy, fontSize: 22, color: Palette.ink },
  body: { fontFamily: Fonts.regular, fontSize: 16, color: Palette.inkSoft, lineHeight: 22 },
  wrap: { flex: 1 },
  gravityRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  gravityIcons: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#E2F8D8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: {
    alignSelf: 'center',
    backgroundColor: '#FFD21F',
    borderWidth: 4,
    borderColor: INK,
    borderRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginTop: 8,
    transform: [{ rotate: '-2deg' }],
    shadowColor: INK,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 4, height: 4 },
    elevation: 4,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 22, paddingRight: 6 },
  tag: { position: 'absolute', top: 6, right: 6, zIndex: 2 },
  burst: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  burstArt: { position: 'absolute' },
});
