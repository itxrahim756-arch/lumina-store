import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { api } from '../lib/api.js';
import { FALLBACK_SETTINGS } from '../lib/settings.js';

const SettingsContext = createContext(null);

function mergeSettings(raw) {
  return { ...FALLBACK_SETTINGS, ...(raw ?? {}) };
}

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(FALLBACK_SETTINGS);
  const [defaults, setDefaults] = useState(FALLBACK_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');

  const refreshSettings = useCallback(async () => {
    try {
      const data = await api.get('/settings');
      setSettings(mergeSettings(data.settings));
      if (data.defaults) setDefaults(mergeSettings(data.defaults));
      setLoadError('');
    } catch (error) {
      setLoadError(error.message || 'Could not load store settings');
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  const saveSettings = useCallback(async (next) => {
    const data = await api.put('/settings', next);
    const saved = mergeSettings(data.settings);
    setSettings(saved);
    if (data.defaults) setDefaults(mergeSettings(data.defaults));
    return saved;
  }, []);

  const resetStoreData = useCallback(async () => {
    const data = await api.post('/settings/reset', { confirm: 'DELETE' });
    const reset = mergeSettings(data.settings);
    setSettings(reset);
    if (data.defaults) setDefaults(mergeSettings(data.defaults));
    return reset;
  }, []);

  useEffect(() => {
    document.title = settings.tagline
      ? `${settings.storeName} — ${settings.tagline}`
      : settings.storeName;
  }, [settings.storeName, settings.tagline]);

  const value = useMemo(
    () => ({
      settings,
      defaults,
      loaded,
      loadError,
      refreshSettings,
      saveSettings,
      resetStoreData,
    }),
    [settings, defaults, loaded, loadError, refreshSettings, saveSettings, resetStoreData]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) throw new Error('useSettings must be used inside SettingsProvider');
  return context;
}
