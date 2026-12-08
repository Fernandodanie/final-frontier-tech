import http from 'node:http';
import { open, realpath } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = await realpath(path.dirname(fileURLToPath(import.meta.url)));

const PUBLIC_PAGES = new Set(['index.html', 'experience.html', 'labs.html', 'caso.html']);
const INTERNAL_PAGES = new Set(['admin.html', 'preview.html', 'brand.html', 'design-system.html']);
const DEV_PAGES = new Set([...PUBLIC_PAGES, ...INTERNAL_PAGES]);
const DIRECTORIES = new Set(['css', 'js', 'assets', 'vendor']);
const DESIGN_SYSTEM_ASSETS = new Set(['fft-tokens.css', 'fft-components.css', 'fft-components.js', 'fft-design-tokens.json']);
const VALID_MODES = new Set(['development', 'public']);

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.gif': 'image/gif', '.avif': 'image/avif',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm',
  '.woff2': 'font/woff2', '.json': 'application/json',
};

const headers = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
};

export function parseServerConfig(env = process.env) {
  const rawMode = (env.APP_MODE ?? 'development').trim().toLowerCase();
  if (!VALID_MODES.has(rawMode)) {
    throw new Error(`APP_MODE inválido: "${env.APP_MODE}". Valores permitidos: development, public.`);
  }

  const rawHost = (env.HOST ?? '127.0.0.1').trim();
  if (!rawHost || !/^[a-zA-Z0-9.:_-]+$/.test(rawHost)) {
    throw new Error(`HOST inválido: "${env.HOST}".`);
  }

  const rawPort = env.PORT === undefined || env.PORT === '' ? '5500' : String(env.PORT).trim();
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT inválido: "${env.PORT}". Debe ser un entero entre 1 y 65535.`);
  }

  return { mode: rawMode, host: rawHost, port };
}

export function sanitizePublicLandingHtml(html) {
  return html
    .replace(/^[ \t]*<a\b[^>]*\bdata-local-admin\b[^>]*>[\s\S]*?<\/a>[ \t]*\r?\n?/gm, '')
    .replace('<span class="footer-heading">Herramientas locales</span>', '<span class="footer-heading">Navegación</span>');
}

function segmentIsValid(segment) {
  return segment && segment !== '.' && segment !== '..' && !/[. ]$/.test(segment) &&
    !/[\/\\:%"<>|*?#\u0000-\u001f\u007f]/.test(segment) &&
    !/^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(segment);
}

function publicType(segments, mode = 'development') {
  const allowedPages = mode === 'public' ? PUBLIC_PAGES : DEV_PAGES;
  if (segments.length === 1) return allowedPages.has(segments[0]) ? types['.html'] : null;
  if (mode !== 'public' && segments.length === 2 && segments[0] === 'design-system' && DESIGN_SYSTEM_ASSETS.has(segments[1])) {
    return types[path.extname(segments[1]).toLowerCase()];
  }
  if (!DIRECTORIES.has(segments[0]) || segments.some(segment =>
    segment.startsWith('.') || /(?:^|[._-])(?:env|credentials?|secrets?|private|tokens?|passwords?)(?:[._-]|$)/i.test(segment))) return null;
  const extension = path.extname(segments.at(-1)).toLowerCase();
  return extension !== '.html' && Object.hasOwn(types, extension) ? types[extension] : null;
}

export function requestSegments(target) {
  const raw = target.split('?', 1)[0];
  if (!raw.startsWith('/') || /%(?:2f|5c)/i.test(raw)) throw new URIError('Ruta inválida');
  const pathname = decodeURIComponent(raw);
  if (pathname === '/') return ['index.html'];
  const segments = pathname.slice(1).split('/');
  if (!segments.every(segmentIsValid)) throw new URIError('Ruta inválida');
  return segments;
}

export async function resolvePublicRequest(authorizedRoot, segments, { mode = 'development' } = {}) {
  const type = publicType(segments, mode);
  if (!type || !segments.every(segmentIsValid)) return null;
  const canonical = await realpath(path.join(authorizedRoot, ...segments));
  const relative = path.relative(authorizedRoot, canonical);
  if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) return null;
  const canonicalSegments = relative.split(path.sep);
  if (canonicalSegments[0] !== segments[0] || publicType(canonicalSegments, mode) !== type) return null;
  return { canonical, type };
}

function respond(req, res, status, message, extra = {}) {
  res.writeHead(status, { ...headers, 'Content-Type': 'text/plain; charset=utf-8', ...extra });
  res.end(req.method === 'HEAD' ? undefined : message);
}

export function createAppServer({ authorizedRoot = root, mode = 'development' } = {}) {
  return http.createServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return respond(req, res, 405, 'Método no permitido', { Allow: 'GET, HEAD' });
    }

    const rawPath = (req.url || '/').split('?', 1)[0];
    if (rawPath === '/healthz') {
      return respond(req, res, 200, 'ok\n');
    }

    let segments;
    try {
      segments = requestSegments(req.url || '/');
    } catch {
      return respond(req, res, 400, 'Ruta inválida');
    }
    let file;
    try {
      const resolved = await resolvePublicRequest(authorizedRoot, segments, { mode });
      if (!resolved) return respond(req, res, 404, 'No encontrado');
      const { canonical, type } = resolved;
      file = await open(canonical, 'r');
      const info = await file.stat();
      if (!info.isFile()) return respond(req, res, 404, 'No encontrado');
      const isPublicLanding = mode === 'public' && segments.length === 1 && segments[0] === 'index.html';
      let data;
      if (isPublicLanding) {
        const html = sanitizePublicLandingHtml(await file.readFile('utf8'));
        data = Buffer.from(html, 'utf8');
      } else if (req.method !== 'HEAD') {
        data = await file.readFile();
      }
      const length = data ? data.length : info.size;
      res.writeHead(200, { ...headers, 'Content-Type': type, 'Content-Length': length });
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch (error) {
      const missing = ['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM', 'ELOOP'].includes(error.code);
      respond(req, res, missing ? 404 : 500, missing ? 'No encontrado' : 'Error al leer el recurso');
    } finally {
      await file?.close().catch(() => {});
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const config = parseServerConfig(process.env);
  const server = createAppServer({ authorizedRoot: root, mode: config.mode });

  server.on('error', error => {
    if (error.code === 'EADDRINUSE') console.error(`El puerto ${config.port} ya está en uso. Comprueba el servidor FFT activo.`);
    else console.error('No se pudo iniciar el servidor FFT:', error.message);
    process.exitCode = 1;
  });

  const shutdown = signal => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
    if (config.mode === 'development') console.log(`Cerrando servidor FFT (${signal})...`);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  server.listen(config.port, config.host, () => {
    const activePort = server.address().port;
    const displayHost = config.host === '0.0.0.0' ? 'localhost' : config.host;
    if (config.mode === 'public') {
      console.log(`FFT Landing (APP_MODE=public) escuchando en http://${config.host}:${activePort}/ · Healthcheck: /healthz`);
    } else {
      console.log(`Landing: http://${displayHost}:${activePort}/\nBanner Studio: http://${displayHost}:${activePort}/admin.html\nIdentidad: http://${displayHost}:${activePort}/brand.html\nDesign System: http://${displayHost}:${activePort}/design-system.html\nSolo uso local; Ctrl+C para detener.`);
    }
  });
}
