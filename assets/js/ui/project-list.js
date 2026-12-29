// The projects are in the page, this makes the list that picks one of them.
const view = document.getElementById('project-view');
const rows = document.getElementById('project-rows');
const filters = document.querySelector('.project-filters');
const projects = [...view.querySelectorAll('.project')];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

let picked = null;
let isViewVisible = false;

function playPicked() {
  const video = picked?.querySelector('video');
  if (!video) return;
  if (calm) video.controls = true;
  else if (isViewVisible) video.play().catch(() => {});
  else video.pause();
}

function pick(project) {
  if (project === picked) return;
  picked?.querySelector('video')?.pause();
  // Nothing moves when the page opens, only after a pick.
  if (picked) view.classList.add('used');
  picked = project;
  for (const other of projects) other.classList.toggle('picked', other === project);
  for (const row of rows.children) row.setAttribute('aria-pressed', row.dataset.project === project.id);
  view.scrollTop = 0;
  playPicked();
}

function createRow(project) {
  const media = project.querySelector('video, img');
  const row = document.createElement('button');
  row.type = 'button';
  row.dataset.project = project.id;
  const picture = document.createElement('img');
  picture.src = media.getAttribute('poster') || media.getAttribute('src');
  picture.alt = '';
  picture.loading = 'lazy';
  const name = document.createElement('span');
  name.textContent = project.querySelector('h3').textContent;
  row.append(picture, name);
  return row;
}

rows.append(...projects.map(createRow));
view.classList.add('has-list');

rows.addEventListener('click', event => {
  const row = event.target.closest('button');
  if (!row) return;
  pick(document.getElementById(row.dataset.project));
  // On a phone the picked project is above the list.
  if (view.getBoundingClientRect().top < 0) view.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
});

rows.addEventListener('keydown', event => {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const shown = [...rows.children].filter(row => !row.hidden);
  const next = shown[shown.indexOf(document.activeElement) + step];
  if (!next) return;
  next.focus();
  pick(document.getElementById(next.dataset.project));
});

filters.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { filter } = button.dataset;
  for (const other of filters.children) other.setAttribute('aria-pressed', other === button);
  const isShown = project => filter === 'all' || project.dataset.category.split(' ').includes(filter);
  projects.forEach((project, index) => {
    rows.children[index].hidden = !isShown(project);
  });
  rows.scrollTop = 0;
  if (!isShown(picked)) pick(projects.find(isShown));
});

new IntersectionObserver(
  ([entry]) => {
    isViewVisible = entry.isIntersecting;
    playPicked();
  },
  { threshold: 0.2 },
).observe(view);

pick(projects[0]);
