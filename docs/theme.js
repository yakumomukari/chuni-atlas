(() => {
  const key = 'chuni-atlas.theme';
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  let preference;

  function readPreference() {
    try {
      const value = localStorage.getItem(key);
      return value === 'dark' || value === 'light' ? value : null;
    } catch {
      return null;
    }
  }

  function applyTheme() {
    const theme = preference ?? (systemTheme.matches ? 'dark' : 'light');
    root.dataset.theme = theme;
    const button = document.getElementById('theme-toggle');
    if (button) {
      button.querySelector('span').textContent = theme === 'dark' ? '日间模式' : '夜间模式';
      button.hidden = false;
    }
  }

  preference = readPreference();
  applyTheme();

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('theme-toggle');
    applyTheme();
    button.addEventListener('click', () => {
      preference = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key, preference); } catch {}
      applyTheme();
    });
  });

  systemTheme.addEventListener('change', () => {
    if (!preference) applyTheme();
  });
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    preference = readPreference();
    applyTheme();
  });
})();
