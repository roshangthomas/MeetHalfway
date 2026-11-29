/**
 * Jest resolver: Reanimated 4 / react-native-worklets resolver chained in front
 * of the resolver the jest-expo preset already uses.
 *
 * Reanimated and worklets need their web (non-native) implementations in Jest,
 * which their resolver selects by dropping native file extensions for their own
 * modules. Everything else falls through to the preset's resolver unchanged.
 */
const presetResolver = require(require('jest-expo/jest-preset').resolver);
const reanimatedResolver = require('react-native-reanimated/jest/resolver');

module.exports = (request, options) =>
  reanimatedResolver(request, {
    ...options,
    defaultResolver: (nextRequest, nextOptions) =>
      presetResolver(nextRequest, { ...nextOptions, defaultResolver: options.defaultResolver }),
  });
