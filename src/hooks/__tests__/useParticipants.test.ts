import { act, renderHook } from '@testing-library/react-native';
import { useParticipants } from '../useParticipants';
import { MAX_PARTICIPANTS } from '../../constants';

describe('MAX_PARTICIPANTS', () => {
    it('should allow the user plus up to three others', () => {
        expect(MAX_PARTICIPANTS).toBe(4);
    });
});

describe('useParticipants', () => {
    it('should start with one empty participant', async () => {
        const { result } = await renderHook(() => useParticipants());

        expect(result.current.participants).toHaveLength(1);
        expect(result.current.participants[0]).toEqual({
            id: expect.any(String),
            address: '',
            placeId: null,
            sessionToken: null,
        });
    });

    it('should stop allowing additions once three others have been added', async () => {
        const { result } = await renderHook(() => useParticipants());

        await act(async () => result.current.add());
        expect(result.current.canAdd).toBe(true);
        await act(async () => result.current.add());

        expect(result.current.participants).toHaveLength(3);
        expect(result.current.canAdd).toBe(false);
        await act(async () => result.current.add());
        expect(result.current.participants).toHaveLength(3);
    });

    it('should give every participant a distinct id', async () => {
        const { result } = await renderHook(() => useParticipants());
        await act(async () => result.current.add());
        await act(async () => result.current.add());

        const ids = result.current.participants.map((p) => p.id);
        expect(new Set(ids).size).toBe(3);
    });

    it('should keep the other participants ids and values when a middle participant is removed', async () => {
        const { result } = await renderHook(() => useParticipants());
        await act(async () => result.current.add());
        await act(async () => result.current.add());
        const [first, middle, last] = result.current.participants;
        await act(async () => result.current.update(first.id, { address: 'First St', placeId: 'place-1', sessionToken: 'token-1' }));
        await act(async () => result.current.update(last.id, { address: 'Last Ave' }));

        await act(async () => result.current.remove(middle.id));

        expect(result.current.participants).toEqual([
            { id: first.id, address: 'First St', placeId: 'place-1', sessionToken: 'token-1' },
            { id: last.id, address: 'Last Ave', placeId: null, sessionToken: null },
        ]);
        expect(result.current.canAdd).toBe(true);
    });

    it('should never remove the last remaining participant', async () => {
        const { result } = await renderHook(() => useParticipants());
        const [only] = result.current.participants;

        await act(async () => result.current.remove(only.id));

        expect(result.current.participants).toHaveLength(1);
    });

    it('should update only the matching participant and never change its id', async () => {
        const { result } = await renderHook(() => useParticipants());
        await act(async () => result.current.add());
        const [first, second] = result.current.participants;

        await act(async () => result.current.update(second.id, { id: 'hijacked', address: '2 Second St' }));

        expect(result.current.participants).toEqual([
            first,
            { id: second.id, address: '2 Second St', placeId: null, sessionToken: null },
        ]);
    });

    it('should report incomplete while any address is blank or whitespace', async () => {
        const { result } = await renderHook(() => useParticipants());
        expect(result.current.isComplete).toBe(false);
        await act(async () => result.current.add());
        const [first, second] = result.current.participants;

        await act(async () => result.current.update(first.id, { address: '1 First St' }));
        await act(async () => result.current.update(second.id, { address: '   ' }));
        expect(result.current.isComplete).toBe(false);

        await act(async () => result.current.update(second.id, { address: '2 Second St' }));
        expect(result.current.isComplete).toBe(true);
    });
});
