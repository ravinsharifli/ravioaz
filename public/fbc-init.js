// Facebook click identifier cookie initializer. Loaded externally to avoid unsafe-inline script CSP.
(function () {
  var params = new URLSearchParams(window.location.search);
  var fbclid = params.get('fbclid');
  if (fbclid) {
    var fbc = 'fb.1.' + Date.now() + '.' + fbclid;
    document.cookie = '_fbc=' + fbc + '; domain=.' + window.location.hostname + '; path=/; max-age=7776000; SameSite=Lax';
  }
})();
