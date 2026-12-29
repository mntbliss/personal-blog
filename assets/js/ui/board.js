// The chessboard behind the windows. The squares near the mouse melt a little and slowly come back.
const canvas = document.getElementById('board');
const context = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const SQUARE = 56;
/** How far from the mouse the squares feel it. */
const REACH = 95;
/** How fast the trail runs after the mouse, squares melt and squares come back. */
const FOLLOW_SPEED = 13;
const MELT_SPEED = 14;
const RETURN_SPEED = 1.7;

let colors;
let columns = 0;
let rows = 0;
/** How melted every square is, from 0 to 1. */
let heat = new Float32Array(0);
let mouse = null;
let trail = null;
let running = false;
let lastFrame = 0;

function drawSquare(column, row) {
  const isColored = (column + row) % 2 === 1;
  const amount = heat[row * columns + column];
  if (amount < 0.01) {
    if (!isColored) return;
    context.fillStyle = colors.two;
    context.fillRect(column * SQUARE, row * SQUARE, SQUARE, SQUARE);
    return;
  }
  const x = (column + 0.5) * SQUARE;
  const y = (row + 0.5) * SQUARE;
  context.beginPath();
  if (isColored) {
    const size = SQUARE * (1 - 0.4 * amount);
    context.roundRect(x - size / 2, y - size / 2, size, size, (size / 2) * Math.min(1, amount * 1.2));
    context.fillStyle = colors.two;
    context.fill();
    context.globalAlpha = amount * 0.7;
  } else {
    context.arc(x, y, SQUARE * 0.16 * amount, 0, Math.PI * 2);
    context.globalAlpha = amount;
  }
  context.fillStyle = colors.accent;
  context.fill();
  context.globalAlpha = 1;
}

function paint() {
  context.fillStyle = colors.one;
  context.fillRect(0, 0, innerWidth, innerHeight);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) drawSquare(column, row);
  }
}

/** Call it when the colors change. */
export function redrawBoard() {
  const style = getComputedStyle(canvas);
  colors = { one: style.backgroundColor, two: style.color, accent: style.borderTopColor };
  paint();
}

function resize() {
  const density = Math.min(devicePixelRatio, 2);
  canvas.width = innerWidth * density;
  canvas.height = innerHeight * density;
  context.setTransform(density, 0, 0, density, 0, 0);
  columns = Math.ceil(innerWidth / SQUARE);
  rows = Math.ceil(innerHeight / SQUARE);
  heat = new Float32Array(columns * rows);
  redrawBoard();
}

/** The distance from a point to the way the trail went in this frame, so a fast mouse skips nothing. */
function findDistance(x, y, from, to) {
  const wayX = to.x - from.x;
  const wayY = to.y - from.y;
  const length = wayX * wayX + wayY * wayY;
  const part = length ? Math.max(0, Math.min(1, ((x - from.x) * wayX + (y - from.y) * wayY) / length)) : 0;
  return Math.hypot(x - from.x - wayX * part, y - from.y - wayY * part);
}

function tick(now) {
  const passed = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const from = trail;
  if (mouse) {
    const step = 1 - Math.exp(-FOLLOW_SPEED * passed);
    trail = { x: from.x + (mouse.x - from.x) * step, y: from.y + (mouse.y - from.y) * step };
  }
  const melt = 1 - Math.exp(-MELT_SPEED * passed);
  const comeBack = Math.exp(-RETURN_SPEED * passed);
  let isMoving = Boolean(mouse) && Math.hypot(mouse.x - trail.x, mouse.y - trail.y) > 0.5;
  for (let index = 0; index < heat.length; index += 1) {
    let target = 0;
    if (mouse) {
      const x = ((index % columns) + 0.5) * SQUARE;
      const y = (Math.floor(index / columns) + 0.5) * SQUARE;
      const away = findDistance(x, y, from, trail) / REACH;
      target = Math.exp(-away * away);
      if (target < 0.01) target = 0;
    }
    const before = heat[index];
    const after = before < target ? before + (target - before) * melt : Math.max(target, before * comeBack);
    heat[index] = after < 0.005 ? 0 : after;
    if (Math.abs(heat[index] - before) > 0.0005) isMoving = true;
  }
  paint();
  // A resting mouse needs no more frames.
  running = isMoving;
  if (running) requestAnimationFrame(tick);
}

function wake() {
  if (running) return;
  running = true;
  lastFrame = performance.now();
  requestAnimationFrame(tick);
}

function followMouse(event) {
  if (calm.matches) return;
  mouse = { x: event.clientX, y: event.clientY };
  // It starts where the mouse came in, not where it was last time.
  trail ??= mouse;
  wake();
}

function forgetMouse() {
  mouse = null;
  trail = null;
  wake();
}

document.addEventListener('pointermove', followMouse, { passive: true });
document.addEventListener('pointerdown', followMouse, { passive: true });
document.documentElement.addEventListener('pointerleave', forgetMouse);
document.addEventListener('pointercancel', forgetMouse);
document.addEventListener('pointerup', event => {
  if (event.pointerType !== 'mouse') forgetMouse();
});
addEventListener('resize', resize);
resize();
