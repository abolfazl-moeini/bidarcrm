import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type UiMode = 'classic' | 'modern';
const STORAGE_KEY = 'bidar_ui_mode';

interface UiModeContextValue {
  mode: UiMode;
  setMode: (mode: UiMode) => void;
}

const UiModeContext = createContext<UiModeContextValue>({ mode: 'modern', setMode: () => {} });

export const useUiMode = (): UiModeContextValue => useContext(UiModeContext);

/** Plan 2 — single source for classic/modern density + IA. Defaults to modern. */
export const UiModeProvider: React.FC<{ children: React.ReactNode; initialMode?: UiMode }> = ({
  children,
  initialMode,
}) => {
  const [mode, setModeState] = useState<UiMode>(() => {
    if (initialMode) return initialMode;
    if (typeof window !== 'undefined') {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === 'classic' || stored === 'modern') return stored;
    }
    return 'modern';
  });

  const setMode = useCallback((next: UiMode) => {
    setModeState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.setAttribute('data-ui-mode', next);
      document.documentElement.setAttribute('data-density', next === 'classic' ? 'compact' : 'comfortable');
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      document.documentElement.setAttribute('data-ui-mode', mode);
      document.documentElement.setAttribute('data-density', mode === 'classic' ? 'compact' : 'comfortable');
    }
  }, [mode]);

  return <UiModeContext.Provider value={{ mode, setMode }}>{children}</UiModeContext.Provider>;
};

export default UiModeProvider;
