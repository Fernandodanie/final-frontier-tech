# Final Frontier Tech — Blue Titanium Design System 1.0

Paquete corporativo ligero, modular y sin dependencias para construir productos web y aplicaciones empresariales coherentes con la identidad **Blue Titanium** de **Final Frontier Tech (FFT)**.

> Funciona de manera independiente de la landing comercial, `IndexedDB`, `Banner Studio` y cualquier script específico de `Tech_Landing_Studio`.

---

## Contenido del paquete compartible

| Archivo | Propósito | Obligatorio |
| --- | --- | --- |
| `fft-tokens.css` | Variables CSS oficiales: colores Blue Titanium, tokens semánticos, tipografía, espaciados, radios, sombras, capas, animaciones y breakpoints. | Sí |
| `fft-components.css` | Biblioteca de componentes reutilizables y patrones **FFT Enterprise UI** (dashboards, tablas, Kanban, formularios, alertas, modales, etc.) 100 % con prefijo `.fft-`. | Sí |
| `fft-components.js` | Utilidades ES Module opcionales (0 dependencias) para tabs, dropdowns, modales y toasts en proyectos HTML nativos. | Opcional |
| `fft-design-tokens.json` | Catálogo de tokens en JSON para consumo desde TypeScript, React, Vue, Angular, Tailwind o herramientas de diseño. | Opcional |
| `rule.md` | Estándar corporativo versionado de diseño, UX, accesibilidad, seguridad, integración futura e instrucciones para asistentes IA. | Recomendado |

---

## Cómo incorporarlo a otros proyectos

### 1. HTML / JavaScript nativo

Copia la carpeta `design-system/` en tu proyecto y enlaza las hojas de estilo:

```html
<link rel="stylesheet" href="design-system/fft-tokens.css">
<link rel="stylesheet" href="design-system/fft-components.css">
```

Si deseas habilitar el comportamiento interactivo incluido (tabs, dropdowns, modales y toasts):

```html
<script type="module">
  import { initFftDesignSystem, showFftToast } from './design-system/fft-components.js';
  initFftDesignSystem();
</script>
```

### 2. React / Next.js / Vite

Importa los CSS una sola vez en tu punto de entrada (`main.tsx` / `index.tsx` / `layout.tsx`):

```ts
import './design-system/fft-tokens.css';
import './design-system/fft-components.css';
```

Usa las clases `.fft-*` directamente en JSX y maneja el estado interactivo con hooks de React (`useState`, etc.), o importa `fft-design-tokens.json` si necesitas valores en JS/Tailwind:

```tsx
export function SaveButton({ loading }: { loading?: boolean }) {
  return (
    <button
      type="submit"
      className={`fft-btn fft-btn--primary${loading ? ' fft-btn--loading' : ''}`}
      disabled={loading}
    >
      Guardar cambios
    </button>
  );
}
```

### 3. Vue 3 / Nuxt

En `main.ts`:

```ts
import './design-system/fft-tokens.css';
import './design-system/fft-components.css';
```

Usa las clases `.fft-*` en tus templates `<template>` sin conflictos con estilos scoped.

### 4. Angular

Añade en `angular.json` dentro de `architect.build.options.styles`:

```json
"styles": [
  "src/design-system/fft-tokens.css",
  "src/design-system/fft-components.css",
  "src/styles.css"
]
```

---

## Principios de integración entre equipos

- **Sin conflictos CSS**: ninguna regla de `fft-components.css` redefine selectores globales (`body`, `button`, `input`, `table`). Todo vive bajo `.fft-*` y `--fft-*`.
- **Sin acoplamiento a persistencia local**: el paquete no usa `IndexedDB`, `localStorage` ni APIs propietarias.
- **Sin dependencias externas**: cero paquetes `npm` requeridos, cero CDN externos.
- **Accesibilidad y movimiento reducido**: respeta foco visible, objetivos táctiles de `44 px` y `@media (prefers-reduced-motion: reduce)`.
- **Backend y despliegue**: Docker, PostgreSQL, autenticación corporativa y contratos de API se coordinarán de forma conjunta en fases posteriores.

Consulta [rule.md](./rule.md) para el estándar completo y abre `/design-system.html` en el servidor local (`http://localhost:5500/design-system.html`) para explorar la documentación visual interactiva.
