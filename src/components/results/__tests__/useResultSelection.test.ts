import { act, renderHook } from '@testing-library/react-native';
import { useResultSelection } from '../useResultSelection';

const viewable = (...ids: string[]) => ({
    viewableItems: ids.map((id, index) => ({ item: { id }, key: id, index, isViewable: true })),
    changed: [],
});

const renderSelection = (initialIds: string[]) =>
    renderHook(({ ids }: { ids: string[] }) => useResultSelection(ids), { initialProps: { ids: initialIds } });

describe('useResultSelection', () => {
    it('should select the top result to begin with', async () => {
        const { result } = await renderSelection(['a', 'b', 'c']);

        expect(result.current.selectedId).toBe('a');
    });

    it('should select a result when its pin is tapped', async () => {
        const { result } = await renderSelection(['a', 'b', 'c']);

        await act(async () => result.current.selectFromPin('c'));

        expect(result.current.selectedId).toBe('c');
    });

    it('should select the top visible row once the user scrolls the list', async () => {
        const { result } = await renderSelection(['a', 'b', 'c']);

        await act(async () => {
            result.current.onListDragStart();
            result.current.onViewableItemsChanged(viewable('b', 'c'));
        });

        expect(result.current.selectedId).toBe('b');
    });

    it('should keep a tapped pin selected while the list scrolls to it', async () => {
        const { result } = await renderSelection(['a', 'b', 'c']);

        await act(async () => {
            result.current.selectFromPin('c');
            result.current.onViewableItemsChanged(viewable('b', 'c'));
        });

        expect(result.current.selectedId).toBe('c');
    });

    it('should keep the same identity for the viewability callback across renders', async () => {
        const { result, rerender } = await renderSelection(['a', 'b']);
        const first = result.current.onViewableItemsChanged;

        await rerender({ ids: ['b', 'a'] });

        expect(result.current.onViewableItemsChanged).toBe(first);
    });

    it('should fall back to the top result when the selected one is filtered out', async () => {
        const { result, rerender } = await renderSelection(['a', 'b', 'c']);
        await act(async () => result.current.selectFromPin('c'));

        await rerender({ ids: ['a', 'b'] });

        expect(result.current.selectedId).toBe('a');
    });

    it('should go back to the top result when reset', async () => {
        const { result } = await renderSelection(['a', 'b', 'c']);
        await act(async () => result.current.selectFromPin('c'));

        await act(async () => result.current.resetSelection());

        expect(result.current.selectedId).toBe('a');
    });

    it('should select nothing when there are no results', async () => {
        const { result } = await renderSelection([]);

        expect(result.current.selectedId).toBeNull();
    });
});
