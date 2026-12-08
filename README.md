# Final Frontier Tech — Tech Landing Studio

Plataforma web comercial y de presentación local para **Final Frontier Tech (FFT)** bajo la identidad visual **Blue Titanium**. Proyecto independiente sin dependencias externas de ejecución (Node.js 20+ nativo y módulos ES).

## Inicio rápido desde una instalación limpia

1. Clonar el repositorio:

```powershell
git clone https://github.com/Fernandodanie/final-frontier-tech.git
cd final-frontier-tech
```

2. Verificar que tienes **Node.js 20 o superior** (`node -v`). No requiere `npm install`.
3. Iniciar el servidor local:

```powershell
npm start
```

4. Abrir http://localhost:5500/ en el navegador. Para detener el servidor, pulsa `Ctrl+C`.

Alternativamente puedes iniciar un servidor HTTP estático con `python -m http.server 5500 --bind 127.0.0.1` o usar `Iniciar_Windows.bat`. Utiliza siempre el mismo origen (`localhost:5500`) para conservar los datos locales del navegador. No abrir `index.html` mediante doble clic porque los módulos JS requieren HTTP.

## Rutas disponibles

| Ruta | Función |
| --- | --- |
| `/` | Landing comercial FFT, portada de 6 banners, carruseles de Capacidades y Soluciones, VPS, portafolio, equipo y contacto |
| `/admin.html` | Banner Studio (editor local por capas, encuadre responsive, dirección cinematográfica, timeline y conversor WebP/SVG) |
| `/brand.html` | Identidad visual (preset Blue Titanium), canales de contacto, redes sociales y editor del equipo (`#equipo`) |
| `/experience.html` | Universo FFT — experiencia espacial interactiva en Canvas 2D |
| `/labs.html` | FFT Technology Labs — cuatro demostraciones interactivas (software, infraestructura, automatización y diseño) |
| `/caso.html?proyecto=<id>` | Casos de estudio interactivos del portafolio con filtro preservado, paginador y CTA contextuales |
| `/design-system.html` | **Blue Titanium Design System 1.0** — referencia técnica interna de tokens, componentes `.fft-*` y FFT Enterprise UI (fuera del menú comercial) |
| `/preview.html` | Visor interno compartido con Banner Studio |
| `/?cinematic=comercial` | Vista directa de los seis banners comerciales de referencia |
| `/?cinematic=demo` | Demostración histórica de las tres escenas Orbital originales |

## Qué incluye (estado actual: Fase 7.1 — Docker Deployment Ready)

- **Contenerización y despliegue VPS (`Dockerfile`, `docker-compose.yml`, `.dockerignore`, `.env.example`, `docs/DEPLOYMENT_VPS.md`)**: imagen aislada `fft-landing` sobre `node:22.23.5-bookworm-slim` (usuario no root `node`, `read_only: true`, `cap_drop: ALL`, `no-new-privileges:true`, `mem_limit: 256m`, `cpus: 0.50`, healthcheck HTTP `/healthz`, puerto parametrizado `127.0.0.1:8310->5500`), con separación explícita `APP_MODE=development` (local) y `APP_MODE=public` (bloqueo server-side de rutas administrativas/internas y eliminación de enlaces `[data-local-admin]`).

- **Portada cinematográfica** con seis escenas comerciales editables, catálogo versionado v2 (`CATALOG_VERSION = 2` con migración segura de seeds históricos), variantes WebP responsive, 10 transiciones, 9 atmósferas, 8 presets y soporte para video local con respaldo WebP.
- **Carruseles circulares de Capacidades y Soluciones** (`js/technology-carousel.js`), **Experiencias tecnológicas interactivas** (Infraestructura modular en 5 capas con Anime.js 4.5.0, Ecosistema tecnológico, Del código al producto y Flujo de automatización) y **Motor de desplazamiento cinematográfico** (`CinematicScrollEngine` + `MotionQuality`).
- **Portafolio Bento y seis casos de estudio** (`/#portafolio`, `/caso.html?proyecto=`): filtros por categoría preservados en navegación y regreso, paginador Anterior/Siguiente, etiquetas de estado y tecnologías, y grabación de versión anterior identificada en Universo FFT.
- **FFT Quick Explorer (`Ctrl+K`) y Smart Consultation**: explorador agrupado sin rutas administrativas con búsqueda sin acentos y defensa XSS; asistente comercial guiado en 3 pasos sobre `#contact-form` con preselección contextual y aviso honesto de no envío automático.
- **Blue Titanium Design System 1.0 (`design-system/` y `/design-system.html`)**: paquete compartible independiente de framework (`fft-tokens.css`, `fft-components.css`, `fft-components.js`, `fft-design-tokens.json`, `rule.md` y `README.md`) con prefijo `.fft-*`, 22 componentes base y patrones **FFT Enterprise UI** (dashboard, tablas, Kanban, actividad) listos para otros equipos de FFT.
- **Universo FFT** (`/experience.html`), **FFT Technology Labs** (`/labs.html`), **Banner Studio** (`/admin.html`) e **Identidad y equipo** (`/brand.html`).

