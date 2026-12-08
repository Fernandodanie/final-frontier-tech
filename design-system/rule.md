# Final Frontier Tech — Corporate Frontend & Design Rulebook

- **Estándar**: Blue Titanium Design System `1.0.0`
- **Ámbito**: Todos los productos web, paneles internos, prototipos y aplicaciones empresariales de Final Frontier Tech (FFT).
- **Compatibilidad**: Agnóstico de framework (HTML nativo, React, Vue, Angular, Svelte u otros).
- **Estado de arquitectura backend**: Docker, PostgreSQL, autenticación corporativa y contratos de API quedan **pendientes de decisión conjunta** entre equipos. No asumir ni imponer una arquitectura de backend en proyectos independientes sin acuerdo previo.

---

## 1. Identidad oficial Blue Titanium

Paleta oficial aprobada (inmutable salvo nueva versión oficial del Design System):

| Token CSS | HEX | Nombre | Uso oficial |
| --- | --- | --- | --- |
| `--fft-color-obsidian` | `#080F19` | Negro azulado | Fondo principal (`canvas`) |
| `--fft-color-ocean` | `#142D49` | Azul profundo | Superficies estructurales y tarjetas elevadas |
| `--fft-color-blue` | `#2563EB` | Azul tecnológico | Acción primaria (CTA principal, estado seleccionado) |
| `--fft-color-petrol` | `#12575C` | Verde petróleo | Acción secundaria, navegación activa y acento técnico |
| `--fft-color-teal` | `#359B9F` | Turquesa tecnológico | Bordes activos, información y énfasis interactivo |
| `--fft-color-titanium-light` | `#9BC4C6` | Titanio claro | Etiquetas técnicas, iconos y anillo de foco accesible |
| `--fft-color-paper` | `#F2F5F4` | Blanco frío | Texto principal sobre oscuro y superficies claras |

### Estados operativos (calibrados para WCAG AA en superficies oscuras)
- **Éxito**: `--fft-state-success` (`#34D399`) + `--fft-state-success-bg` / `--fft-state-success-border`.
- **Advertencia**: `--fft-state-warning` (`#FBBF24`) + `--fft-state-warning-bg` / `--fft-state-warning-border`.
- **Error**: `--fft-state-error` (`#F87171`) + `--fft-state-error-bg` / `--fft-state-error-border`.
- **Información**: `--fft-state-info` (`#359B9F`) + `--fft-state-info-bg` / `--fft-state-info-border`.

---

## 2. Reglas de uso del logotipo

- Utilizar exclusivamente el logotipo oficial de FFT (`assets/images/fft-orbita.webp` o versión autorizada en el paquete de marca).
- Reservar siempre dimensiones intrínsecas (`width="264" height="132"` o relación 2:1) para evitar desplazamiento de diseño (CLS).
- No deformar, recortar, rotar, aplicar sombras de color arbitrarias ni sustituir el isotipo por texto entre corchetes.
- Mantener contraste suficiente sobre `#080F19` o `#142D49` y respetar un margen libre mínimo equivalente a `0.5rem` alrededor de la marca.

---

## 3. Tokens y prohibición de valores arbitrarios

- Consumir siempre `design-system/fft-tokens.css` (o `design-system/fft-design-tokens.json` en entornos JS/TS/Tailwind).
- Preferir **tokens semánticos** (`--fft-bg-surface`, `--fft-text-primary`, `--fft-action-primary`, `--fft-border-default`) frente a colores hexadecimales literales en componentes de aplicación.
- No introducir paletas paralelas ni colores fluorescentes ajenos a Blue Titanium.

---

## 4. Tipografía

- **Interfaz (`--fft-font-sans`)**: pila de sistema (`system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`) para rendimiento inmediato sin bloqueo por fuentes externas.
- **Énfasis editorial (`--fft-font-editorial`)**: `Georgia, "Times New Roman", serif` únicamente en titulares editoriales de presentación (no en tablas ni formularios administrativos).
- **Datos técnicos (`--fft-font-mono`)**: `"Cascadia Mono", "IBM Plex Mono", Consolas, ui-monospace, monospace` para códigos, estados, fechas, identificadores de tareas y métricas.
- Mantener longitudes de lectura en párrafos entre `50ch` y `68ch`.

---

