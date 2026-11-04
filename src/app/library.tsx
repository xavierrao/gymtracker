import React from 'react'
import { View, Text, StyleSheet, SectionList, Pressable, TextInput } from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { useState, useEffect } from 'react'
import Feather from '@expo/vector-icons/Feather'
import { getLibraryParents, getLibraryVariants, type LibraryParent } from '@/db/database'
import { useTheme } from '@/context/themecontext'
import type { ThemeColors } from '@/utils/theme'

type Section = {
    title: string
    data: LibraryParent[]
}

export default function Library() {
    const router = useRouter()
    const { colors } = useTheme()
    const styles = makeStyles(colors)

    const { day } = useLocalSearchParams<{ day?: string }>()
    const [sections, setSections] = useState<Section[]>([])
    const [search, setSearch] = useState('')
    const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

    useEffect(() => {
        const parents = getLibraryParents()
        const groups: Record<string, LibraryParent[]> = {}
        const initialCollapsed: Record<string, boolean> = {}
        for (const p of parents) {
            if (!groups[p.muscle_group]) groups[p.muscle_group] = []
            groups[p.muscle_group].push(p)
            initialCollapsed[p.muscle_group] = true
        }
        setSections(
            Object.entries(groups).map(([title, data]) => ({ title, data }))
        )
        setCollapsed(initialCollapsed)
    }, [])

    function toggleSection(title: string) {
        setCollapsed(prev => ({ ...prev, [title]: !prev[title] }))
    }

    const isSearching = search.trim().length > 0

    const filtered = sections
        .map(s => {
            const matches = s.data.filter(p =>
                p.name.toLowerCase().includes(search.toLowerCase())
            )
            const isCollapsed = !isSearching && collapsed[s.title]

            return {
                title: s.title,
                data: isCollapsed ? [] : matches,
                hasMatches: matches.length > 0,
            }
        })
        .filter(s => s.hasMatches)

    function handleSelect(parent: LibraryParent) {
        const variants = getLibraryVariants(parent.id)
        const dayParam = day ? `&day=${encodeURIComponent(day)}` : ''
        if (variants.length === 1) {
            router.push(`/configure?variantId=${variants[0].id}&variantName=${encodeURIComponent(variants[0].name)}&type=${variants[0].type}${dayParam}` as any)
        } else {
            router.push(`/variants?parentId=${parent.id}&parentName=${encodeURIComponent(parent.name)}${dayParam}` as any)
        }
    }

    return (
        <View style={styles.container}>
            <TextInput
                style={styles.search}
                placeholder="Search exercises..."
                placeholderTextColor={colors.textMuted}
                value={search}
                onChangeText={setSearch}
                clearButtonMode="while-editing"
            />
            <SectionList
                sections={filtered}
                keyExtractor={item => item.id.toString()}
                renderSectionHeader={({ section }) => {
                    const isCollapsed = !isSearching && collapsed[section.title]
                    return (
                        <Pressable
                            style={styles.sectionHeader}
                            onPress={() => toggleSection(section.title)}
                        >
                            <Text style={styles.sectionTitle}>{section.title}</Text>
                            <Feather
                                name={isCollapsed ? 'chevron-down' : 'chevron-up'}
                                size={16}
                                color={colors.textMuted}
                            />
                        </Pressable>
                    )
                }}
                renderItem={({ item }) => (
                    <Pressable
                        style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                        onPress={() => handleSelect(item)}
                    >
                        <Text style={styles.rowText}>{item.name}</Text>
                        <Text style={styles.chevron}>›</Text>
                    </Pressable>
                )}
                renderSectionFooter={() => <View style={{ height: 8 }} />}
                ListFooterComponent={
                    <Pressable
                        style={styles.customBtn}
                        onPress={() => router.push(`/custom-exercise${day ? `?day=${encodeURIComponent(day)}` : ''}` as any)}
                    >
                        <Text style={styles.customBtnText}>+ Create custom exercise</Text>
                    </Pressable>
                }
            />
        </View>
    )
}

function makeStyles(colors: ThemeColors) {
    return StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: colors.bg,
        },
        search: {
            margin: 16,
            padding: 12,
            borderRadius: 10,
            backgroundColor: colors.inputBg,
            borderWidth: 0.5,
            borderColor: colors.inputBorder,
            fontSize: 15,
            color: colors.text,
        },
        sectionHeader: {
            backgroundColor: colors.surfaceMuted,
            paddingHorizontal: 16,
            paddingVertical: 10,
            borderTopWidth: 0.5,
            borderBottomWidth: 0.5,
            borderColor: colors.divider,
            marginBottom: 4,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
        },
        sectionTitle: {
            fontSize: 12,
            color: colors.textSecondary,
            textTransform: 'uppercase',
            letterSpacing: 0.8,
            fontWeight: '600',
        },
        row: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingVertical: 14,
            paddingHorizontal: 16,
            borderBottomWidth: 0.5,
            borderBottomColor: colors.dividerSoft,
        },
        rowPressed: {
            backgroundColor: colors.surfaceMuted,
        },
        rowText: {
            fontSize: 15,
            color: colors.text,
        },
        chevron: {
            fontSize: 20,
            color: colors.textMuted,
        },
        customBtn: {
            margin: 16,
            padding: 16,
            borderRadius: 12,
            borderWidth: 1.5,
            borderColor: colors.accentText,
            borderStyle: 'dashed',
            alignItems: 'center',
            marginBottom: 32,
        },
        customBtnText: {
            fontSize: 15,
            color: colors.accentText,
            fontWeight: '500',
        },
    })
}