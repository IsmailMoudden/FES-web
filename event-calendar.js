import { eventId } from './event-data.js';

const dateLabel = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
const monthLabel = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const isoDate = date => date.toISOString().slice(0, 10);

function node(tag, text, className) {
  const result = document.createElement(tag);
  result.textContent = text;
  if (className) result.className = className;
  return result;
}

function control(label) {
  const button = node('button', label);
  button.type = 'button';
  return button;
}

export function mountCalendar(container, events, editEvent) {
  const byDate = new Map();
  for (const event of events) {
    if (!event.date) continue;
    if (!byDate.has(event.date)) byDate.set(event.date, []);
    byDate.get(event.date).push(event);
  }

  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich', dateStyle: 'short' }).format(new Date());
  const firstUpcoming = [...byDate.keys()].sort().find(date => date >= today);
  let selected = firstUpcoming ?? today;
  let month = new Date(`${selected.slice(0, 7)}-01T00:00:00Z`);
  const heading = node('h3', '');
  heading.setAttribute('aria-live', 'polite');
  const previous = control('‹');
  const next = control('›');
  previous.setAttribute('aria-label', 'Previous month');
  next.setAttribute('aria-label', 'Next month');
  const bar = node('div', '', 'calendar-bar');
  bar.append(previous, heading, next);
  const grid = node('div', '', 'calendar-grid');
  const agenda = node('div', '', 'calendar-agenda');
  container.replaceChildren(bar, grid, agenda);

  function showAgenda() {
    const title = node('h4', dateLabel.format(new Date(`${selected}T00:00:00Z`)));
    agenda.replaceChildren(title);
    for (const button of grid.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.date === selected));
    }
    const items = byDate.get(selected) ?? [];
    if (!items.length) agenda.append(node('p', 'No events on this date.'));
    for (const event of items) {
      const link = editEvent ? control(event.title) : node('a', event.title);
      if (editEvent) link.addEventListener('click', () => editEvent(event));
      else link.href = `event.html?id=${encodeURIComponent(eventId(event))}`;
      const row = node('div', '', 'calendar-event');
      row.append(link, node('span', [event.status === 'upcoming' ? 'Upcoming' : 'Completed', event.location].filter(Boolean).join(' · ')));
      agenda.append(row);
    }
  }

  function render() {
    heading.textContent = monthLabel.format(month);
    grid.replaceChildren(...weekdays.map(day => node('span', day, 'calendar-weekday')));
    const year = month.getUTCFullYear(), index = month.getUTCMonth();
    const offset = (month.getUTCDay() + 6) % 7;
    const days = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
    for (let day = 0; day < offset; day++) grid.append(node('span', ''));
    for (let day = 1; day <= days; day++) {
      const date = new Date(Date.UTC(year, index, day));
      const value = isoDate(date);
      const count = byDate.get(value)?.length ?? 0;
      const button = control(String(day));
      button.dataset.date = value;
      button.setAttribute('aria-label', `${dateLabel.format(date)}, ${count} ${count === 1 ? 'event' : 'events'}`);
      if (value === today) button.setAttribute('aria-current', 'date');
      if (count) button.append(node('small', String(count), 'calendar-count'));
      button.addEventListener('click', () => {
        selected = value;
        showAgenda();
      });
      grid.append(button);
    }
    showAgenda();
  }

  function shift(step) {
    month = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + step, 1));
    const prefix = isoDate(month).slice(0, 7);
    selected = [...byDate.keys()].sort().find(date => date.startsWith(prefix)) ?? isoDate(month);
    render();
  }
  previous.addEventListener('click', () => shift(-1));
  next.addEventListener('click', () => shift(1));
  render();
}

const escapeText = value => String(value ?? '').replaceAll('\\', '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[,;]/g, '\\$&');

export function calendarFile(event, url) {
  const end = new Date(`${event.date}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 1);
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FES EPFL//Events//EN', 'BEGIN:VEVENT',
    `UID:${escapeText(eventId(event))}@fes-epfl.ch`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${event.date.replaceAll('-', '')}`, `DTEND;VALUE=DATE:${isoDate(end).replaceAll('-', '')}`,
    `SUMMARY:${escapeText(event.title)}`, `DESCRIPTION:${escapeText(event.description)}`,
    `LOCATION:${escapeText(event.location)}`, `URL:${url}`, 'END:VEVENT', 'END:VCALENDAR'
  ];
  const encoder = new TextEncoder();
  return lines.map(line => {
    let result = '', bytes = 0;
    for (const letter of line) {
      const width = encoder.encode(letter).length;
      if (bytes + width > 75) {
        result += '\r\n ';
        bytes = 1;
      }
      result += letter;
      bytes += width;
    }
    return result;
  }).join('\r\n') + '\r\n';
}
