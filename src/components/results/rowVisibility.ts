/**
 * Whether a result row is actually on screen. Below its top snap point the sheet
 * keeps the list laid out at full (90%) height and only part of it shows, so
 * FlatList viewability can't tell; these work it out from the sheet geometry.
 */

/** Height of the list area that shows: the sheet at this snap point, minus its handle and header. */
export function visibleListHeight({
    containerHeight,
    snapFraction,
    handleHeight,
    headerHeight,
}: {
    containerHeight: number;
    snapFraction: number;
    handleHeight: number;
    headerHeight: number;
}): number {
    return Math.max(0, containerHeight * snapFraction - handleHeight - headerHeight);
}

/** Distance from the top of the list content to row `index`. */
export function rowTopOffset(
    index: number,
    rowIds: readonly string[],
    rowHeights: ReadonlyMap<string, number>,
    fallbackHeight: number,
): number {
    return rowIds.slice(0, index).reduce((top, id) => top + (rowHeights.get(id) ?? fallbackHeight), 0);
}

/** True when the whole row lies inside the visible part of the list. */
export function isRowFullyVisible({
    rowTop,
    rowHeight,
    listOffset,
    visibleListHeight: visibleHeight,
}: {
    rowTop: number;
    rowHeight: number;
    listOffset: number;
    visibleListHeight: number;
}): boolean {
    const topOnScreen = rowTop - listOffset;
    return topOnScreen >= 0 && topOnScreen + rowHeight <= visibleHeight;
}
