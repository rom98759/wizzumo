// Runs before the first paint so the page never flashes the wrong light/dark mode.
// Same storage key and rules as web/src/ui/mode.ts; a file rather than inline so the CSP can forbid inline scripts.
(function () {
  var m = null;
  try { m = localStorage.getItem('kl:mode'); } catch (e) {}
  document.documentElement.dataset.mode = m === 'light' || m === 'dark' ? m : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
})();
