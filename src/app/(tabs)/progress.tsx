import { useTheme } from '@/context/themecontext'
import { getAllSets, getExercises, totalBarbellWeight, type Exercise, type SetRecord } from '@/db/database'
import { formatWeight, getUnits, type Units } from '@/utils/settings'
import type { ThemeColors } from '@/utils/theme'
import Feather from '@expo/vector-icons/Feather'
import { useFocusEffect } from 'expo-router'
import React from 'react'
import { useCallback, useRef, useState } from 'react'
import { Animated, Dimensions, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { LineChart } from 'react-native-gifted-charts'

const SCREEN_WIDTH = Dimensions.get('window').width
const NOTE_COLOR = '#ff9500'
// Dot sizes. Smaller dots are also smaller tap targets (SVG shapes have no extra touch margin).
const DOT_RADIUS = 5
const DOT_RADIUS_SELECTED = 7

type ChartPoint = {
    value: number
    label: string
    setRecord: SetRecord & { calculatedE1RM: number }
    isFailure: boolean
    hasNote: boolean
    usesE1RM: boolean
}

type ExerciseData = {
    name: string
    isBarbell: boolean
    isBodyweight: boolean
    points: ChartPoint[]
}

function toDisplayWeight(raw: number, units: Units): number {
    if (units === 'kg') return Math.round((raw * 0.453592) / 2.5) * 2.5
    return raw
}

function calculateE1RM(weight: number, reps: number): number {
    if (reps <= 1) return weight
    return weight * (1 + reps / 30)
}

function niceNum(range: number, round: boolean): number {
    if (range <= 0) return 1
    const exponent = Math.floor(Math.log10(range))
    const fraction = range / Math.pow(10, exponent)
    let niceFraction: number
    if (round) {
        if (fraction < 1.5) niceFraction = 1
        else if (fraction < 3) niceFraction = 2
        else if (fraction < 7) niceFraction = 5
        else niceFraction = 10
    } else {
        if (fraction <= 1) niceFraction = 1
        else if (fraction <= 2) niceFraction = 2
        else if (fraction <= 5) niceFraction = 5
        else niceFraction = 10
    }
    return niceFraction * Math.pow(10, exponent)
}

function niceYAxis(maxValue: number, targetSections = 4) {
    if (maxValue <= 0) return { max: targetSections, step: 1, sections: targetSections }
    const step = niceNum(maxValue / targetSections, true)
    const max = Math.ceil(maxValue / step) * step
    const sections = Math.round(max / step)
    return { max, step, sections }
}

function buildChartData(
    sets: SetRecord[],
    exercises: Exercise[],
    units: Units,
): ExerciseData[] {
    const byExercise: Record<string, SetRecord[]> = {}
    for (const set of sets) {
        if (!byExercise[set.exercise]) byExercise[set.exercise] = []
        byExercise[set.exercise].push(set)
    }

    return Object.entries(byExercise)
        .map(([name, exerciseSets]) => {
            const exercise = exercises.find((e: Exercise) => e.name === name)
            const isBarbell = exercise?.type === 'barbell'
            const isBodyweight = exercise?.type === 'bodyweight'

            const byDate: Record<
                string,
                SetRecord & { calculatedE1RM: number; usesE1RM: boolean }
            > = {}

            for (const set of exerciseSets) {
                const date = set.logged_at.slice(0, 10)
                const usesE1RM = !isBodyweight || set.weight > 0
                let score: number

                if (usesE1RM) {
                    const raw = isBarbell ? totalBarbellWeight(set.weight) : set.weight
                    const displayW = toDisplayWeight(raw, units)
                    score = calculateE1RM(displayW, set.reps)
                } else {
                    score = set.reps
                }

                if (!byDate[date] || score > byDate[date].calculatedE1RM) {
                    byDate[date] = { ...set, calculatedE1RM: score, usesE1RM }
                }
            }

            const points: ChartPoint[] = Object.entries(byDate)
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([date, bestSet]) => {
                    const value = Math.round(bestSet.calculatedE1RM)
                    const isFailure = bestSet.to_failure === 1
                    const hasNote = Boolean(bestSet.note && bestSet.note.trim().length > 0)

                    return {
                        value,
                        label: `${parseInt(date.slice(5, 7))}/${parseInt(date.slice(8, 10))}`,
                        setRecord: bestSet,
                        isFailure,
                        hasNote,
                        usesE1RM: bestSet.usesE1RM,
                    }
                })

            return { name, isBarbell, isBodyweight, points }
        })
        .filter(e => e.points.length >= 2)
}

