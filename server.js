import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, rename, rm } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';
import { eventId } from './event-data.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const volume = process.env.RAILWAY_VOLUME_MOUNT_PATH;
const directory = resolve(root, volume || process.env.DATA_DIR || '.fes-data');
const statePath = resolve(directory, 'activities.json');
const uploads = resolve(directory, 'photos');
const enabled = process.env.PUBLIC_PUBLISH === 'true';
if (process.env.RAILWAY_ENVIRONMENT_ID && enabled && !volume) {
  throw new Error('Attach a Railway volume before enabling public publishing.');
}
const initial = JSON.parse(await readFile(resolve(root, 'content.json'), 'utf8'));
await mkdir(uploads, { recursive: true });
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

function problem(code, message) {
  return Object.assign(new Error(message), { code });
}

function send(response, code, content, type = 'application/json') {
  response.writeHead(code, {
    'Content-Type': type, 'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-cache'
  });
  response.end(content);
}

async function current() {
  let activities;
  try {
    activities = JSON.parse(await readFile(statePath, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    activities = initial.activities;
  }
  return { content: { ...initial, activities }, revision: createHash('sha256').update(JSON.stringify(activities)).digest('hex') };
}

async function body(request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] ?? '')) {
    throw problem(415, 'Send event data as JSON.');
  }
  const max = 12 * 1024 * 1024;
  if (Number(request.headers['content-length']) > max) throw problem(413, 'The upload is too large.');
  let size = 0;
  const chunks = [];
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > max) {
      request.resume();
      throw problem(413, 'The upload is too large.');
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw problem(400, 'Invalid event data.');
  }
}

function jpeg(encoded) {
  if (typeof encoded !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw problem(400, 'Invalid image data.');
  }
  const image = Buffer.from(encoded, 'base64');
  if (image.length > 2 * 1024 * 1024 || image.length < 4 ||
      image.readUInt16BE(0) !== 0xffd8 || image.readUInt16BE(image.length - 2) !== 0xffd9) {
    throw problem(400, 'Use JPEG images up to 2 MB after compression.');
  }
  return image;
}

async function publish(payload) {
  if (!payload || typeof payload !== 'object') throw problem(400, 'Invalid event data.');
  const { revision, id, cover, photos = [] } = payload;
  const { content, revision: currentRevision } = await current();
  if (revision !== currentRevision) throw problem(409, 'Events changed since you opened the admin. Copy this draft and reload before publishing.');
  const index = id ? content.activities.findIndex(event => eventId(event) === id) : -1;
  if (id && index < 0) throw problem(404, 'This event no longer exists.');
  if (!Array.isArray(photos) || photos.length > 8) throw problem(400, 'Choose up to eight photos.');
  const previous = content.activities[index];
  if (!previous && !cover) throw problem(400, 'Choose a cover image.');
  const event = { ...previous, id: previous ? eventId(previous) : randomUUID() };
  for (const [key, max] of Object.entries({ title: 140, date: 10, location: 160, tag: 20, status: 12, description: 2500 })) {
    if (typeof payload[key] !== 'string' || payload[key].length > max) throw problem(400, `Check the ${key} field.`);
    event[key] = payload[key].trim();
  }
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(event.date) &&
    !Number.isNaN(Date.parse(event.date)) && new Date(event.date).toISOString().slice(0, 10) === event.date;
  if (!event.title || !event.description || !['Professional', 'Workshop', 'Education', 'Social', 'Events'].includes(event.tag) ||
      !['upcoming', 'completed'].includes(event.status) || ((event.date || event.status === 'upcoming') && !validDate)) {
    throw problem(400, 'Check the title, description, category, status and date.');
  }
  const pictures = [];
  function prepare(encoded) {
    const name = `${randomUUID()}.jpg`;
    pictures.push([resolve(uploads, name), jpeg(encoded)]);
    return `media/uploads/${name}`;
  }
  if (cover) event.image = prepare(cover);
  event.photos = [...(previous?.photos ?? []), ...photos.map(prepare)];
  if (index < 0) content.activities.unshift(event);
  else content.activities[index] = event;
  const temporary = `${statePath}.${randomUUID()}.tmp`;
  const written = [];
  try {
    for (const [path, data] of pictures) {
      written.push(path);
      await writeFile(path, data, { flag: 'wx' });
    }
    await writeFile(temporary, JSON.stringify(content.activities), { flag: 'wx' });
    await rename(temporary, statePath);
  } catch (error) {
    await Promise.allSettled([...written, temporary].map(path => rm(path, { force: true })));
    throw error;
  }
  return { id: event.id, ...await current() };
}

let writes = Promise.resolve();
const server = createServer(async (request, response) => {
  try {
    const path = new URL(request.url, 'http://localhost').pathname;
    if (path === '/api/publishing' && request.method === 'GET') {
      return send(response, 200, JSON.stringify({ enabled, ...await current() }));
    }
    if (path === '/api/events' && request.method === 'POST') {
      if (!enabled) throw problem(403, 'Publishing is disabled on this deployment.');
      if (request.headers['sec-fetch-site'] === 'cross-site') throw problem(403, 'Open the editor directly on this site.');
      const payload = await body(request);
      const save = writes.then(() => publish(payload));
      writes = save.catch(() => {});
      return send(response, 200, JSON.stringify(await save));
    }
    if (!['GET', 'HEAD'].includes(request.method)) throw problem(405, 'Method not allowed.');
    if (path === '/content.json') return send(response, 200, request.method === 'HEAD' ? undefined : JSON.stringify((await current()).content));
    const file = path === '/' ? '/index.html' : path;
    const isUpload = /^\/media\/uploads\/[a-f0-9-]+\.jpg$/.test(file);
    const isStatic = /^\/(?:index|events?|admin|master|community|partners|contact)\.html$|^\/(?:style\.css|(?:site|admin|event-calendar|event-data)\.js)$|^\/(?:media|fonts)\/[a-z0-9_-]+\.(?:svg|png|webp|woff2)$/i.test(file);
    if (!isUpload && !isStatic) throw problem(404, 'Not found.');
    const target = isUpload ? resolve(uploads, file.split('/').pop()) : resolve(root, `.${file}`);
    const content = await readFile(target);
    send(response, 200, request.method === 'HEAD' ? undefined : content, types[extname(file)]);
  } catch (error) {
    const code = error.code === 'ENOENT' ? 404 : Number.isInteger(error.code) ? error.code : 500;
    if (code === 500) console.error(error);
    send(response, code, JSON.stringify({ error: code === 500 ? 'The server could not save the event.' : code === 404 && error.code === 'ENOENT' ? 'Not found.' : error.message }));
  }
});

server.listen(Number(process.env.PORT || 3000), '0.0.0.0');
