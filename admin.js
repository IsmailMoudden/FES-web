import { eventId } from './event-data.js';
import { mountCalendar } from './event-calendar.js';

const editor = document.querySelector('#admin-editor');
const login = document.querySelector('#admin-login');
const logout = document.querySelector('#admin-logout');
const form = document.querySelector('#admin-form');
const picker = document.querySelector('#admin-event');
const status = document.querySelector('#admin-status');
const saveStatus = document.querySelector('#admin-save-status');
const saveButton = form.querySelector('button[type="submit"]');
const deleteButton = document.querySelector('#admin-delete');
const fields = form.elements;
let snapshot;

function refreshPicker(selected = '') {
  const upcoming = document.createElement('optgroup');
  upcoming.label = 'Upcoming events';
  const past = document.createElement('optgroup');
  past.label = 'Past events';
  for (const event of snapshot.content.activities) {
    const group = event.status === 'upcoming' ? upcoming : past;
    group.append(new Option(event.title, eventId(event)));
  }
  picker.replaceChildren(new Option('New event', ''), ...[upcoming, past].filter(group => group.children.length));
  picker.value = selected;
  fillForm();
  mountCalendar(document.querySelector('#admin-calendar'), snapshot.content.activities, event => {
    if (picker.disabled) return;
    picker.value = eventId(event);
    fillForm();
    fields.title.focus();
  });
}

function fillForm() {
  const event = snapshot.content.activities.find(item => eventId(item) === picker.value);
  form.reset();
  for (const key of ['title', 'date', 'location', 'tag', 'status', 'description']) {
    if (event?.[key]) fields.namedItem(key).value = event[key];
  }
  if (event && !event.status) fields.namedItem('status').value = 'completed';
  deleteButton.hidden = !event;
  fields.cover.required = !event;
  fields.date.required = fields.namedItem('status').value === 'upcoming';
}

picker.addEventListener('change', () => {
  saveStatus.textContent = '';
  fillForm();
});
fields.namedItem('status').addEventListener('change', () => {
  fields.date.required = fields.namedItem('status').value === 'upcoming';
});

const previewDialog = document.querySelector('#preview-dialog');
const previewBody = document.querySelector('#preview-body');
const previewUrls = [];

document.querySelector('#admin-preview').addEventListener('click', () => {
  const existing = snapshot.content.activities.find(event => eventId(event) === picker.value);
  const title = document.createElement('h2');
  title.id = 'preview-heading';
  title.textContent = fields.title.value.trim() || 'Untitled event';
  const meta = document.createElement('p');
  const date = fields.date.value;
  const formattedDate = date ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' })
    .format(new Date(`${date}T00:00:00Z`)) : '';
  meta.className = 'event-detail-meta';
  meta.textContent = [fields.tag.value, formattedDate, fields.location.value, fields.namedItem('status').selectedOptions[0].textContent].filter(Boolean).join(' · ');
  previewBody.replaceChildren(title, meta);

  function previewImage(fileOrPath, className) {
    const image = document.createElement('img');
    if (typeof fileOrPath === 'string') image.src = fileOrPath;
    else {
      image.src = URL.createObjectURL(fileOrPath);
      previewUrls.push(image.src);
    }
    image.className = className;
    image.alt = '';
    return image;
  }

  const cover = fields.cover.files[0] ?? existing?.image;
  if (cover) previewBody.append(previewImage(cover, 'event-detail-cover'));
  const description = document.createElement('p');
  description.className = 'event-detail-description';
  description.textContent = fields.description.value;
  previewBody.append(description);
  const photos = [...(existing?.photos ?? []), ...fields.photos.files];
  if (photos.length) {
    const gallery = document.createElement('div');
    gallery.className = 'gallery-grid';
    gallery.append(...photos.map(photo => previewImage(photo, 'gallery-image')));
    previewBody.append(gallery);
  }
  previewDialog.showModal();
});

previewDialog.addEventListener('close', () => {
  for (const url of previewUrls.splice(0)) URL.revokeObjectURL(url);
  previewBody.replaceChildren();
});

async function encodeImage(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 15 * 1024 * 1024) {
    throw new Error('Choose JPEG, PNG or WebP images under 15 MB.');
  }
  const image = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const ratio = Math.min(1, 1600 / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * ratio));
  canvas.height = Math.max(1, Math.round(image.height * ratio));
  const context = canvas.getContext('2d', { alpha: false });
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL('image/jpeg', .85).split(',')[1];
}

