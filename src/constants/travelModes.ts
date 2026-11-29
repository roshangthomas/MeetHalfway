import type { Ionicons } from '@expo/vector-icons';
import type { TravelMode } from '../types';

export interface TravelModeConfig {
    /** Pill and picker label, e.g. "Drive". */
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    /** How the mode reads at the end of a sentence, e.g. "…, by car". */
    phrase: string;
}

/** Display order for travel-mode pickers. */
export const TRAVEL_MODES = ['driving', 'walking', 'bicycling', 'transit'] as const satisfies readonly TravelMode[];

export const TRAVEL_MODE_CONFIG = {
    driving: { label: 'Drive', icon: 'car-outline', phrase: 'by car' },
    walking: { label: 'Walk', icon: 'walk-outline', phrase: 'on foot' },
    bicycling: { label: 'Bike', icon: 'bicycle-outline', phrase: 'by bike' },
    transit: { label: 'Transit', icon: 'train-outline', phrase: 'by transit' },
} as const satisfies Record<TravelMode, TravelModeConfig>;