## 5. Componentes y prefijo `fft-`

- Todos los estilos reutilizables corporativos usan el prefijo **`.fft-`** (`fft-btn`, `fft-card`, `fft-table`, `fft-modal`, `fft-kanban`, etc.).
- **Prohibido** escribir selectores globales invasivos (`button {}`, `input {}`, `table {}`, `* {}`) dentro de librerías compartidas.
- Cada componente interactivo debe implementar los estados pertinentes: normal, `:hover`, `:focus-visible`, `:active`, `:disabled`, carga (`--loading` / `.fft-skeleton`) y error (`--error`).
- El JavaScript de comportamiento (`fft-components.js`) es opcional y desacoplado; en React/Vue/Angular los equipos pueden usar solo `fft-tokens.css` + `fft-components.css` con su propio estado nativo.

---

## 6. Dashboards y aplicaciones empresariales

- Usar `.fft-app-shell` (cabecera administrativa `.fft-app-header` + barra lateral `.fft-sidebar` + área de contenido `.fft-app-body`).
- Limitar la fila superior de métricas (`.fft-kpi-grid` + `.fft-metric`) a **3–4 indicadores accionables** por vista.
- Mostrar siempre el contexto temporal o el alcance de cada cifra y evitar métricas ficticias en entornos reales.
- Incluir estados vacíos claros (`.fft-empty`) y placeholders de carga (`.fft-skeleton`) en todas las vistas asíncronas.

---

## 7. Reglas para tableros Kanban

- Organizar columnas claras y acotadas (`.fft-kanban` / `.fft-kanban__col`) con título en mono mayúsculas y contador de tarjetas (`.fft-badge`).
- Cada tarjeta de tarea (`.fft-task-card`) debe incluir: identificador técnico (`.fft-task-card__id`), título conciso, etiqueta de prioridad/estado y responsable (`.fft-avatar`) o fecha límite.
- No sobrecargar tarjetas con más de 3 metadatos visibles simultáneamente; mover detalles extensos a un panel lateral o modal (`.fft-modal`).
- Garantizar operación completa por teclado (foco visible, acciones de cambio de columna accesibles sin depender exclusivamente de arrastrar y soltar).
- En móvil (`<= 980px`), apilar columnas o permitir desplazamiento horizontal controlado sin romper el ancho de la página.

---

## 8. Formularios y tablas

### Formularios
- Usar `<label>` explícito asociado a cada control (`.fft-field` + `.fft-label`). Nunca usar `placeholder` como sustituto de etiqueta.
- Mostrar mensajes de error específicos y accesibles (`.fft-error-text` + `.fft-field--error` + `aria-invalid="true"`).
- No exigir datos personales innecesarios y conservar el estado al navegar entre pasos.
- En operaciones sin backend real, informar honestamente que los datos no han sido enviados.

### Tablas
- Envolver toda tabla en `.fft-table-wrap` (`overflow-x: auto`) para evitar desbordamiento horizontal en móvil.
- Usar `<thead>`, `<th scope="col">` y alineación consistente (texto a la izquierda, estados en badges claros, acciones al final de la fila).
- Combinar tablas densas con paginación (`.fft-pagination`) y estado vacío (`.fft-empty`).

---

## 9. Estados operativos

- Nunca transmitir estado únicamente mediante color: acompañar siempre con texto explícito, icono o punto de estado (`.fft-status` / `.fft-badge`).
- Distinguir claramente entre producto operativo, uso interno, prototipo funcional, demo interactiva con datos ficticios y funcionalidad próximamente.

---

## 10. Animaciones y rendimiento

- **Duraciones**: `80ms` (instantánea), `180ms` (rápida — hover/foco/dropdown), `320ms` (media — paneles/barras), `560ms` (lenta — transiciones mayores).
- **Curva estándar**: `cubic-bezier(.2, .68, .23, 1)`.
- Animar preferentemente propiedades compuestas (`transform`, `opacity`) y evitar animaciones que bloqueen la lectura o retrasen la navegación.
- Respetar **obligatoriamente** `@media (prefers-reduced-motion: reduce)` desactivando desplazamientos y reduciendo duraciones a `0s`.
- Evitar dependencias externas pesadas; cargar utilidades de animación solo bajo demanda cuando aporten valor real.

---

## 11. Responsive y accesibilidad