## Persistencia local y seguridad (importante para GitHub)

- Los banners editados, medios subidos, ajustes del carrusel y fichas del equipo se almacenan en **IndexedDB** (`tech_landing_studio_v1`).
- La identidad visual, colores personalizados y canales de contacto se almacenan en **localStorage** (`tech-landing-brand-v1`).
- **Estos datos pertenecen exclusivamente a cada navegador y origen (`localhost:5500`) y NO se sincronizan mediante GitHub.** Al clonar el proyecto en otro equipo o navegador se cargan las semillas predeterminadas del repositorio.
- **Aviso de seguridad**: `/admin.html` y `/brand.html` operan sin autenticación por ser un entorno local de prototipado. `server.mjs` escucha únicamente en `127.0.0.1` (loopback). No exponer el panel de administración en producción sin implementar autenticación, autorización y un backend seguro.

## Pruebas

```powershell
npm test
```

- Fase 7.1: **66/66 pruebas unitarias aprobadas**, contenedor `fft-landing` construido y verificado localmente en estado `healthy` sobre `127.0.0.1:8310` (`~13,6 MiB` RAM), QA de navegador en sesión limpia sin errores y `git diff --check` limpio. [Guía de despliegue VPS](docs/DEPLOYMENT_VPS.md) · [Historial y protocolos de QA](docs/QA_MANUAL.md)
- Las evidencias históricas de QA y los scripts manuales de navegador se conservan ordenados y fechados en [archive/INDEX.md](archive/INDEX.md) (excluidos de la imagen Docker).

## Estructura del repositorio

```text
index.html             Landing principal FFT
admin.html             Banner Studio local
brand.html             Identidad, canales y equipo
experience.html        Universo FFT (Canvas 2D)
labs.html              FFT Technology Labs
preview.html           Visor interno de escenas
Dockerfile             Imagen Node.js 22 LTS slim endurecida (usuario no root, solo activos públicos)
docker-compose.yml     Orquestación aislada fft-landing (puerto parametrizado, healthcheck, límites y rotación de logs)
.dockerignore          Exclusiones de build (conservando assets públicos y licencias vendor/)
.env.example           Plantilla documentada sin credenciales para despliegue Etapa 1 (SSH) y Etapa 2 (NPM)
design-system.html     Documentación visual interactiva del Design System 1.0 (referencia técnica interna)
caso.html              Plantilla común de casos de estudio del portafolio
design-system/         Paquete compartible Blue Titanium 1.0 (tokens CSS/JSON, componentes .fft-*, rule.md y README.md)
css/                   Tokens Blue Titanium y estilos por vista
js/                    Motores de portada, scroll, carruseles, Quick Explorer, Smart Consultation, universo, labs y Studio
assets/images/         Logotipo FFT, variantes WebP comerciales/Orbital, capturas de portafolio e iconos sociales
vendor/                Anime.js 4.5.0 (MIT) y conversor local WebP/SVG vtracer (MIT)
tests/                 14 suites automatizadas (`npm test`)
docs/                  Continuidad, guía VPS, estructura de referencia y registro QA
archive/               Archivo histórico fechado (evidencias QA por fase y scripts manuales) con `INDEX.md`
server.mjs             Servidor HTTP local/público sin dependencias (`npm start` / `npm run start:public`)
package.json           Scripts start y test
Iniciar_Windows.bat    Acceso rápido en Windows
```

## Licencias y recursos de terceros

- **`vendor/vtracer/`**: incluido localmente para el conversor SVG/WASM sin dependencias externas; licenciado bajo **MIT License** (ver `vendor/vtracer/LICENSE` y `vendor/vtracer/LICENSE-VTRACER`).
- **`assets/images/social-icons.svg`**: pictogramas sociales de **Simple Icons 11.15.0** (licencia CC0 1.0 Universal).
- El resto del código JavaScript, CSS, HTML y servidor local es nativo y sin dependencias de terceros.

## Continuidad

Para retomar el desarrollo en una nueva sesión, leer primero [docs/CONTEXTO_NUEVO_CHAT.md](docs/CONTEXTO_NUEVO_CHAT.md) y revisar el estado de pruebas en [docs/QA_MANUAL.md](docs/QA_MANUAL.md).
