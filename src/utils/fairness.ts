import { FAIRNESS_THRESHOLDS } from '../constants/map';
import { FairnessLevel, Restaurant } from '../types';

/** `maxTimeDifference` is null when any participant's travel time is unknown. */
export function getFairnessLevel(venue: Pick<Restaurant, 'maxTimeDifference'>): FairnessLevel {
    const difference = venue.maxTimeDifference;
    if (difference === null) {
        return 'unknown';
    }
    if (difference <= FAIRNESS_THRESHOLDS.VERY_FAIR) {
        return 'very-fair';
    }
    if (difference <= FAIRNESS_THRESHOLDS.FAIR) {
        return 'fair';
    }
    return 'uneven';
}