type TapOrigin = { x: number; y: number }

function InfoCard({
    point,
    units,
    isBarbell,
    origin,
    styles,
    colors,
    onClose,
}: {
    point: ChartPoint
    units: Units
    isBarbell: boolean
    origin: TapOrigin
    styles: ReturnType<typeof makeStyles>
    colors: ThemeColors
    onClose: () => void
}) {
    const progress = useRef(new Animated.Value(0)).current
    const dx = useRef(new Animated.Value(0)).current
    const dy = useRef(new Animated.Value(0)).current
    const cardRef = useRef<React.ComponentRef<typeof View>>(null)
    const started = useRef(false)

    // Once laid out, work out how far the card's centre is from the tapped dot,
    // start the card there (tiny + transparent) and spring it into place.
    const handleLayout = () => {
        if (started.current) return
        started.current = true
        cardRef.current?.measure(
            (_x: number, _y: number, w: number, h: number, pageX: number, pageY: number) => {
                dx.setValue(origin.x - (pageX + w / 2))
                dy.setValue(origin.y - (pageY + h / 2))
                Animated.spring(progress, {
                    toValue: 1,
                    friction: 8,
                    tension: 80,
                    useNativeDriver: true,
                }).start()
            },
        )
    }

    const inverse = progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })

    return (
        <Animated.View
            ref={cardRef as any}
            onLayout={handleLayout}
            // taps on the card itself shouldn't dismiss it
            onTouchStart={e => e.stopPropagation()}
            onTouchEnd={e => e.stopPropagation()}
            style={[
                styles.infoCard,
                {
                    opacity: progress.interpolate({
                        inputRange: [0, 0.4],
                        outputRange: [0, 1],
                        extrapolate: 'clamp',
                    }),
                    transform: [
                        { translateX: Animated.multiply(dx, inverse) },
                        { translateY: Animated.multiply(dy, inverse) },
                        { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.15, 1] }) },
                    ],
                },
            ]}
        >
            <View style={styles.infoCardHeader}>
                <Text style={styles.infoCardDate}>
                    {new Date(point.setRecord.logged_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                    })}
                </Text>
                <Pressable hitSlop={8} onPress={onClose}>
                    <Feather name="x" size={14} color={colors.textSecondary} />
                </Pressable>
            </View>
            <View style={styles.infoCardBody}>
                {!point.usesE1RM ? (
                    <Text style={styles.infoCardText}>
                        {point.setRecord.reps} reps
                        {point.isFailure ? ' · Failure' : ''}
                    </Text>
                ) : (
                    <>
                        <Text style={styles.infoCardText}>
                            {formatWeight(
                                isBarbell
                                    ? totalBarbellWeight(point.setRecord.weight)
                                    : point.setRecord.weight,
                                units
                            )} × {point.setRecord.reps} reps
                            {point.isFailure ? ' · Failure' : ''}
                        </Text>
                        <Text style={styles.infoCardE1RM}>e1RM: {formatWeight(point.value, units)}</Text>
                    </>
                )}
            </View>
            {point.setRecord.note ? (
                <Text style={styles.infoCardNote}>"{point.setRecord.note}"</Text>
            ) : null}
        </Animated.View>
    )
}

