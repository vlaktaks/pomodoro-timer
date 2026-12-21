import type { Settings } from '../types';

/**
 * The Christmas theme is active only when the feature is enabled AND the theme
 * toggle (the header tree button) is on. Turning the feature off forces the
 * normal theme regardless of the toggle.
 */
export function christmasActive(
  settings: Pick<Settings, 'christmasEnabled' | 'christmasTheme'>,
): boolean {
  return settings.christmasEnabled && settings.christmasTheme;
}
