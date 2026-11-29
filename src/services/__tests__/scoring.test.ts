import { ParticipantTravel } from '../../types';
import { scoreVenue } from '../scoring';

const leg = (minutes: number | null): ParticipantTravel => ({
    minutes,
    durationText: minutes === null ? null : `${minutes} mins`,
    distanceMeters: minutes === null ? null : minutes * 1000,
    distanceText: minutes === null ? null : `${minutes} km`,
});

describe('scoreVenue', () => {
    it('should report the spread and mean of complete travel times', () => {
        const result = scoreVenue([leg(10), leg(35), leg(15)], 4);
        expect(result.maxTimeDifference).toBe(25);
        expect(result.averageTravelTime).toBe(20);
    });

    it('should weight fairness 50%, rating 30% and average time 20%', () => {
        // fairness 100 - 25 = 75, rating 3 * 20 = 60, time 100 - 22.5 = 77.5
        expect(scoreVenue([leg(10), leg(35)], 3).score).toBeCloseTo(75 * 0.5 + 60 * 0.3 + 77.5 * 0.2);
    });

    it('should rank a perfectly fair venue above an uneven one with the same rating', () => {
        expect(scoreVenue([leg(20), leg(20)], 4).score).toBeGreaterThan(scoreVenue([leg(5), leg(35)], 4).score);
    });

    it('should return null spread and mean when any travel time is unknown', () => {
        const result = scoreVenue([leg(10), leg(null)], 5);
        expect(result.maxTimeDifference).toBeNull();
        expect(result.averageTravelTime).toBeNull();
    });

    it('should rank incomplete data below a complete venue with a 25-minute gap', () => {
        const incomplete = scoreVenue([leg(10), leg(null)], 5);
        const uneven = scoreVenue([leg(10), leg(35)], 3);
        expect(incomplete.score).toBeLessThan(uneven.score);
    });

    it('should rank incomplete data below even the worst complete venue', () => {
        const incomplete = scoreVenue([leg(null), leg(null)], 5);
        const worst = scoreVenue([leg(0), leg(500)], 1);
        expect(incomplete.score).toBeLessThan(worst.score);
    });

    it('should still order incomplete venues by rating', () => {
        expect(scoreVenue([leg(null), leg(10)], 5).score).toBeGreaterThan(scoreVenue([leg(null), leg(10)], 2).score);
    });

    it('should use a neutral rating of 3 when the rating is unknown', () => {
        expect(scoreVenue([leg(10), leg(20)], null).score).toBe(scoreVenue([leg(10), leg(20)], 3).score);
    });

    it('should treat an empty travel list as incomplete', () => {
        expect(scoreVenue([], 4).maxTimeDifference).toBeNull();
    });

    it('should never produce NaN', () => {
        const scores = [scoreVenue([leg(0), leg(0)], 0), scoreVenue([], null), scoreVenue([leg(null)], null)].map(
            (r) => r.score
        );
        expect(scores.every(Number.isFinite)).toBe(true);
    });
});
