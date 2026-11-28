/**
 * Pins the Android AppTheme to AppCompat Light.
 *
 * Since SDK 53 the generated AppTheme extends Theme.AppCompat.DayNight, so in
 * system dark mode, text without an explicit colour, text inputs and native
 * dialogs switch to light-on-dark colours. The app only has a light palette
 * ("userInterfaceStyle": "light" only applies on Android with expo-system-ui),
 * and the previously committed android/ project used this parent too.
 */
const { withAndroidStyles } = require('expo/config-plugins');

const LIGHT_THEME_PARENT = 'Theme.AppCompat.Light.NoActionBar';

module.exports = function withAndroidLightTheme(config) {
  return withAndroidStyles(config, (modConfig) => {
    const styles = modConfig.modResults.resources.style ?? [];
    const appTheme = styles.find((style) => style.$.name === 'AppTheme');
    if (appTheme) {
      appTheme.$.parent = LIGHT_THEME_PARENT;
    }
    return modConfig;
  });
};
