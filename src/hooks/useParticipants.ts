import { useCallback, useMemo, useState } from 'react';
import { MAX_PARTICIPANTS } from '../constants';

/** One of the other people in the search (the user is not in this list). */
export interface ParticipantEntry {
    /** Stable identity, used as the React key so rows keep their state when others are removed. */
    id: string;
    address: string;
    placeId: string | null;
    /** Autocomplete session token of the selected prediction, consumed by the search. */
    sessionToken: string | null;
}

export interface UseParticipantsResult {
    participants: ParticipantEntry[];
    add: () => void;
    remove: (id: string) => void;
    update: (id: string, patch: Partial<ParticipantEntry>) => void;
    canAdd: boolean;
    /** True when every participant has a non-blank address. */
    isComplete: boolean;
}

const MAX_OTHERS = MAX_PARTICIPANTS - 1;
const MIN_OTHERS = 1;

let nextParticipantId = 0;

const createParticipant = (): ParticipantEntry => {
    nextParticipantId += 1;
    return { id: `participant-${nextParticipantId}`, address: '', placeId: null, sessionToken: null };
};

/** Owns the list of other participants for a meeting search. */
export function useParticipants(): UseParticipantsResult {
    const [participants, setParticipants] = useState<ParticipantEntry[]>(() => [createParticipant()]);

    const add = useCallback(() => {
        setParticipants((prev) => (prev.length < MAX_OTHERS ? [...prev, createParticipant()] : prev));
    }, []);

    const remove = useCallback((id: string) => {
        setParticipants((prev) => (prev.length > MIN_OTHERS ? prev.filter((p) => p.id !== id) : prev));
    }, []);

    const update = useCallback((id: string, patch: Partial<ParticipantEntry>) => {
        setParticipants((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch, id: p.id } : p)));
    }, []);

    const isComplete = useMemo(
        () => participants.every((p) => p.address.trim().length > 0),
        [participants]
    );

    return {
        participants,
        add,
        remove,
        update,
        canAdd: participants.length < MAX_OTHERS,
        isComplete,
    };
}
