/**
 * Jest stand-in for react-native-maps, which needs its native TurboModule at import.
 * Jest picks this file up automatically (root __mocks__ next to node_modules).
 *
 * Map children render as plain Views that keep their props, so tests can query
 * markers by accessibility label and read props such as `coordinate`. The map ref
 * exposes the imperative methods the app calls, as jest.fn()s per instance.
 */
import React, { forwardRef, useImperativeHandle, useMemo } from 'react';
import { View, type ViewProps } from 'react-native';

export const PROVIDER_DEFAULT = undefined;
export const PROVIDER_GOOGLE = 'google';

export interface MockMapViewMethods {
    fitToCoordinates: jest.Mock;
    animateToRegion: jest.Mock;
    animateCamera: jest.Mock;
    getCamera: jest.Mock;
}

type MockProps = ViewProps & { children?: React.ReactNode; [prop: string]: unknown };

const MapView = forwardRef<MockMapViewMethods, MockProps>(function MockMapView(props, ref) {
    const methods = useMemo<MockMapViewMethods>(
        () => ({
            fitToCoordinates: jest.fn(),
            animateToRegion: jest.fn(),
            animateCamera: jest.fn(),
            getCamera: jest.fn(() => Promise.resolve({ center: { latitude: 0, longitude: 0 }, zoom: 0, heading: 0, pitch: 0 })),
        }),
        [],
    );
    useImperativeHandle(ref, () => methods, [methods]);
    return <View {...props} />;
});

const createMapChild = (displayName: string) => {
    const MapChild = (props: MockProps) => <View {...props} />;
    MapChild.displayName = displayName;
    return MapChild;
};

export const Marker = createMapChild('Marker');
export const Polyline = createMapChild('Polyline');
export const Circle = createMapChild('Circle');
export const Polygon = createMapChild('Polygon');
export const Callout = createMapChild('Callout');

export default MapView;
