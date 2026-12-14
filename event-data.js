export function eventId(event) {
  return event.id ?? event.image.split('/').pop().split('.')[0];
}

const swissDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich', dateStyle: 'short' });

export function swissToday(now = new Date()) {
  return swissDate.format(now);
}

export function isUpcoming(event, today = swissToday()) {
  return Boolean(event.date && event.date >= today);
}
