/* Гэрэл / харанхуй горим: <head> дотор ачаалагдаж, анивчихаас сэргийлнэ */
(function () {
  var k = 'theme', r = document.documentElement, t;
  try { t = localStorage.getItem(k); } catch (e) {}
  if (t !== 'dark' && t !== 'light') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  r.setAttribute('data-theme', t);
  document.addEventListener('click', function (e) {
    if (!e.target.closest('[data-theme-toggle]')) return;
    t = r.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    r.setAttribute('data-theme', t);
    try { localStorage.setItem(k, t); } catch (x) {}
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'dark' ? '#07142b' : '#ffffff';
  });
})();
