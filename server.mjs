import http from 'node:http';
import { open, realpath } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = await realpath(path.dirname(fileURLToPath(import.meta.url)));
const port = Number(process.env.PORT || 5500);
const pages = new Set(['index.html', 'admin.html', 'preview.html', 'brand.html', 'experience.html', 'labs.html']);
const directories = new Set(['css', 'js', 'assets', 'vendor']);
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

function segmentIsValid(segment) {
  return segment && segment !== '.' && segment !== '..' && !/[. ]$/.test(segment) &&
    !/[\/\\:%"<>|*?#\u0000-\u001f\u007f]/.test(segment) &&
    !/^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(segment);
}

function publicType(segments) {
  if (segments.length === 1) return pages.has(segments[0]) ? types['.html'] : null;
  if (!directories.has(segments[0]) || segments.some(segment =>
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

export async function resolvePublicRequest(authorizedRoot, segments) {
  const type = publicType(segments);
  if (!type || !segments.every(segmentIsValid)) return null;
  const canonical = await realpath(path.join(authorizedRoot, ...segments));
  const relative = path.relative(authorizedRoot, canonical);
  if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) return null;
  const canonicalSegments = relative.split(path.sep);
  if (canonicalSegments[0] !== segments[0] || publicType(canonicalSegments) !== type) return null;
  return { canonical, type };
}

function respond(req, res, status, message, extra = {}) {
  res.writeHead(status, { ...headers, 'Content-Type': 'text/plain; charset=utf-8', ...extra });
  res.end(req.method === 'HEAD' ? undefined : message);
}

const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return respond(req, res, 405, 'Método no permitido', { Allow: 'GET, HEAD' });
  }

  let segments;
  try {
    segments = requestSegments(req.url);
  } catch {
    return respond(req, res, 400, 'Ruta inválida');
  }
  let file;
  try {
    const resolved = await resolvePublicRequest(root, segments);
    if (!resolved) return respond(req, res, 404, 'No encontrado');
    const { canonical, type } = resolved;
    file = await open(canonical, 'r');
    const info = await file.stat();
    if (!info.isFile()) return respond(req, res, 404, 'No encontrado');
    const data = req.method === 'HEAD' ? undefined : await file.readFile();
    res.writeHead(200, { ...headers, 'Content-Type': type, 'Content-Length': data?.length ?? info.size });
    res.end(data);
  } catch (error) {
    const missing = ['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM', 'ELOOP'].includes(error.code);
    respond(req, res, missing ? 404 : 500, missing ? 'No encontrado' : 'Error al leer el recurso');
  } finally {
    await file?.close().catch(() => {});
  }
});

server.on('error', error => {
  if (error.code === 'EADDRINUSE') console.error(`El puerto ${port} ya está en uso. Comprueba el servidor FFT activo.`);
  else console.error('No se pudo iniciar el servidor FFT:', error.message);
  process.exitCode = 1;
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(port, '127.0.0.1', () => {
    const activePort = server.address().port;
    console.log(`Landing: http://localhost:${activePort}/\nBanner Studio: http://localhost:${activePort}/admin.html\nIdentidad: http://localhost:${activePort}/brand.html\nSolo uso local; Ctrl+C para detener.`);
  });
}
