(function () {
  try {
    var t = localStorage.getItem('upcoming_shows_theme_v1');
    if (t === 'dark' || t === 'light') {
      document.documentElement.setAttribute('data-theme', t);
    }
  } catch (e) {}
})();
