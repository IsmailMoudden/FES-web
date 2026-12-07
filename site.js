const menu = document.querySelector('.menu');
const nav = document.querySelector('#nav');
const closeMenu = () => menu.setAttribute('aria-expanded', 'false');

menu.addEventListener('click', () => {
  menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') === 'false'));
});
nav.addEventListener('click', event => {
  if (event.target.closest('a')) closeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menu.focus();
  }
});

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const layers = Array.from(document.querySelectorAll('[data-depth]'), container => ({
  container,
  image: container.querySelector('img'),
  depth: Number(container.dataset.depth)
}));
let frame = 0;

function movePhotographs() {
  frame = 0;
  const viewport = document.documentElement.clientHeight;
  const offsets = layers.map(({ container, depth }) => {
    const { top, bottom, height } = container.getBoundingClientRect();
    if (bottom < 0 || top > viewport) return null;
    const overscan = parseFloat(getComputedStyle(container).getPropertyValue('--overscan'));
    const offset = (viewport / 2 - top - height / 2) * depth;
    return Math.max(-overscan, Math.min(overscan, offset));
  });
  layers.forEach(({ image }, index) => {
    if (offsets[index] !== null) image.style.setProperty('--offset', `${offsets[index].toFixed(1)}px`);
  });
}

function queueParallax() {
  if (!frame) frame = requestAnimationFrame(movePhotographs);
}

function configureParallax() {
  if (reducedMotion.matches) {
    window.removeEventListener('scroll', queueParallax);
    window.removeEventListener('resize', queueParallax);
    cancelAnimationFrame(frame);
    frame = 0;
    for (const { image } of layers) image.style.removeProperty('--offset');
  } else {
    window.addEventListener('scroll', queueParallax, { passive: true });
    window.addEventListener('resize', queueParallax);
    queueParallax();
  }
}

configureParallax();
reducedMotion.addEventListener('change', configureParallax);
document.fonts.ready.then(() => {
  if (!reducedMotion.matches) queueParallax();
});

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function photo(src, className) {
  const image = element('img', className);
  image.src = src;
  image.alt = '';
  image.loading = 'lazy';
  image.decoding = 'async';
  return image;
}

function personInfo(person) {
  const info = element('div', 'person-info');
  const name = element('h3', '');
  if (person.linkedin) {
    const link = element('a', 'profile-link', person.name);
    const arrow = element('span', '', '↗');
    arrow.setAttribute('aria-hidden', 'true');
    link.href = person.linkedin;
    link.setAttribute('aria-label', `${person.name} on LinkedIn`);
    link.append(arrow);
    name.append(link);
  } else {
    name.textContent = person.name;
  }
  info.append(name, element('p', '', person.role));
  return info;
}

const activityList = document.querySelector('#activity-list');
const archiveFigure = document.querySelector('#archive-figure');
const archivePhoto = document.querySelector('#archive-photo');
const teamList = document.querySelector('#team-list');
const alumniList = document.querySelector('#alumni-list');
const filters = [...document.querySelectorAll('[data-filter]')];
const toggle = document.querySelector('#activity-toggle');
const status = document.querySelector('#activity-status');
const categories = { Professional: 'industry', Workshop: 'learning', Education: 'learning', Social: 'social', Events: 'social' };
const pageSize = 4;
let filter = 'all';
let expanded = false;
let selected = null;
let photoTransition;

function showEventPhoto(activity) {
  if (!activity || archivePhoto.getAttribute('src') === activity.image) return;
  archiveFigure.hidden = false;
  archivePhoto.src = activity.image;
  archivePhoto.alt = activity.title;
  photoTransition?.cancel();
  if (reducedMotion.matches) return;
  const src = activity.image;
  archivePhoto.decode().then(() => {
    if (archivePhoto.getAttribute('src') !== src || reducedMotion.matches) return;
    photoTransition = archivePhoto.animate(
      [{ opacity: .35, transform: 'scale(1.035)' }, { opacity: 1, transform: 'none' }],
      { duration: 420, easing: 'cubic-bezier(.2,.7,.3,1)' }
    );
  }).catch(() => {});
}

