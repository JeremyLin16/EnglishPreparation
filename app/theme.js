/* light or dark before the first paint; a plain script, because modules run later */
(function () {
  var dark = false;
  try {
    var t = (JSON.parse(localStorage.getItem('ed.v2') || '{}').settings || {}).theme;
    dark = t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  } catch (e) { /* no storage: light */ }
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();
