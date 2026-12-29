import { redrawBoard } from './board.js';

const root = document.documentElement;

// The window under the mouse is the active one.
const windows = [...document.querySelectorAll('main .window')];

function activateWindow(event) {
  const next = event.target.closest?.('main .window');
  if (!next || next.classList.contains('active')) return;
  for (const other of windows) other.classList.toggle('active', other === next);
}

document.addEventListener('pointerover', activateWindow);
document.addEventListener('focusin', activateWindow);

// The top bar shows which part of the page you are at.
const nav = document.querySelector('.bar nav');
const spots = [...document.querySelectorAll('[data-spot]')];
let isScrollPending = false;

function showSpot() {
  isScrollPending = false;
  let spot = '';
  for (const next of spots) if (!spot || next.getBoundingClientRect().top < innerHeight * 0.5) spot = next.dataset.spot;
  for (const link of nav.children) {
    if (spots.length) {
      if (link.getAttribute('href') === spot) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    if (!link.hasAttribute('aria-current')) continue;
    nav.style.setProperty('--pill-left', `${link.offsetLeft}px`);
    nav.style.setProperty('--pill-width', `${link.offsetWidth}px`);
  }
}

addEventListener(
  'scroll',
  () => {
    if (isScrollPending) return;
    isScrollPending = true;
    requestAnimationFrame(showSpot);
  },
  { passive: true },
);
new ResizeObserver(showSpot).observe(nav);

function showClock() {
  document.getElementById('clock').textContent = new Date().toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

showClock();
setInterval(showClock, 5000);

// Black or white. The new side opens as a circle from the button.
const sideButton = document.getElementById('side-button');

function switchSide() {
  root.dataset.side = root.dataset.side === 'white' ? 'black' : 'white';
  redrawBoard();
  try {
    localStorage.setItem('side', root.dataset.side);
  } catch {
    /* the storage can be switched off */
  }
}

sideButton.addEventListener('click', () => {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    switchSide();
    return;
  }
  const from = sideButton.getBoundingClientRect();
  const x = from.x + from.width / 2;
  const y = from.y + from.height / 2;
  root.style.setProperty('--reveal-x', `${x}px`);
  root.style.setProperty('--reveal-y', `${y}px`);
  root.style.setProperty('--reveal-size', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
  document.startViewTransition(switchSide);
});
