import { fillEventDescription } from './event-description.js?v=2';
import { eventId, isUpcoming, swissToday } from './event-data.js?v=2';
import { calendarFile, mountCalendar } from './event-calendar.js?v=2';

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
if (document.body.classList.contains('home')) {
  const header = document.querySelector('.header');
  const layers = [...document.querySelectorAll('[data-parallax]')];
  let frame = 0;

  function updateHome() {
    frame = 0;
    header.classList.toggle('header-scrolled', window.scrollY > 36);
    for (const layer of layers) {
      if (reducedMotion.matches) {
        layer.style.removeProperty('--parallax-y');
        continue;
      }
      const { top, height } = layer.getBoundingClientRect();
      const limit = height * .085;
      const offset = (window.innerHeight / 2 - top - height / 2) * Number(layer.dataset.parallax);
      layer.style.setProperty('--parallax-y', `${Math.max(-limit, Math.min(limit, offset))}px`);
    }
  }

  function scheduleHomeUpdate() {
    if (!frame) frame = requestAnimationFrame(updateHome);
  }

  window.addEventListener('scroll', scheduleHomeUpdate, { passive: true });
  window.addEventListener('resize', scheduleHomeUpdate);
  reducedMotion.addEventListener('change', scheduleHomeUpdate);
  updateHome();
}

const revealObserver = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    if (!reducedMotion.matches) {
      if (target.classList.contains('credit-figure')) {
        target.querySelector('.credit-track').animate(
          [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }],
          { duration: 850, easing: 'cubic-bezier(.2,.7,.3,1)' }
        );
      }
      target.animate(
        [{ opacity: .38, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }],
        { duration: 600, easing: 'cubic-bezier(.2,.7,.3,1)' }
      );
    }
    revealObserver.unobserve(target);
  }
}, { threshold: .12 });

const revealTargets = '.upcoming-card, .hero-intro, .home-feature-layout > div, main h2, .society-paths, .archive-figure, .industry, .pathway-list, .committee-figure, .team-member, .alumni-row, .contact-options, .route-grid, .master-stats, .faq-list, .editorial-media, .credit-figure, .gallery-card';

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
const rotation = document.querySelector('#archive-rotation');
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
  document.querySelector('#archive-caption').textContent = activity.title;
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

function renderEventArchive(activities) {
  let matching = [];
  let displayed = null;
  let playing = !reducedMotion.matches;
  let inView = false;
  let timer;
  const slideButtons = [...document.querySelectorAll('[data-slide-step]')];

  function stepPhoto(step) {
    const next = (matching.indexOf(displayed) + step + matching.length) % matching.length;
    displayed = matching[next];
    showEventPhoto(displayed);
  }

  function updateRotation() {
    clearInterval(timer);
    rotation.textContent = playing ? 'Pause slideshow' : 'Play slideshow';
    rotation.disabled = matching.length < 2;
    for (const button of slideButtons) button.disabled = rotation.disabled;
    if (!playing || !inView || document.hidden || rotation.disabled) return;
    timer = setInterval(() => stepPhoto(1), 5000);
  }

  const slideshowObserver = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    updateRotation();
  }, { threshold: .35 });
  slideshowObserver.observe(archiveFigure);

  rotation.addEventListener('click', () => {
    playing = !playing;
    updateRotation();
  });
  for (const button of slideButtons) {
    button.addEventListener('click', () => {
      stepPhoto(Number(button.dataset.slideStep));
      updateRotation();
    });
  }
  document.addEventListener('visibilitychange', updateRotation);
  reducedMotion.addEventListener('change', event => {
    if (event.matches) {
      playing = false;
      updateRotation();
    }
  });

  function renderActivities() {
    matching = activities.filter(activity => filter === 'all' || categories[activity.tag] === filter);
    const visible = expanded ? matching : matching.slice(0, pageSize);
    archiveFigure.hidden = visible.length === 0;
    if (!visible.includes(selected)) selected = visible[0];
    const rows = visible.map((activity, index) => {
      const entry = element('article', 'event-entry');
      const title = element('h3', 'event-heading');
      const button = element('button', 'event-trigger');
      const label = element('span', 'event-label');
      label.append(element('span', 'event-category', activity.tag), document.createTextNode(activity.title));
      const symbol = element('span', 'event-symbol');
      const details = element('div', 'event-body');
      symbol.setAttribute('aria-hidden', 'true');
      details.id = `event-detail-${index}`;
      button.type = 'button';
      button.setAttribute('aria-controls', details.id);
      button.append(label, symbol);
      title.append(button);
      if (activity.summary) details.append(element('p', '', activity.summary));
      details.append(photo(activity.image, 'event-photo'), eventLink(activity, 'View event ↗'));
      entry.append(title, details);
      return { activity, entry, button, symbol, details };
    });

    for (const row of rows) {
      updateEvent(row, row.activity === selected);
      row.button.addEventListener('click', () => {
        selected = selected === row.activity ? null : row.activity;
        for (const candidate of rows) updateEvent(candidate, candidate.activity === selected);
        displayed = row.activity;
        showEventPhoto(displayed);
        updateRotation();
      });
    }

    activityList.replaceChildren(...rows.map(({ entry }) => entry));
    displayed = selected;
    showEventPhoto(displayed);
    updateRotation();
    toggle.hidden = matching.length <= pageSize;
    toggle.setAttribute('aria-expanded', String(expanded));
    const arrow = element('span', '', expanded ? '↑' : '↓');
    arrow.setAttribute('aria-hidden', 'true');
    toggle.replaceChildren(document.createTextNode(expanded ? 'Show fewer events' : 'See all past events'), arrow);
    status.textContent = `Showing ${visible.length} of ${matching.length} past events.`;
  }

  function selectEventFilter(nextFilter) {
    filter = nextFilter;
    expanded = false;
    selected = null;
    for (const option of filters) option.setAttribute('aria-pressed', String(option.dataset.filter === filter));
    renderActivities();
  }

  for (const button of filters) {
    const count = activities.filter(activity => button.dataset.filter === 'all' || categories[activity.tag] === button.dataset.filter).length;
    const tally = element('span', 'event-tally', String(count));
    button.style.setProperty('--event-share', `${activities.length ? count / activities.length * 100 : 0}%`);
    button.append(tally);
    button.addEventListener('click', () => selectEventFilter(button.dataset.filter));
  }
  toggle.addEventListener('click', () => {
    expanded = !expanded;
    renderActivities();
    if (!expanded && toggle.getBoundingClientRect().top < 88) toggle.scrollIntoView({ block: 'center' });
  });
  const theme = new URLSearchParams(location.search).get('theme');
  selectEventFilter(filters.some(button => button.dataset.filter === theme) ? theme : 'all');
}

