
import useTheme from '@/hooks/useTheme'
import { Ionicons } from "@expo/vector-icons"
import { Tabs } from 'expo-router'
import React from 'react'

const _layout = () => {
    const { colors } = useTheme()
    return (
        <Tabs screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: colors.primary,
            tabBarInactiveTintColor: colors.textMuted,
            tabBarStyle: {
                backgroundColor: colors.surface,
                borderTopWidth: 1,
                borderTopColor: colors.border,
                height: 90,
                paddingTop: 20
            },
            tabBarLabelStyle: {
                fontSize: 16,
                fontFamily: "600"
            },
        }}>
            <Tabs.Screen name='index' options={{
                title: "todos",

                tabBarIcon: ({ color, size }) => (
                    <Ionicons name='flash-outline' size={size} color={color} />
                )
            }} />
            <Tabs.Screen name='settings' options={{
                title: "settings",
                tabBarIcon: ({ color, size }) => (
                    <Ionicons name='settings' color={color} size={size} />
                )
            }} />
        </Tabs>
    )
}

export default _layout