export default function Progress() {
    const { colors } = useTheme()
    const styles = makeStyles(colors)

    const [data, setData] = useState<ExerciseData[]>([])
    const [exercises, setExercises] = useState<Exercise[]>([])
    const [selected, setSelected] = useState<string | null>(null)
    const [units, setUnits] = useState<Units>('lbs')
    const [dropdownOpen, setDropdownOpen] = useState(false)
    const [selectedPoint, setSelectedPoint] = useState<ChartPoint | null>(null)
    const tapOrigin = useRef<TapOrigin>({ x: 0, y: 0 })
    const selectedAtTouch = useRef<number | string | null>(null)

    const dotHandled = useRef(false)

    const handleTouchStart = (e: any) => {
        tapOrigin.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }
        selectedAtTouch.current = selectedPoint?.setRecord.id ?? null
        dotHandled.current = false
    }

    // Dismiss only if the finger lifted close to where it landed (a tap, not a scroll).
    const handleTouchEnd = (e: any) => {
        const dx = e.nativeEvent.pageX - tapOrigin.current.x
        const dy = e.nativeEvent.pageY - tapOrigin.current.y
        const isTap = Math.hypot(dx, dy) < 10
        if (isTap && !dotHandled.current) setSelectedPoint(null)
    }

    const handleDotPress = (pt: ChartPoint) => {
        dotHandled.current = true
        // tapping the dot that was open closes it; any other dot opens its card
        setSelectedPoint(selectedAtTouch.current === pt.setRecord.id ? null : pt)
    }

    useFocusEffect(
        useCallback(() => {
            getUnits().then(u => {
                const sets = getAllSets()
                const exs = getExercises()
                const built = buildChartData(sets, exs, u)
                setUnits(u)
                setExercises(exs)
                setData(built)
                if (built.length > 0 && !selected) setSelected(built[0].name)
            })
        }, [colors])
    )

    const current = data.find(d => d.name === selected)
    const chartWidth = SCREEN_WIDTH - 64

    // True when at least one point on this exercise uses added weight + Epley e1RM
    const hasE1RM = current ? current.points.some(p => p.usesE1RM) : false

    // Scores use e1RM (weight in user's units) when hasE1RM is true, otherwise raw reps
    const fmtStat = (v: number) => (hasE1RM ? formatWeight(v, units) : String(v))

    if (data.length === 0) {
        return (
            <View style={styles.empty}>
                <Text style={styles.emptyText}>No data yet.</Text>
                <Text style={styles.emptyHint}>
                    Log at least two sessions of an exercise to see a chart.
                </Text>
            </View>
        )
    }

    return (
        <View
            style={styles.container}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
        >
            {/* Dropdown Selector Button */}
            <View style={styles.dropdownBar}>
                <Pressable
                    style={styles.dropdownBtn}
                    onPress={() => {
                        setSelectedPoint(null)
                        setDropdownOpen(true)
                    }}
                >
                    <View style={styles.dropdownBtnContent}>
                        <Text style={styles.dropdownLabel}>Exercise</Text>
                        <Text style={styles.dropdownValue} numberOfLines={1}>
                            {selected ?? 'Select exercise'}
                        </Text>
                    </View>
                    <Feather name="chevron-down" size={18} color={colors.textSecondary} />
                </Pressable>
            </View>

            {current && (
                <ScrollView style={styles.chartWrap}>
                    <Text style={styles.chartTitle}>{current.name}</Text>
                    <Text style={styles.chartSub}>
                        {hasE1RM ? 'Estimated 1RM Strength over time' : 'Best reps over time'}
                    </Text>

                    {/* Fixed-height slot so the chart doesn't jump when the card appears */}
                    <View style={styles.infoSlot}>
                        {selectedPoint ? (
                            <InfoCard
                                key={String(selectedPoint.setRecord.id)}
                                point={selectedPoint}
                                units={units}
                                isBarbell={current.isBarbell}
                                origin={tapOrigin.current}
                                styles={styles}
                                colors={colors}
                                onClose={() => setSelectedPoint(null)}
                            />
                        ) : (
                            <Text style={styles.tapHint}>Tap any point on the chart to inspect set details</Text>
                        )}
                    </View>

                    {(() => {
                        const maxPoint = Math.max(...current.points.map(p => p.value))
                        const yAxis = niceYAxis(maxPoint)
                        const totalPoints = current.points.length
                        const Y_AXIS_WIDTH = 35
                        const spacing = Math.max(
                            24,
                            (chartWidth - Y_AXIS_WIDTH - 32) / Math.max(totalPoints - 1, 1)
                        )

                        const chartData = current.points.map(pt => {
                            const isSel = selectedPoint?.setRecord.id === pt.setRecord.id
                            const r = isSel ? DOT_RADIUS_SELECTED : DOT_RADIUS
                            const size = r * 2
                            return {
                                ...pt,
                                dataPointShape: (pt.isFailure ? 'rectangular' : 'circular') as 'rectangular' | 'circular',
                                // Note points: the tappable dot is filled with the background colour,
                                // and a ring is drawn over it below, so it reads as hollow.
                                dataPointColor: pt.hasNote ? colors.bg : colors.accent,
                                dataPointRadius: r,
                                dataPointWidth: size,
                                dataPointHeight: size,
                                onPress: () => handleDotPress(pt),
                                ...(pt.hasNote
                                    ? {
                                        dataPointLabelWidth: size,
                                        // the library puts the label box's top edge at the dot's centre - 10px;
                                        // shift it so the ring is centred on the dot
                                        dataPointLabelShiftY: 10 - size / 2,
                                        dataPointLabelComponent: () => (
                                            <View
                                                pointerEvents="none"
                                                style={{
                                                    width: size,
                                                    height: size,
                                                    borderRadius: pt.isFailure ? 2 : r,
                                                    borderWidth: 2,
                                                    borderColor: NOTE_COLOR,
                                                }}
                                            />
                                        ),
                                    }
                                    : {}),
                            }
                        })

                        return (
                            <View style={styles.chartContainer}>
                                <LineChart
                                    data={chartData}
                                    width={chartWidth}
                                    height={220}
                                    color={colors.accent}
                                    thickness={2}
                                    startFillColor={colors.accent}
                                    endFillColor={colors.bg}
                                    startOpacity={0.15}
                                    endOpacity={0}
                                    areaChart
                                    dataPointsHeight={DOT_RADIUS * 2}
                                    dataPointsWidth={DOT_RADIUS * 2}
                                    dataPointsRadius={DOT_RADIUS}
                                    dataPointsColor={colors.accent}
                                    yAxisTextStyle={{ color: colors.textSecondary, fontSize: 11 }}
                                    xAxisLabelTextStyle={{ color: colors.textSecondary, fontSize: 11 }}
                                    rulesColor={colors.dividerSoft}
                                    yAxisColor={colors.divider}
                                    xAxisColor={colors.divider}
                                    maxValue={yAxis.max}
                                    stepValue={yAxis.step}
                                    noOfSections={yAxis.sections}
                                    hideDataPoints={false}
                                    initialSpacing={16}
                                    endSpacing={16}
                                    spacing={spacing}
                                />
                            </View>
                        )
                    })()}

                    {/* Legend */}
                    <View style={styles.legendRow}>
                        <View style={styles.legendItem}>
                            <View style={[styles.dotBase, styles.dotNormal]} />
                            <Text style={styles.legendText}>Normal Set</Text>
                        </View>
                        <View style={styles.legendItem}>
                            <View style={[styles.dotBase, styles.dotSquare]} />
                            <Text style={styles.legendText}>To Failure</Text>
                        </View>
                        <View style={styles.legendItem}>
                            <View style={[styles.dotBase, styles.dotNote]} />
                            <Text style={styles.legendText}>Has Note</Text>
                        </View>
                    </View>

                    <View style={styles.stats}>
                        <View style={styles.stat}>
                            <Text style={styles.statValue}>
                                {fmtStat(current.points[0].value)}
                            </Text>
                            <Text style={styles.statLabel}>
                                {hasE1RM ? 'Starting e1RM' : 'Starting reps'}
                            </Text>
                        </View>
                        <View style={styles.stat}>
                            <Text style={styles.statValue}>
                                {fmtStat(Math.max(...current.points.map(p => p.value)))}
                            </Text>
                            <Text style={styles.statLabel}>
                                {hasE1RM ? 'Peak e1RM' : 'Peak reps'}
                            </Text>
                        </View>
                        {(() => {
                            const first = current.points[0].value
                            const last = current.points[current.points.length - 1].value
                            const diff = last - first
                            const isGain = diff >= 0
                            return (
                                <View style={styles.stat}>
                                    <Text style={[styles.statValue, isGain ? styles.statGain : styles.statLoss]}>
                                        {isGain ? '+' : '-'}{fmtStat(Math.abs(diff))}
                                    </Text>
                                    <Text style={styles.statLabel}>{isGain ? 'Gained' : 'Lost'}</Text>
                                </View>
                            )
                        })()}
                    </View>

                    {/* Show Epley formula whenever the exercise has weighted/e1RM points */}
                    {hasE1RM && (
                        <View style={styles.formulaBox}>
                            <Text style={styles.formulaTitle}>EPLEY FORMULA</Text>
                            <Text style={styles.formulaEquation}>
                                (Estimated) e1RM = weight × (1 + reps / 30)
                            </Text>
                        </View>
                    )}
                </ScrollView>
            )}

            {/* Exercise Selection Modal */}
            <Modal
                visible={dropdownOpen}
                transparent
                animationType="slide"
                onRequestClose={() => setDropdownOpen(false)}
            >
                <View style={styles.modalOverlay}>
                    <Pressable
                        style={StyleSheet.absoluteFill}
                        onPress={() => setDropdownOpen(false)}
                    />
                    <View style={styles.sheet}>
                        <View style={styles.sheetHeader}>
                            <Text style={styles.sheetTitle}>Select Exercise</Text>
                            <Pressable onPress={() => setDropdownOpen(false)}>
                                <Feather name="x" size={20} color={colors.textSecondary} />
                            </Pressable>
                        </View>
                        <ScrollView style={styles.sheetList}>
                            {data.map(d => {
                                const isSelected = selected === d.name
                                return (
                                    <Pressable
                                        key={d.name}
                                        style={[styles.sheetItem, isSelected && styles.sheetItemActive]}
                                        onPress={() => {
                                            setSelected(d.name)
                                            setSelectedPoint(null)
                                            setDropdownOpen(false)
                                        }}
                                    >
                                        <Text style={[styles.sheetItemText, isSelected && styles.sheetItemTextActive]}>
                                            {d.name}
                                        </Text>
                                        {isSelected && (
                                            <Feather name="check" size={16} color={colors.accentText} />
                                        )}
                                    </Pressable>
                                )
                            })}
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </View>
    )
}

