
import preferences from '@ohos.data.preferences';
import common from '@ohos.app.ability.common';

// Declare global AppStorage for TypeScript visibility
declare const AppStorage: any;

export class ThemeManager {
  private pref: preferences.Preferences | null = null;

  async init(context: common.Context) {
    this.pref = await preferences.getPreferences(context, 'theme_store');
  }

  async isDarkMode(): Promise<boolean> {
    if (!this.pref) return true; // Default dark
    return (await this.pref.get('is_dark', true)) as boolean;
  }

  async toggleTheme(isDark: boolean) {
    if (!this.pref) return;
    await this.pref.put('is_dark', isDark);
    await this.pref.flush();
    AppStorage.setOrCreate('isDark', isDark);
  }
}
export default new ThemeManager();