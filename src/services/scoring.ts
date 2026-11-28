import { ParticipantTravel } from '../types';

/** Relative weight of each component in the 0–100 ranking score. */
export const SCORE_WEIGHTS = {
    FAIRNESS: 0.5,
    RATING: 0.3,
    TRAVEL_TIME: 0.2,
} as const;

/** Used when a venue has no rating, so unrated venues are neither rewarded nor punished. */
export const NEUTRAL_RATING = 3;

const MAX_COMPONENT_SCORE = 100;
const MAX_RATING = 5;
const RATING_TO_SCORE = MAX_COMPONENT_SCORE / MAX_RATING;
/**
 * Subtracted from venues with unknown travel times. Complete venues score 0–100 and incomplete
 * ones at most RATING weight × 100 − 100 (< 0), so incomplete data always ranks last.
 */
const INCOMPLETE_DATA_PENALTY = MAX_COMPONENT_SCORE;

export interface VenueScore {
    maxTimeDifference: number | null;
    averageTravelTime: number | null;
    score: number;
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const ratingScore = (rating: number | null): number =>
    clamp(rating ?? NEUTRAL_RATING, 0, MAX_RATING) * RATING_TO_SCORE * SCORE_WEIGHTS.RATING;

const completeMinutes = (travel: ParticipantTravel[]): number[] | null => {
    const minutes = travel.map((leg) => leg.minutes);
    if (minutes.length === 0 || minutes.some((value) => value === null)) {
        return null;
    }
    return minutes.filter((value): value is number => value !== null);
};

/**
 * Ranks a venue by fairness (spread of travel times), rating and average travel time.
 * Any unknown travel time makes the spread and mean unknown and ranks the venue below every
 * venue with complete data.
 */
export function scoreVenue(travel: ParticipantTravel[], rating: number | null): VenueScore {
    const minutes = completeMinutes(travel);
    if (!minutes) {
        return {
            maxTimeDifference: null,
            averageTravelTime: null,
            score: ratingScore(rating) - INCOMPLETE_DATA_PENALTY,
        };
    }

    const maxTimeDifference = Math.max(...minutes) - Math.min(...minutes);
    const averageTravelTime = minutes.reduce((sum, value) => sum + value, 0) / minutes.length;
    const fairnessScore = MAX_COMPONENT_SCORE - Math.min(maxTimeDifference, MAX_COMPONENT_SCORE);
    const travelTimeScore = MAX_COMPONENT_SCORE - Math.min(averageTravelTime, MAX_COMPONENT_SCORE);

    return {
        maxTimeDifference,
        averageTravelTime,
        score:
            fairnessScore * SCORE_WEIGHTS.FAIRNESS +
            ratingScore(rating) +
            travelTimeScore * SCORE_WEIGHTS.TRAVEL_TIME,
    };
}
