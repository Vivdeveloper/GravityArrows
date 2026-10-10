import { Easing, withDelay, withSequence, withTiming, type LayoutAnimation } from 'react-native-reanimated';

/**
 * Hand-made enter/exit animations. None of them zoom: things fly, spin, swing and drop instead.
 * Callers pass `undefined` instead when Reduce motion is on.
 */

/** A collected star shoots upward in a spinning arc and fades away. */
export function starCollect(): LayoutAnimation {
  'worklet';
  return {
    initialValues: { opacity: 1, transform: [{ translateY: 0 }, { translateX: 0 }, { rotate: '0deg' }] },
    animations: {
      opacity: withDelay(250, withTiming(0, { duration: 250 })),
      transform: [
        { translateY: withTiming(-46, { duration: 500, easing: Easing.out(Easing.cubic) }) },
        { translateX: withTiming(14, { duration: 500 }) },
        { rotate: withTiming('300deg', { duration: 500, easing: Easing.out(Easing.quad) }) },
      ],
    },
  };
}

/** A picked-up key hops, twirls and drops into the pocket. */
export function keyCollect(): LayoutAnimation {
  'worklet';
  return {
    initialValues: { opacity: 1, transform: [{ translateY: 0 }, { rotate: '0deg' }] },
    animations: {
      opacity: withDelay(300, withTiming(0, { duration: 160 })),
      transform: [
        {
          translateY: withSequence(
            withTiming(-26, { duration: 220, easing: Easing.out(Easing.quad) }),
            withTiming(18, { duration: 240, easing: Easing.in(Easing.quad) }),
          ),
        },
        { rotate: withTiming('-200deg', { duration: 460 }) },
      ],
    },
  };
}

/** Comic "slam": a popup drops in tilted, overshoots and settles straight. */
export function panelSlam(): LayoutAnimation {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: -90 }, { rotate: '-7deg' }] },
    animations: {
      opacity: withTiming(1, { duration: 140 }),
      transform: [
        { translateY: withTiming(0, { duration: 420, easing: Easing.out(Easing.back(2.4)) }) },
        { rotate: withTiming('0deg', { duration: 520, easing: Easing.out(Easing.back(3)) }) },
      ],
    },
  };
}

/** An earned rating star falls in spinning and thuds into place. */
export function starStamp(delay: number) {
  return (): LayoutAnimation => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ translateY: -140 }, { rotate: '-220deg' }] },
      animations: {
        opacity: withDelay(delay, withTiming(1, { duration: 120 })),
        transform: [
          { translateY: withDelay(delay, withTiming(0, { duration: 460, easing: Easing.bounce })) },
          { rotate: withDelay(delay, withTiming('0deg', { duration: 460, easing: Easing.out(Easing.cubic) })) },
        ],
      },
    };
  };
}

/** A cracked tile shudders, then crumbles and drops out of the board. */
export function crackCrumble(): LayoutAnimation {
  'worklet';
  return {
    initialValues: { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0deg' }] },
    animations: {
      opacity: withDelay(260, withTiming(0, { duration: 260 })),
      transform: [
        {
          translateX: withSequence(
            withTiming(-3, { duration: 45 }),
            withTiming(3, { duration: 45 }),
            withTiming(-2, { duration: 45 }),
            withTiming(0, { duration: 45 }),
          ),
        },
        { translateY: withDelay(180, withTiming(34, { duration: 340, easing: Easing.in(Easing.quad) })) },
        { rotate: withDelay(180, withTiming('9deg', { duration: 340 })) },
      ],
    },
  };
}

/** The new look of a changing tile (gate, button, spikes, portal) slides up into place. */
export function tileSwapIn(): LayoutAnimation {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: 8 }] },
    animations: {
      opacity: withTiming(1, { duration: 180 }),
      transform: [{ translateY: withTiming(0, { duration: 220, easing: Easing.out(Easing.back(2)) }) }],
    },
  };
}

/** The old look of a changing tile fades out underneath the new one. */
export function tileSwapOut(): LayoutAnimation {
  'worklet';
  return {
    initialValues: { opacity: 1 },
    animations: { opacity: withTiming(0, { duration: 200 }) },
  };
}
