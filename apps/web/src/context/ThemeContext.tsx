import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type Theme = 'light' | 'dark' | 'system';
const ThemeContext = createContext<{ theme: Theme; dark: boolean; setTheme: (t: Theme) => void } | null>(null);

const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => (localStorage.getItem('tm-theme') as Theme) || 'system');
  const [dark, setDark] = useState(() => theme === 'dark' || (theme === 'system' && systemDark()));

  useEffect(() => {
    const apply = () => {
      const d = theme === 'dark' || (theme === 'system' && systemDark());
      setDark(d);
      document.documentElement.classList.toggle('dark', d);
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);

  const setTheme = (t: Theme) => {
    localStorage.setItem('tm-theme', t);
    setThemeState(t);
  };
  return <ThemeContext.Provider value={{ theme, dark, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme fuera de ThemeProvider');
  return ctx;
}
