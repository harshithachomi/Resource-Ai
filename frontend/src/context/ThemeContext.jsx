import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

const ThemeContext = createContext(null);

const DARK_CHART_PALETTE = {
  grid: '#1C3A4D',
  axisText: '#91A5B8',
  tooltipBg: '#0D2030',
  tooltipBorder: '#1C3A4D',
  tooltipText: '#F4F8FC',
  blue: '#39B8FF',
  cyan: '#168DE0',
  green: '#19B86B',
  amber: '#F5A623',
  purple: '#A78BFA',
  danger: '#EF4444',
};

const LIGHT_CHART_PALETTE = {
  grid: '#E2E8F0',
  axisText: '#64748B',
  tooltipBg: '#FFFFFF',
  tooltipBorder: '#E2E8F0',
  tooltipText: '#172033',
  blue: '#168DE0',
  cyan: '#0891B2',
  green: '#19B86B',
  amber: '#F5A623',
  purple: '#7C3AED',
  danger: '#DC2626',
};

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('resourcetwin_theme');
      return saved === 'light' || saved === 'dark' ? saved : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('resourcetwin_theme', theme);
    } catch {
      // ignore storage failure
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const chartColors = useMemo(
    () => (theme === 'dark' ? DARK_CHART_PALETTE : LIGHT_CHART_PALETTE),
    [theme]
  );

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, chartColors }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
