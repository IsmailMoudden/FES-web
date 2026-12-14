import { eventId } from './event-data.js';
import { mountCalendar } from './event-calendar.js';

const api = 'https://api.github.com/repos/IsmailMoudden/FES-web';
const login = document.querySelector('#admin-login');
const editor = document.querySelector('#admin-editor');
const form = document.querySelector('#admin-form');
const picker = document.querySelector('#admin-event');
const status = document.querySelector('#admin-status');
const logout = document.querySelector('#admin-logout');
const fields = form.elements;
let token;
let snapshot;

async function request(path, method = 'GET', body, accept = 'application/vnd.github+json') {
  const response = await fetch(api + path, {
    method,
    redirect: 'error',
    headers: { Authorization: `Bearer ${token}`, Accept: accept, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body)
  });
  if (!response.ok) {
    throw new Error(`GitHub returned ${response.status}. Check token permissions or reconnect if the branch changed.`);
  }
  return response.json();
}

async function loadSnapshot() {
  const ref = await request('/git/ref/heads/main');
  const head = ref.object.sha;
  const [commit, content] = await Promise.all([
    request(`/git/commits/${head}`),
    request(`/contents/content.json?ref=${head}`, 'GET', undefined, 'application/vnd.github.raw+json')
  ]);
  return { head, tree: commit.tree.sha, content };
}

function refreshPicker(selected = '') {
  picker.replaceChildren(new Option('New event', ''), ...snapshot.content.activities.map(event =>
    new Option(`${event.title} · ${event.status === 'upcoming' ? 'Upcoming' : 'Completed'}`, eventId(event))
  ));
  picker.value = selected;
  fillForm();
  mountCalendar(document.querySelector('#admin-calendar'), snapshot.content.activities, event => {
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
  fields.cover.required = !event;
  fields.date.required = fields.namedItem('status').value === 'upcoming';
}

picker.addEventListener('change', fillForm);
fields.namedItem('status').addEventListener('change', () => {
  fields.date.required = fields.namedItem('status').value === 'upcoming';
});

const vaultKey = 'fes-admin-vault-v1';
const passwordInput = login.elements.password;
const confirmationInput = login.elements.confirmation;
const tokenInput = login.elements.token;
const forget = document.querySelector('#admin-forget');
const encoder = new TextEncoder();

function updateLoginMode() {
  const configured = localStorage.getItem(vaultKey) !== null;
  document.querySelector('#admin-token-field').hidden = configured;
  document.querySelector('#admin-confirm-field').hidden = configured;
  tokenInput.required = confirmationInput.required = !configured;
  passwordInput.minLength = configured ? 0 : 12;
  passwordInput.autocomplete = configured ? 'current-password' : 'new-password';
  login.querySelector('button').textContent = configured ? 'Unlock admin' : 'Set password and connect';
  document.querySelector('#admin-login-help').textContent = configured
    ? 'Enter your password to unlock the GitHub credential saved on this browser.'
    : 'Enter a GitHub token once, then choose a password of at least 12 characters. Three unrelated words can make it easier to remember.';
  forget.hidden = !configured;
}
updateLoginMode();

async function passwordKey(password, salt) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}

async function saveCredential(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await passwordKey(password, salt);
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(token));
  localStorage.setItem(vaultKey, JSON.stringify({
    salt: [...salt], iv: [...iv], encrypted: [...new Uint8Array(encrypted)]
  }));
}

async function unlockCredential(saved, password) {
  try {
    const { salt, iv, encrypted } = JSON.parse(saved);
    const key = await passwordKey(password, new Uint8Array(salt));
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(iv) }, key, new Uint8Array(encrypted));
    return new TextDecoder().decode(plain);
  } catch {
    throw new Error('Incorrect password or unreadable saved credential.');
  }
}

