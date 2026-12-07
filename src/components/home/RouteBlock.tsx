import React, { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BORDER_RADIUS, COLORS, HOME_COPY, MIN_TOUCH_TARGET, SEARCH_COPY, SPACING, TYPE_SCALE } from '../../constants';
import type { ParticipantEntry } from '../../hooks';
import { participantLabel } from '../../utils';
import { participantColor } from '../map';

const DOT_SIZE = 18;
const DOT_BORDER = 3;
const CONNECTOR_DOT = 3;
const CONNECTOR_GAP = 4;
const ROW_PADDING_VERTICAL = 14;
const ROW_PADDING_HORIZONTAL = SPACING.MEDIUM;
const ROW_GAP = 12;
/** Dots sit at the row's left padding; the divider starts where the text starts. */
const DIVIDER_INSET_LEFT = ROW_PADDING_HORIZONTAL + DOT_SIZE + ROW_GAP;
const CONNECTOR_LEFT = ROW_PADDING_HORIZONTAL + DOT_SIZE / 2 - CONNECTOR_DOT / 2;
const CONNECTOR_HEIGHT = 3 * CONNECTOR_DOT + 2 * CONNECTOR_GAP;
const REMOVE_ICON_SIZE = 22;
const PRESSED_OPACITY = 0.6;

/** A person's colour dot, matching their pin on the map. `index` 0 is the user. */
export const ParticipantDot = ({ index }: { index: number }) => {
    const colorStyle = useMemo(() => ({ backgroundColor: participantColor(index) }), [index]);
    return <View style={[styles.dot, colorStyle]} />;
};

/** Divider between rows with the dotted connector running between the dots. */
const RowSeparator = () => (
    <View style={styles.separator}>
        <View style={styles.divider} />
        <View style={styles.connector}>
            <View style={styles.connectorDot} />
            <View style={styles.connectorDot} />
            <View style={styles.connectorDot} />
        </View>
    </View>
);

interface ParticipantRowProps {
    participant: ParticipantEntry;
    /** Position among everyone (the user is 0). */
    position: number;
    participantCount: number;
    canRemove: boolean;
    onEdit: (id: string) => void;
    onRemove: (id: string) => void;
}

const ParticipantRow = React.memo(function ParticipantRow({
    participant,
    position,
    participantCount,
    canRemove,
    onEdit,
    onRemove,
}: ParticipantRowProps) {
    const { id, address } = participant;
    const name = participantLabel(position, participantCount);
    const hasAddress = address.trim().length > 0;
    const handleEdit = useCallback(() => onEdit(id), [onEdit, id]);
    const handleRemove = useCallback(() => onRemove(id), [onRemove, id]);

    // The remove button sits beside the row's button, not inside it: VoiceOver can't
    // reach a button nested in another.
    return (
        <View style={styles.participantRow}>
            <Pressable
                style={({ pressed }) => [styles.row, styles.rowButton, pressed && styles.pressed]}
                onPress={handleEdit}
                accessibilityRole="button"
                accessibilityLabel={HOME_COPY.personRowLabel(name, hasAddress ? address : HOME_COPY.ADD_LOCATION)}
                accessibilityHint={HOME_COPY.EDIT_LOCATION_HINT}
            >
                <ParticipantDot index={position} />
                <View style={styles.rowText}>
                    <Text style={styles.label}>{name}</Text>
                    <Text style={hasAddress ? styles.value : styles.placeholder} numberOfLines={1} ellipsizeMode="tail">
                        {hasAddress ? address : HOME_COPY.ADD_LOCATION}
                    </Text>
                </View>
            </Pressable>
            {canRemove && (
                <Pressable
                    style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
                    onPress={handleRemove}
                    accessibilityRole="button"
                    accessibilityLabel={HOME_COPY.removePerson(name)}
                    accessibilityHint={HOME_COPY.REMOVE_PERSON_HINT}
                >
                    <Ionicons name="close-circle" size={REMOVE_ICON_SIZE} color={COLORS.TEXT_SECONDARY_ON_TINT} />
                </Pressable>
            )}
        </View>
    );
});

