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

const film = document.querySelector('#fes-film');
const filmToggle = document.querySelector('#film-toggle');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let wantsPlayback = !reducedMotion.matches;
let filmVisible = true;

function syncFilm() {
  if (wantsPlayback && filmVisible && !document.hidden) {
    film.play().catch(() => {
      if (film.paused) updateFilmToggle();
    });
  } else {
    film.pause();
  }
}

function updateFilmToggle() {
  filmToggle.textContent = film.paused ? 'Play film' : 'Pause film';
}

filmToggle.hidden = false;
filmToggle.addEventListener('click', () => {
  wantsPlayback = film.paused;
  syncFilm();
});
film.addEventListener('playing', updateFilmToggle);
film.addEventListener('pause', updateFilmToggle);
document.addEventListener('visibilitychange', syncFilm);
reducedMotion.addEventListener('change', event => {
  wantsPlayback = !event.matches;
  syncFilm();
});

if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    filmVisible = entry.isIntersecting;
    syncFilm();
  }, { threshold: 0.15 }).observe(film);
} else {
  syncFilm();
}

const observer = matchMedia('(prefers-reduced-motion: no-preference)').matches && 'IntersectionObserver' in window
  ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('revealed');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.12 })
  : null;

if (observer) {
  document.documentElement.classList.add('motion');
  document.querySelectorAll('[data-reveal]').forEach(section => observer.observe(section));
}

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

function profileLink(person, className, text) {
  const link = element('a', className, text);
  link.href = person.linkedin;
  link.setAttribute('aria-label', `${person.name} on LinkedIn`);
  return link;
}

const activityList = document.querySelector('#activity-list');
const teamList = document.querySelector('#team-list');
const alumniList = document.querySelector('#alumni-list');
const filters = [...document.querySelectorAll('[data-filter]')];
const toggle = document.querySelector('#activity-toggle');
const status = document.querySelector('#activity-status');
const categories = { Professional: 'industry', Workshop: 'learning', Education: 'learning', Social: 'social', Events: 'social' };
const pageSize = 3;
let filter = 'all';
let expanded = false;

try {
  const response = await fetch(new URL('./content.json', import.meta.url));
  if (!response.ok) throw new Error(`Content unavailable (${response.status})`);
  const content = await response.json();

  function renderActivities() {
    const matching = content.activities.filter(activity => filter === 'all' || categories[activity.tag] === filter);
    const visible = expanded ? matching : matching.slice(0, pageSize);
    activityList.classList.toggle('is-filtering', activityList.children.length > 0);
    activityList.replaceChildren(...visible.map((activity, index) => {
      const card = element('article', 'event-card');
      card.style.setProperty('--reveal-delay', `${(index % 3) * 55}ms`);
      const body = element('div', 'event-body');
      body.append(element('p', 'eyebrow event-tag', activity.tag), element('h3', '', activity.title), element('p', '', activity.description));
      card.append(photo(activity.image, 'event-photo'), body);
      return card;
    }));
    if (observer && !activityList.classList.contains('is-filtering')) {
      for (const card of activityList.children) {
        card.dataset.reveal = '';
        observer.observe(card);
      }
    }
    toggle.hidden = matching.length <= pageSize;
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.replaceChildren(document.createTextNode(expanded ? 'Show fewer activities ' : 'See all past activities '), element('span', '', expanded ? '↑' : '↓'));
    toggle.lastElementChild.setAttribute('aria-hidden', 'true');
    status.textContent = `Showing ${visible.length} of ${matching.length} activities.`;
  }

  for (const button of filters) {
    button.addEventListener('click', () => {
      filter = button.dataset.filter;
      expanded = false;
      for (const option of filters) option.setAttribute('aria-pressed', String(option === button));
      renderActivities();
    });
  }
  toggle.addEventListener('click', () => {
    expanded = !expanded;
    renderActivities();
    if (!expanded && toggle.getBoundingClientRect().top < 0) toggle.scrollIntoView({ block: 'nearest' });
  });
  renderActivities();

  for (const person of content.team) {
    const card = element('article', 'team-card');
    const caption = element('div', 'team-caption');
    const details = element('div', '');
    details.append(element('h3', '', person.name), element('p', '', person.role));
    caption.append(details, profileLink(person, 'profile-link', '↗'));
    card.append(photo(person.image, 'team-photo'), caption);
    teamList.append(card);
    if (observer) {
      card.dataset.reveal = '';
      observer.observe(card);
    }
  }

  for (const person of content.alumni) {
    const row = element('article', 'alumni-row');
    const details = element('div', '');
    details.append(element('h3', '', person.name), element('p', '', person.role));
    row.append(details, element('span', 'year', person.years?.replace('Grad ', '')));
    if (person.linkedin) row.append(profileLink(person, 'profile-link', '↗'));
    alumniList.append(row);
  }
} catch (error) {
  toggle.hidden = true;
  for (const button of filters) button.disabled = true;
  for (const list of [activityList, teamList, alumniList]) {
    const message = element('p', '', 'This section is temporarily unavailable. ');
    const link = element('a', 'text-link', 'Visit the original FES website ↗');
    link.href = 'https://www.fes-epfl.ch/';
    message.append(link);
    list.append(message);
  }
  console.error(error);
}
