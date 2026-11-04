import React from 'react'
import { Modal, View, Text, Pressable, StyleSheet } from 'react-native'

export type ActionSheetOption = {
    label: string
    onPress: () => void
    destructive?: boolean
}

type Props = {
    visible: boolean
    title?: string
    options: ActionSheetOption[]
    onCancel: () => void
}

export default function ActionSheet({ visible, title, options, onCancel }: Props) {
    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
            <View style={styles.overlay}>
                <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />

                <View style={styles.sheetWrap}>
                    <View style={styles.sheet}>
                        {title && (
                            <View style={styles.titleWrap}>
                                <Text style={styles.title}>{title}</Text>
                            </View>
                        )}
                        {options.map((opt, i) => (
                            <Pressable
                                key={opt.label}
                                style={({ pressed }) => [
                                    styles.option,
                                    i === options.length - 1 && styles.optionLast,
                                    pressed && styles.optionPressed,
                                ]}
                                onPress={() => {
                                    onCancel()
                                    opt.onPress()
                                }}
                            >
                                <Text style={[styles.optionText, opt.destructive && styles.optionTextDestructive]}>
                                    {opt.label}
                                </Text>
                            </Pressable>
                        ))}
                    </View>

                    <Pressable
                        style={({ pressed }) => [styles.cancelBtn, pressed && styles.cancelBtnPressed]}
                        onPress={onCancel}
                    >
                        <Text style={styles.cancelText}>Cancel</Text>
                    </Pressable>
                </View>
            </View>
        </Modal>
    )
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.35)',
        justifyContent: 'flex-end',
    },
    sheetWrap: {
        padding: 12,
        paddingBottom: 24,
        gap: 10,
    },
    sheet: {
        backgroundColor: '#fff',
        borderRadius: 16,
        overflow: 'hidden',
    },
    titleWrap: {
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderBottomWidth: 0.5,
        borderBottomColor: '#eee',
        backgroundColor: '#fafafa',
    },
    title: {
        fontSize: 12,
        color: '#888',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        textAlign: 'center',
    },
    option: {
        paddingVertical: 16,
        alignItems: 'center',
        borderBottomWidth: 0.5,
        borderBottomColor: '#eee',
    },
    optionLast: {
        borderBottomWidth: 0,
    },
    optionPressed: {
        backgroundColor: '#f5f5f5',
    },
    optionText: {
        fontSize: 16,
        color: '#1D9E75',
        fontWeight: '500',
    },
    optionTextDestructive: {
        color: '#e0453d',
    },
    cancelBtn: {
        backgroundColor: '#fff',
        borderRadius: 16,
        paddingVertical: 16,
        alignItems: 'center',
    },
    cancelBtnPressed: {
        backgroundColor: '#f5f5f5',
    },
    cancelText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#1a1a1a',
    },
})