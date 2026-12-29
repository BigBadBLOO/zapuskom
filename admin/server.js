import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SESSION_DAYS, checkPassword, createLimiter, hashToken, newToken } from './auth.js';
import { openStore } from './store.js';

const publicDir = join(import.meta.dirname, 'public');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const headers = {
  'cache-control': 'no-store',
  'content-security-policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-robots-tag': 'noindex',
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const readJson = async (request, limit) => {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, 'Слишком большой запрос');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) ?? {};
  } catch {
    throw new HttpError(400, 'Неверные данные');
  }
};

export const createApp = (dataDir, publicUrl) => {
  const store = openStore(dataDir);
  const limiter = createLimiter();
  const site = publicUrl ? new URL(publicUrl) : null;
  const cookieName = site ? '__Host-session' : 'session';
  const cookie = (value, age) => `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${site ? '; Secure' : ''}`;

  const checkOrigin = ({ headers: { host = '', origin }, method }) => {
    const known = site ? host === site.host : /^(127\.0\.0\.1|localhost):\d+$/.test(host);
    const expected = site ? site.origin : `http://${host}`;
    if (!known || (origin && origin !== expected)) throw new HttpError(403, 'Неверный адрес');
    if (site && method !== 'GET' && !origin) throw new HttpError(403, 'Неверный адрес');
  };
  const clientAddress = (request) => (site && request.headers['x-forwarded-for']?.split(',').at(-1).trim()) || request.socket.remoteAddress;
  const sessionToken = (request) => {
    const pair = (request.headers.cookie ?? '').split(/;\s*/).find((item) => item.startsWith(`${cookieName}=`));
    return pair ? hashToken(pair.slice(cookieName.length + 1)) : null;
  };

  const login = async (request) => {
    const body = await readJson(request, 4096);
    if (typeof body.login !== 'string' || typeof body.password !== 'string') throw new HttpError(400, 'Введите логин и пароль');
    if (!store.hasUsers()) throw new HttpError(403, 'Вход ещё не создан. Выполните на сервере npm run user');
    const address = clientAddress(request);
    if (!limiter.take(address)) throw new HttpError(429, 'Слишком много попыток. Подождите 15 минут');
    const user = store.findUser(body.login.trim());
    if (!(await checkPassword(body.password, user?.password))) throw new HttpError(401, 'Неверный логин или пароль');
    limiter.reset(address);
    const token = newToken();
    const age = SESSION_DAYS * 86400;
    store.addSession(hashToken(token), user.login, Date.now() + age * 1000);
    return cookie(token, age);
  };

  const server = createServer(async (request, response) => {
    const send = (status, body, extra = {}) => {
      response.writeHead(status, { ...headers, 'content-type': 'application/json', ...extra });
      response.end(Buffer.isBuffer(body) ? body : JSON.stringify(body));
    };
    try {
      checkOrigin(request);
      const { pathname } = new URL(request.url, 'http://localhost');
      const route = `${request.method} ${pathname}`;
      const token = sessionToken(request);
      const signedIn = Boolean(token) && store.hasSession(token);

      if (route === 'POST /api/login') return send(200, {}, { 'set-cookie': await login(request) });
      if (route === 'POST /api/logout') {
        if (token) store.dropSession(token);
        return send(200, {}, { 'set-cookie': cookie('', 0) });
      }
      if (pathname.startsWith('/api/') && !signedIn) throw new HttpError(401, 'Войдите заново');
      if (route === 'GET /api/data') return send(200, store.load());
      if (route === 'PUT /api/data') {
        const body = await readJson(request, 5_000_000);
        const valid = Array.isArray(body.leads) && Array.isArray(body.spend) && body.leads.every((lead) => lead?.id && Array.isArray(lead.payments));
        if (!valid) throw new HttpError(400, 'Неверные данные');
        const saved = store.save(body);
        if (!saved) throw new HttpError(409, 'Данные изменены в другой вкладке. Обновите страницу.');
        return send(200, saved);
      }

      const page = signedIn ? 'index.html' : 'login.html';
      const name = pathname === '/' ? page : pathname.slice(1);
      const allowed = pathname === '/' || (/^[\w-]+\.\w+$/.test(name) && extname(name) !== '.html');
      if (request.method !== 'GET' || !allowed || !existsSync(join(publicDir, name))) throw new HttpError(404, 'Не найдено');
      return send(200, await readFile(join(publicDir, name)), { 'content-type': types[extname(name)] ?? 'application/octet-stream' });
    } catch (error) {
      if (error instanceof HttpError) return send(error.status, { error: error.message });
      console.error(error);
      return send(500, { error: 'Ошибка сервера' });
    }
  });
  server.on('close', store.close);
  return server;
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 4310);
  const { PUBLIC_URL, DATA_DIR = join(import.meta.dirname, 'data') } = process.env;
  createApp(DATA_DIR, PUBLIC_URL).listen(port, '127.0.0.1', () => {
    console.log(`Админка: ${PUBLIC_URL ?? `http://127.0.0.1:${port}`}`);
  });
}
