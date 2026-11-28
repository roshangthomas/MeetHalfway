import { logger } from '../../utils/logger';

// Silence the module-level check that runs when the real module is loaded below.
const errorSpy = jest.spyOn(logger, 'error').mockImplementation(() => undefined);

// jest.setup.ts replaces src/config/env with a stub for every other test; this
// suite exercises the real module.
const { readGoogleMapsApiKey } = jest.requireActual<typeof import('../env')>('../env');

describe('readGoogleMapsApiKey', () => {
    beforeEach(() => {
        errorSpy.mockClear();
    });

    afterAll(() => {
        errorSpy.mockRestore();
    });

    it('should return the key when it is set', () => {
        expect(readGoogleMapsApiKey('abc123')).toBe('abc123');
    });

    it('should not log when the key is set', () => {
        readGoogleMapsApiKey('abc123');
        expect(errorSpy).not.toHaveBeenCalled();
    });

    it('should return an empty string when the key is undefined', () => {
        expect(readGoogleMapsApiKey(undefined)).toBe('');
    });

    it('should log an error when the key is missing', () => {
        readGoogleMapsApiKey(undefined);
        expect(errorSpy).toHaveBeenCalledTimes(1);
    });

    it('should treat a blank key as missing', () => {
        expect(readGoogleMapsApiKey('   ')).toBe('');
        expect(errorSpy).toHaveBeenCalledTimes(1);
    });
});
