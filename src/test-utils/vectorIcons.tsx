/**
 * Test double for @expo/vector-icons, whose font loader cannot resolve expo-asset
 * under Jest. Use with:
 *
 *   jest.mock('@expo/vector-icons', () => jest.requireActual('<path>/test-utils/vectorIcons'));
 *
 * Each icon renders an empty View with testID `icon-<name>` (or the testID given).
 */
import React from 'react';
import { View } from 'react-native';

interface IconProps {
    name: string;
    testID?: string;
}

const createIcon = (family: string) => {
    const Icon = ({ name, testID }: IconProps) => <View testID={testID ?? `icon-${name}`} />;
    Icon.displayName = family;
    return Icon;
};

export const Ionicons = createIcon('Ionicons');
export const FontAwesome = createIcon('FontAwesome');
