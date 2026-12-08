import http from 'node:http';
import { createReadStream } from 'node:fs';
import { open, realpath } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = await realpath(path.dirname(fileURLToPath(import.meta.url)));

const PUBLIC_PAGES = new Set(['index.html', 'experience.html', 'labs.html', 'caso.html']);
const INTERNAL_PAGES = new Set(['admin.html', 'preview.html', 'brand.html', 'design-system.html']);
const DEV_PAGES = new Set([...PUBLIC_PAGES, ...INTERNAL_PAGES]);
const DIRECTORIES = new Set(['css', 'js', 'assets', 'vendor']);
const DESIGN_SYSTEM_ASSETS = new Set(['fft-tokens.css', 'fft-components.css', 'fft-components.js', 'fft-design-tokens.json']);
const INTERNAL_ONLY_PREFIXES = new Set([
  'css/admin.css', 'css/brand-panel.css', 'css/scene-studio.css', 'css/design-system-showcase.css', 'css/preview.css',
  'js/admin.js', 'js/brand-panel.js', 'js/team-panel.js', 'js/scene-studio.js', 'js/action-editor.js',
  'js/framing-editor.js', 'js/design-system-showcase.js', 'js/image-comparison.js',
  'js/image-converter.js', 'js/preview.js', 'js/svg-publication.js',
  'js/media/prep-cropper.js', 'js/media/vtracer-runner.js',
]);
const RANGE_TYPES = new Set(['video/webm', 'video/mp4']);
const VALID_MODES = new Set(['development', 'public']);

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.gif': 'image/gif', '.avif': 'image/avif',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm',
  '.woff2': 'font/woff2', '.json': 'application/json',
};

function securityHeaders(mode = 'development') {
  const isPublic = mode === 'public';
  const csp = isPublic
    ? "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
    : "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'";
  return {
    'Content-Security-Policy': csp,
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Referrer-Policy': 'same-origin',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': isPublic ? 'DENY' : 'SAMEORIGIN',
  };
}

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
    .replace('<span class="footer-heading">Herramientas locales</span>', '<span class="footer-heading">Navegación</span>')
    .replace('<small>Final Frontier Tech · Vista de presentación local</small>', '<small>Final Frontier Tech · Prototipo comercial</small>');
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
  if (mode === 'public') {
    const rel = segments.join('/');
    if (INTERNAL_ONLY_PREFIXES.has(rel) ||
        (segments[0] === 'js' && segments[1] === 'admin') ||
        (segments[0] === 'vendor' && segments[1] === 'vtracer')) return null;
  }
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
  const diskSegments = segments.length === 1 && type === types['.html'] ? ['pages', segments[0]] : segments;
  const canonical = await realpath(path.join(authorizedRoot, ...diskSegments));
  const relative = path.relative(authorizedRoot, canonical);
  if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) return null;
  const canonicalSegments = relative.split(path.sep);
  const logicalSegments = diskSegments[0] === 'pages' && canonicalSegments.length === 2 && canonicalSegments[0] === 'pages'
    ? [canonicalSegments[1]]
    : canonicalSegments;
  if (canonicalSegments[0] !== diskSegments[0] || publicType(logicalSegments, mode) !== type) return null;
  return { canonical, type };
}

function parseByteRange(header, size) {
  if (typeof header !== 'string' || !size) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return null;
  let start;
  let end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return 'invalid';
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || end < start) return 'invalid';
  }
  return { start, end };
}

