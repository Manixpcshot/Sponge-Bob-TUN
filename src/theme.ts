import type { AppTheme } from '../electron/types';

/**
 * Themes that render the sunny/daytime scenery (bright backgrounds, day
 * scene art). The remaining themes are night themes (dark cozy scenery).
 */
export const DAY_THEMES: readonly AppTheme[] = ['bikinibottom', 'lagoon', 'bubblegum', 'sunset'];

export function isDayTheme(theme: AppTheme): boolean {
  return DAY_THEMES.includes(theme);
}
