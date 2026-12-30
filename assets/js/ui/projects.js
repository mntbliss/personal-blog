// The videos of the big cards, the filters and the window with a small project.
const grid = document.getElementById('more-grid');
const filters = document.getElementById('filters');
const details = document.getElementById('details');
const detailsBody = document.getElementById('details-body');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const play = video => video?.play().catch(() => {});

// Big cards play while you see them.
const watcher = new IntersectionObserver(
  entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) play(target);
      else target.pause();
    }
  },
  { threshold: 0.3 },
);

if (!calm) for (const video of document.querySelectorAll('.best video')) watcher.observe(video);

// Small ones play under the mouse.
function playHovered(event) {
  if (calm || event.pointerType !== 'mouse') return;
  const card = event.target.closest('.small');
  if (!card || card.contains(event.relatedTarget)) return;
  const video = card.querySelector('video');
  if (event.type === 'pointerover') play(video);
  else video?.pause();
}

grid.addEventListener('pointerover', playHovered);
grid.addEventListener('pointerout', playHovered);

filters.addEventListener('click', event => {
  const picked = event.target.closest('button');
  if (!picked) return;
  const { filter } = picked.dataset;
  for (const button of filters.children) button.setAttribute('aria-pressed', button === picked);
  // Nothing moves when the page opens, only after a click.
  grid.classList.add('used');
  for (const card of grid.children) card.hidden = filter !== 'all' && card.dataset.kind !== filter;
});

grid.addEventListener('click', event => {
  const card = event.target.closest('.small');
  if (!card) return;
  const project = card.cloneNode(true);
  project.removeAttribute('id');
  project.className = 'opened';
  const name = project.querySelector('h3');
  name.textContent = name.innerText;
  name.id = 'details-name';
  detailsBody.replaceChildren(project);
  card.querySelector('video')?.pause();
  details.showModal();
  details.scrollTop = 0;
  const video = project.querySelector('video');
  if (!video) return;
  if (calm) video.controls = true;
  else play(video);
});

details.addEventListener('click', event => {
  if (event.target === details || event.target.closest('.details-close')) details.close();
});
details.addEventListener('close', () => detailsBody.replaceChildren());
