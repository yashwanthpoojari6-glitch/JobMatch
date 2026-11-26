/**
 * Apply theme attribute to <html> and persist in localStorage.
 */
export function applyAppTheme(theme) {
  const mode = theme === 'dark' ? 'dark' : 'light';
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', mode);
    if (mode === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }
  try {
    localStorage.setItem('app_theme', mode);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
