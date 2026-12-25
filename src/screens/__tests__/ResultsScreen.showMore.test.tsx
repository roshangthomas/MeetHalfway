import { act, fireEvent, screen } from '@testing-library/react-native';
import { ERROR_MESSAGES, RESULTS_COPY } from '../../constants';
import { measureVenues } from '../../services/meetingSearch';
import type { Restaurant } from '../../types';
import { AppError } from '../../utils/errors';
import { logger } from '../../utils/logger';
import { navigationRef, PARTICIPANTS, pinFor, place, renderResults } from '../../test-utils/resultsScreen';

jest.mock('@expo/vector-icons', () => jest.requireActual('../../test-utils/vectorIcons'));
jest.mock('@gorhom/bottom-sheet', () => {
    const { View: MockView } = jest.requireActual<typeof import('react-native')>('react-native');
    return { ...jest.requireActual('@gorhom/bottom-sheet/mock'), __esModule: true, default: MockView };
});
jest.mock('../../components/FilterModal', () => ({ FilterModal: () => null }));
jest.mock('../../services/meetingSearch', () => ({ measureVenues: jest.fn() }));

const mockMeasure = jest.mocked(measureVenues);

const FIRST = [place('alpha', 'Alpha', { score: 3 }), place('bravo', 'Bravo', { score: 1 })];
/** Seven more places: one full batch of five, then two. */
const MORE = Array.from({ length: 7 }, (_, i) => place(`more-${i}`, `More ${i}`, { score: i === 0 ? 5 : 0 }));

const showMoreButton = () => screen.getByRole('button', { name: RESULTS_COPY.SHOW_MORE });
const pressShowMore = () => fireEvent.press(showMoreButton());
const ids = (call: number) => mockMeasure.mock.calls[call][1].map((venue) => venue.id);

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(logger, 'error').mockImplementation(() => undefined);
    mockMeasure.mockImplementation(async (_participants, venues) =>
        MORE.filter((restaurant) => venues.some((venue) => venue.id === restaurant.id)),
    );
});

describe('ResultsScreen show more', () => {
    it('should measure nothing until Show more is pressed', async () => {
        await renderResults(FIRST, MORE);

        expect(showMoreButton()).toBeOnTheScreen();
        expect(mockMeasure).not.toHaveBeenCalled();
    });

    it('should leave the button out when the search found no other places', async () => {
        await renderResults(FIRST, []);

        expect(screen.queryByRole('button', { name: RESULTS_COPY.SHOW_MORE })).toBeNull();
    });

    it('should measure the next five places and rank them with the rest', async () => {
        await renderResults(FIRST, MORE);

        await pressShowMore();

        expect(ids(0)).toEqual(['more-0', 'more-1', 'more-2', 'more-3', 'more-4']);
        expect(mockMeasure.mock.calls[0][0]).toEqual(PARTICIPANTS);
        expect(mockMeasure.mock.calls[0][2]).toBe('driving');
        expect(screen.getByText('7 places in the middle')).toBeOnTheScreen();
        expect(pinFor(1, 'More 0')).toBeOnTheScreen();
        expect(pinFor(2, 'Alpha')).toBeOnTheScreen();
    });

    it('should remove the button once every place is measured', async () => {
        await renderResults(FIRST, MORE);

        await pressShowMore();
        await pressShowMore();

        expect(ids(1)).toEqual(['more-5', 'more-6']);
        expect(screen.getByText('9 places in the middle')).toBeOnTheScreen();
        expect(screen.queryByRole('button', { name: RESULTS_COPY.SHOW_MORE })).toBeNull();
    });

    it('should not start a second lookup while one is running', async () => {
        let finish: (restaurants: Restaurant[]) => void = () => undefined;
        mockMeasure.mockReturnValue(new Promise((resolve) => (finish = resolve)));
        await renderResults(FIRST, MORE);

        await pressShowMore();
        const loading = screen.getByRole('button', { name: RESULTS_COPY.LOADING_MORE });
        expect(loading).toBeDisabled();
        await fireEvent.press(loading);

        expect(mockMeasure).toHaveBeenCalledTimes(1);
        await act(async () => finish(MORE.slice(0, 5)));
        expect(showMoreButton()).toBeEnabled();
    });

    it('should keep the results and offer the same places again after a failure', async () => {
        mockMeasure.mockRejectedValueOnce(new AppError('NETWORK', ERROR_MESSAGES.NETWORK_ERROR));
        await renderResults(FIRST, MORE);

        await pressShowMore();

        expect(screen.getByRole('alert')).toHaveTextContent(ERROR_MESSAGES.NETWORK_ERROR);
        expect(screen.getByText('2 places in the middle')).toBeOnTheScreen();

        await pressShowMore();

        expect(ids(1)).toEqual(ids(0));
        expect(screen.queryByRole('alert')).toBeNull();
        expect(screen.getByText('7 places in the middle')).toBeOnTheScreen();
    });

    it('should stop the lookup when the screen closes', async () => {
        mockMeasure.mockReturnValue(new Promise(() => undefined));
        await renderResults(FIRST, MORE);
        await pressShowMore();

        await act(async () => navigationRef.goBack());

        expect(mockMeasure.mock.calls[0][3]?.signal?.aborted).toBe(true);
    });
});
