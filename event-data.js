export function eventId(event) {
  return event.id ?? event.image.split('/').pop().split('.')[0];
}
