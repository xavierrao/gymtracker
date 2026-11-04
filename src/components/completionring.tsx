import React from 'react'
import Svg, { Circle, Path } from 'react-native-svg'
import { View, Text, StyleSheet } from 'react-native'

type Props = {
    progress: number       // 0 to 1
    size?: number
    strokeWidth?: number
    color: string           // ring color (and fill color when complete)
    trackColor: string      // background track color while in progress
    onColor: string         // color for the checkmark / center label
    label?: string           // optional text shown in the center while in progress
}

export default function CompletionRing({
    progress,
    size = 44,
    strokeWidth = 4,
    color,
    trackColor,
    onColor,
    label,
}: Props) {
    const clamped = Math.max(0, Math.min(1, progress))
    const complete = clamped >= 1
    const radius = size / 2 - strokeWidth
    const circumference = 2 * Math.PI * radius
    const offset = circumference * (1 - clamped)
    const center = size / 2

    if (complete) {
        const p1 = { x: size * 0.30, y: size * 0.52 }
        const p2 = { x: size * 0.43, y: size * 0.65 }
        const p3 = { x: size * 0.70, y: size * 0.35 }
        return (
            <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                <Circle cx={center} cy={center} r={radius} fill={color} />
                <Path
                    d={`M ${p1.x} ${p1.y} L ${p2.x} ${p2.y} L ${p3.x} ${p3.y}`}
                    stroke={onColor}
                    strokeWidth={size * 0.06}
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </Svg>
        )
    }

    return (
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={StyleSheet.absoluteFill}>
                <Circle cx={center} cy={center} r={radius} fill="none" stroke={trackColor} strokeWidth={strokeWidth} />
                <Circle
                    cx={center}
                    cy={center}
                    r={radius}
                    fill="none"
                    stroke={color}
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    transform={`rotate(-90 ${center} ${center})`}
                />
            </Svg>
            {label && (
                <Text style={{ fontSize: size * 0.26, fontWeight: '500', color }}>
                    {label}
                </Text>
            )}
        </View>
    )
}