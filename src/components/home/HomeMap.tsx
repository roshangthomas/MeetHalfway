import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, MAP_DELTAS, SEARCH_PROGRESS_COPY } from '../../constants';
import type { Location, Participant } from '../../types';
import { participantLabel } from '../../utils/searchCopy';
import { fitMapToCoordinates, MidpointMarker, ParticipantMarker, RoutePolylines } from '../map';

/** What the search has found so far, drawn over the map while it runs (2b). */
export interface SearchMapLayers {
    participants: Participant[];
    routeSegments: Location[][];
    searchCenter: Location | null;
}

interface HomeMapProps {
    userLocation: Location | null;
    /** Present while a search runs. */
    search: SearchMapLayers | null;
    /** Height of the sheet or progress card covering the bottom of the map. */
    bottomInset: number;
}

/**
 * Home's full-bleed map: the user's pulsing dot (2a), then each person's route to
 * the halfway point as the search reports them (2b). Reframes when what it shows changes.
 */
export const HomeMap = React.memo(function HomeMap({ userLocation, search, bottomInset }: HomeMapProps) {
    const mapRef = useRef<MapView>(null);
    const insets = useSafeAreaInsets();
    const initialRegion = useMemo(
        () =>
            userLocation
                ? { ...userLocation, latitudeDelta: MAP_DELTAS.LATITUDE, longitudeDelta: MAP_DELTAS.LONGITUDE }
                : undefined,
        [userLocation],
    );

    const people = useMemo(
        () =>
            (search?.participants ?? []).flatMap((participant, index) =>
                participant.location ? [{ index, location: participant.location }] : [],
            ),
        [search?.participants],
    );
    const searchCenter = search?.searchCenter ?? null;
    const routeSegments = search?.routeSegments;

    const frame = useMemo(() => {
        if (!search) return userLocation ? [userLocation] : [];
        const points = [...people.map((person) => person.location), ...(routeSegments ?? []).flat()];
        if (searchCenter) points.push(searchCenter);
        return points.length > 0 ? points : userLocation ? [userLocation] : [];
    }, [search, people, routeSegments, searchCenter, userLocation]);

    const fit = useCallback(() => {
        fitMapToCoordinates(mapRef.current, frame, { top: insets.top, bottom: bottomInset });
    }, [frame, insets.top, bottomInset]);

    useEffect(() => {
        fit();
    }, [fit]);

    if (!initialRegion) {
        return <View style={styles.placeholder} />;
    }

    const showUserDot = people.length === 0;

    return (
        <MapView
            ref={mapRef}
            testID="home-map"
            style={StyleSheet.absoluteFill}
            initialRegion={initialRegion}
            onMapReady={fit}
            pitchEnabled={false}
            rotateEnabled={false}
            toolbarEnabled={false}
            showsUserLocation={false}
        >
            {showUserDot && userLocation && (
                <ParticipantMarker
                    coordinate={userLocation}
                    colorIndex={0}
                    accessibilityLabel={participantLabel(0, 2)}
                    isPulsing={!search}
                />
            )}
            {people.map(({ index, location }) => (
                <ParticipantMarker
                    key={`person-${index}`}
                    coordinate={location}
                    colorIndex={index}
                    accessibilityLabel={participantLabel(index, people.length)}
                />
            ))}
            {routeSegments && routeSegments.length > 0 && <RoutePolylines routeSegments={routeSegments} />}
            {searchCenter && (
                <MidpointMarker coordinate={searchCenter} accessibilityLabel={SEARCH_PROGRESS_COPY.STEP_MIDPOINT} isPulsing />
            )}
        </MapView>
    );
});

const styles = StyleSheet.create({
    placeholder: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        backgroundColor: COLORS.BACKGROUND,
    },
});
