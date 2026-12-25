import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { COLORS, RESULTS_COPY, SPACING, TYPE_SCALE } from '../../constants';

/** Shown in the sheet when the filters exclude every place. */
export const NoFilterMatches = React.memo(function NoFilterMatches() {
    return <Text style={styles.empty}>{RESULTS_COPY.NO_FILTER_MATCHES}</Text>;
});

const styles = StyleSheet.create({
    empty: {
        fontSize: TYPE_SCALE.BODY,
        color: COLORS.TEXT_SECONDARY,
        textAlign: 'center',
        paddingHorizontal: SPACING.XL,
        paddingVertical: SPACING.XXL,
    },
});