interface RouteBlockProps {
    userAddress: string;
    onChangeLocation: () => void;
    participants: ParticipantEntry[];
    /** Opens the address search for one person. */
    onEditParticipant: (id: string) => void;
    onRemoveParticipant: (id: string) => void;
}

/** "You" row plus one row per other person, joined by a dotted connector. Each row opens a picker. */
export const RouteBlock = React.memo(function RouteBlock({
    userAddress,
    onChangeLocation,
    participants,
    onEditParticipant,
    onRemoveParticipant,
}: RouteBlockProps) {
    const participantCount = participants.length + 1;

    return (
        <View style={styles.block}>
            <Pressable
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                onPress={onChangeLocation}
                accessibilityRole="button"
                accessibilityLabel={HOME_COPY.changeLabel(userAddress)}
                accessibilityHint={HOME_COPY.CHANGE_HINT}
            >
                <ParticipantDot index={0} />
                <View style={styles.rowText}>
                    <Text style={styles.label}>{SEARCH_COPY.YOU}</Text>
                    <Text style={styles.value} numberOfLines={1} ellipsizeMode="tail">
                        {userAddress}
                    </Text>
                </View>
                <Text style={styles.change}>{HOME_COPY.CHANGE}</Text>
            </Pressable>
            {participants.map((participant, index) => (
                <React.Fragment key={participant.id}>
                    <RowSeparator />
                    <ParticipantRow
                        participant={participant}
                        position={index + 1}
                        participantCount={participantCount}
                        canRemove={participants.length > 1}
                        onEdit={onEditParticipant}
                        onRemove={onRemoveParticipant}
                    />
                </React.Fragment>
            ))}
        </View>
    );
});

const styles = StyleSheet.create({
    block: {
        backgroundColor: COLORS.BACKGROUND,
        borderRadius: BORDER_RADIUS.XL,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: ROW_GAP,
        paddingVertical: ROW_PADDING_VERTICAL,
        paddingHorizontal: ROW_PADDING_HORIZONTAL,
    },
    participantRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    rowButton: {
        flex: 1,
    },
    pressed: {
        opacity: PRESSED_OPACITY,
    },
    dot: {
        width: DOT_SIZE,
        height: DOT_SIZE,
        borderRadius: DOT_SIZE / 2,
        borderWidth: DOT_BORDER,
        borderColor: COLORS.WHITE,
    },
    rowText: {
        flex: 1,
        gap: SPACING.XS / 2,
    },
    label: {
        fontSize: TYPE_SCALE.LABEL,
        color: COLORS.TEXT_SECONDARY_ON_TINT,
    },
    value: {
        fontSize: TYPE_SCALE.NAME,
        fontWeight: '500',
        color: COLORS.TEXT,
    },
    placeholder: {
        fontSize: TYPE_SCALE.NAME,
        fontWeight: '500',
        color: COLORS.PRIMARY_TEXT,
    },
    change: {
        fontSize: TYPE_SCALE.SECONDARY,
        fontWeight: '600',
        color: COLORS.PRIMARY_TEXT,
    },
    separator: {
        height: StyleSheet.hairlineWidth,
    },
    divider: {
        height: StyleSheet.hairlineWidth,
        marginLeft: DIVIDER_INSET_LEFT,
        marginRight: ROW_PADDING_HORIZONTAL,
        backgroundColor: COLORS.GRAY_LIGHT,
    },
    connector: {
        position: 'absolute',
        left: CONNECTOR_LEFT,
        top: -CONNECTOR_HEIGHT / 2,
        gap: CONNECTOR_GAP,
    },
    connectorDot: {
        width: CONNECTOR_DOT,
        height: CONNECTOR_DOT,
        borderRadius: CONNECTOR_DOT / 2,
        backgroundColor: COLORS.GRAY,
    },
    remove: {
        width: MIN_TOUCH_TARGET,
        height: MIN_TOUCH_TARGET,
        marginRight: SPACING.XS,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