function makeStyles(colors: ThemeColors) {
    return StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: colors.bg,
        },
        empty: {
            flex: 1,
            backgroundColor: colors.bg,
            alignItems: 'center',
            justifyContent: 'center',
            padding: 40,
        },
        emptyText: {
            fontSize: 17,
            fontWeight: '500',
            color: colors.text,
            marginBottom: 8,
        },
        emptyHint: {
            fontSize: 14,
            color: colors.textSecondary,
            textAlign: 'center',
        },
        dropdownBar: {
            padding: 16,
            borderBottomWidth: 0.5,
            borderBottomColor: colors.divider,
            backgroundColor: colors.bg,
        },
        dropdownBtn: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: colors.surfaceMuted,
            borderRadius: 12,
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderWidth: 1,
            borderColor: colors.cardBorder,
        },
        dropdownBtnContent: {
            flex: 1,
            marginRight: 10,
        },
        dropdownLabel: {
            fontSize: 11,
            color: colors.textMuted,
            textTransform: 'uppercase',
            letterSpacing: 0.5,
            marginBottom: 2,
        },
        dropdownValue: {
            fontSize: 15,
            fontWeight: '500',
            color: colors.text,
        },
        chartWrap: {
            padding: 20,
        },
        chartTitle: {
            fontSize: 18,
            fontWeight: '500',
            color: colors.text,
            marginBottom: 2,
        },
        chartSub: {
            fontSize: 13,
            color: colors.textSecondary,
            marginBottom: 12,
        },
        infoSlot: {
            minHeight: 64,
            marginBottom: 8,
            justifyContent: 'center',
        },
        tapHint: {
            fontSize: 12,
            color: colors.textMuted,
            fontStyle: 'italic',
        },
        infoCard: {
            backgroundColor: colors.surfaceMuted,
            borderRadius: 12,
            padding: 12,
            borderWidth: 1,
            borderColor: colors.cardBorder,
        },
        infoCardHeader: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 4,
        },
        infoCardDate: {
            fontSize: 11,
            color: colors.textMuted,
            textTransform: 'uppercase',
            letterSpacing: 0.5,
        },
        infoCardBody: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'baseline',
        },
        infoCardText: {
            fontSize: 15,
            fontWeight: '600',
            color: colors.text,
            fontFamily: 'monospace',
        },
        infoCardE1RM: {
            fontSize: 13,
            fontWeight: '500',
            color: colors.accentText,
            fontFamily: 'monospace',
        },
        infoCardNote: {
            fontSize: 12,
            color: colors.textSecondary,
            fontStyle: 'italic',
            marginTop: 6,
            paddingTop: 6,
            borderTopWidth: 0.5,
            borderTopColor: colors.dividerSoft,
        },
        chartContainer: {
            marginVertical: 8,
            alignItems: 'center',
            position: 'relative',
        },
        dotBase: {
            width: 12,
            height: 12,
            borderRadius: 6,
        },
        dotNormal: {
            backgroundColor: colors.accent,
        },
        dotSquare: {
            backgroundColor: colors.accent,
            borderRadius: 2,
        },
        dotNote: {
            borderWidth: 2,
            borderColor: NOTE_COLOR,
        },
        legendRow: {
            flexDirection: 'row',
            justifyContent: 'center',
            gap: 16,
            marginTop: 16,
        },
        legendItem: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
        },
        legendText: {
            fontSize: 12,
            color: colors.textSecondary,
        },
        stats: {
            flexDirection: 'row',
            justifyContent: 'space-around',
            marginTop: 24,
            paddingTop: 16,
            borderTopWidth: 0.5,
            borderTopColor: colors.divider,
        },
        stat: {
            alignItems: 'center',
        },
        statValue: {
            fontSize: 17,
            fontWeight: '500',
            color: colors.text,
            fontFamily: 'monospace',
        },
        statGain: {
            color: colors.accentText,
        },
        statLoss: {
            color: colors.danger,
        },
        statLabel: {
            fontSize: 12,
            color: colors.textSecondary,
            marginTop: 2,
        },
        formulaBox: {
            marginTop: 24,
            marginBottom: 48,
            alignItems: 'center',
            padding: 14,
            borderRadius: 12,
            backgroundColor: colors.surfaceMuted,
            borderWidth: 1,
            borderColor: colors.cardBorder,
        },
        formulaTitle: {
            fontSize: 16,
            fontWeight: '700',
            color: colors.textMuted,
            letterSpacing: 1,
            marginBottom: 8,
        },
        formulaEquation: {
            fontSize: 14,
            fontWeight: '600',
            color: colors.accentText,
            fontFamily: 'monospace',
        },
        modalOverlay: {
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.4)',
            justifyContent: 'flex-end',
        },
        sheet: {
            backgroundColor: colors.bg,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            padding: 20,
            maxHeight: '60%',
        },
        sheetHeader: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 16,
            paddingBottom: 8,
            borderBottomWidth: 0.5,
            borderBottomColor: colors.divider,
        },
        sheetTitle: {
            fontSize: 16,
            fontWeight: '600',
            color: colors.text,
        },
        sheetList: {
            marginBottom: 12,
        },
        sheetItem: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingVertical: 12,
            paddingHorizontal: 12,
            borderRadius: 10,
            marginBottom: 4,
        },
        sheetItemActive: {
            backgroundColor: colors.accentSoft,
        },
        sheetItemText: {
            fontSize: 15,
            color: colors.text,
        },
        sheetItemTextActive: {
            color: colors.accentText,
            fontWeight: '500',
        },
    })
}