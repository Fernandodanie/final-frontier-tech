# Índice de Archivo Histórico — Final Frontier Tech

Almacenamiento ordenado de evidencias históricas de QA y guiones manuales de verificación en navegador que **no forman parte del runtime en producción**, pero se conservan íntegros como historial del proyecto.

> Ningún archivo dentro de `archive/` se copia a la imagen Docker (excluido en `.dockerignore`).

## Clasificación por fecha (`2026-12-08`)

### 1. Evidencias visuales y mediciones por fase (`archive/2026-12-08/qa-fases/`)

| Fecha archivo | Fase | Categoría | Carpeta | Archivos | Peso | Referencia |
| --- | --- | --- | --- | ---: | ---: | --- |
| 2026-12-08 | Fase 1 | QA visual | [qa-fase-1/](2026-12-08/qa-fases/qa-fase-1/) | 14 | 6,92 MB | Rediseño landing inicial (antes/después) |
| 2026-12-08 | Fase 2 | QA visual | [qa-fase-2/](2026-12-08/qa-fases/qa-fase-2/) | 8 | 3,04 MB | Motor cinematográfico y timeline Banner Studio |
| 2026-12-08 | Fase 3 / 3.1 | QA visual + benchmark | [qa-fase-3/](2026-12-08/qa-fases/qa-fase-3/) | 30 | 6,62 MB | Cinematic Scroll Engine y mediciones GPU/software |
| 2026-12-08 | Fase 4 | QA visual | [qa-fase-4/](2026-12-08/qa-fases/qa-fase-4/) | 22 | 3,42 MB | Spatial Experience Engine (Universo FFT) |
| 2026-12-08 | Fase 5 | QA visual | [qa-fase-5/](2026-12-08/qa-fases/qa-fase-5/) | 13 | 0,64 MB | FFT Technology Labs (4 laboratorios) |
| 2026-12-08 | Fase 5.1 | QA visual | [qa-fase-51/](2026-12-08/qa-fases/qa-fase-51/) | 52 | 2,82 MB | Identidad visual FFT y logotipo orbital |
| 2026-12-08 | Fase 5.2 | QA visual | [qa-fase-52/](2026-12-08/qa-fases/qa-fase-52/) | 64 | 4,00 MB | Catálogo comercial 6 banners y portafolio |
| 2026-12-08 | Fase 5.2 Blue | QA visual | [qa-fase-52-blue/](2026-12-08/qa-fases/qa-fase-52-blue/) | 77 | 4,60 MB | Evolución visual Blue Titanium, equipo y canales |
| 2026-12-08 | Fase 5.3 | QA visual | [qa-fase-53/](2026-12-08/qa-fases/qa-fase-53/) | 4 | 0,20 MB | Refinamiento final express |
| 2026-12-08 | Fase 5.4 | QA visual | [qa-fase-54/](2026-12-08/qa-fases/qa-fase-54/) | 10 | 0,54 MB | Carruseles circulares y composición visual |

Detalle narrativo y protocolos en [docs/QA_MANUAL.md](../docs/QA_MANUAL.md).

### 2. Scripts manuales de QA en navegador (`archive/2026-12-08/qa-browser-scripts/`)

Separados de `tests/` (donde permanecen únicamente las 14 suites automatizadas `*.test.mjs` de `npm test`). Todos conservan sus imports actualizados y siguen siendo ejecutables bajo demanda contra un servidor local activo.

| Fecha archivo | Script | Categoría | Uso principal |
| --- | --- | --- | --- |
| 2026-12-08 | `browser-cdp.mjs` | Utilidad CDP | Helper compartido de conexión Chromium DevTools Protocol |
| 2026-12-08 | `scroll-benchmark.mjs` | Benchmark | Medición de FPS y estabilidad del scroll (Fase 3) |
| 2026-12-08 | `cinematic-browser.mjs` | QA navegador | Capturas y verificación de portada cinematográfica |
| 2026-12-08 | `spatial-browser.mjs` | QA navegador | Capturas y navegación de Universo FFT (Fase 4) |
| 2026-12-08 | `labs-browser.mjs` | QA navegador | Verificación interactiva de los 4 laboratorios (Fase 5) |
| 2026-12-08 | `visual-browser.mjs` | QA navegador | Regresión visual de identidad (Fase 5.1) |
| 2026-12-08 | `vps-layout-browser.mjs` | QA navegador | Verificación de esquema VPS |
| 2026-12-08 | `commercial-browser.mjs` | QA navegador | Catálogo comercial y portafolio (Fase 5.2) |
| 2026-12-08 | `blue-titanium-browser.mjs` | QA navegador | Paleta Blue Titanium y equipo (Fase 5.2) |
| 2026-12-08 | `express-browser.mjs` | QA navegador | Regresión express de escritorio/móvil (Fase 5.3/5.4) |
| 2026-12-08 | `technology-experiences-browser.mjs` | QA navegador | Experiencias tecnológicas interactivas (Fase 6.1) |
| 2026-12-08 | `security-hotfix-browser.mjs` | QA navegador | Comprobaciones en navegador del hotfix de seguridad |

## Cómo archivar elementos futuros

1. Crear una subcarpeta con fecha ISO: `archive/YYYY-MM-DD/<categoria>/`.
2. Mover los archivos con `git mv` (nunca borrar historial útil).
3. Registrar la entrada en este archivo `archive/INDEX.md`.