function renderTeam(team) {
  const teamFilters = document.querySelector('.team-filters');
  const teamStatus = document.querySelector('#team-status');
  const teamGroups = new Map([
    ['Executive Committee', ['President', 'Vice President', 'Treasurer']],
    ['Events', ['Head of Academic Events', 'Head of Non-Academic Events']],
    ['Partnerships', ['Head of Partnerships']],
    ['Communications', ['Head of Communications']]
  ]);
  const members = team.map(person => {
    const card = element('article', 'team-member');
    card.append(photo(person.image, ''), personInfo(person));
    return { card, role: person.role };
  });

  teamList.append(...members.map(({ card }) => card));
  for (const [label, roles] of [['All members', null], ...teamGroups]) {
    if (roles && !members.some(({ role }) => roles.includes(role))) continue;
    const button = element('button', '', label);
    button.type = 'button';
    button.setAttribute('aria-pressed', String(roles === null));
    button.setAttribute('aria-controls', 'team-list');
    button.addEventListener('click', () => {
      for (const option of teamFilters.children) option.setAttribute('aria-pressed', String(option === button));
      let count = 0;
      for (const { card, role } of members) {
        card.hidden = roles !== null && !roles.includes(role);
        if (!card.hidden) count++;
      }
      teamStatus.textContent = `Showing ${count} of ${members.length} committee members.`;
    });
    teamFilters.append(button);
  }
  teamFilters.hidden = teamFilters.children.length < 2;
}

function renderAlumni(alumni) {
  for (const person of alumni) {
    const row = element('article', 'alumni-row');
    row.append(personInfo(person), element('span', 'year', person.years?.replace('Grad ', '')));
    alumniList.append(row);
  }
}

function eventLink(activity, label) {
  const link = element('a', 'inline-link', label);
  link.href = `event.html?id=${encodeURIComponent(eventId(activity))}`;
  return link;
}

function addToCalendar(activity) {
  const button = element('button', 'calendar-download', 'Add to calendar');
  button.type = 'button';
  button.addEventListener('click', () => {
    const url = new URL(eventLink(activity, '').href);
    const file = new Blob([calendarFile(activity, url.href)], { type: 'text/calendar;charset=utf-8' });
    const download = element('a', '');
    download.href = URL.createObjectURL(file);
    download.download = `fes-${eventId(activity)}.ics`;
    download.click();
    setTimeout(() => URL.revokeObjectURL(download.href), 1000);
  });
  return button;
}