- **Breakpoints oficiales**: `420px` (xs), `640px` (sm), `980px` (md), `1280px` (lg), `1440px` (xl).
- **Cero desbordamiento horizontal** en todo el rango `320px–1920px`.
- **Área táctil mínima**: `44×44 px` (`--fft-touch-target: 2.75rem`) en botones, controles de formulario y enlaces interactivos.
- **Contraste mínimo**: WCAG 2.1 AA (`>= 4.5:1` en texto normal, `>= 3:1` en texto grande y componentes UI).
- **Teclado**: todo flujo debe ser operable mediante `Tab`, `Shift+Tab`, `Enter`, `Space`, flechas (en tabs/listas) y `Escape` (para cerrar modales y menús restaurando el foco al disparador).

---

## 12. Convenciones de nombres

- **Tokens CSS**: `--fft-<categoría>-<rol>[-<estado>]` (ej.: `--fft-bg-surface`, `--fft-action-primary-hover`).
- **Clases CSS**: BEM ligero con prefijo corporativo `.fft-<bloque>[__<elemento>][--<modificador>]`.
- **Atributos JS**: `data-fft-<componente>[-<rol>]` (ej.: `data-fft-tabs`, `data-fft-modal-open`).
- **Archivos**: `kebab-case` en minúsculas (`fft-tokens.css`, `fft-components.css`).

---

## 13. Restricciones de seguridad

- **Prohibido `innerHTML`** con datos dinámicos, parámetros URL o entradas de usuario; construir nodos con `document.createElement()` y `textContent`.
- Validar cualquier URL dinámica aceptando únicamente rutas seguras del mismo origen o `https:` explícito (bloquear `javascript:`, `data:`, `//` y credenciales embebidas).
- No incorporar secretos, tokens, claves API, contraseñas ni archivos `.env` en el repositorio.
- No exponer paneles administrativos en producción sin autenticación, autorización y backend seguro acordado.

---

## 14. Estándares de integración futura entre equipos

1. **Separación de responsabilidades**: cada producto mantiene su propio código y estado sin acoplarse a `IndexedDB`, `Banner Studio` ni scripts privados de la landing.
2. **Aislamiento CSS**: usar el prefijo `.fft-*` y los tokens `--fft-*`; no sobrescribir estilos globales de otros módulos.
3. **Puertos locales**: evitar colisiones de puertos entre equipos (ej.: landing FFT usa `127.0.0.1:5500`; no ocupar puertos reservados por otros servicios como `8300`).
4. **Dependencias mínimas**: no instalar librerías externas innecesarias cuando HTML/CSS/JS nativo o el paquete `design-system/` cubren la necesidad.
5. **Configuración por entorno**: cuando exista backend, gestionar URLs de API y claves mediante variables de entorno (`.env` excluido de Git), nunca en el código fuente.
6. **Autenticación y datos**: no duplicar sistemas de login ni compartir directamente tablas o bases de datos entre proyectos sin haber definido contratos de API, propiedad de datos y esquema conjunto.
7. **Tecnologías pendientes de acuerdo**: Docker, PostgreSQL, autenticación corporativa y arquitectura de integración se definirán conjuntamente antes de implementarse.

---

## 15. Instrucciones para asistentes de programación (AI Coding Rules)

Al generar o modificar interfaces para cualquier proyecto de Final Frontier Tech:

1. **Leer primero** `design-system/rule.md` y `design-system/fft-tokens.css`.
2. **Usar exclusivamente** la paleta Blue Titanium y los tokens `--fft-*`; no inventar colores, tipografías ni sombras fuera del estándar.
3. **Aplicar el prefijo `.fft-*`** en componentes compartidos y preservar compatibilidad con el framework del repositorio anfitrión.
4. **Incluir todos los estados** (normal, hover, focus-visible, disabled, loading, error) y respetar `prefers-reduced-motion: reduce`.
5. **Garantizar seguridad**: cero `innerHTML` con datos no confiables, cero secretos en código, validación estricta de rutas y enlaces.
6. **No inventar** clientes, precios, métricas de negocio, testimonios ni decisiones de infraestructura no aprobadas.
7. **Verificar** accesibilidad por teclado, contraste AA, responsive (`390px` y `1440px`) y ausencia de errores de consola antes de entregar.
