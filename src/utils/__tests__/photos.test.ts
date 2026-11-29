import { buildPhotoUrl } from '../photos';

const PHOTO_NAME = 'places/ChIJabc/photos/AelY_xyz';

describe('buildPhotoUrl', () => {
    it('should build a Places API (New) media URL with an 800px default width', () => {
        expect(buildPhotoUrl(PHOTO_NAME)).toMatch(
            /^https:\/\/places\.googleapis\.com\/v1\/places\/ChIJabc\/photos\/AelY_xyz\/media\?maxWidthPx=800&key=/
        );
    });

    it('should use the requested width', () => {
        expect(buildPhotoUrl(PHOTO_NAME, 400)).toContain('/media?maxWidthPx=400&');
    });

    it('should clamp the width to the API range', () => {
        expect(buildPhotoUrl(PHOTO_NAME, 10000)).toContain('maxWidthPx=4800');
        expect(buildPhotoUrl(PHOTO_NAME, 0)).toContain('maxWidthPx=1');
    });
});