function eventDate(date) {
  const time = element('time', '', new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'long', timeZone: 'UTC'
  }).format(new Date(`${date}T00:00:00Z`)));
  time.dateTime = date;
  return time;
}

function renderUpcoming(activities) {
  const list = document.querySelector('#upcoming-list');
  const today = swissToday();
  const upcoming = activities.filter(event => isUpcoming(event, today))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!upcoming.length) {
    list.append(element('p', 'upcoming-empty', 'New events will be announced here.'));
    return;
  }
  for (const activity of upcoming.slice(0, Number(list.dataset.limit) || upcoming.length)) {
    const card = element('article', 'upcoming-card');
    const copy = element('div', 'upcoming-copy');
    const date = eventDate(activity.date);
    const location = activity.location ? ` · ${activity.location}` : '';
    const meta = element('p', 'eyebrow');
    meta.append(date, location);
    copy.append(meta, element('h3', '', activity.title));
    if (activity.summary) copy.append(element('p', '', activity.summary));
    copy.append(eventLink(activity, 'Event details ↗'), addToCalendar(activity));
    card.append(photo(activity.image, 'upcoming-cover'), copy);
    list.append(card);
  }
}

function renderEventDetail(activities) {
  const detail = document.querySelector('#event-detail');
  const id = new URLSearchParams(window.location.search).get('id');
  const activity = activities.find(event => eventId(event) === id);
  if (!activity) {
    detail.querySelector('h1').textContent = 'Event not found';
    return;
  }
  document.title = `${activity.title} · FES EPFL`;
  detail.querySelector('h1').textContent = activity.title;
  const meta = element('p', 'event-detail-meta', activity.tag);
  if (activity.date) meta.append(' · ', eventDate(activity.date));
  if (activity.location) meta.append(` · ${activity.location}`);
  detail.append(meta);
  if (activity.date) detail.append(addToCalendar(activity));
  const description = element('div', 'event-detail-description event-description');
  fillEventDescription(description, activity);
  detail.append(photo(activity.image, 'event-detail-cover'), description);
  if (activity.photos?.length) {
    const gallery = element('div', 'gallery-grid');
    for (const [index, src] of activity.photos.entries()) {
      const link = element('a', 'gallery-image');
      const image = photo(src, '');
      image.alt = `${activity.title}, photo ${index + 1}`;
      link.href = src;
      link.append(image);
      gallery.append(link);
    }
    detail.append(element('h2', '', 'Event photos'), gallery);
  }
}

function renderEventGallery(activities) {
  const gallery = document.querySelector('#event-gallery-list');
  for (const activity of activities) {
    const card = element('article', 'gallery-card');
    const picture = element('div', 'gallery-image');
    picture.append(photo(activity.image, ''));
    const details = element('div', 'gallery-details');
    details.append(
      element('p', 'event-category', activity.tag),
      element('h3', '', activity.title)
    );
    if (activity.summary) details.append(element('p', 'gallery-summary', activity.summary));
    details.append(eventLink(activity, 'View event ↗'));
    card.append(picture, details);
    gallery.append(card);
  }
}

function renderPublicCalendar(activities) {
  mountCalendar(document.querySelector('#public-calendar'), activities);
}

const dynamicSections = [
  [activityList, 'past', renderEventArchive],
  [document.querySelector('#event-gallery-list'), 'past', renderEventGallery],
  [document.querySelector('#upcoming-list'), 'activities', renderUpcoming],
  [document.querySelector('#event-detail'), 'activities', renderEventDetail],
  [document.querySelector('#public-calendar'), 'activities', renderPublicCalendar],
  [teamList, 'team', renderTeam],
  [alumniList, 'alumni', renderAlumni]
].filter(([list]) => list);

if (dynamicSections.length) {
  try {
    const response = await fetch(new URL('./content.json', import.meta.url), { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Content unavailable (${response.status})`);
    const content = await response.json();
    const today = swissToday();
    content.past = content.activities.filter(event => !isUpcoming(event, today))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    for (const [, key, render] of dynamicSections) render(content[key]);
  } catch (error) {
    for (const button of filters) button.disabled = true;
    for (const [list] of dynamicSections) {
      const message = element('p', '', 'This section is temporarily unavailable. ');
      const link = element('a', 'inline-link', 'Visit the original FES website');
      link.href = 'https://www.fes-epfl.ch/';
      message.append(link);
      list.replaceChildren(message);
    }
    console.error(error);
  }
}

for (const target of document.querySelectorAll(revealTargets)) revealObserver.observe(target);