login.addEventListener('submit', async event => {
  event.preventDefault();
  const button = login.querySelector('button');
  const saved = localStorage.getItem(vaultKey);
  const password = passwordInput.value;
  if (!saved && password !== confirmationInput.value) {
    status.textContent = 'The passwords do not match.';
    return;
  }
  button.disabled = forget.disabled = true;
  const enteredToken = tokenInput.value.trim();
  login.reset();
  status.textContent = 'Connecting to GitHub…';
  try {
    token = saved ? await unlockCredential(saved, password) : enteredToken;
    const repository = await request('');
    if (!repository.permissions?.push) throw new Error('This GitHub account needs write access to FES-web.');
    snapshot = await loadSnapshot();
    if (!saved) await saveCredential(password);
    refreshPicker();
    login.hidden = true;
    forget.hidden = true;
    editor.hidden = false;
    status.textContent = 'Connected to GitHub.';
  } catch (error) {
    token = undefined;
    status.textContent = error.message;
    passwordInput.focus();
  } finally {
    button.disabled = forget.disabled = false;
  }
});

logout.addEventListener('click', () => {
  token = undefined;
  snapshot = undefined;
  form.reset();
  picker.replaceChildren();
  editor.hidden = true;
  login.hidden = false;
  updateLoginMode();
  status.textContent = 'Signed out.';
  passwordInput.focus();
});

forget.addEventListener('click', () => {
  if (!window.confirm('Reset the saved credential? You will need your GitHub token to set a new password.')) return;
  localStorage.removeItem(vaultKey);
  login.reset();
  updateLoginMode();
  status.textContent = 'Reset complete. Enter a GitHub token and choose a new password.';
  tokenInput.focus();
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

async function uploadImage(file) {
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
  const content = canvas.toDataURL('image/jpeg', .85).split(',')[1];
  const blob = await request('/git/blobs', 'POST', { content, encoding: 'base64' });
  return { path: `media/events/${crypto.randomUUID()}.jpg`, mode: '100644', type: 'blob', sha: blob.sha };
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const data = new FormData(form);
  const cover = fields.cover.files[0];
  const photos = [...fields.photos.files];
  if (photos.length > 8) {
    status.textContent = 'Choose up to eight additional photos per save.';
    return;
  }
  const button = form.querySelector('button');
  button.disabled = picker.disabled = logout.disabled = true;
  status.textContent = 'Saving to GitHub…';
  try {
    const content = structuredClone(snapshot.content);
    const index = content.activities.findIndex(item => eventId(item) === picker.value);
    if (index === -1 && !cover) throw new Error('Choose a cover image for the new event.');
    const previous = content.activities[index];
    const id = previous ? eventId(previous) : crypto.randomUUID();
    const activity = { ...previous, id };
    for (const key of ['title', 'date', 'location', 'tag', 'status', 'description']) {
      activity[key] = data.get(key).trim();
    }
    if (!activity.title || !activity.description) throw new Error('Enter a title and description.');
    const images = [];
    if (cover) {
      const image = await uploadImage(cover);
      activity.image = image.path;
      images.push(image);
    }
    activity.photos = [...(previous?.photos ?? [])];
    for (const file of photos) {
      const image = await uploadImage(file);
      images.push(image);
      activity.photos.push(image.path);
    }
    if (index === -1) content.activities.unshift(activity);
    else content.activities[index] = activity;
    const tree = await request('/git/trees', 'POST', {
      base_tree: snapshot.tree,
      tree: [...images, { path: 'content.json', mode: '100644', type: 'blob', content: JSON.stringify(content, null, 2) + '\n' }]
    });
    const commit = await request('/git/commits', 'POST', {
      message: `Update FES event: ${activity.title}`, tree: tree.sha, parents: [snapshot.head]
    });
    await request('/git/refs/heads/main', 'PATCH', { sha: commit.sha, force: false });
    snapshot = { content, tree: tree.sha, head: commit.sha };
    refreshPicker(id);
    status.textContent = 'Saved. GitHub Pages will publish this update shortly.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = picker.disabled = logout.disabled = false;
  }
});
