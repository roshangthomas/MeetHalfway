import React, { useCallback, useMemo, useRef } from 'react';
import { StyleSheet } from 'react-native';
import MapView from 'react-native-maps';
import { MAP_DELTAS, RESULTS_COPY } from '../../constants';
import type { Location, Participant, Restaurant } from '../../types';
import { participantLabel } from '../../utils/searchCopy';
import { fitMapToCoordinates, ParticipantMarker, ResultPin, type MapOverlayInsets } from '../map';

interface ResultsMapProps {
    participants: Participant[];
    /** Places in list order; pin numbers follow this order. */
    restaurants: Restaurant[];
    selectedId: string | null;
    onPinPress: (id: string) => void;
    searchCenter: Location;
    /** Space taken by the summary bar and the sheet, kept clear when framing. */
    overlayInsets: MapOverlayInsets;
}

/** Full-bleed Results map: participant dots and numbered result pins. */
export const ResultsMap = React.memo(function ResultsMap({
    participants,
    restaurants,
    selectedId,
    onPinPress,
    searchCenter,
    overlayInsets,
}: ResultsMapProps) {
    const mapRef = useRef<MapView>(null);
    const initialRegion = useMemo(
        () => ({ ...searchCenter, latitudeDelta: MAP_DELTAS.LATITUDE, longitudeDelta: MAP_DELTAS.LONGITUDE }),
        [searchCenter],
    );
    const participantPoints = useMemo(
        () => participants.flatMap((participant, index) => (participant.location ? [{ index, location: participant.location }] : [])),
        [participants],
    );
    const pins = useMemo(
        () =>
            restaurants.map((restaurant, index) => ({
                id: restaurant.id,
                rank: index + 1,
                coordinate: { latitude: restaurant.latitude, longitude: restaurant.longitude },
                accessibilityLabel: RESULTS_COPY.a11yRank(index + 1, restaurant.name),
            })),
        [restaurants],
    );

    // Frame everyone and every place once, when the map is ready; afterwards the user owns the camera.
    const handleMapReady = useCallback(() => {
        fitMapToCoordinates(
            mapRef.current,
            [...participantPoints.map((point) => point.location), ...pins.map((pin) => pin.coordinate)],
            overlayInsets,
            { animated: false },
        );
    }, [participantPoints, pins, overlayInsets]);

    return (
        <MapView
            ref={mapRef}
            testID="results-map"
            style={StyleSheet.absoluteFill}
            initialRegion={initialRegion}
            onMapReady={handleMapReady}
            pitchEnabled={false}
            rotateEnabled={false}
            toolbarEnabled={false}
            showsUserLocation={false}
        >
            {participantPoints.map(({ index, location }) => (
                <ParticipantMarker
                    key={`participant-${index}`}
                    coordinate={location}
                    colorIndex={index}
                    accessibilityLabel={participantLabel(index, participants.length)}
                />
            ))}
            {pins.map((pin) => (
                <ResultPin
                    key={pin.id}
                    id={pin.id}
                    coordinate={pin.coordinate}
                    rank={pin.rank}
                    isSelected={pin.id === selectedId}
                    accessibilityLabel={pin.accessibilityLabel}
                    onPress={onPinPress}
                />
            ))}
        </MapView>
    );
});
