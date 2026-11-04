import React from 'react'
import { View, Text, StyleSheet, Pressable } from 'react-native'
import { useRouter } from 'expo-router'
import { useState, useEffect } from 'react'
import DraggableFlatList, { RenderItemParams, ScaleDecorator } from 'react-native-draggable-flatlist'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { getDays, reorderDays } from '@/db/database'
import { useTheme } from '@/context/themecontext'
import type { ThemeColors } from '@/utils/theme'

export default function ReorderDays() {
    const router = useRouter()
    const { colors } = useTheme()
    const styles = makeStyles(colors)
    const [days, setDays] = useState<string[]>([])

    useEffect(() => {
        setDays(getDays())
    }, [])

    function handleSave(data: string[]) {
        reorderDays(data)
        router.back()
    }

    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <View style={styles.container}>
                <Text style={styles.hint}>Hold and drag to reorder</Text>
                <DraggableFlatList
                    data={days}
                    keyExtractor={item => item}
                    onDragEnd={({ data }) => setDays(data)}
                    renderItem={({ item, drag, isActive }: RenderItemParams<string>) => (
                        <ScaleDecorator>
                            <Pressable
                                onLongPress={drag}
                                style={[styles.row, isActive && styles.rowActive]}
                            >
                                <Text style={styles.handle}>☰</Text>
                                <Text style={styles.name}>{item}</Text>
                            </Pressable>
                        </ScaleDecorator>
                    )}
                />
                <Pressable
                    style={styles.saveBtn}
                    onPress={() => handleSave(days)}
                >
                    <Text style={styles.saveBtnText}>Save order</Text>
                </Pressable>
            </View>
        </GestureHandlerRootView>
    )
}

function makeStyles(colors: ThemeColors) {
    return StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: colors.bg,
        },
        hint: {
            fontSize: 13,
            color: colors.textSecondary,
            textAlign: 'center',
            paddingVertical: 12,
            borderBottomWidth: 0.5,
            borderBottomColor: colors.divider,
        },
        row: {
            flexDirection: 'row',
            alignItems: 'center',
            padding: 16,
            borderBottomWidth: 0.5,
            borderBottomColor: colors.dividerSoft,
            backgroundColor: colors.bg,
            gap: 12,
        },
        rowActive: {
            backgroundColor: colors.accentSoft,
            shadowColor: '#000',
            shadowOpacity: 0.1,
            shadowRadius: 8,
            elevation: 4,
        },
        handle: {
            fontSize: 18,
            color: colors.textMuted,
        },
        name: {
            fontSize: 15,
            color: colors.text,
            flex: 1,
        },
        saveBtn: {
            margin: 16,
            padding: 16,
            backgroundColor: colors.accent,
            borderRadius: 12,
            alignItems: 'center',
            marginBottom: 32,
        },
        saveBtnText: {
            color: colors.accentOnFill,
            fontSize: 16,
            fontWeight: '500',
        },
    })
}