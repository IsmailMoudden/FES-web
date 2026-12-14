import { eventId } from './event-data.js';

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

login.addEventListener('submit', async event => {
  event.preventDefault();
  const button = login.querySelector('button');
  button.disabled = true;
  token = login.elements.token.value.trim();
  login.reset();
  try {
    const repository = await request('');
    if (!repository.permissions?.push) throw new Error('This GitHub account needs write access to FES-web.');
    snapshot = await loadSnapshot();
    refreshPicker();
    login.hidden = true;
    editor.hidden = false;
    status.textContent = 'Connected to GitHub.';
  } catch (error) {
    token = undefined;
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

logout.addEventListener('click', () => {
  token = undefined;
  snapshot = undefined;
  form.reset();
  picker.replaceChildren();
  editor.hidden = true;
  login.hidden = false;
  status.textContent = 'Signed out.';
  login.elements.token.focus();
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
