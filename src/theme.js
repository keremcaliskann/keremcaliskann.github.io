const STORAGE_KEY = 'workshop_theme';

export function getSavedTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  } catch (_) {
    return 'dark';
  }
}

export function applyTheme(theme) {
  const next = theme === 'light' ? 'light' : 'dark';
  const root = document.documentElement;
  root.setAttribute('data-theme', next);
  root.setAttribute('data-bs-theme', next);

  const isDark = next === 'dark';
  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    const sun = btn.querySelector('.theme-icon-sun');
    const moon = btn.querySelector('.theme-icon-moon');
    const label = btn.querySelector('.theme-label');

    if (sun) sun.classList.toggle('d-none', !isDark);
    if (moon) moon.classList.toggle('d-none', isDark);
    if (label) label.textContent = isDark ? 'Açık Tema' : 'Koyu Tema';

    const title = isDark ? 'Açık Temaya Geç' : 'Koyu Temaya Geç';
    btn.setAttribute('title', title);
    btn.setAttribute('aria-label', title);
  });

  return next;
}

export function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || getSavedTheme();
  const next = current === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch (_) {
    // Ignore storage quota or private mode failures
  }
  return applyTheme(next);
}

export function highlightActiveNav() {
  const path = window.location.pathname || '/';
  document.querySelectorAll('.site-nav-link[data-nav-match]').forEach((link) => {
    const pattern = link.getAttribute('data-nav-match');
    const isMatch = pattern === 'home'
      ? (path === '/' || path === '/index.html')
      : Boolean(pattern && path.includes(pattern));
    link.classList.toggle('active', isMatch);
    if (isMatch) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

export function initThemeAndNav() {
  applyTheme(getSavedTheme());
  highlightActiveNav();

  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', toggleTheme);
  });
}
