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
| `/preview.html` | Visor interno compartido con Banner Studio |
| `/?cinematic=comercial` | Vista directa de los seis banners comerciales de referencia |
| `/?cinematic=demo` | Demostración histórica de las tres escenas Orbital originales |

## Qué incluye (estado actual: Fase 5.4)

- **Portada cinematográfica** con seis escenas comerciales editables, variantes WebP responsive (escritorio, tablet y móvil), 10 transiciones, 9 atmósferas, 8 presets y soporte para video local con respaldo WebP.
- **Carruseles circulares de Capacidades y Soluciones** (`js/technology-carousel.js`): 2 tarjetas visibles en escritorio y 1 en móvil, rotación automática circular cada ~4,2 s, transición fluida de 600 ms sin salto al volver al inicio, pausa por hover/foco/interacción/fuera de vista y respeto a `prefers-reduced-motion` y `MotionQuality`.
- **Motor de desplazamiento cinematográfico** (`js/scroll-engine.js`, `js/scroll-chapters.js`, `js/motion-quality.js`): 10 capítulos públicos, perfiles coherentes **Cinematic Ultra / Balanced / Lite**, capítulo sticky de infraestructura VPS con 3 planos sincronizados, navegación con despeje real bajo la cabecera fija e índice lateral en escritorio.
- **Universo FFT** (`/experience.html`) y **FFT Technology Labs** (`/labs.html`) con retorno seguro por historial y degradación accesible sin JavaScript.
- **Identidad Blue Titanium, canales y equipo editable** (`/brand.html`): configuración de colores, logotipo orbital, correo, WhatsApp, horario, redes sociales y fichas del equipo.
- **Formulario de consulta local**: valida los campos, prepara un texto copiable y habilita `mailto:` únicamente cuando existe un correo real configurado. No realiza envíos a servidor ni registra leads.

## Persistencia local y seguridad (importante para GitHub)

- Los banners editados, medios subidos, ajustes del carrusel y fichas del equipo se almacenan en **IndexedDB** (`tech_landing_studio_v1`).
- La identidad visual, colores personalizados y canales de contacto se almacenan en **localStorage** (`tech-landing-brand-v1`).
- **Estos datos pertenecen exclusivamente a cada navegador y origen (`localhost:5500`) y NO se sincronizan mediante GitHub.** Al clonar el proyecto en otro equipo o navegador se cargan las semillas predeterminadas del repositorio.
- **Aviso de seguridad**: `/admin.html` y `/brand.html` operan sin autenticación por ser un entorno local de prototipado. `server.mjs` escucha únicamente en `127.0.0.1` (loopback). No exponer el panel de administración en producción sin implementar autenticación, autorización y un backend seguro.

## Pruebas

```powershell
npm test
```

- Fase 6.2: **54/54 pruebas aprobadas** y sintaxis validada en los diez archivos JavaScript y MJS del hotfix. [Historial y protocolos de QA](docs/QA_MANUAL.md)
- Las evidencias históricas de `docs/qa-*` suman 34,4 MB, aproximadamente el 92 % de los 37,5 MB de los archivos visibles del proyecto, fuera de `.git`. Se conservan para la presentación. La optimización del tamaño queda para una fase posterior.

## Estructura del repositorio

```text
index.html             Landing principal FFT
admin.html             Banner Studio local
brand.html             Identidad, canales y equipo
experience.html        Universo FFT (Canvas 2D)
labs.html              FFT Technology Labs
preview.html           Visor interno de escenas
css/                   Tokens Blue Titanium y estilos por vista
js/                    Motores de portada, scroll, carruseles, universo, labs y Studio
assets/images/         Logotipo FFT, variantes WebP comerciales/Orbital, capturas de portafolio e iconos sociales
vendor/vtracer/        Conversor local WebP/SVG (WASM) y sus licencias MIT
tests/                 Pruebas unitarias y guiones reproducibles de QA en navegador
docs/                  Continuidad, estructura de referencia y registros QA
server.mjs             Servidor HTTP local sin dependencias
package.json           Scripts start y test
Iniciar_Windows.bat    Acceso rápido en Windows
```

## Licencias y recursos de terceros

- **`vendor/vtracer/`**: incluido localmente para el conversor SVG/WASM sin dependencias externas; licenciado bajo **MIT License** (ver `vendor/vtracer/LICENSE` y `vendor/vtracer/LICENSE-VTRACER`).
- **`assets/images/social-icons.svg`**: pictogramas sociales de **Simple Icons 11.15.0** (licencia CC0 1.0 Universal).
- El resto del código JavaScript, CSS, HTML y servidor local es nativo y sin dependencias de terceros.

## Continuidad

Para retomar el desarrollo en una nueva sesión, leer primero [docs/CONTEXTO_NUEVO_CHAT.md](docs/CONTEXTO_NUEVO_CHAT.md) y revisar el estado de pruebas en [docs/QA_MANUAL.md](docs/QA_MANUAL.md).
