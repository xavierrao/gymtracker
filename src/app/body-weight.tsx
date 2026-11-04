import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Dimensions } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { LineChart } from 'react-native-gifted-charts'
import { logBodyWeight, getBodyWeights, deleteBodyWeight, type BodyWeightEntry } from '@/db/database'
import { getUnits, formatWeight, type Units } from '@/utils/settings'
import ConfirmDialog from '@/components/confirmdialog'
import { useTheme } from '@/context/themecontext'
import type { ThemeColors } from '@/utils/theme'
import React from 'react'

const SCREEN_WIDTH = Dimensions.get('window').width

function daysSince(dateStr: string): number {
    const then = new Date(dateStr).getTime()
    return Math.floor((Date.now() - then) / (1000 * 60 * 60 * 24))
}

export default function BodyWeight() {
    const { colors } = useTheme()
    const styles = makeStyles(colors)

    const [entries, setEntries] = useState<BodyWeightEntry[]>([])
    const [units, setUnits] = useState<Units>('lbs')
    const [weightInput, setWeightInput] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [deleteTarget, setDeleteTarget] = useState<BodyWeightEntry | null>(null)

    useFocusEffect(
        useCallback(() => {
            refresh()
            getUnits().then(setUnits)
        }, [])
    )

    function refresh() {
        setEntries(getBodyWeights())
    }

    function handleLog() {
        const parsed = parseFloat(weightInput)
        if (!weightInput.trim() || isNaN(parsed) || parsed <= 0) {
            setError('Enter a valid weight first.')
            return
        }
        logBodyWeight(parsed)
        setWeightInput('')
        setError(null)
        refresh()
    }

    function confirmDelete() {
        if (!deleteTarget) return
        deleteBodyWeight(deleteTarget.id)
        setDeleteTarget(null)
        refresh()
    }

    const latest = entries[entries.length - 1] ?? null
    const first = entries[0] ?? null
    const change = latest && first ? latest.weight - first.weight : 0
    const daysSinceLast = latest ? daysSince(latest.logged_at) : null
    const needsWeighIn = daysSinceLast === null || daysSinceLast >= 7

    const points = entries.map(e => ({
        value: e.weight,
        label: new Date(e.logged_at).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' }),
    }))

    const chartWidth = SCREEN_WIDTH - 48

    return (
        <ScrollView style={styles.container}>
            <View style={styles.logRow}>
                <TextInput
                    style={[styles.input, error && styles.inputError]}
                    placeholder="Weight (lbs)"
                    placeholderTextColor={colors.textMuted}
                    value={weightInput}
                    onChangeText={val => {
                        setWeightInput(val)
                        setError(null)
                    }}
                    keyboardType="numeric"
                />
                <Pressable style={styles.logBtn} onPress={handleLog}>
                    <Text style={styles.logBtnText}>Log weight</Text>
                </Pressable>
            </View>
            {error && <Text style={styles.errorText}>{error}</Text>}

            {needsWeighIn && (
                <View style={styles.reminder}>
                    <Text style={styles.reminderText}>
                        {latest
                            ? `It's been ${daysSinceLast} day${daysSinceLast === 1 ? '' : 's'} since your last weigh-in.`
                            : 'Log your first weigh-in to start tracking your trend.'}
                    </Text>
                </View>
            )}

            {entries.length >= 2 && latest && first ? (
                <View style={styles.chartWrap}>
                    <LineChart
                        data={points}
                        width={chartWidth}
                        height={200}
                        color={colors.accent}
                        thickness={2}
                        dataPointsColor={colors.accent}
                        dataPointsRadius={4}
                        startFillColor={colors.accent}
                        endFillColor={colors.bg}
                        startOpacity={0.15}
                        endOpacity={0}
                        areaChart
                        curved
                        yAxisTextStyle={{ color: colors.textSecondary, fontSize: 11 }}
                        xAxisLabelTextStyle={{ color: colors.textSecondary, fontSize: 11 }}
                        rulesColor={colors.dividerSoft}
                        yAxisColor={colors.divider}
                        xAxisColor={colors.divider}
                        noOfSections={4}
                    />

                    <View style={styles.stats}>
                        <View style={styles.stat}>
                            <Text style={styles.statValue}>{formatWeight(latest.weight, units)}</Text>
                            <Text style={styles.statLabel}>Current</Text>
                        </View>
                        <View style={styles.stat}>
                            <Text style={[
                                styles.statValue,
                                change !== 0 && (change > 0 ? styles.statUp : styles.statDown),
                            ]}>
                                {change > 0 ? '+' : ''}{formatWeight(change, units)}
                            </Text>
                            <Text style={styles.statLabel}>Since start</Text>
                        </View>
                    </View>
                </View>
            ) : (
                <View style={styles.emptyChart}>
                    <Text style={styles.emptyChartText}>Log at least two weigh-ins to see a trend.</Text>
                </View>
            )}

            {entries.length > 0 && (
                <>
                    <Text style={styles.historyLabel}>History</Text>
                    {[...entries].reverse().map(e => (
                        <View key={e.id} style={styles.historyRow}>
                            <Text style={styles.historyDate}>
                                {new Date(e.logged_at).toLocaleDateString('en-US', {
                                    weekday: 'short', month: 'short', day: 'numeric',
                                })}
                            </Text>
                            <Text style={styles.historyWeight}>{formatWeight(e.weight, units)}</Text>
                            <Pressable
                                style={styles.deleteBtn}
                                onPress={() => setDeleteTarget(e)}
                                hitSlop={8}
                            >
                                <Text style={styles.deleteBtnText}>×</Text>
                            </Pressable>
                        </View>
                    ))}
                    <View style={{ height: 32 }} />
                </>
            )}

            <ConfirmDialog
                visible={!!deleteTarget}
                title="Delete entry"
                message="Remove this weigh-in from your history?"
                confirmLabel="Delete"
                destructive
                onConfirm={confirmDelete}
                onCancel={() => setDeleteTarget(null)}
            />
        </ScrollView>
    )
}

