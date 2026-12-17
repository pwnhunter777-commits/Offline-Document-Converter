(function () {
  try {
    var theme = localStorage.getItem('odc-theme') || 'system';
    var isDark =
      theme === 'dark' ||
      (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (isDark) {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {
    // Ignore storage access restriction
  }
})();
