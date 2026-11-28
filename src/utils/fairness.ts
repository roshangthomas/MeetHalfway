import { FAIRNESS_THRESHOLDS } from '../constants/map';
import { FairnessLevel } from '../types';

/** Accepts any venue-like object; `maxTimeDifference` is null/absent when travel data is incomplete. */
export interface FairnessInput {
    maxTimeDifference?: number | null;
}

export function getFairnessLevel(venue: FairnessInput): FairnessLevel {
    const difference = venue.maxTimeDifference;
    if (difference === null || difference === undefined) {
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
