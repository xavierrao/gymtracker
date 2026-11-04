import React from 'react'
import { View, Text, StyleSheet, Pressable, FlatList } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { getLibraryVariants, type LibraryVariant } from '@/db/database'
import { useTheme } from '@/context/themecontext'
import type { ThemeColors } from '@/utils/theme'

export default function Variants() {
    const { parentId, parentName, day } = useLocalSearchParams<{ parentId: string; parentName: string; day?: string }>()
    const router = useRouter()
    const { colors } = useTheme()
    const styles = makeStyles(colors)
    const [variants, setVariants] = useState<LibraryVariant[]>([])

    useEffect(() => {
        setVariants(getLibraryVariants(parseInt(parentId)))
    }, [])

    return (
        <View style={styles.container}>
            <Text style={styles.heading}>{parentName}</Text>
            <FlatList
                data={variants}
                keyExtractor={item => item.id.toString()}
                renderItem={({ item }) => (
                    <Pressable
                        style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                        onPress={() => router.push(
                            `/configure?variantId=${item.id}&variantName=${encodeURIComponent(item.name)}&type=${item.type}${day ? `&day=${encodeURIComponent(day)}` : ''}` as any
                        )}
                    >
                        <View>
                            <Text style={styles.rowText}>{item.name}</Text>
                            <Text style={styles.rowSub}>{item.type}</Text>
                        </View>
                        <Text style={styles.chevron}>›</Text>
                    </Pressable>
                )}
                ItemSeparatorComponent={() => <View style={styles.separator} />}
            />
        </View>
    )
}

function makeStyles(colors: ThemeColors) {
    return StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: colors.bg,
            padding: 16,
        },
        heading: {
            fontSize: 22,
            fontWeight: '500',
            color: colors.text,
            marginBottom: 20,
        },
        row: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingVertical: 14,
        },
        rowPressed: {
            opacity: 0.6,
        },
        rowText: {
            fontSize: 15,
            color: colors.text,
        },
        rowSub: {
            fontSize: 12,
            color: colors.textSecondary,
            marginTop: 2,
            textTransform: 'capitalize',
        },
        chevron: {
            fontSize: 20,
            color: colors.textMuted,
        },
        separator: {
            height: 0.5,
            backgroundColor: colors.dividerSoft,
        },
    })
}