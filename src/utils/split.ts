import { FAIRNESS_THRESHOLDS, SPLIT_COPY } from '../constants';
import { formatMinutes, participantLabel } from './searchCopy';

/**
 * Largest gap (minutes) between the fastest and slowest person that still reads as
 * fair (green gap label): the "very fair" fairness threshold.
 */
export const FAIR_GAP_MAX_MINUTES = FAIRNESS_THRESHOLDS.VERY_FAIR;

/** Smallest segment width, so someone already at the venue keeps a visible sliver. */
const MIN_SEGMENT_FLEX = 1;

/** Anything with a per-person travel time; `ParticipantTravel` fits. */
type TravelTimes = readonly { minutes: number | null }[];

export interface SplitSegment {
    /** Relative width (flex) of this person's part of the bar. */
    flex: number;
    /** Participant index: colour from PARTICIPANT_COLORS when `known`, else GRAY_LIGHT. */
    colorIndex: number;
    known: boolean;
}

export interface TravelSplit {
    /** One segment per person, in participant order (index 0 = the user). */
    segments: SplitSegment[];
    /** Slowest minus fastest, in displayed (rounded) minutes; null if any time is unknown. */
    gapMinutes: number | null;
    /** "Even split" / "{n} min apart"; null if any time is unknown. */
    gapLabel: string | null;
    isEven: boolean;
    /** Gap within FAIR_GAP_MAX_MINUTES: show the gap label in SUCCESS_TEXT. */
    isFair: boolean;
}

const roundedMinutes = (travel: TravelTimes): number[] | null => {
    const minutes: number[] = [];
    for (const { minutes: value } of travel) {
        if (value === null) {
            return null;
        }
        minutes.push(Math.max(0, Math.round(value)));
    }
    return minutes;
};

/** Travel split bar and gap label for one venue. */
export function computeSplit(travel: TravelTimes): TravelSplit {
    const knownFlexes = travel.flatMap(({ minutes }) => (minutes === null ? [] : [Math.max(minutes, MIN_SEGMENT_FLEX)]));
    const unknownFlex =
        knownFlexes.length > 0 ? knownFlexes.reduce((sum, flex) => sum + flex, 0) / knownFlexes.length : MIN_SEGMENT_FLEX;

    const segments = travel.map(({ minutes }, index) => ({
        flex: minutes === null ? unknownFlex : Math.max(minutes, MIN_SEGMENT_FLEX),
        colorIndex: index,
        known: minutes !== null,
    }));

    const minutes = travel.length >= 2 ? roundedMinutes(travel) : null;
    const gapMinutes = minutes === null ? null : Math.max(...minutes) - Math.min(...minutes);

    return {
        segments,
        gapMinutes,
        gapLabel: gapMinutes === null ? null : gapMinutes === 0 ? SPLIT_COPY.EVEN : SPLIT_COPY.apart(gapMinutes),
        isEven: gapMinutes === 0,
        isFair: gapMinutes !== null && gapMinutes <= FAIR_GAP_MAX_MINUTES,
    };
}

/**
 * Per-person labels under the bar. A pair reads "You 14 min" / "Them 16 min"; in a
 * group only the user is named ("You 14 min", "16 min", …). Unknown times show "—".
 */
export function splitMinuteLabels(travel: TravelTimes): string[] {
    const isPair = travel.length <= 2;
    return travel.map(({ minutes }, index) => {
        const minutesText = formatMinutes(minutes);
        return index === 0 || isPair
            ? SPLIT_COPY.personMinutes(participantLabel(index, travel.length), minutesText)
            : minutesText;
    });
}

/** Screen-reader label for the whole split: every person's time, then the gap. */
export function splitAccessibilityLabel(travel: TravelTimes, names: readonly string[] = []): string {
    const people = travel.map(({ minutes }, index) =>
        SPLIT_COPY.a11yPerson(
            names[index] ?? participantLabel(index, travel.length),
            minutes === null ? SPLIT_COPY.A11Y_UNKNOWN : SPLIT_COPY.a11yMinutes(Math.max(0, Math.round(minutes))),
        ),
    );
    const { gapMinutes } = computeSplit(travel);
    if (gapMinutes !== null) {
        people.push(gapMinutes === 0 ? SPLIT_COPY.EVEN : SPLIT_COPY.a11yApart(gapMinutes));
    }
    return people.join(SPLIT_COPY.A11Y_SEPARATOR);
}