function makeStyles(colors: ThemeColors) {
    return StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: colors.bg,
            padding: 20,
        },
        logRow: {
            flexDirection: 'row',
            gap: 10,
        },
        input: {
            flex: 1,
            borderWidth: 1,
            borderColor: colors.inputBorder,
            backgroundColor: colors.inputBg,
            borderRadius: 10,
            padding: 14,
            fontSize: 16,
            color: colors.text,
        },
        inputError: {
            borderColor: colors.danger,
        },
        errorText: {
            fontSize: 13,
            color: colors.danger,
            marginTop: 8,
        },
        logBtn: {
            backgroundColor: colors.accent,
            paddingHorizontal: 18,
            borderRadius: 10,
            alignItems: 'center',
            justifyContent: 'center',
        },
        logBtnText: {
            color: colors.accentOnFill,
            fontSize: 15,
            fontWeight: '500',
        },
        reminder: {
            backgroundColor: colors.accentSoft,
            borderRadius: 10,
            padding: 14,
            marginTop: 16,
        },
        reminderText: {
            fontSize: 13,
            color: colors.accentText,
        },
        chartWrap: {
            marginTop: 24,
        },
        emptyChart: {
            marginTop: 32,
            alignItems: 'center',
            padding: 24,
        },
        emptyChartText: {
            fontSize: 14,
            color: colors.textSecondary,
            textAlign: 'center',
        },
        stats: {
            flexDirection: 'row',
            justifyContent: 'space-around',
            marginTop: 20,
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
        statUp: {
            color: colors.accentText,
        },
        statDown: {
            color: colors.danger,
        },
        statLabel: {
            fontSize: 12,
            color: colors.textSecondary,
            marginTop: 2,
        },
        historyLabel: {
            fontSize: 11,
            color: colors.textMuted,
            textTransform: 'uppercase',
            letterSpacing: 0.6,
            marginTop: 32,
            marginBottom: 8,
        },
        historyRow: {
            flexDirection: 'row',
            alignItems: 'center',
            paddingVertical: 12,
            borderTopWidth: 0.5,
            borderTopColor: colors.dividerSoft,
            gap: 12,
        },
        historyDate: {
            fontSize: 14,
            color: colors.text,
            flex: 1,
        },
        historyWeight: {
            fontSize: 14,
            color: colors.textSecondary,
            fontWeight: '500',
            fontFamily: 'monospace',
        },
        deleteBtn: {
            width: 24,
            height: 24,
            alignItems: 'center',
            justifyContent: 'center',
        },
        deleteBtnText: {
            fontSize: 18,
            color: colors.textMuted,
        },
    })
}