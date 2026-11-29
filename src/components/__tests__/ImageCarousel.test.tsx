import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { ImageCarousel } from '../ImageCarousel';

jest.mock('expo-image', () => {
    const { View: MockView } = jest.requireActual<typeof import('react-native')>('react-native');
    return { Image: () => <MockView testID="carousel-photo" /> };
});
jest.mock('@expo/vector-icons', () => ({ FontAwesome: () => null }));

const PHOTOS = [
    'https://example.test/photo-1.jpg',
    'https://example.test/photo-2.jpg',
    'https://example.test/photo-3.jpg',
];

describe('ImageCarousel', () => {
    it('should load only the first photo until the user pages', async () => {
        await render(<ImageCarousel photoUrls={PHOTOS} width={320} isSaved={false} onToggleSave={jest.fn()} />);

        expect(screen.getAllByTestId('carousel-photo')).toHaveLength(1);
    });

    it('should show the placeholder when there are no photos', async () => {
        await render(<ImageCarousel photoUrls={[]} width={320} isSaved={false} onToggleSave={jest.fn()} />);

        expect(screen.getAllByTestId('carousel-photo')).toHaveLength(1);
    });
});
