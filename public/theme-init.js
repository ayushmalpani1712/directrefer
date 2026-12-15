(function () {
  try {
    var dark = location.pathname === '/login' || localStorage.getItem('theme') !== 'light';
    var t = dark ? 'dark' : 'light';
    var el = document.documentElement;
    el.classList.add(t);
    el.style.colorScheme = t;
    var m = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < m.length; i++) m[i].setAttribute('content', dark ? '#0A0A0F' : '#FAFAFA');
  } catch (e) {}
})();
