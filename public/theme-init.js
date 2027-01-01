(function () {
  try {
    var dark = false;
    var t = dark ? 'dark' : 'light';
    var el = document.documentElement;
    el.classList.add(t);
    el.style.colorScheme = t;
    var m = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < m.length; i++) m[i].setAttribute('content', '#ffffff');
    var pre = el.getAttribute('data-prerender');
    if (pre) {
      var path = location.pathname.replace(/\/+$/, '') || '/';
      var signedIn = false;
      for (var k = 0; k < localStorage.length; k++) {
        var name = localStorage.key(k) || '';
        if (name.indexOf('sb-') === 0 && name.slice(-11) === '-auth-token') signedIn = true;
      }
      if ((pre !== '*' && pre !== path) || (signedIn && path === '/')) el.classList.add('no-prerender');
    }
  } catch (e) {}
})();