function etagMatches(header, etag) {
  if (typeof header !== 'string' || !etag) return false;
  return header.split(',').some(tag => {
    const token = tag.trim();
    return token === '*' || token === etag || token.replace(/^W\//, '') === etag.replace(/^W\//, '');
  });
}

function respond(req, res, status, message, extra = {}, mode = 'development') {
  res.writeHead(status, {
    ...securityHeaders(mode),
    'Cache-Control': 'no-store',
    'Content-Type': 'text/plain; charset=utf-8',
    ...extra,
  });
  res.end(req.method === 'HEAD' ? undefined : message);
}

export function createAppServer({ authorizedRoot = root, mode = 'development' } = {}) {
  const baseHeaders = securityHeaders(mode);
  const server = http.createServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return respond(req, res, 405, 'Método no permitido', { Allow: 'GET, HEAD' }, mode);
    }

    const rawPath = (req.url || '/').split('?', 1)[0];
    if (rawPath === '/healthz') {
      return respond(req, res, 200, 'ok\n', {}, mode);
    }

    let segments;
    try {
      segments = requestSegments(req.url || '/');
    } catch {
      return respond(req, res, 400, 'Ruta inválida', {}, mode);
    }
    let file;
    try {
      const resolved = await resolvePublicRequest(authorizedRoot, segments, { mode });
      if (!resolved) return respond(req, res, 404, 'No encontrado', {}, mode);
      const { canonical, type } = resolved;
      file = await open(canonical, 'r');
      const info = await file.stat();
      if (!info.isFile()) return respond(req, res, 404, 'No encontrado', {}, mode);
      const isHtml = type.startsWith('text/html');
      const isPublicLanding = mode === 'public' && segments.length === 1 && segments[0] === 'index.html';
      const cacheControl = mode === 'public'
        ? (isHtml ? 'no-cache' : 'public, max-age=3600')
        : 'no-store';
      const etag = mode === 'public' ? `W/"${isPublicLanding ? 'p' : 'r'}-${info.size}-${Math.trunc(info.mtimeMs)}"` : null;

      if (etag && etagMatches(req.headers['if-none-match'], etag) && !req.headers.range) {
        res.writeHead(304, { ...baseHeaders, 'Cache-Control': cacheControl, ETag: etag });
        return res.end();
      }

      if (RANGE_TYPES.has(type) && req.headers.range) {
        const range = parseByteRange(req.headers.range, info.size);
        if (range === 'invalid') {
          return respond(req, res, 416, 'Rango no válido', { 'Content-Range': `bytes */${info.size}` }, mode);
        }
        if (range) {
          const chunkLength = range.end - range.start + 1;
          const rangeHeaders = {
            ...baseHeaders,
            'Cache-Control': cacheControl,
            ...(etag ? { ETag: etag } : {}),
            'Accept-Ranges': 'bytes',
            'Content-Type': type,
            'Content-Range': `bytes ${range.start}-${range.end}/${info.size}`,
            'Content-Length': chunkLength,
          };
          if (req.method === 'HEAD') {
            res.writeHead(206, rangeHeaders);
            return res.end();
          }
          await file.close();
          file = null;
          res.writeHead(206, rangeHeaders);
          const stream = createReadStream(canonical, { start: range.start, end: range.end });
          res.on('close', () => { if (!stream.destroyed) stream.destroy(); });
          stream.on('error', () => { if (!res.destroyed) res.destroy(); });
          stream.pipe(res);
          return;
        }
      }

      let data;
      if (isPublicLanding) {
        const html = sanitizePublicLandingHtml(await file.readFile('utf8'));
        data = Buffer.from(html, 'utf8');
      } else if (req.method !== 'HEAD') {
        data = await file.readFile();
      }
      const length = data ? data.length : info.size;
      const responseHeaders = {
        ...baseHeaders,
        'Cache-Control': cacheControl,
        ...(etag ? { ETag: etag } : {}),
        ...(RANGE_TYPES.has(type) ? { 'Accept-Ranges': 'bytes' } : {}),
        'Content-Type': type,
        'Content-Length': length,
      };
      res.writeHead(200, responseHeaders);
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch (error) {
      const missing = ['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM', 'ELOOP'].includes(error.code);
      respond(req, res, missing ? 404 : 500, missing ? 'No encontrado' : 'Error al leer el recurso', {}, mode);
    } finally {
      await file?.close().catch(() => {});
    }
  });
  server.requestTimeout = 15_000;
  server.headersTimeout = 10_000;
  server.keepAliveTimeout = 5_000;
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cliEnv = process.argv.includes('--public') ? { ...process.env, APP_MODE: 'public' } : process.env;
  const config = parseServerConfig(cliEnv);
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
