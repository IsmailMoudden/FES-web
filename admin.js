import { cleanEventMarkup, fillEventDescription, markdownToEventMarkup, safeEventLink } from './event-description.js?v=2';
import { eventId, isUpcoming, swissToday } from './event-data.js?v=2';
import { mountCalendar } from './event-calendar.js?v=2';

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
const descriptionEditor = document.querySelector('#description-editor');
let snapshot;

function refreshPicker(selected = '') {
  const upcoming = document.createElement('optgroup');
  upcoming.label = 'Upcoming events';
  const past = document.createElement('optgroup');
  past.label = 'Past events';
  const today = swissToday();
  for (const event of snapshot.content.activities) {
    const group = isUpcoming(event, today) ? upcoming : past;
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
  for (const key of ['title', 'date', 'location', 'tag', 'summary']) {
    if (event?.[key]) fields.namedItem(key).value = event[key];
  }
  deleteButton.hidden = !event;
  fields.cover.required = !event;
  fields.date.required = !event || Boolean(event.date);
  updateDateStatus();
  fillEventDescription(descriptionEditor, event ?? {});
  clearPreviewFiles();
  renderPreview(livePreview);
}

picker.addEventListener('change', () => {
  saveStatus.textContent = '';
  fillForm();
});
function updateDateStatus() {
  const date = fields.date.value;
  document.querySelector('#event-date-status').textContent = date
    ? (isUpcoming({ date }) ? 'Upcoming' : 'Past event') + ' · set automatically from the date.'
    : 'Events without a date stay in the archives.';
}
fields.date.addEventListener('input', updateDateStatus);

const toolbar = document.querySelector('.description-toolbar');
const previewDialog = document.querySelector('#preview-dialog');
const previewBody = document.querySelector('#preview-body');
const livePreview = document.querySelector('#live-preview-body');
const previewFiles = new Map();
let editorSelection;

function clearPreviewFiles() {
  for (const url of previewFiles.values()) URL.revokeObjectURL(url);
  previewFiles.clear();
}

function rememberSelection() {
  const selection = window.getSelection();
  if (selection.rangeCount && descriptionEditor.contains(selection.getRangeAt(0).commonAncestorContainer)) {
    editorSelection = selection.getRangeAt(0).cloneRange();
  }
}
document.addEventListener('selectionchange', rememberSelection);
toolbar.addEventListener('mousedown', event => {
  if (event.target.closest('button')) event.preventDefault();
});
toolbar.addEventListener('click', event => {
  const button = event.target.closest('[data-command]');
  if (!button) return;
  const command = button.dataset.command;
  let value = button.dataset.value ?? null;
  if (command === 'createLink') {
    const url = window.prompt('Link address (https:// or mailto:)');
    if (url === null) return;
    value = safeEventLink(url);
    if (!value) {
      saveStatus.textContent = 'Enter a valid web or email link.';
      return;
    }
  }
  descriptionEditor.focus();
  if (editorSelection && descriptionEditor.contains(editorSelection.commonAncestorContainer)) {
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(editorSelection);
  }
  if (command === 'createLink' && window.getSelection().isCollapsed) {
    const link = document.createElement('a');
    link.href = value;
    link.textContent = value;
    document.execCommand('insertHTML', false, link.outerHTML);
  } else {
    document.execCommand(command, false, value);
  }
  rememberSelection();
  renderPreview(livePreview);
});
descriptionEditor.addEventListener('paste', event => {
  event.preventDefault();
  document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
});
descriptionEditor.addEventListener('drop', event => event.preventDefault());

const markdownDialog = document.querySelector('#markdown-dialog');
const markdownForm = document.querySelector('#markdown-form');
const markdownStatus = document.querySelector('#markdown-status');

document.querySelector('#admin-markdown').addEventListener('click', () => {
  rememberSelection();
  markdownForm.reset();
  markdownStatus.textContent = '';
  markdownDialog.showModal();
});
document.querySelector('#markdown-cancel').addEventListener('click', () => markdownDialog.close());
markdownForm.elements.file.addEventListener('change', async () => {
  const file = markdownForm.elements.file.files[0];
  if (!file) return;
  try {
    if (file.size > 80000) throw new Error('Choose a Markdown file under 80 KB.');
    const source = await file.text();
    if (source.length > 20000) throw new Error('The Markdown file contains more than 20,000 characters.');
    if (markdownDialog.open && markdownForm.elements.file.files[0] === file) {
      markdownForm.elements.markdown.value = source;
      markdownStatus.textContent = '';
    }
  } catch (error) {
    markdownStatus.textContent = error.message;
  }
});
markdownForm.addEventListener('submit', event => {
  event.preventDefault();
  const source = markdownForm.elements.markdown.value.trim();
  if (!source) return;
  const markup = document.createElement('div');
  markup.append(markdownToEventMarkup(source));
  markdownDialog.close();
  descriptionEditor.focus();
  const selection = window.getSelection();
  const position = editorSelection && descriptionEditor.contains(editorSelection.commonAncestorContainer)
    ? editorSelection : document.createRange();
  if (position !== editorSelection) {
    position.selectNodeContents(descriptionEditor);
    position.collapse(false);
  }
  selection.removeAllRanges();
  selection.addRange(position);
  document.execCommand('insertHTML', false, markup.innerHTML);
  renderPreview(livePreview);
});

function renderPreview(target) {
  const existing = snapshot.content.activities.find(event => eventId(event) === picker.value);
  const title = document.createElement('h2');
  if (target === previewBody) title.id = 'preview-heading';
  title.textContent = fields.title.value.trim() || 'Untitled event';
  const meta = document.createElement('p');
  const date = fields.date.value;
  const formattedDate = date ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' })
    .format(new Date(`${date}T00:00:00Z`)) : '';
  meta.className = 'event-detail-meta';
  meta.textContent = [fields.tag.value, formattedDate, fields.location.value].filter(Boolean).join(' · ');
  target.replaceChildren(title, meta);

  function previewImage(fileOrPath, className) {
    const image = document.createElement('img');
    if (typeof fileOrPath === 'string') image.src = fileOrPath;
    else {
      if (!previewFiles.has(fileOrPath)) previewFiles.set(fileOrPath, URL.createObjectURL(fileOrPath));
      image.src = previewFiles.get(fileOrPath);
    }
    image.className = className;
    image.alt = '';
    return image;
  }

  const cover = fields.cover.files[0] ?? existing?.image;
  if (cover) target.append(previewImage(cover, 'event-detail-cover'));
  const description = document.createElement('div');
  description.className = 'event-detail-description event-description';
  description.append(cleanEventMarkup(descriptionEditor.innerHTML));
  target.append(description);
  const photos = [...(existing?.photos ?? []), ...fields.photos.files];
  if (photos.length) {
    const gallery = document.createElement('div');
    gallery.className = 'gallery-grid';
    gallery.append(...photos.map(photo => previewImage(photo, 'gallery-image')));
    target.append(gallery);
  }
}

form.addEventListener('input', event => {
  if (event.target.type === 'file') clearPreviewFiles();
  renderPreview(livePreview);
});
document.querySelector('#admin-preview').addEventListener('click', () => {
  renderPreview(previewBody);
  previewDialog.showModal();
});
previewDialog.addEventListener('close', () => previewBody.replaceChildren());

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
  const description = descriptionEditor.innerText.trim();
  if (!description || description.length > 2500) {
    saveStatus.textContent = 'Enter a description of up to 2,500 characters.';
    descriptionEditor.focus();
    return;
  }
  const formatted = document.createElement('div');
  formatted.append(cleanEventMarkup(descriptionEditor.innerHTML));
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
    const payload = { revision: snapshot.revision, id: picker.value, description, richDescription: formatted.innerHTML };
    for (const key of ['title', 'date', 'location', 'tag', 'summary']) payload[key] = data.get(key).trim();
    payload.status = isUpcoming(payload) ? 'upcoming' : 'completed';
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
    clearPreviewFiles();
    form.reset();
    descriptionEditor.replaceChildren();
    livePreview.replaceChildren();
    await initializePublishing();
    login.elements.password.focus();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    logout.disabled = false;
  }
});

initializePublishing();
