import { useCallback, useRef, useState } from 'react';

type SelectionSource = 'list' | 'pin';

/** The parts of a FlatList viewability token this hook reads. */
interface ViewableRow {
    item: unknown;
    index?: number | null;
    isViewable: boolean;
}

interface ViewableItemsInfo {
    viewableItems: ViewableRow[];
}

const rowId = (item: unknown): string | null =>
    typeof item === 'object' && item !== null && 'id' in item && typeof item.id === 'string' ? item.id : null;

export interface ResultSelection {
    /** Highlighted row and blue pin: the chosen result, else the top of the list. */
    selectedId: string | null;
    /** A pin was tapped: select it and ignore list scrolling until the user drags the list. */
    selectFromPin: (id: string) => void;
    /** Pass to the list's `onScrollBeginDrag`: from now on the top visible row is selected. */
    onListDragStart: () => void;
    /** Pass to the list's `onViewableItemsChanged` (stable identity, as FlatList requires). */
    onViewableItemsChanged: (info: ViewableItemsInfo) => void;
    /** Back to the top result (after re-sorting or filtering). */
    resetSelection: () => void;
}

/**
 * Selection shared by the map pins and the result rows. Tapping a pin selects its
 * row; scrolling the list selects the top visible row. A pin tap wins over the
 * scroll it triggers, until the user drags the list themselves.
 */
export function useResultSelection(visibleIds: readonly string[]): ResultSelection {
    const [chosenId, setChosenId] = useState<string | null>(null);
    const sourceRef = useRef<SelectionSource>('list');

    const selectFromPin = useCallback((id: string) => {
        sourceRef.current = 'pin';
        setChosenId(id);
    }, []);

    const onListDragStart = useCallback(() => {
        sourceRef.current = 'list';
    }, []);

    const onViewableItemsChanged = useCallback(({ viewableItems }: ViewableItemsInfo) => {
        if (sourceRef.current !== 'list') {
            return;
        }
        const topRow = viewableItems
            .filter((token) => token.isViewable && typeof token.index === 'number')
            .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))[0];
        const id = topRow ? rowId(topRow.item) : null;
        if (id !== null) {
            setChosenId(id);
        }
    }, []);

    const resetSelection = useCallback(() => {
        sourceRef.current = 'list';
        setChosenId(null);
    }, []);

    const selectedId = chosenId !== null && visibleIds.includes(chosenId) ? chosenId : (visibleIds[0] ?? null);

    return { selectedId, selectFromPin, onListDragStart, onViewableItemsChanged, resetSelection };
}
