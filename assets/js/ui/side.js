// Black or white side. Runs before the page is drawn, so the other side never flashes.
try {
  const saved = localStorage.getItem('side');
  if (saved === 'black' || saved === 'white') document.documentElement.dataset.side = saved;
} catch {
  /* the storage can be switched off */
}