form.addEventListener('invalid', () => {
  const firstInvalid = form.querySelector(':invalid');
  const label = firstInvalid?.labels?.[0]?.childNodes[0]?.textContent.trim();
  saveStatus.textContent = label ? `Check the ${label.toLowerCase()} field before publishing.` : 'Check the required fields before publishing.';
}, true);

form.addEventListener('submit', async event => {
  event.preventDefault();
  const data = new FormData(form);
  const cover = fields.cover.files[0];
  const photos = [...fields.photos.files];
  if (photos.length > 8) {
    saveStatus.textContent = 'Choose up to eight additional photos per save.';
    return;
  }
  saveButton.disabled = picker.disabled = logout.disabled = deleteButton.disabled = true;
  saveButton.textContent = 'Publishing…';
  saveStatus.textContent = 'Saving event…';
  try {
    const payload = { revision: snapshot.revision, id: picker.value };
    for (const key of ['title', 'date', 'location', 'tag', 'status', 'description']) payload[key] = data.get(key).trim();
    if (cover) payload.cover = await encodeImage(cover);
    payload.photos = [];
    for (const file of photos) payload.photos.push(await encodeImage(file));
    const response = await fetch('api/events', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Publication failed.');
    snapshot = result;
    refreshPicker(result.id);
    const link = document.createElement('a');
    link.href = `event.html?id=${encodeURIComponent(result.id)}`;
    link.textContent = 'View the published event';
    saveStatus.replaceChildren('Published. ', link);
  } catch (error) {
    saveStatus.textContent = error.message;
  } finally {
    saveButton.disabled = picker.disabled = logout.disabled = deleteButton.disabled = false;
    saveButton.textContent = 'Save and publish';
  }
});

deleteButton.addEventListener('click', async () => {
  const event = snapshot.content.activities.find(item => eventId(item) === picker.value);
  if (!event || !window.confirm(`Delete “${event.title}” from the site?`)) return;
  saveButton.disabled = picker.disabled = logout.disabled = deleteButton.disabled = true;
  saveStatus.textContent = 'Deleting event…';
  try {
    const response = await fetch('api/events', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: eventId(event), revision: snapshot.revision })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not delete the event.');
    snapshot = result;
    refreshPicker();
    saveStatus.textContent = 'Event deleted.';
  } catch (error) {
    saveStatus.textContent = error.message;
  } finally {
    saveButton.disabled = picker.disabled = logout.disabled = deleteButton.disabled = false;
    if (deleteButton.hidden) picker.focus();
  }
});

async function initializePublishing() {
  status.textContent = 'Loading events…';
  try {
    const response = await fetch('api/publishing', { headers: { Accept: 'application/json' } });
    if (response.status === 404) {
      status.textContent = 'To publish events, open this page on the Railway-hosted site.';
      return;
    }
    if (!response.ok) throw new Error('Could not load the editor.');
    snapshot = await response.json();
    if (!snapshot.enabled) {
      status.textContent = 'Publishing is disabled on this deployment.';
      return;
    }
    if (!snapshot.configured) {
      status.textContent = snapshot.setupMessage || 'The site owner must finish configuring publication.';
      return;
    }
    editor.hidden = !snapshot.authenticated;
    login.hidden = snapshot.authenticated;
    status.textContent = snapshot.authenticated ? '' : 'Enter the admin password to publish events.';
    if (snapshot.authenticated) refreshPicker();
  } catch {
    status.textContent = 'Could not load events. Reload the page and try again.';
  }
}

login.addEventListener('submit', async event => {
  event.preventDefault();
  const button = login.querySelector('button');
  button.disabled = true;
  try {
    const response = await fetch('api/admin/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: login.elements.password.value })
    });
    login.reset();
    if (!response.ok) throw new Error((await response.json()).error);
    await initializePublishing();
  } catch (error) {
    status.textContent = error.message;
    login.elements.password.focus();
  } finally {
    button.disabled = false;
  }
});

logout.addEventListener('click', async () => {
  logout.disabled = true;
  try {
    const response = await fetch('api/admin/logout', { method: 'POST' });
    if (!response.ok) throw new Error('Could not sign out. Try again.');
    editor.hidden = true;
    form.reset();
    await initializePublishing();
    login.elements.password.focus();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    logout.disabled = false;
  }
});

initializePublishing();
