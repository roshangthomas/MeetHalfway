import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ImageCarousel } from '../ImageCarousel';

const mockImageProps = jest.fn();

jest.mock('expo-image', () => {
    const { View: MockView } = jest.requireActual<typeof import('react-native')>('react-native');
    const localPhoto = require('../../../assets/placeholder-restaurant.png');
    return {
        Image: (props: { source: unknown; style: StyleProp<ViewStyle>; cachePolicy?: string }) => {
            mockImageProps(props);
            const { source, style } = props;
            return (
                <MockView
                    testID="carousel-photo"
                    nativeID={typeof source === 'string' && source !== localPhoto ? source : undefined}
                    style={style}
                />
            );
        },
    };
});
jest.mock('@expo/vector-icons', () => jest.requireActual('../../test-utils/vectorIcons'));
jest.mock('../../utils/haptics', () => ({ hapticLight: jest.fn() }));

const PHOTOS = [
    'https://example.test/photo-1.jpg',
    'https://example.test/photo-2.jpg',
    'https://example.test/photo-3.jpg',
];

interface CarouselOptions {
    photoUrls?: string[];
    isSaved?: boolean;
    onToggleSave?: () => void;
}

function carousel({ photoUrls = PHOTOS, isSaved = false, onToggleSave = jest.fn() }: CarouselOptions = {}) {
    return <ImageCarousel photoUrls={photoUrls} width={320} isSaved={isSaved} onToggleSave={onToggleSave} />;
}

async function layOut(width: number) {
    await fireEvent(screen.getByTestId('image-carousel'), 'layout', {
        nativeEvent: { layout: { x: 0, y: 0, width, height: 220 } },
    });
}

async function scrollTo(offsetX: number) {
    await fireEvent(screen.getByTestId('image-carousel-pages'), 'momentumScrollEnd', {
        nativeEvent: { contentOffset: { x: offsetX, y: 0 } },
    });
}

const remotePhotos = () => screen.getAllByTestId('carousel-photo').map((image) => image.props.nativeID).filter(Boolean);

describe('ImageCarousel', () => {
    it('should load only the first photo until the user pages', async () => {
        await render(carousel());

        expect(remotePhotos()).toEqual(PHOTOS.slice(0, 1));

        await scrollTo(320);
        expect(remotePhotos()).toEqual(PHOTOS.slice(0, 2));

        await scrollTo(0);
        expect(remotePhotos()).toEqual(PHOTOS.slice(0, 2));

        await scrollTo(640);
        expect(remotePhotos()).toEqual(PHOTOS);
    });

    it('should keep loaded photos in the disk cache so reopening a venue does not download them again', async () => {
        await render(carousel());

        expect(mockImageProps).toHaveBeenCalledWith(expect.objectContaining({ source: PHOTOS[0], cachePolicy: 'disk' }));
    });

    it('should show the placeholder when there are no photos', async () => {
        await render(carousel({ photoUrls: [] }));

        expect(screen.getAllByTestId('carousel-photo')).toHaveLength(1);
        expect(remotePhotos()).toEqual([]);
    });

    describe('paging', () => {
        it('should start on the first photo', async () => {
            await render(carousel());

            expect(screen.getByLabelText('Photo 1 of 3')).toBeOnTheScreen();
        });

        it('should load just one more photo from the next photo button', async () => {
            await render(carousel());

            await fireEvent.press(screen.getByRole('button', { name: 'Next photo' }));

            expect(screen.getByLabelText('Photo 2 of 3')).toBeOnTheScreen();
            expect(remotePhotos()).toEqual(PHOTOS.slice(0, 2));
        });

        it('should load a photo after a drag that settles without momentum', async () => {
            await render(carousel());

            await fireEvent(screen.getByTestId('image-carousel-pages'), 'scrollEndDrag', {
                nativeEvent: { contentOffset: { x: 320, y: 0 } },
            });

            expect(remotePhotos()).toEqual(PHOTOS.slice(0, 2));
        });

        it('should size each photo to the measured width rather than the width passed in', async () => {
            await render(carousel());

            await layOut(200);

            expect(screen.getAllByTestId('carousel-photo')[0]).toHaveStyle({ width: 200 });
        });

        it('should count pages by the measured width', async () => {
            await render(carousel());
            await layOut(200);

            await scrollTo(400);

            expect(screen.getByLabelText('Photo 3 of 3')).toBeOnTheScreen();
            expect(remotePhotos()).toEqual([PHOTOS[0], PHOTOS[2]]);
        });

        it('should move back to the last photo when the list shrinks below the current one', async () => {
            const { rerender } = await render(carousel());
            await scrollTo(640);
            expect(screen.getByLabelText('Photo 3 of 3')).toBeOnTheScreen();

            await rerender(carousel({ photoUrls: PHOTOS.slice(0, 2) }));

            expect(screen.getByLabelText('Photo 2 of 2')).toBeOnTheScreen();
        });

        it('should stay on the clamped photo when the list grows again', async () => {
            const { rerender } = await render(carousel());
            await scrollTo(640);
            await rerender(carousel({ photoUrls: PHOTOS.slice(0, 2) }));

            await rerender(carousel());

            expect(screen.getByLabelText('Photo 2 of 3')).toBeOnTheScreen();
        });
    });

    describe('save toggle', () => {
        it('should be a labelled button that is not selected while unsaved', async () => {
            await render(carousel({ isSaved: false }));

            expect(screen.getByRole('button', { name: 'Save place' })).not.toBeSelected();
        });

        it('should report the selected state while saved', async () => {
            await render(carousel({ isSaved: true }));

            expect(screen.getByRole('button', { name: 'Save place' })).toBeSelected();
        });

        it('should call onToggleSave when pressed', async () => {
            const onToggleSave = jest.fn();
            await render(carousel({ onToggleSave }));

            await fireEvent.press(screen.getByRole('button', { name: 'Save place' }));

            expect(onToggleSave).toHaveBeenCalledTimes(1);
        });
    });
});