function updateEvent(row, open) {
  row.button.setAttribute('aria-expanded', String(open));
  row.symbol.textContent = open ? '−' : '+';
  row.details.hidden = !open;
}

try {
  const response = await fetch(new URL('./content.json', import.meta.url));
  if (!response.ok) throw new Error(`Content unavailable (${response.status})`);
  const content = await response.json();

  function renderActivities() {
    const matching = content.activities.filter(activity => filter === 'all' || categories[activity.tag] === filter);
    const visible = expanded ? matching : matching.slice(0, pageSize);
    if (!visible.includes(selected)) selected = visible[0];
    const rows = visible.map((activity, index) => {
      const entry = element('article', 'event-entry');
      const title = element('h3', 'event-heading');
      const button = element('button', 'event-trigger', activity.title);
      const symbol = element('span', 'event-symbol');
      const details = element('div', 'event-body');
      symbol.setAttribute('aria-hidden', 'true');
      details.id = `event-detail-${index}`;
      button.type = 'button';
      button.setAttribute('aria-controls', details.id);
      button.append(symbol);
      title.append(button);
      details.append(element('p', '', activity.description), photo(activity.image, 'event-photo'));
      entry.append(title, details);
      return { activity, entry, button, symbol, details };
    });

    for (const row of rows) {
      updateEvent(row, row.activity === selected);
      row.button.addEventListener('click', () => {
        selected = selected === row.activity ? null : row.activity;
        for (const candidate of rows) updateEvent(candidate, candidate.activity === selected);
        showEventPhoto(selected);
      });
    }

    activityList.replaceChildren(...rows.map(({ entry }) => entry));
    showEventPhoto(selected);
    toggle.hidden = matching.length <= pageSize;
    toggle.setAttribute('aria-expanded', String(expanded));
    const arrow = element('span', '', expanded ? '↑' : '↓');
    arrow.setAttribute('aria-hidden', 'true');
    toggle.replaceChildren(document.createTextNode(expanded ? 'Show fewer events' : 'See all past events'), arrow);
    status.textContent = `Showing ${visible.length} of ${matching.length} past events.`;
  }

  for (const button of filters) {
    button.addEventListener('click', () => {
      filter = button.dataset.filter;
      expanded = false;
      selected = null;
      for (const option of filters) option.setAttribute('aria-pressed', String(option === button));
      renderActivities();
    });
  }

  toggle.addEventListener('click', () => {
    expanded = !expanded;
    renderActivities();
    if (!expanded && toggle.getBoundingClientRect().top < 88) toggle.scrollIntoView({ block: 'center' });
  });
  renderActivities();

  const leads = element('div', 'team-leads');
  const directory = element('div', 'directory');
  for (const [index, person] of content.team.entries()) {
    const isLead = index < 3;
    const member = element('article', isLead ? 'team-lead' : 'directory-person');
    member.append(photo(person.image, ''), personInfo(person));
    (isLead ? leads : directory).append(member);
  }
  teamList.append(leads, directory);

  alumniList.classList.add('alumni-list');
  for (const person of content.alumni) {
    const row = element('article', 'alumni-row');
    row.append(personInfo(person), element('span', 'year', person.years?.replace('Grad ', '')));
    alumniList.append(row);
  }
} catch (error) {
  toggle.hidden = true;
  for (const button of filters) button.disabled = true;
  for (const list of [activityList, teamList, alumniList]) {
    const message = element('p', '', 'This section is temporarily unavailable. ');
    const link = element('a', 'inline-link', 'Visit the original FES website');
    link.href = 'https://www.fes-epfl.ch/';
    message.append(link);
    list.append(message);
  }
  console.error(error);
}
