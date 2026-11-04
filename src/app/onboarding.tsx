import { useRef, useState } from 'react'
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Image,
  Dimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '@/context/themecontext'
import type { ThemeColors } from '@/utils/theme'
import { markOnboardingCompleted } from '@/utils/onboarding'
import React from 'react'

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window')

// Phone-frame sizing derives width from height (not the other way around),
// so the frame is guaranteed to fit vertically alongside the title/body/dots
// /button chrome on any device, rather than overflowing on shorter screens.
const FRAME_HEIGHT = Math.min(440, SCREEN_HEIGHT) 
const FRAME_WIDTH = FRAME_HEIGHT * (9 / 19.5)

type Slide = {
  image: any
  title: string
  body: string
  frame?: boolean // set false to skip the phone chrome (e.g. for a screenshot that's already a floating card)
}

// Edit copy/images here — nothing else needs to change to add or reorder
// slides. Each image is a real screenshot, shown inside a phone frame.
const SLIDES: Slide[] = [
  {
    image: require('../../assets/onboarding/home-dashboard.png'),
    title: 'Build your split',
    body: 'Set up your days and exercises once — pick from the library or build your own, then reorder however fits your routine.',
  },
  {
    image: require('../../assets/onboarding/log-screen.png'),
    title: 'Log sets, the smart way',
    body: 'Weight suggestions based on your history, built-in plate math, and a session that picks up right where you left off.',
  },
  {
    image: require('../../assets/onboarding/rest-timer.png'),
    title: 'Rest, uninterrupted',
    body: "Start your rest timer and step away — you'll get notified the moment it's up, even if you've left the app.",
  },
  {
    image: require('../../assets/onboarding/activity-calendar.png'),
    title: 'See it all take shape',
    body: 'Tap any day on your calendar for a full breakdown, with PRs flagged automatically.',
  },
  {
    image: require('../../assets/onboarding/progress-trends.png'),
    title: 'Track your trends',
    body: 'Watch your top set climb over time for every exercise, right from the Progress tab.',
  },
  {
    image: require('../../assets/onboarding/body-weight-chart.png'),
    title: 'Body weight, too',
    body: 'Log your weight and watch the trend — right alongside your workouts, in the same History tab.',
  },
  {
    image: require('../../assets/onboarding/workout-modal.png'),
    title: 'Share the win',
    body: 'Every finished workout gets a shareable summary card — pull one up for any past day, too.',
    frame: false, // already a floating card in the screenshot itself
  },
]

function PhoneFrame({ source, colors }: { source: any; colors: ThemeColors }) {
  const styles = makeFrameStyles(colors)
  return (
    <View style={styles.frame}>
      <View style={styles.notch} />
      <Image source={source} style={styles.screen} resizeMode="cover" />
    </View>
  )
}

export default function Onboarding() {
  const router = useRouter()
  const { replay } = useLocalSearchParams<{ replay?: string }>()
  const isReplay = replay === '1'

  const { colors } = useTheme()
  const styles = makeStyles(colors)

  const scrollRef = useRef<any>(null)
  const [index, setIndex] = useState(0)
  const isLast = index === SLIDES.length - 1

  function goToSlide(i: number) {
    scrollRef.current?.scrollTo({ x: i * SCREEN_WIDTH, animated: true })
    setIndex(i)
  }

  function onScrollEnd(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const i = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH)
    setIndex(i)
  }

  async function finish() {
    if (isReplay) {
      router.back()
      return
    }
    await markOnboardingCompleted()
    // NOTE: point this at wherever your main tabs actually live,
    // e.g. router.replace('/(tabs)') or router.replace('/(tabs)/log').
    router.replace('/(tabs)')
  }

  return (
    <View style={styles.outer}>
      {/* Skip (first launch) / Close (replay) */}
      <View style={styles.topRow}>
        <Pressable hitSlop={12} onPress={finish}>
          {isReplay ? (
            <Ionicons name="close" size={24} color={colors.textSecondary} />
          ) : (
            <Text style={styles.skipText}>Skip</Text>
          )}
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScrollEnd}
        style={styles.scroll}
      >
        {SLIDES.map((slide, i) => (
          <View key={i} style={[styles.slide, { width: SCREEN_WIDTH }]}>
            <Text style={styles.title}>{slide.title}</Text>
            <Text style={styles.body}>{slide.body}</Text>
            <View style={styles.frameWrap}>
              {slide.frame === false ? (
                <Image
                  source={slide.image}
                  style={styles.cardImage}
                  resizeMode="contain"
                />
              ) : (
                <PhoneFrame source={slide.image} colors={colors} />
              )}
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.dotsRow}>
        {SLIDES.map((_, i) => (
          <Pressable key={i} onPress={() => goToSlide(i)} hitSlop={8}>
            <View style={[styles.dot, i === index && styles.dotActive]} />
          </Pressable>
        ))}
      </View>

      <Pressable
        style={styles.nextBtn}
        onPress={() => (isLast ? finish() : goToSlide(index + 1))}
      >
        <Text style={styles.nextBtnText}>
          {isLast ? (isReplay ? 'Done' : 'Get Started') : 'Next'}
        </Text>
      </Pressable>
    </View>
  )
}

function makeFrameStyles(colors: ThemeColors) {
  return StyleSheet.create({
    frame: {
      width: FRAME_WIDTH,
      height: FRAME_HEIGHT,
      borderRadius: 28,
      borderWidth: 6,
      borderColor: colors.cardBorder,
      backgroundColor: colors.bg,
      overflow: 'hidden',
      // Shadow (iOS) + elevation (Android) for a bit of lift off the page.
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.25,
      shadowRadius: 16,
      elevation: 8,
    },
    notch: {
      position: 'absolute',
      top: 0,
      alignSelf: 'center',
      width: '32%',
      height: 16,
      backgroundColor: colors.cardBorder,
      borderBottomLeftRadius: 10,
      borderBottomRightRadius: 10,
      zIndex: 2,
    },
    screen: {
      width: '100%',
      height: '100%',
    },
  })
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    outer: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    topRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      paddingHorizontal: 20,
      paddingTop: 16,
      minHeight: 40,
    },
    skipText: {
      fontSize: 15,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    scroll: {
      flex: 1,
    },
    slide: {
      alignItems: 'center',
      paddingHorizontal: 32,
      paddingTop: 8,
    },
    title: {
      fontSize: 21,
      fontWeight: '700',
      color: colors.text,
      textAlign: 'center',
      marginBottom: 8,
    },
    body: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 20,
      marginBottom: 20,
      paddingHorizontal: 8,
    },
    frameWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardImage: {
      width: FRAME_WIDTH,
      height: FRAME_HEIGHT,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.3,
      shadowRadius: 20,
      elevation: 10,
    },
    dotsRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 8,
      marginTop: 8,
      marginBottom: 20,
    },
    dot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: colors.cardBorder,
    },
    dotActive: {
      width: 20,
      backgroundColor: colors.accent,
    },
    nextBtn: {
      backgroundColor: colors.accent,
      marginHorizontal: 24,
      marginBottom: 32,
      paddingVertical: 15,
      borderRadius: 12,
      alignItems: 'center',
    },
    nextBtnText: {
      color: colors.accentOnFill,
      fontSize: 16,
      fontWeight: '600',
    },
  })
}