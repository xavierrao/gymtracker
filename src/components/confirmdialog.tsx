import React from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'

type Props = {
    visible: boolean
    title: string
    message?: string
    confirmLabel?: string
    cancelLabel?: string
    destructive?: boolean
    onConfirm: () => void
    onCancel: () => void
}

export default function ConfirmDialog({
    visible,
    title,
    message,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    destructive = false,
    onConfirm,
    onCancel,
}: Props) {
    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
            <View style={styles.overlay}>
                <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />

                <View style={styles.card}>
                    <Text style={styles.title}>{title}</Text>
                    {message && <Text style={styles.message}>{message}</Text>}

                    <View style={styles.btnRow}>
                        <Pressable
                            style={({ pressed }) => [styles.btn, styles.cancelBtn, pressed && styles.btnPressed]}
                            onPress={onCancel}
                        >
                            <Text style={styles.cancelText}>{cancelLabel}</Text>
                        </Pressable>
                        <Pressable
                            style={({ pressed }) => [
                                styles.btn,
                                destructive ? styles.destructiveBtn : styles.confirmBtn,
                                pressed && styles.btnPressed,
                            ]}
                            onPress={onConfirm}
                        >
                            <Text style={destructive ? styles.destructiveText : styles.confirmText}>
                                {confirmLabel}
                            </Text>
                        </Pressable>
                    </View>
                </View>
            </View>
        </Modal>
    )
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.35)',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
    },
    card: {
        width: '100%',
        maxWidth: 340,
        backgroundColor: '#fff',
        borderRadius: 18,
        padding: 24,
    },
    title: {
        fontSize: 17,
        fontWeight: '600',
        color: '#1a1a1a',
        marginBottom: 8,
        textAlign: 'center',
    },
    message: {
        fontSize: 14,
        color: '#888',
        textAlign: 'center',
        lineHeight: 20,
        marginBottom: 20,
    },
    btnRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 8,
    },
    btn: {
        flex: 1,
        paddingVertical: 13,
        borderRadius: 12,
        alignItems: 'center',
    },
    btnPressed: {
        opacity: 0.85,
    },
    cancelBtn: {
        backgroundColor: '#f5f5f5',
    },
    cancelText: {
        fontSize: 15,
        fontWeight: '500',
        color: '#555',
    },
    confirmBtn: {
        backgroundColor: '#1D9E75',
    },
    confirmText: {
        fontSize: 15,
        fontWeight: '500',
        color: '#fff',
    },
    destructiveBtn: {
        backgroundColor: '#e0453d',
    },
    destructiveText: {
        fontSize: 15,
        fontWeight: '500',
        color: '#fff',
    },
})