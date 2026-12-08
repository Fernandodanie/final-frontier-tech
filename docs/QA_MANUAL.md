# QA y entrega de Fase 1

La landing está disponible en el servidor local existente. Usa el mismo origen para revisar la portada, Banner Studio, identidad y el visor. [Landing](http://localhost:5500/) · [Banner Studio](http://localhost:5500/admin.html) · [Identidad](http://localhost:5500/brand.html) · [Visor](http://localhost:5500/preview.html)

## Transformación visual

- La portada ocupa el alto de la pantalla. Usa los tres banners del repositorio, sus nueve WebP y el temporizador del carrusel. La cabecera se integra con la imagen al inicio y adquiere una superficie translúcida al bajar. En móvil, el arte se sitúa debajo de la cabecera y el menú abre un diálogo de pantalla completa.
- Grafito, azul profundo, blanco cálido y lima forman la paleta provisional. El contraste entre la sans de sistema, la serif en titulares y la monoespaciada en anotaciones distingue la narrativa de las ilustraciones técnicas.
- La landing pasa de una banda de capacidades a un diagrama de sistemas desconectados, una cuadrícula asimétrica de servicios, un esquema isométrico VPS y una sección de beneficios sobre fondo claro. El proceso usa una línea de etapas, vertical en móvil, y conserva su mapa espacial. Transparencia, FAQ, contacto y pie tienen composiciones propias.
- El movimiento incluye entradas de banner escalonadas, revelados de sección y de titulares, parallax de una luz ambiental, microinteracciones de las cuatro ilustraciones, flujo SVG en la sección VPS y transiciones de navegación y FAQ. El recorrido espacial sigue usando el zoom nativo. La preferencia de movimiento reducido suprime las transiciones y detiene el avance automático.
- Los tokens se concentran en `css/variables.css`. La portada y el visor comparten tipografía, contraste y reglas de encuadre visual en `css/hero.css`. Los colores configurados siguen persistiendo con la misma clave de identidad.

## Resultados

La revisión se ejecutó en Chromium 158 con perfiles y contextos aislados, sobre el servidor del proyecto. Las modificaciones y archivos de prueba pertenecen a esos contextos. Los datos del navegador habitual quedaron intactos.

| Prueba | Resultado |
| --- | --- |
| `npm test` y sintaxis | **6/6**. `node --check` pasó para todos los módulos JS del proyecto y el servidor. |
| Rutas | HTTP 200 en `/`, `/admin.html`, `/brand.html` y `/preview.html`. El visor también se probó dentro del editor. |
| Responsive | 1920, 1440, 1280, 1024, 768, 430, 390, 360 y 320 px. En cada ancho se comprobaron los tres banners, sus archivos correspondientes, la ausencia de desbordamiento horizontal y la separación entre cabecera, títulos, CTA y controles. |
| Carrusel | Flechas, indicadores, teclado, gesto táctil emulado, progreso y avance automático probados. Se confirmó que movimiento reducido detiene el progreso. Los CTA apuntan a las secciones previstas y se probó la navegación a contacto. |
| Menú móvil | Apertura, estado expandido, bloqueo de scroll, Escape, recuperación de posición y foco, navegación a la sección y foco en su encabezado. |
| Proceso y FAQ | Vista general, cuatro acercamientos dentro del área visible, selección de nodo, vuelta al mapa y Escape. Apertura y cierre de FAQ mediante teclado. |
| Formulario | Campos requeridos, rechazo de correo inválido, preparación, copia al portapapeles y construcción de `mailto:` con destinatario de prueba configurado. |
| Banner Studio | Duplicado editado y publicado en el contexto aislado. Se probaron cambio de texto y CTA, reordenamiento, activación, encuadre móvil, tres tamaños de vista previa, arrastre de capas, redimensionado, restauración, deshacer y rehacer. Después de recargar se verificaron el registro, el CTA, la geometría de capa y el encuadre en la portada. |
| Biblioteca y ajustes | Subida PNG, conversión y guardado en WebP responsive y SVG. Configuración de intervalo y autoplay guardada y recuperada después de recargar. |
| Identidad | Guardado de nombre, logo PNG, acento oscuro, fondo claro y correo. Se comprobó el cambio de superficies, la derivación de contraste, el relleno del CTA y el destinatario de `mailto:`. |
| Degradación y consola | Con JavaScript desactivado se confirmó que la portada estática y la navegación móvil aparecen. Los recorridos finales de la landing y administración terminaron sin errores de consola. |

Durante un scroll automatizado de 2,4 segundos se registraron 82 cuadros a 1440 px y 98 a 390 px, sin tareas largas reportadas por Chromium. Los percentiles 95 de intervalo fueron 50 y 34 ms, respectivamente. El desplazamiento de diseño observado fue 0,044 y 0. Son mediciones del navegador sin interfaz en este equipo.

## Ajustes durante la revisión

- El encuadre móvil por defecto separa el arte de la cabecera y lo funde con el fondo del texto. La corrección se aplica también al visor.
- El diálogo móvil recupera el foco del botón al cerrar y enfoca el encabezado de destino al elegir un enlace.
- El progreso indica el banner activo cuando el avance automático está en pausa. Se mejoró el tratamiento del contraste al guardar acentos oscuros y fondos claros.
- Se redujo el coste de composición de la cabecera fija conservando su superficie translúcida al desplazar.

## Archivos

| Archivos | Cambios |
| --- | --- |
| `index.html` | Navegación, composiciones de todas las secciones, controles de portada, ilustraciones y semántica pública. |
| `css/variables.css`, `css/brand.css`, `css/landing.css` | Sistema provisional, integración de marca, composiciones responsive y movimiento. |
| `css/hero.css` | Nuevo. Presentación común del carrusel público y el visor. |
| `preview.html`, `brand.html` | Carga de estilos compartidos en el visor e icono neutro en la configuración de identidad. |
| `js/landing.js`, `js/brand.js` | Navegación y foco, revelados, proceso, contacto y aplicación de marca. |
| `README.md`, `docs/CONTEXTO_NUEVO_CHAT.md`, `docs/QA_MANUAL.md` | Instrucciones y estado de continuidad. |
| `archive/2026-12-08/qa-fases/qa-fase-1/` | Capturas del prototipo y del rediseño obtenidas en Chromium. |

## Capturas

- Escritorio [antes](../archive/2026-12-08/qa-fases/qa-fase-1/antes-escritorio.png) y [después](../archive/2026-12-08/qa-fases/qa-fase-1/despues-escritorio.png).
- Móvil [antes](../archive/2026-12-08/qa-fases/qa-fase-1/antes-movil.png) y [después](../archive/2026-12-08/qa-fases/qa-fase-1/despues-movil.png).
- Página completa [antes](../archive/2026-12-08/qa-fases/qa-fase-1/antes-pagina.png) y [después](../archive/2026-12-08/qa-fases/qa-fase-1/despues-pagina.png).
- Vistas específicas [infraestructura](../archive/2026-12-08/qa-fases/qa-fase-1/despues-infraestructura.png), [menú](../archive/2026-12-08/qa-fases/qa-fase-1/despues-menu.png), [mapa](../archive/2026-12-08/qa-fases/qa-fase-1/despues-mapa.png) y [editor con datos de prueba](../archive/2026-12-08/qa-fases/qa-fase-1/despues-editor.png).

## Verificaciones pendientes

- Compatibilidad y rendimiento en dispositivos físicos, Safari y Firefox.
- Apertura del gestor de correo del sistema. Se verificó el enlace generado y no se envió ninguna consulta.
- Rasterizado de respaldo para SVG complejos. Se verificó la ruta de conversión y guardado del SVG simple.

## QA y entrega de Fase 2

El servidor existente sigue en uso. La demostración carga tres configuraciones de código sobre las imágenes originales. El panel permite abrir la misma demostración y editar los banners propios desde el paso 5. [Portada](http://localhost:5500/) · [Demostración](http://localhost:5500/?cinematic=demo) · [Banner Studio](http://localhost:5500/admin.html) · [Identidad](http://localhost:5500/brand.html)

### Funcionalidades

- El carrusel coordina la salida, la entrada y el progreso. Las capas pueden combinar entrada, permanencia y salida con desfase, escala, rotación, opacidad y profundidad. Las entradas tipográficas escalonan palabras. Los dispositivos táctiles usan la deriva o el movimiento ambiental configurado.
- **Dirección cinematográfica** muestra el mismo visor junto a la regla temporal, las pistas y el inspector. El cabezal busca posiciones reales y los bloques editan retrasos. El visor ofrece escritorio, tablet y móvil. **Editar composición** devuelve el lienzo a la edición de coordenadas. El historial existente permite deshacer la aplicación del preset o los ajustes individuales.
- El video local se carga en la escena activa, arranca silenciado cuando el navegador lo permite, conserva el punto focal configurado y cede al WebP con movimiento reducido o si falla la reproducción. El reproductor pausa en segundo plano y retira el recurso cuando sale la escena.
- La calidad adaptativa usa características del dispositivo y muestras de tiempo de cuadro. Canvas ajusta resolución y frecuencia de dibujo. Movimiento reducido del sistema prevalece sobre la calidad solicitada.

### Bibliotecas

| Biblioteca | Opciones |
| --- | --- |
| Transiciones | Cinematic Fade, Cross Dissolve, Slow Zoom, Directional Reveal, Focus Shift, Depth Transition, Light Sweep, Editorial Slide, Curtain Reveal y Minimal Cut |
| Atmósferas | Partículas flotantes, polvo luminoso, campo estelar, líneas de energía, ondas digitales, cuadrícula tecnológica, orbes, formas geométricas y ambiente sin efectos |
| Presets | Nebula, Obsidian, Aurora, Quantum, Editorial, Blueprint, Horizon y Pure |
| Demostración | Software con líneas de energía y barrido luminoso, VPS con polvo y profundidad al puntero, y automatización con entrada tipográfica escalonada y transición editorial |

### Resultados de validación

Las pruebas de navegador se ejecutaron en Chromium 158 sin interfaz, con el servidor de loopback existente y contextos aislados. Los archivos y registros de la prueba de video y de edición pertenecen a esos contextos.

| Prueba | Resultado |
| --- | --- |
| Suite y sintaxis | **13/13** pruebas. Las seis originales y siete nuevas. Sintaxis de los módulos y servidor con `node --check`. |
| Portadas anteriores | Se guardó y publicó un registro sin `cinematic` en el contexto aislado y se comprobó su encuadre original y la entrada clásica. |
| Responsive | 1920, 1440, 1280, 1024, 768, 430, 390, 360 y 320 px, con los tres banners, los WebP correspondientes y movimiento reducido. Se comprobó la separación de navegación, título, CTA y controles. |
| Transiciones | Las diez se ejecutaron en el visor compartido. Después de cada transición se comprobó el cierre de la escena saliente. |
| Atmósferas | Se comprobó que los ocho modos con efectos dibujan en Canvas y se liberan al retirarlos. El modo minimalista dejó el lienzo vacío. |
| Controles públicos | Teclado, gesto táctil emulado, cambio manual mientras la reproducción está en pausa, avance automático, progreso, parallax y pausa y reanudación con una pestaña real en segundo plano. |
| Timeline y presets | Aplicación de Aurora, deshacer y rehacer, selección de pistas, entrada y salida, búsqueda repetida al mismo instante, pausa, reinicio y arrastre. La prueba comparó la opacidad del título en instantes concretos y verificó que la geometría se recupera al volver a composición. También se probó la transición del borrador. |
| Capas y persistencia | Se añadió y personalizó una capa de luz, se editó opacidad temporal y se mantuvo el encuadre móvil. Se publicó un duplicado aislado y se recuperaron sus campos, geometría audiovisual y video desde IndexedDB versión 2. |
| Video | WebM VP8 temporal generado en el navegador. Carga y reproducción en visor y portada, silencio, `playsinline`, bucle, pausa, punto focal y retirada del elemento al salir. Se comprobó el WebP alternativo con movimiento reducido y con un archivo de prueba que falló al decodificar. |
| Regresiones | Identidad dinámica, menú y foco móviles, FAQ mediante teclado, recorrido espacial, formulario, portapapeles y enlace de correo. Se repitieron la subida PNG, la conversión WebP responsive y SVG y la persistencia de ajustes. El editor funcionó a 390 px sin desbordamiento. Las ejecuciones finales de portada y editor registraron cero errores de consola. |

### Rendimiento y sesión prolongada

Chromium se ejecutó con `--headless=new --disable-gpu`, sin limitación de CPU añadida, a escala de dispositivo 1. Cada medición abarcó aproximadamente 1,6 s alrededor de una transición real. El intervalo de cuadros corresponde a `requestAnimationFrame` en el documento. La calidad efectiva al terminar fue equilibrada en ambos tamaños.

| Vista | Cuadros observados | Intervalo p95 | Tareas largas |
| --- | ---: | ---: | ---: |
| 1440 × 900 | 15 | 200 ms | 0 |
| 390 × 844, móvil emulado | 20 | 150 ms | 0 |

En la sesión de **60 s**, las ráfagas de navegación produjeron 36 cambios de escena después del estado inicial. Se observaron como máximo dos escenas visibles, dos Canvas y tres imágenes preparadas. Al terminar había una escena visible, un `requestAnimationFrame` de la aplicación y cero temporizadores pendientes. El contador de listeners DOM fue 54 antes y 54 después. El heap JS después de solicitar GC pasó de 1.346.024 a 1.487.112 bytes. La muestra acotada permite comprobar el límite de elementos y callbacks, pero no establece una tendencia del heap a largo plazo.

La referencia estática de escritorio con movimiento reducido registró 19 cuadros y un intervalo p95 de 100 ms en aproximadamente 1,6 s. Los intervalos durante las transiciones fueron superiores. Falta medir con aceleración gráfica y en hardware físico.

### Ajustes a partir de las pruebas

- El visor podía recibir un `File` de otra ventana y rechazarlo por pertenecer a otro contexto JavaScript. La validación ahora utiliza la marca nativa de Blob.
- La línea de tiempo conserva su reloj al desplazarse dentro del editor. La portada suspende el reloj al salir de pantalla y ambas lo suspenden cuando la pestaña se oculta.
- La navegación manual en pausa presenta la nueva escena en estado legible. La salida elimina el Canvas, el video y las capas renderizadas de la escena anterior.
- El monitor y las pistas se muestran lado a lado en escritorio y se apilan en anchos estrechos. Se ajustaron los controles públicos para evitar superposiciones a 320 px.

### Archivos

| Archivos | Cambios |
| --- | --- |
| `js/carousel.js`, `js/main.js`, `js/banners.data.js` | Reproducción y transiciones, controles públicos y tres escenas de demostración. |
| `js/scene-config.js`, `js/scene-motion.js`, `js/scene-presentation.js`, `js/scene-atmosphere.js` | Nuevos módulos para configuración, intervalos, poses, video y Canvas. |
| `js/admin.js`, `js/banner-layers.js`, `js/banners.repository.js` | Integración del editor, historial, capas decorativas y persistencia compatible. |
| `js/scene-studio.js`, `css/scene-studio.css`, `css/scene.css` | Nuevos controles, inspector, timeline y presentación compartida. |
| `admin.html`, `preview.html`, `index.html` | Panel integrado, enlace de demostración, enlace con el visor y botón público de pausa. |
| `tests/scene.test.mjs`, `archive/2026-12-08/qa-fases/qa-fase-2/` | Pruebas nuevas y capturas de validación. |
| `README.md`, `docs/CONTEXTO_NUEVO_CHAT.md`, `docs/QA_MANUAL.md` | Instrucciones, campos persistidos, arquitectura y resultados. |

### Capturas y alcance pendiente

- [Escritorio](../archive/2026-12-08/qa-fases/qa-fase-2/escena-escritorio.png) · [Profundidad](../archive/2026-12-08/qa-fases/qa-fase-2/profundidad-escritorio.png) · [Editorial](../archive/2026-12-08/qa-fases/qa-fase-2/editorial-escritorio.png) · [Móvil](../archive/2026-12-08/qa-fases/qa-fase-2/escena-movil.png)
- [Editor](../archive/2026-12-08/qa-fases/qa-fase-2/editor.png) · [Timeline con visor](../archive/2026-12-08/qa-fases/qa-fase-2/timeline.png) · [Timeline móvil](../archive/2026-12-08/qa-fases/qa-fase-2/timeline-movil.png) · [Video en el editor](../archive/2026-12-08/qa-fases/qa-fase-2/editor-video.png)

Quedan por verificar Safari y Firefox en hardware físico, los códecs MP4 y la apertura del gestor de correo del sistema. Los nueve WebP existentes y la base local de uso habitual se conservaron.

## QA y entrega de Fase 3

La experiencia se ejecuta en el servidor existente. El material recibido termina en «14. Experiencias Sticky y». Esta entrega cubre los apartados completos y aplica un sticky nativo en el capítulo VPS. [Landing](http://localhost:5500/) · [Demostración de banners](http://localhost:5500/?cinematic=demo) · [Banner Studio](http://localhost:5500/admin.html)

### Dirección visual y comportamiento

- La portada cede altura visual con un ajuste de escala y posición del escenario. Una franja de luz conecta el fondo con las capacidades. La barra de cabecera muestra cuánto se ha recorrido.
- El diagrama de procesos muestra fragmentos separados al entrar. Los alinea y conecta al avanzar. Los cuatro servicios construyen sus visuales de forma distinta mediante código, servidores, conexiones y una interfaz modular.
- La figura VPS se fija en escritorio mientras se recorren los detalles del servicio. Los botones de aplicación, red y seguridad y operación destacan el plano y muestran su explicación. El puntero aporta desplazamiento leve con calidad alta; el móvil conserva la figura y la selección táctil.
- Beneficios presenta la transición a una superficie editorial clara. El proceso dibuja el avance entre las cuatro etapas y conserva el mapa espacial. Transparencia, FAQ y contacto tienen tratamientos de entrada propios.
- Los titulares animados mantienen un único texto. Las ilustraciones muestran su estado completo con movimiento reducido o con JavaScript desactivado. El desplazamiento y los enlaces siguen usando el comportamiento nativo.

### Motor y bibliotecas

Los capítulos se configuran en `js/scroll-chapters.js`. Los presets disponibles son Editorial Reveal, Depth Shift, Surface Morph, Light Passage, Cinematic Mask, Layered Parallax, Focus Reveal, Horizon Transition y Minimal Fade. Los parámetros incluyen dirección, duración, intensidad, curva y variante compacta.

`js/scroll-engine.js` agrupa visibilidad, progreso, entrada, retorno, iluminación, navegación y ciclo de vida. El movimiento de ilustraciones se aplica en sus propios nodos y se cuantiza con más pasos en calidad alta. La medida del capítulo se almacena hasta que cambia su tamaño. El indicador global usa una línea de tiempo CSS de scroll cuando está disponible.

`js/motion-quality.js` comparte un presupuesto entre la portada en calidad automática y el desplazamiento. Usa ventanas de cuadros continuos, separa los tramos interrumpidos y mantiene las reducciones durante la visita. El editor usa el mismo carrusel con sus propias opciones de previsualización. Se conservaron la base IndexedDB v2, la identidad en localStorage y las variantes originales.

### Protocolo de rendimiento

En Chromium 158 se compararon tres repeticiones por combinación de vista y recorrido. Las vistas fueron 1440 × 900 y 390 × 844 a escala de dispositivo 1. Los recorridos fueron estático con movimiento reducido, un cambio de banner y un desplazamiento completo de 3,2 s. Se mantuvieron la URL de la demostración, las imágenes y los parámetros de captura antes y después. El recorrido completo recorre la altura propia de cada edición de la landing en el mismo tiempo. Los intervalos p95 corresponden a `requestAnimationFrame`. Los milisegundos de traza acumulan eventos por categoría y pueden incluir hilos concurrentes.

Se comprobaron dos renderizadores mediante DevTools. Una instancia usó `--disable-gpu` y reportó el controlador Microsoft Basic Render Driver con composición por software. La otra habilitó composición y rasterización en la NVIDIA GeForce GTX 1050 Ti. La referencia estática registró aproximadamente 61 FPS en escritorio en ambas instancias. Los 200 ms y 150 ms de Fase 2 corresponden a las mediciones anteriores, no a esta serie repetida.

En la base, el cambio de portada a 1440 px acumuló una mediana de 260 ms de rasterización por software, frente a 41 ms en la traza con GPU. En software, los eventos de estilos y layout sumaron medianas de 28 y 15 ms en esa transición. No se registraron tareas largas. Se observaron hasta dos Canvas. El WebP activo mide 1920 × 1080 en escritorio y 720 × 1100 en el ancho móvil; los originales se conservan.

La primera optimización se midió antes de activar los capítulos. Al retirar la atmósfera saliente, evitar máscaras y filtros ajenos al preset y espaciar las actualizaciones del progreso, la mediana en escritorio por software pasó de 26,1 a 46,1 FPS. La primera medición de los capítulos detectó coste adicional de estilos y raster por propagación de variables. Las escrituras de progreso se acotaron después a los elementos visuales, con muestreo escalonado y luces de superficie de una sola entrada.

Para reproducir el protocolo, abre Chromium en un perfil de pruebas con DevTools en loopback y ejecuta el script con Node 22 o superior. El primer parámetro es el puerto y el segundo es el archivo JSON de salida.

```powershell
node tests/scroll-benchmark.mjs 9243 archive/2026-12-08/qa-fases/qa-fase-3/medicion.json
```

[Base por software](../archive/2026-12-08/qa-fases/qa-fase-3/antes-software.json) · [Base con GPU](../archive/2026-12-08/qa-fases/qa-fase-3/antes-grafica.json) · [Portada optimizada antes de los capítulos](../archive/2026-12-08/qa-fases/qa-fase-3/portada-optimizada-software.json) · [Resultado por software](../archive/2026-12-08/qa-fases/qa-fase-3/despues-software.json) · [Resultado con GPU](../archive/2026-12-08/qa-fases/qa-fase-3/despues-grafica.json)

### Comparación final

Medianas de tres repeticiones. Cada celda muestra FPS y el intervalo p95 antes y después.

| Renderizador y vista | Cambio de banner | Scroll |
| --- | --- | --- |
| Software, 1440 px | 26,1 → 44,6 FPS · 66,7 → 33,4 ms | 57,2 → 56,9 FPS · 16,8 → 16,8 ms |
| Software, 390 px | 55,4 → 60,5 FPS · 33,3 → 16,7 ms | 60,2 → 60,2 FPS · 16,8 → 16,7 ms |
| GPU, 1440 px | 60,2 → 60,4 FPS · 16,8 → 16,8 ms | 60,3 → 60,2 FPS · 16,8 → 16,8 ms |
| GPU, 390 px | 60,3 → 60,2 FPS · 16,8 → 16,8 ms | 60,2 → 60,3 FPS · 16,8 → 16,8 ms |

En las transiciones finales se observó como máximo un Canvas y no se registraron tareas largas en la serie. En escritorio por software, aislar los efectos por capítulo redujo la mediana acumulada de raster durante el scroll, de 2.416 ms en la primera iteración a 994 ms en la final. En esa misma comparación, estilos pasó de 407 a 180 ms. El scroll final realiza más trabajo gráfico que el de la Fase 2 y conserva un p95 de 16,8 ms en esa vista.

La sesión prolongada con GPU realizó 48 visitas a secciones en 60 s programados, con cambios de banner al regresar a la portada. Registró un máximo observado de un callback `requestAnimationFrame`, un temporizador, un Canvas y dos diapositivas visibles. Al quedar en contacto, la portada se detuvo y quedaron cero callbacks y temporizadores pendientes. Los listeners fueron 64 antes y después. El heap tras GC pasó de 1.251.600 a 1.532.064 bytes y el contador de nodos de 1.301 a 1.313. La muestra permite comprobar la limpieza al quedar en reposo; el comportamiento del heap en sesiones más largas sigue pendiente. [Sesión prolongada](../archive/2026-12-08/qa-fases/qa-fase-3/sesion-grafica.json)

### Verificaciones de la landing

- `npm test` pasó **18/18** y `node --check` pasó para módulos, pruebas y servidor.
- Se revisaron los capítulos y controles en 1920, 1440, 1280, 1024, 768, 430, 390, 360 y 320 px. Se midió el ancho desplazable en portada y durante las visitas a los capítulos.
- Se verificaron el cambio del diagrama entre dos posiciones de scroll, la fijación real del gráfico VPS, la selección de sus capas con teclado y con tacto emulado, y la suspensión y reanudación de la portada al salir y regresar.
- Se comprobaron el menú móvil y su foco al navegar, el mapa espacial y Escape, FAQ, validación y preparación local del formulario. También se comprobó el HTML estático con JavaScript desactivado.
- El visor, el timeline de Banner Studio y la ruta de identidad siguieron funcionando en un contexto aislado de Chromium. Los recorridos finalizaron sin errores de consola.

### Archivos y capturas

| Archivos | Cambios |
| --- | --- |
| `index.html`, `css/landing.css`, `css/scroll.css`, `js/landing.js` | Composición de los capítulos, ilustraciones, integración de navegación y estilos del desplazamiento. |
| `js/scroll-chapters.js`, `js/scroll-engine.js`, `js/motion-quality.js` | Configuración de capítulos, coordinación del desplazamiento y calidad adaptativa compartida. |
| `js/main.js`, `js/carousel.js`, `js/scene-motion.js`, `js/scene-presentation.js`, `css/scene.css` | Coordinación con la portada, muestreo y optimizaciones de las transiciones. |
| `tests/scroll.test.mjs`, `tests/scroll-benchmark.mjs` | Cobertura de progreso, biblioteca, degradación, calidad y protocolo reproducible. |
| `README.md`, `docs/CONTEXTO_NUEVO_CHAT.md`, `docs/QA_MANUAL.md`, `archive/2026-12-08/qa-fases/qa-fase-3/` | Continuidad, informe, resultados de traza y capturas. |

- [Portada escritorio](../archive/2026-12-08/qa-fases/qa-fase-3/portada-escritorio.png) · [Problema](../archive/2026-12-08/qa-fases/qa-fase-3/problema-escritorio.png) · [Soluciones](../archive/2026-12-08/qa-fases/qa-fase-3/soluciones-escritorio.png) · [Infraestructura](../archive/2026-12-08/qa-fases/qa-fase-3/infraestructura-escritorio.png)
- [Beneficios](../archive/2026-12-08/qa-fases/qa-fase-3/beneficios-escritorio.png) · [Proceso](../archive/2026-12-08/qa-fases/qa-fase-3/proceso-escritorio.png) · [Portada móvil](../archive/2026-12-08/qa-fases/qa-fase-3/portada-movil.png) · [Infraestructura móvil](../archive/2026-12-08/qa-fases/qa-fase-3/infraestructura-movil.png) · [Banner Studio](../archive/2026-12-08/qa-fases/qa-fase-3/banner-studio.png)
- [Landing completa](../archive/2026-12-08/qa-fases/qa-fase-3/landing-completa.png)

La validación de rendimiento corresponde a este equipo y Chromium. Quedan por comprobar Safari, Firefox y dispositivos móviles físicos. La continuación del apartado 14 requiere el texto restante del brief.

## QA y entrega de Fase 3.1

Continuidad y cierre completo de la Fase 3 sobre el mismo servidor local (`http://localhost:5500/`), conservando intactos Banner Studio, las nueve imágenes WebP, IndexedDB (`tech_landing_studio_v1`) y localStorage (`tech-landing-brand-v1`).

### Funcionalidades completadas en Fase 3.1

- **Experiencias sticky refinadas**: `#infraestructura` sincroniza automáticamente sus tres planos isométricos (`Aplicación`, `Red y seguridad`, `Operación`) con el avance del scroll (`infraPlaneForProgress`), el encabezado de telemetría (`01 / 03` a `03 / 03`) y los cuatro ítems de `.infra-list` (clic/hover + fijación reversible desde los botones nativos). En escritorio con espacio (`>= 1025 px` y alto `>= 691 px`), el encabezado editorial de `#beneficios` y `#preguntas` también permanece anclado sin crear vacíos ni secuestrar el scroll; en móvil y pantallas compactas todo vuelve a flujo lineal. Se evaluó una narrativa horizontal en `#proceso` y se descartó por redundar con la línea progresiva de 4 etapas y el mapa espacial sin aportar valor real frente al riesgo de secuestrar el desplazamiento.
- **Navegación cinematográfica completa**: indicador contextual del capítulo activo en cabecera (`01 · Capacidades` a `09 · Contacto`), índice lateral minimalista exclusivo de escritorio (`>= 1280 px`, oculto en tablet/móvil y con etiquetas al hover/foco), adaptación cromática de cabecera e índice lateral sobre la superficie clara `#beneficios`, fondo sólido al desplazar para eliminar transparencias fantasma, retorno fiable a `#portada` incluso repitiendo clic en el mismo hash, soporte de historial (`hashchange`/`popstate`), restauración inmediata de capítulos tras recargar a mitad de página y gestión de foco por teclado.
- **Microinteracciones selectivas**: iluminación localizada al puntero (`[data-spotlight]`) únicamente en las cuatro exhibiciones de `#soluciones` y el formulario de `#contacto`; atracción magnética acotada (`±5 px / ±3,5 px`, `[data-magnetic]`) únicamente en cuatro CTA de escritorio (`Hablemos`, `Consultar infraestructura`, `Explorar el mapa del proceso`, `Preparar consulta`); microanimaciones direccionales de flechas e iconos, estados `:focus-visible` consistentes y respuesta táctil `:active` sin sustituir el cursor nativo ni duplicar bucles `requestAnimationFrame`.
- **Cierre cinematográfico y perfeccionamiento visual**: `#contacto` integra iluminación ambiental por capas, tipografía monumental, condiciones transparentes del canal local y formulario con foco iluminado (sin simular envíos a backend). El footer pasa a un colofón editorial de tres columnas (marca provisional con logo dinámico, recorrido rápido y herramientas locales + retorno a portada). También se refinaron índices tipográficos en `#problema`, `#soluciones`, `#beneficios` y `#confianza`, la posición de etiquetas SVG en `#infraestructura` (sin solapamiento con trazos) y el menú móvil numerado con acceso a portada.
- **Calidad adaptativa unificada**: `js/motion-quality.js` expone los tres niveles coherentes **Cinematic Ultra** (`high` / `ultra`), **Cinematic Balanced** (`balanced`) y **Cinematic Lite** (`reduced` / `lite`) mediante `QUALITY_PROFILES`, `qualityProfile()`, `body[data-quality-profile]` y vista previa opcional `?quality=ultra|balanced|lite`, manteniendo un único controlador compartido con `Carousel` y prioridad absoluta para `prefers-reduced-motion: reduce`.

### Validación funcional (Fase 3.1)

Todas las verificaciones de navegador se ejecutaron en Chromium 158 (`headless=new`) con perfiles y contextos aislados sobre `http://localhost:5500/`.

| Verificación | Resultado |
| --- | --- |
| Suite unitaria y sintaxis | **21/21** (`npm test`: 18 heredadas + 3 nuevas de perfiles, planos VPS y estructura). `node --check` pasó en **29/29** archivos `.js`/`.mjs`. |
| Nueve resoluciones | `1920`, `1440`, `1280`, `1024`, `768`, `430`, `390`, `360` y `320 px`: **0 desbordamientos horizontales** al recorrer los 10 bloques. Índice lateral visible solo en `>= 1280 px`; menú móvil activo en `<= 900 px`. |
| Sticky y scroll rápido/inverso | Fijación real `position: sticky` en `#infraestructura` a 1440 px (`false` en 390 px), transición automática entre planos, fijación/liberación por botón y lectura de capítulo activo + superficie `paper` en `#beneficios`. |
| Navegación, historial y recarga | Enlaces internos, retorno a `#portada`, recarga directa en `#proceso` con restauración inmediata de `data-chapter-entered` y cabecera `[data-scrolled]`. |
| Perfiles y movimiento reducido | `?quality=ultra|balanced|lite` verificados en `body[data-quality-profile]` y `prefers-reduced-motion: reduce` forzó `lite` / `reduced` incluso con `?quality=ultra`. |
| Widgets, Banner Studio e identidad | Menú móvil (apertura, cierre y foco), mapa espacial (`#tour`, flechas y cierre), FAQ, formulario local + `mailto:`, persistencia de identidad (`/brand.html` reflejada en cabecera y footer), Banner Studio (`/admin.html`, 3 tarjetas, visor y timeline) y degradación sin JavaScript verificados. **0 errores de consola** y **0 excepciones**. |

### Comparación de rendimiento (Fase 3.0 → Fase 3.1)

Mediciones ejecutadas con el mismo script `tests/scroll-benchmark.mjs` (3 repeticiones por vista/modo, escala 1, URL `/?cinematic=demo`). Medianas de FPS e intervalo p95:

| Renderizador y vista | Cambio de banner (3.0 → 3.1) | Scroll completo (3.0 → 3.1) |
| --- | --- | --- |
| GPU (GTX 1050 Ti), 1440 px | 60,4 → **60,4 FPS** · 16,8 → **16,8 ms** | 60,2 → **59,6 FPS** · 16,8 → **16,8 ms** |
| GPU (GTX 1050 Ti), 390 px | 60,2 → **60,3 FPS** · 16,8 → **16,8 ms** | 60,3 → **60,2 FPS** · 16,8 → **16,8 ms** |
| Software (`--disable-gpu`), 1440 px | 44,6 → **22,2 FPS*** · 33,4 → **66,7 ms*** | 56,9 → **56,4 FPS** · 16,8 → **33,3 ms** (iter. 2: 16,8 ms) |
| Software (`--disable-gpu`), 390 px | 60,5 → **60,4 FPS** · 16,7 → **16,8 ms** | 60,2 → **60,2 FPS** · 16,7 → **16,8 ms** |

*\*Nota técnica sobre Software 1440 px en cambio de banner*: `carousel.js`, `scene-motion.js`, `scene-presentation.js` y `scene-atmosphere.js` no fueron modificados en Fase 3.1. Algunas trazas registraron menos tiempo acumulado de estilos y rasterización que en Fase 3.0, aunque varió entre repeticiones. Esas trazas no aíslan la causa de los 22,2 FPS. La Fase 4 repite el ensayo y mide dos tratamientos por separado. En GPU y en móvil emulado (390 px, tanto GPU como software) la serie de Fase 3.1 registró aproximadamente 60 FPS, 16,8 ms p95 y **0 tareas largas**. [Repetición de Fase 4](#qa-y-entrega-de-fase-4)

- **Sesión prolongada con GPU (60,2 s)**: 61 visitas a capítulos con cambios de banner al volver a portada. Máximos observados: **1 `requestAnimationFrame`**, **0 temporizadores**, **1 Canvas**, **2 diapositivas**. Al reposar en `#contacto`: **0 callbacks `requestAnimationFrame`** y **0 temporizadores pendientes**. Listeners DOM: **102 antes y 102 después** (sin fugas). Nodos: 1.486 → 1.488. Heap tras GC: 1.308.576 → 1.492.120 bytes.
- Trazas guardadas: [GPU 3.1](../archive/2026-12-08/qa-fases/qa-fase-3/fase31-grafica.json) · [Software 3.1](../archive/2026-12-08/qa-fases/qa-fase-3/fase31-software.json) · [Sesión 60 s 3.1](../archive/2026-12-08/qa-fases/qa-fase-3/fase31-sesion-grafica.json)

### Archivos modificados y capturas de Fase 3.1

| Archivos | Cambios |
| --- | --- |
| `index.html` | Lectura contextual de capítulo, índice lateral de escritorio, atributos `data-infra-plane` / `data-spotlight` / `data-magnetic`, índices editoriales, pie de proceso y footer colofón de 3 columnas. |
| `css/landing.css`, `css/scroll.css` | Cabecera opaca al desplazar con adaptación a superficie papel, índice lateral responsive, spotlights y botones magnéticos, refinamientos visuales de todas las secciones, footer editorial y reglas de perfil Lite / movimiento reducido. |
| `js/motion-quality.js` | Perfiles unificados `QUALITY_PROFILES` (`Cinematic Ultra`, `Cinematic Balanced`, `Cinematic Lite`), `qualityProfile()` y soporte seguro de vista previa `?quality=`. |
| `js/scroll-chapters.js` | Metadatos `code`/`label`, mapa `CHAPTER_MAP`, sticky editorial en `#beneficios` y función `infraPlaneForProgress()`. |
| `js/scroll-engine.js`, `js/landing.js` | Sincronización de planos VPS, restauración en recarga/historial, retorno fiable a `#portada`, adaptación de superficie, spotlights/magnéticos bajo un único `AbortController`. |
| `tests/scroll.test.mjs` | 3 pruebas nuevas (21 en total). |
| `docs/CONTEXTO_NUEVO_CHAT.md`, `docs/QA_MANUAL.md`, `archive/2026-12-08/qa-fases/qa-fase-3/` | Documentación de continuidad, resultados de rendimiento y capturas de Fase 3.1. |

Capturas de Fase 3.1:
- Escritorio: [Portada](../archive/2026-12-08/qa-fases/qa-fase-3/fase31-portada-escritorio.png) · [Soluciones](../archive/2026-12-08/qa-fases/qa-fase-3/fase31-soluciones-escritorio.png) · [Infraestructura](../archive/2026-12-08/qa-fases/qa-fase-3/fase31-infraestructura-escritorio.png) · [Beneficios](../archive/2026-12-08/qa-fases/qa-fase-3/fase31-beneficios-escritorio.png) · [Transparencia](../archive/2026-12-08/qa-fases/qa-fase-3/fase31-transparencia-escritorio.png) · [Cierre](../archive/2026-12-08/qa-fases/qa-fase-3/fase31-cierre-escritorio.png) · [Footer](../archive/2026-12-08/qa-fases/qa-fase-3/fase31-footer-escritorio.png)
- Móvil (390 px): [Portada](../archive/2026-12-08/qa-fases/qa-fase-3/fase31-portada-movil.png) · [Infraestructura](../archive/2026-12-08/qa-fases/qa-fase-3/fase31-infraestructura-movil.png) · [Cierre](../archive/2026-12-08/qa-fases/qa-fase-3/fase31-cierre-movil.png) · [Footer](../archive/2026-12-08/qa-fases/qa-fase-3/fase31-footer-movil.png)

Limitaciones pendientes: comprobación en dispositivos físicos reales, Safari y Firefox, apertura real del gestor de correo del sistema y validación con códecs MP4 en hardware físico. Fase 3 completada; no se ha iniciado la Fase 4.

## QA y entrega de Fase 4

La experiencia es opcional y se sirve desde el mismo proyecto y origen que la landing. «Explorar nuestro universo» aparece en la navegación, en el menú móvil y en Soluciones. [Experiencia espacial](http://localhost:5500/experience.html) · [Landing](http://localhost:5500/) · [Banner Studio](http://localhost:5500/admin.html)

### Escenarios y navegación

| Destino | Representación conceptual | Escritorio | Móvil |
| --- | --- | --- | --- |
| Mapa general | Seis plataformas conectadas sobre una retícula en perspectiva | [1440 px](../archive/2026-12-08/qa-fases/qa-fase-4/mapa-1440.webp) | [390 px](../archive/2026-12-08/qa-fases/qa-fase-4/mapa-390.webp) |
| Centro de operaciones | Torre principal, antena, estaciones y rutas de conexión | [1440 px](../archive/2026-12-08/qa-fases/qa-fase-4/centro-1440.webp) | [390 px](../archive/2026-12-08/qa-fases/qa-fase-4/centro-390.webp) |
| Desarrollo de software | Capas de aplicación, componentes y almacenamiento | [1440 px](../archive/2026-12-08/qa-fases/qa-fase-4/software-1440.webp) | [390 px](../archive/2026-12-08/qa-fases/qa-fase-4/software-390.webp) |
| Infraestructura VPS | Racks y planos de aplicación, red y operación | [1440 px](../archive/2026-12-08/qa-fases/qa-fase-4/vps-1440.webp) | [390 px](../archive/2026-12-08/qa-fases/qa-fase-4/vps-390.webp) |
| Integración y automatización | Nodos de origen, un proceso central y destinos conectados | [1440 px](../archive/2026-12-08/qa-fases/qa-fase-4/automatizacion-1440.webp) | [390 px](../archive/2026-12-08/qa-fases/qa-fase-4/automatizacion-390.webp) |
| Diseño digital y experiencia | De la estructura al prototipo y a la interfaz | [1440 px](../archive/2026-12-08/qa-fases/qa-fase-4/diseno-1440.webp) | [390 px](../archive/2026-12-08/qa-fases/qa-fase-4/diseno-390.webp) |
| Proceso de trabajo | Cuatro módulos de Descubrimiento, Diseño, Construcción y Despliegue | [1440 px](../archive/2026-12-08/qa-fases/qa-fase-4/proceso-1440.webp) | [390 px](../archive/2026-12-08/qa-fases/qa-fase-4/proceso-390.webp) |

El mapa, el selector de destinos y las flechas permiten moverse en cualquier orden. Los destinos de servicio incluyen capacidades desplegables asociadas a puntos del modelo, una consulta contextual y un enlace a la sección de la landing. El botón Girar vista ofrece tres perspectivas. El arrastre y el pellizco se evaluaron como alternativas para cambiar la vista, con el coste de competir con el desplazamiento táctil y de requerir gestos adicionales. Los controles de mapa y destino admiten teclado, lector de pantalla y toque.

El video recorre los seis destinos y vuelve al mapa. Se grabó directamente en Chromium, a 1280 × 850, con una duración de 11,75 s y codificación H.264 a 24 FPS. [Video del recorrido](../archive/2026-12-08/qa-fases/qa-fase-4/recorrido.mp4)

### Arquitectura y archivos

| Opción | Evaluación |
| --- | --- |
| CSS 3D | Adecuado para pocos planos HTML. Los seis modelos detallados aumentarían el número de elementos y superficies compuestas. |
| SVG | Adecuado para mapas y líneas vectoriales en pantalla. La proyección de caras y su orden por profundidad requerirían actualizar numerosos atributos durante el vuelo. |
| Canvas 2D | Seleccionado para proyectar las geometrías, ordenar caras y dibujar rutas en una superficie acotada. El HTML conserva el contenido y los controles accesibles. |
| WebGL | Proporciona profundidad por hardware y materiales avanzados. Añade shaders y requisitos de contexto que la geometría actual puede evitar. |
| Three.js | Simplifica escenas con modelos, iluminación y materiales complejos. Introducirlo para estas figuras aumentaría la carga y el mantenimiento. |

La cámara interpola posición, distancia, inclinación y orientación con un arco moderado. Si se elige otro destino durante el vuelo, muestrea la pose actual y continúa desde ahí. Ultra y Balanced usan presupuestos distintos de píxeles, trazos, partículas y tiempo de vuelo. Lite muestra una pose estática instantánea y la interfaz HTML ofrece lectura lineal. Las dimensiones se limitan por DPR y por píxeles totales. El lienzo y las conexiones solo se dibujan cuando cambia la pose, el tamaño, la inspección o la calidad. El motor cancela el trabajo al ocultar la página y reduce el búfer del Canvas a 1 × 1 en `pagehide`.

| Archivos | Responsabilidad |
| --- | --- |
| `experience.html`, `css/spatial.css` | Ruta autónoma, contenido, controles, diseño adaptable y alternativa sin JavaScript. |
| `js/spatial-destinations.js`, `js/spatial-world.js` | Esquema espacial y seis modelos. Los artículos HTML con el mismo identificador aportan las descripciones, los CTA y la alternativa accesible. |
| `js/spatial-renderer.js`, `js/spatial-experience.js` | Proyección, orden de profundidad, cámara, interacción, accesibilidad, perfiles y ciclo de vida. |
| `js/spatial-navigation.js`, `js/process-stages.js` | Retorno seguro por historial y fuente compartida de las etapas del proceso. |
| `index.html`, `css/landing.css`, `js/landing.js`, `js/brand.js`, `server.mjs` | Entradas y anclas comerciales, retorno con foco, logo provisional y ruta estática. |
| `assets/images/fft-orbita.webp` | Versión de 264 × 132 del logotipo adjunto. 5.246 bytes, cargados en la cabecera espacial. |
| `tests/spatial.test.mjs`, `tests/spatial-browser.mjs`, `tests/browser-cdp.mjs`, `tests/scroll-benchmark.mjs` | Pruebas, captura de vistas, recorrido de navegador y comparaciones de rendimiento. |
| `docs/CONTEXTO_NUEVO_CHAT.md`, `docs/QA_MANUAL.md`, `archive/2026-12-08/qa-fases/qa-fase-4/` | Continuidad, protocolo y evidencias. |

La implementación usa APIs nativas de JavaScript, Canvas 2D y CSS, sin nuevas dependencias de ejecución. Los recursos gráficos se cargan en la ruta de la experiencia. La comprobación de red de la landing no registró el renderizador, las geometrías ni el logotipo espacial.

### Validación

| Verificación | Resultado |
| --- | --- |
| Pruebas unitarias | **25/25**, incluidas las 21 heredadas y cuatro de destinos, cámara, proyección y retorno local. |
| Resoluciones | 1920, 1440, 1280, 1024, 768, 430, 390, 360 y 320 px. Los seis destinos y la cabecera de la landing pasaron sin desbordamiento horizontal. |
| Cámara e historial | Selección directa, interrupción rápida, giro, anterior y siguiente, Escape, mapa, historial atrás y adelante. |
| Entrada y salida | Desde Soluciones volvió al mismo píxel y al foco del enlace (**2729 px** en Headless Shell y **2731 px** en Chrome 158 con GPU). Desde el menú móvil volvió al botón Menú con el diálogo cerrado. |
| Accesibilidad | Pulsación táctil emulada, flechas, foco, tres perfiles, prioridad de movimiento reducido, vista lineal y seis destinos disponibles sin JavaScript. Se simularon los eventos de pérdida y restauración del contexto Canvas. |
| Regresión de fases anteriores | El mapa del Proceso abrió y respondió a las flechas. Banner Studio cargó tres banners y siete pistas del timeline. Se verificaron el cabezal, la persistencia IndexedDB y el nombre y colores configurados en ambas rutas. El logo guardado sustituyó al provisional y al quitarlo se recuperó el recurso FFT. |
| Consola y recursos | **0 errores** en los recorridos de Chromium. Máximo de un callback de la aplicación, cero en reposo o al simular el ocultamiento. La salida real registró Canvas de 1 × 1 y cero callbacks. |

[Resultados de navegador por software](../archive/2026-12-08/qa-fases/qa-fase-4/qa-navegador.json) · [Resultados con GTX 1050 Ti](../archive/2026-12-08/qa-fases/qa-fase-4/qa-navegador-gpu.json)

### Rendimiento de la landing

Se midió la base de Fase 3.1 antes de conectar la experiencia, y luego la landing final, en Chromium Headless Shell 159.0.8154.6 con `--disable-gpu`. DevTools registró Microsoft Basic Render Driver, con composición y rasterización por software. El protocolo mantuvo constante la URL `/?cinematic=demo`, el DPR 1, la imagen inicial y la duración del muestreo. Los ensayos se ejecutaron en serie, con tres repeticiones por combinación. Las medianas incluyen FPS y percentil 95 del intervalo entre cuadros.

| Vista | Referencia estática | Cambio de portada | Desplazamiento completo |
| --- | --- | --- | --- |
| 1440 × 900 | 60,7 → 60,9 FPS · 16,7 → 16,7 ms | **39,3 → 41,7 FPS** · 33,4 → 33,4 ms | 57,0 → 57,2 FPS · 16,8 → 16,8 ms |
| 390 × 844 | 60,5 → 60,7 FPS · 16,7 → 16,7 ms | 60,3 → 60,6 FPS · 16,7 → 16,7 ms | 60,1 → 60,1 FPS · 16,7 → 16,8 ms |

Las repeticiones previas del cambio de portada a 1440 px dieron 38,5, 39,3 y 39,4 FPS. Las finales dieron 41,6, 41,7 y 42,1 FPS. Ninguna reprodujo los 22,2 FPS históricos. El p95 fue 33,4 ms en las seis repeticiones. La serie histórica usó Chromium 158. El único evento de tarea larga de las series completas fue de 64 ms en un desplazamiento móvil de la base.

Una repetición adicional en **Chrome 158.0.8127.108**, la versión del registro histórico, confirmó el mismo Microsoft Basic Render Driver con rasterización y composición por software. Dio **47,9, 45,6 y 45,2 FPS**, con p95 de 33,4 ms de mediana y cero tareas largas. La mediana de 45,6 FPS quedó cerca de los 44,6 FPS de Fase 3.0. [Tres repeticiones en Chrome 158 por software](../archive/2026-12-08/qa-fases/qa-fase-4/portada-chrome158-software.json)

Se hicieron tres repeticiones adicionales por tratamiento a 1440 px, intercalando el control y las dos intervenciones CSS temporales. El control dio **41,6 FPS** y 297,55 ms de raster acumulado. Ocultar la atmósfera manteniendo su lógica activa dio **44,3 FPS** y 292,55 ms. Desactivar la animación de zoom de la imagen dio **47,2 FPS** y 803,65 ms. El p95 mediano fue 33,4 ms en los tres tratamientos y hubo cero tareas largas. La prueba vincula ambos tratamientos visuales a la cadencia observada en esta sesión. El zoom alteró también el trabajo de raster, de modo que la diferencia de FPS por sí sola no aísla una causa para el resultado histórico. Se conservaron los tratamientos de portada en el producto.

[Base software](../archive/2026-12-08/qa-fases/qa-fase-4/landing-antes-software.json) · [Diagnóstico](../archive/2026-12-08/qa-fases/qa-fase-4/landing-diagnostico-software.json) · [Landing final software](../archive/2026-12-08/qa-fases/qa-fase-4/landing-despues-software.json)

La landing final se midió también con Chrome 158 y GTX 1050 Ti. Las medianas de cambio de portada fueron **60,4 FPS** a 1440 px y **60,2 FPS** a 390 px. En desplazamiento completo se obtuvieron **60,1 y 60,2 FPS**, respectivamente. El p95 mediano fue de 16,8 ms en los cuatro casos, con cero tareas largas. [Landing final con GPU](../archive/2026-12-08/qa-fases/qa-fase-4/landing-final-gpu.json)

### Rendimiento del universo

La sesión final por software de **60,011 s** a 1440 × 900 con Cinematic Ultra registró 137 selecciones, incluidas transiciones interrumpidas. Se midieron **59,5 FPS** tanto en todo el recorrido como con la cámara en movimiento. Los intervalos durante el movimiento fueron 16,7 ms de mediana, 16,8 ms p95 y 33,4 ms de máximo. Se observaron cero tareas largas. El pico fue de un Canvas y un callback pendiente. Tras detenerse, quedaron cero callbacks pendientes.

Después de solicitar recolección de basura, los listeners DOM se mantuvieron en 14, los nodos pasaron de 602 a 596 y el heap de 1.352.924 a 1.535.096 bytes. Esta sesión comprueba el ciclo de vida en una muestra de un minuto. [Tiempos, contadores y memoria](../archive/2026-12-08/qa-fases/qa-fase-4/qa-navegador.json)

La repetición con Chrome 158.0.8127.108 y GTX 1050 Ti confirmó composición y rasterización aceleradas. En 60,015 s y 137 selecciones registró **60,0 FPS** tanto en todo el recorrido como durante los vuelos, 16,8 ms p95 y 34,4 ms de máximo. Hubo cero tareas largas, un Canvas, un callback pendiente como máximo y cero en reposo. Los contadores agregados del proceso registraron 12 documentos y 464 listeners antes y después. Los nodos pasaron de 10.543 a 10.537 y el heap, de 4.539.528 a 4.722.820 bytes tras solicitar recolección. [Tiempos, contadores y memoria con GPU](../archive/2026-12-08/qa-fases/qa-fase-4/qa-navegador-gpu.json)

Las pruebas se pueden repetir con Node 24 y Chromium exponiendo DevTools en el puerto 9243, un perfil aislado y el servidor del proyecto activo en el puerto 5500.

```powershell
npm.cmd test
node tests/scroll-benchmark.mjs 9243 archive/2026-12-08/qa-fases/qa-fase-4/landing-despues-software.json
node tests/scroll-benchmark.mjs 9243 archive/2026-12-08/qa-fases/qa-fase-4/landing-diagnostico-software.json diagnostico
node tests/spatial-browser.mjs 9243 archive/2026-12-08/qa-fases/qa-fase-4
node tests/scroll-benchmark.mjs 9245 archive/2026-12-08/qa-fases/qa-fase-4/landing-final-gpu.json
node tests/spatial-browser.mjs 9245 archive/2026-12-08/qa-fases/qa-fase-4 1 qa-navegador-gpu.json
node tests/scroll-benchmark.mjs 9246 archive/2026-12-08/qa-fases/qa-fase-4/portada-chrome158-software.json portada
```

Queda pendiente comprobar Safari, Firefox, el tacto en dispositivos físicos y sesiones de memoria considerablemente más largas. El comportamiento ante pérdida del contexto se validó con eventos simulados.

## QA y entrega de Fase 5

FFT Technology Labs está disponible en el servidor local. Desde la landing se accede a cada demostración en Soluciones y desde el universo se accede al laboratorio del destino. La salida conserva la entrada de origen mediante el historial y tiene un enlace local de respaldo. [Laboratorios](http://localhost:5500/labs.html) · [Landing](http://localhost:5500/#soluciones) · [Universo](http://localhost:5500/experience.html)

| Laboratorio | Interacción | Escritorio | Móvil |
| --- | --- | --- | --- |
| [Software](http://localhost:5500/labs.html#software) | Bandeja ficticia, búsqueda, filtros, orden, creación, edición, borrado confirmado y restauración. | [1440 px](../archive/2026-12-08/qa-fases/qa-fase-5/software-1440.webp) | [390 px](../archive/2026-12-08/qa-fases/qa-fase-5/software-390.webp) |
| [Infraestructura](http://localhost:5500/labs.html#infraestructura) | Ajuste de demanda, capacidad, nodos y reparto. Fallo, redistribución y recuperación. | [1440 px](../archive/2026-12-08/qa-fases/qa-fase-5/infraestructura-1440.webp) | [390 px](../archive/2026-12-08/qa-fases/qa-fase-5/infraestructura-390.webp) |
| [Automatización](http://localhost:5500/labs.html#automatizacion) | Ejecución completa y por pasos, pausa, aprobación, fallos recuperables y omisión condicional. | [1440 px](../archive/2026-12-08/qa-fases/qa-fase-5/automatizacion-1440.webp) | [390 px](../archive/2026-12-08/qa-fases/qa-fase-5/automatizacion-390.webp) |
| [Diseño digital](http://localhost:5500/labs.html#diseno) | Comparación, tres tamaños, tres paletas, tipografía, composición, estados de selección y movimiento. | [1440 px](../archive/2026-12-08/qa-fases/qa-fase-5/diseno-1440.webp) | [390 px](../archive/2026-12-08/qa-fases/qa-fase-5/diseno-390.webp) |

### Arquitectura y modelo

La ruta dedicada usa un catálogo, un único montaje y un módulo seleccionado mediante importación dinámica. Cada montaje mantiene sus datos de demostración en memoria y cada cambio de módulo cancela sus listeners. El laboratorio de automatización también cancela su temporizador. La lectura estática incluye el alcance y las rutas comerciales con JavaScript desactivado. Las simulaciones se dibujan con HTML, CSS y SVG nativos, sin añadir dependencias de ejecución ni imágenes externas.

Las solicitudes empresariales de Software se cuentan por estado. El porcentaje resuelto es el total de resueltas dividido por todos los registros, redondeado al entero más cercano. Los filtros afectan a la tabla y mantienen los recuentos de la bandeja completa.

Infraestructura representa un solo intervalo, con `R` solicitudes, `A` nodos activos y capacidad `C` por nodo. La capacidad total es `A × C`. Se procesan `P = min(R, A × C)` solicitudes y quedan `R − P` en cola. Quedan libres `A × C − P` plazas. En reparto uniforme, cada nodo activo recibe `floor(P / A)` solicitudes y los primeros `P mod A` reciben una adicional. En reparto por prioridad, se llena un nodo antes de avanzar al siguiente. Con todos los nodos inactivos, la demanda completa queda en cola. El botón de fallo desactiva el nodo activo con más carga, y en caso de empate el de menor índice. Cada evaluación redistribuye desde las entradas actuales. Las cifras describen un escenario hipotético y el diagrama representa sus relaciones conceptuales.

Automatización distingue una espera humana, dos fallos recuperables y la omisión de la notificación. El registro y el aviso se crean en memoria. La ejecución automática usa un temporizador de presentación de 300 a 460 ms por paso según el perfil. El modo por pasos se ejecuta al actuar y las reglas de negocio son iguales en los tres perfiles. Las pausas cancelan el temporizador y mantienen la etapa actual. En Diseño, la comparación usa dos capas del prototipo con un corte controlado por teclado o toque. La capa de referencia carece de controles enfocados y las paletas de prueba se aplican únicamente al área de la muestra.

| Archivos | Responsabilidad |
| --- | --- |
| `labs.html`, `css/labs.css`, `js/labs.js`, `js/lab-catalog.js` | Ruta, composición adaptable, catálogo, historial, ciclo de vida y perfiles. |
| `js/labs/software.js`, `js/labs/software-data.js` | Interfaz empresarial y lógica pura de registros. |
| `js/labs/infrastructure.js`, `js/labs/infrastructure-data.js` | Topología SVG, controles y distribución numérica. |
| `js/labs/automation.js`, `js/labs/workflow-data.js` | Diagrama, eventos y estados del flujo. |
| `js/labs/design.js` | Muestra de diseño, comparación y controles de interfaz. |
| `index.html`, `experience.html`, `css/landing.css`, `css/spatial.css`, `js/landing.js`, `js/brand.js`, `server.mjs` | Accesos, CTA local, respaldo de identidad y ruta estática. |
| `tests/labs.test.mjs`, `tests/labs-browser.mjs`, `archive/2026-12-08/qa-fases/qa-fase-5/` | Pruebas, capturas, trazas e informes. |

La paleta Orbital — Arctic Titanium se usa como respaldo en los laboratorios. Los valores guardados en Identidad tienen prioridad. El logotipo usa el recurso anterior con su geometría intacta. El CTA de consulta utiliza códigos de laboratorio permitidos, preselecciona el servicio y permite incorporar voluntariamente un resumen general, sin transportar datos de los registros, entradas de la simulación ni preferencias del prototipo.

### Comparación de rendimiento de las experiencias existentes

Se usó Chrome 158.0.8127.108 con NVIDIA GeForce GTX 1050 Ti. Los ensayos se hicieron en serie, con el mismo navegador, DPR 1 y tres repeticiones por modo de landing. La primera serie se hizo antes de añadir los accesos. Cada par registra la mediana de FPS y el p95 en milisegundos.

| Vista | Estática | Cambio de banner | Scroll completo |
| --- | --- | --- | --- |
| 1440 × 900 | 60,8 → 60,6 FPS · 16,9 → 16,8 ms | 60,2 → 60,3 FPS · 16,8 → 16,8 ms | 58,9 → 60,3 FPS · 16,9 → 16,8 ms |
| 390 × 844 | 60,2 → 60,3 FPS · 16,8 → 16,8 ms | 60,3 → 60,3 FPS · 16,8 → 16,8 ms | 60,1 → 60,2 FPS · 16,8 → 16,8 ms |

Ninguna serie reportó tareas largas. La base tuvo una primera repetición más lenta en varios modos, visible en la traza cruda. [Landing base](../archive/2026-12-08/qa-fases/qa-fase-5/landing-antes.json) · [Landing con accesos](../archive/2026-12-08/qa-fases/qa-fase-5/landing-despues.json)

En el universo, las sesiones de aproximadamente 60 s tuvieron 137 selecciones cada una. La cámara mantuvo **60,0 FPS**, p95 de 16,8 ms, cero tareas largas, un máximo de un cuadro pendiente y cero en reposo antes y después. El recorrido de navegador espacial también ejecutó mapa original, nueve resoluciones, seis destinos, carga de banners, siete pistas del timeline, IndexedDB e identidad. [Universo base](../archive/2026-12-08/qa-fases/qa-fase-5/espacial-antes.json) · [Universo con accesos](../archive/2026-12-08/qa-fases/qa-fase-5/espacial-despues.json)

### Validación y ajustes

| Verificación | Resultado |
| --- | --- |
| Suite unitaria | **31/31**, con las 25 pruebas heredadas y seis pruebas de catálogo, operaciones, cálculos y ramas. |
| Navegador | Se ejecutaron las operaciones de los cuatro módulos, incluidas validación, estados vacíos, reinicios, fallo de todos los nodos, aprobación, reintento y omisión. |
| Nueve anchos | 1920, 1440, 1280, 1024, 768, 430, 390, 360 y 320 px. Cero desbordamientos horizontales en los cuatro laboratorios. |
| Historial y consulta | El retorno a Soluciones restauró el mismo punto a **2115 px**. El retorno desde otro laboratorio restauró VPS en el universo. Se verificaron enlaces directos, atrás y adelante, preselección, resumen voluntario, preparación local y FAQ. |
| Accesibilidad y perfiles | Se comprobaron teclado, toque emulado, contenido sin JavaScript y prioridad de movimiento reducido. Las muestras de contraste de texto midieron de **9,02:1 a 14,88:1** en la identidad provisional y las paletas de Diseño. |
| Identidad, aislamiento y consola | El nombre y el acento configurados se aplicaron en los laboratorios. La landing y el universo no solicitaron recursos de los laboratorios en navegación habitual. Se verificaron el montaje aislado y cero errores de consola. |

Durante QA se corrigió un selector de Diseño que confundía atributos de los controles con los del prototipo. La prueba final comprueba tanto los valores como el cambio de color calculado. En móvil se adelantó la demostración en el orden de lectura para que los controles queden antes de la consulta comercial.

### Sesión prolongada de laboratorios

La sesión final en Chrome con GTX 1050 Ti duró **60,002 s**. La prueba realizó **82 cambios de laboratorio y 145 interacciones**. Registró **60,0 FPS** de cadencia de navegador, **16,8 ms p95**, **17,4 ms máximo** y cero tareas largas. El único temporizador observado perteneció al flujo de Automatización. La aplicación no tuvo cuadros `requestAnimationFrame` propios. En reposo, al simular ocultamiento y al salir de la ruta quedaron cero temporizadores y cero cuadros propios pendientes.

Los contadores agregados del navegador registraron siete documentos, 2.874 nodos y 106 listeners antes y después. Con recolección solicitada, el heap pasó de 2.664.792 a 2.849.672 bytes. La muestra mide el ciclo de vida durante un minuto. [Informe de operaciones, contraste, retornos y rendimiento](../archive/2026-12-08/qa-fases/qa-fase-5/laboratorios.json)

Las pruebas se reproducen con Node 24, el servidor en el puerto 5500 y Chrome con DevTools en el puerto 9255. Se ejecutan en serie sobre un perfil aislado.

```powershell
npm.cmd test
node tests/scroll-benchmark.mjs 9255 archive/2026-12-08/qa-fases/qa-fase-5/landing-despues.json
node tests/spatial-browser.mjs 9255 archive/2026-12-08/qa-fases/qa-fase-5 1 espacial-despues.json
node tests/labs-browser.mjs 9255 archive/2026-12-08/qa-fases/qa-fase-5
```

Queda pendiente comprobar Safari, Firefox, dispositivos físicos y sesiones de memoria considerablemente más largas.

## QA y entrega de Fase 5.1

El servidor de loopback entrega el contenido de Tech Landing Studio. El cuerpo HTTP de `/js/brand.js` coincidía con el archivo local y la respuesta incluía `Cache-Control: no-store`. El proyecto no registra un service worker. En un contexto nuevo, la versión inicial mostraba el nombre antiguo, `[ T ]` y el acento `#d2f99c`. El HTML, el CSS y los valores por defecto de `brand.js` todavía definían esa identidad. Los laboratorios eran la única ruta con respaldo ártico específico. La imagen por defecto solo se insertaba en los contenedores que la declaraban. [Diagnóstico inicial](../archive/2026-12-08/qa-fases/qa-fase-51/diagnostico-antes.json)

### Identidad y cabecera

El preset común usa Final Frontier Tech, el mismo WebP del logotipo y los diez colores Arctic Titanium. La placa del logotipo mantiene una relación 2:1 y una superficie clara. Las vistas HTML muestran la marca por defecto desde la carga inicial y los títulos se ajustan al nombre guardado.

La migración compara los cuatro campos visuales completos del preset previo en registros sin versión explícita. Aplica la versión 2 una sola vez y conserva correo y campos adicionales. Los perfiles parciales y los personalizados mantienen los valores presentes. Cargar Arctic Titanium en Identidad permite reemplazar voluntariamente el perfil visual después de guardar y conservar el canal de contacto.

Antes, la cuadrícula centraba los enlaces y colocaba el capítulo junto al nombre en una fila sin límite efectivo de anchura. A 1280 px, la intersección entre el indicador y «Soluciones» llegó a **762,5 px²**. A 1024 px también intersecaba el nombre. Ahora el capítulo tiene una línea propia dentro de la zona de marca. El observador de tamaño mantiene el espacio de anclas y sticky alineado con la cabecera. El regreso de los laboratorios comparte la restauración de posición y foco que usa el universo. En el visor, las flechas pasaron de la zona del título a la banda de controles. [Rectángulos anteriores](../archive/2026-12-08/qa-fases/qa-fase-51/colisiones-antes.json) · [Antes a 1280 px](../archive/2026-12-08/qa-fases/qa-fase-51/antes-colision.webp) · [Después a 1280 px](../archive/2026-12-08/qa-fases/qa-fase-51/despues-colision.webp)

### Capturas y revisión

| Vista | Evidencia |
| --- | --- |
| Portada anterior y tres variantes | [Antes](../archive/2026-12-08/qa-fases/qa-fase-51/antes-portada.webp) · [Software](../archive/2026-12-08/qa-fases/qa-fase-51/portada-software.webp) · [Infraestructura](../archive/2026-12-08/qa-fases/qa-fase-51/portada-infraestructura.webp) · [Automatización](../archive/2026-12-08/qa-fases/qa-fase-51/portada-automatizacion.webp) |
| Capítulos y cabecera | [Capacidades](../archive/2026-12-08/qa-fases/qa-fase-51/cabecera-01.webp) · [Desafío](../archive/2026-12-08/qa-fases/qa-fase-51/cabecera-02.webp) · [Soluciones](../archive/2026-12-08/qa-fases/qa-fase-51/cabecera-03.webp) · [VPS](../archive/2026-12-08/qa-fases/qa-fase-51/cabecera-04.webp) · [Beneficios](../archive/2026-12-08/qa-fases/qa-fase-51/cabecera-05.webp) · [Proceso](../archive/2026-12-08/qa-fases/qa-fase-51/cabecera-06.webp) · [Transparencia](../archive/2026-12-08/qa-fases/qa-fase-51/cabecera-07.webp) · [FAQ](../archive/2026-12-08/qa-fases/qa-fase-51/cabecera-08.webp) · [Contacto](../archive/2026-12-08/qa-fases/qa-fase-51/cabecera-09.webp) |
| Detalles y cierre | [Integración y diseño](../archive/2026-12-08/qa-fases/qa-fase-51/servicios-automatizacion-diseno.webp) · [VPS interactivo](../archive/2026-12-08/qa-fases/qa-fase-51/vps-1366-interactivo.webp) · [Footer](../archive/2026-12-08/qa-fases/qa-fase-51/footer.webp) |
| Móvil | [Antes](../archive/2026-12-08/qa-fases/qa-fase-51/antes-390.webp) · [Portada](../archive/2026-12-08/qa-fases/qa-fase-51/portada-390.webp) · [Menú](../archive/2026-12-08/qa-fases/qa-fase-51/menu-390.webp) · [VPS](../archive/2026-12-08/qa-fases/qa-fase-51/vps-390-interactivo.webp) · [Contacto](../archive/2026-12-08/qa-fases/qa-fase-51/contacto-390.webp) |
| Universo y laboratorios | [Universo](../archive/2026-12-08/qa-fases/qa-fase-51/universo.webp) · [Software](../archive/2026-12-08/qa-fases/qa-fase-51/software.webp) · [Infraestructura](../archive/2026-12-08/qa-fases/qa-fase-51/vps.webp) · [Automatización](../archive/2026-12-08/qa-fases/qa-fase-51/flujo.webp) · [Diseño](../archive/2026-12-08/qa-fases/qa-fase-51/diseno.webp) |
| Administración | [Studio](../archive/2026-12-08/qa-fases/qa-fase-51/studio.webp) · [Biblioteca](../archive/2026-12-08/qa-fases/qa-fase-51/biblioteca.webp) · [Timeline](../archive/2026-12-08/qa-fases/qa-fase-51/timeline.webp) · [Visor](../archive/2026-12-08/qa-fases/qa-fase-51/visor.webp) · [Identidad](../archive/2026-12-08/qa-fases/qa-fase-51/identidad.webp) |

Los títulos tienen un espaciado más abierto y conservan los acentos editoriales. Soluciones muestra una arquitectura en capas, racks con materiales y cables, una red con terminales y una muestra de diseño en dos dispositivos. La figura VPS conserva sus tres planos y usa biseles, ventilación y rutas vectoriales. Beneficios pasa por una retícula de titanio claro y el formulario usa una superficie petróleo con foco visible.

Se comprobó la selección VPS por teclado y toque emulado. Durante el tramo sticky de 1280 × 720, 1366 × 768 y 1920 × 900 la figura completa quedó bajo la cabecera y dentro del área visible. Se comprobó el trazado de energía en 160 intervalos, sin cruces con los rectángulos de las tres etiquetas. [Geometría del capítulo VPS](../archive/2026-12-08/qa-fases/qa-fase-51/vps-geometria.json)

### Recursos cinematográficos

Se usó ImageGen integrado para las tres ilustraciones conceptuales. Cada escena se codificó en WebP de 1600 × 900, 1048 × 752 y 640 × 752. Las rutas son `assets/images/orbital-software*.webp`, `assets/images/orbital-infraestructura*.webp` y `assets/images/orbital-automatizacion*.webp`. La biblioteca ofrece las variantes nuevas junto a las anteriores. La resolución de la imagen nueva se limita a la copia renderizada de una semilla anterior intacta. Las imágenes, el encuadre y las opciones personalizadas conservan sus valores.

<details>
<summary>Indicaciones de generación</summary>

- **Software.** Bodegón tridimensional de una arquitectura explotada, con placas de titanio cepillado, interfaces de vidrio ahumado, núcleo modular y rieles. Iluminación lateral. Composición a la derecha con espacio oscuro para los titulares y encuadre compatible con recorte vertical.
- **Infraestructura.** Vista a tres cuartos de una bancada compacta de servidores con chasis, rejillas, cables, refrigeración y tuberías. Luz de ventana y superficies metálicas en grafito y petróleo.
- **Automatización.** Ensamble industrial de terminales hexagonales y una unión de conmutación, con rutas de fibra luminosa entre distintos niveles. Perspectiva diagonal y vidrio petróleo.

Las tres indicaciones pidieron formato panorámico 16:9, las referencias Arctic Titanium y ausencia de marcas, texto, personas y marcas de agua.

</details>

### Archivos

| Área | Archivos |
| --- | --- |
| Identidad | `js/brand-settings.js`, `js/brand.js`, `js/brand-panel.js`, `brand.html`, `css/brand-panel.css`, `css/brand.css`, `css/variables.css` y las plantillas con marca. |
| Portada y servicios | `index.html`, `css/landing.css`, `css/scroll.css`, `css/hero.css`, `js/landing.js`, `js/spatial-navigation.js`, `js/banners.data.js`, `js/banners.repository.js` y las nueve imágenes WebP. |
| Universo, laboratorios y Studio | `css/spatial.css`, `js/spatial-destinations.js`, `js/spatial-experience.js`, `css/labs.css`, `js/labs.js`, `css/admin.css`, `css/styles.css`, `css/scene-studio.css`, `js/image-media.js` y `preview.html`. |
| QA y continuidad | `tests/visual.test.mjs`, `tests/visual-browser.mjs`, `tests/vps-layout-browser.mjs`, `tests/spatial-browser.mjs`, `tests/labs-browser.mjs`, `archive/2026-12-08/qa-fases/qa-fase-51/` y los documentos de continuidad y QA. |

### Rendimiento de la landing

Se repitió el protocolo de Fase 5 en Chrome 158 con GTX 1050 Ti, DPR 1, tres repeticiones por modo y ensayos en serie. Las medianas del cambio de banner fueron **60,3 → 60,2 FPS** a 1440 y 390 px. En el desplazamiento completo se obtuvieron **60,3 → 60,2 FPS** a 1440 px y **60,2 → 60,3 FPS** a 390 px. El intervalo p95 de actividad quedó entre **16,8 y 16,9 ms** y se registraron cero tareas largas. [Base de Fase 5](../archive/2026-12-08/qa-fases/qa-fase-5/landing-despues.json) · [Serie de Fase 5.1](../archive/2026-12-08/qa-fases/qa-fase-51/landing-rendimiento.json)

### Resultados de regresión

| Verificación | Resultado |
| --- | --- |
| Suite unitaria | **35/35**. Incluye 31 heredadas y cuatro de migración, preservación de personalizaciones, recurso gráfico común y resolución segura de arte de portada. |
| Chromium y Opera GX | Chromium 158 comprobó **12 resoluciones** y Opera GX 140 comprobó **4**. Ambos ejecutaron las siete escalas de zoom, del 80 % al 200 %, con viewport CSS y DPR equivalentes. Las intersecciones y el desbordamiento horizontal fueron cero en las comprobaciones. [Chromium](../archive/2026-12-08/qa-fases/qa-fase-51/visual-chromium.json) · [Opera GX](../archive/2026-12-08/qa-fases/qa-fase-51/visual-opera-gx.json) · [Captura de Opera GX](../archive/2026-12-08/qa-fases/qa-fase-51/opera-gx-cabecera-04.webp) |
| Identidad | Perfil nuevo, registro heredado, perfil personalizado con nombre largo, logo y colores, nueva pestaña, recarga normal y completa. Aplicar el preset requiere guardar y conserva el correo. |
| Studio | Se verificaron tres banners, tres variantes Orbital seleccionables, siete pistas, cabezal funcional y persistencia IndexedDB. El relleno institucional se comprobó con un lienzo de 32 × 16 que conservó el original y devolvió un lienzo de 32 × 32 con fondo obsidiana. |
| Universo | 137 selecciones en 60 s y **60,0 FPS** durante los movimientos, p95 de **16,9 ms**, un cuadro pendiente como máximo y cero en reposo. Se verificaron los seis destinos, los tres perfiles y el retorno a 2938 px con foco. [Regresión espacial](../archive/2026-12-08/qa-fases/qa-fase-51/espacial-regresion.json) |
| Laboratorios | 82 cambios y 145 interacciones en 60 s, **60,0 FPS**, p95 de **16,8 ms**, un temporizador como máximo y cero cuadros propios. Tras corregir el retorno, Soluciones recuperó exactamente 2233 px. También se verificaron nueve resoluciones y el retorno a VPS. [Regresión de laboratorios](../archive/2026-12-08/qa-fases/qa-fase-51/laboratorios.json) |

Los recorridos registrados terminaron con cero errores de consola y cero tareas largas en las sesiones medidas. Para repetirlos, usar Node 24 y Chromium u Opera GX con DevTools en loopback sobre el puerto indicado en cada script.

```powershell
npm.cmd test
node tests/visual-browser.mjs 9261 archive/2026-12-08/qa-fases/qa-fase-51 chromium
node tests/visual-browser.mjs 9262 archive/2026-12-08/qa-fases/qa-fase-51 opera-gx
node tests/vps-layout-browser.mjs 9261 archive/2026-12-08/qa-fases/qa-fase-51
```

Se intentó abrir la landing en el perfil habitual de Opera GX. La sesión de trabajo no pudo observar esa ventana ni confirmar la apertura. La prueba automatizada de Opera GX se hizo en un perfil de QA con almacenamiento persistente entre recargas. Quedan pendientes la comprobación visual en el perfil habitual, Safari, Firefox, dispositivos físicos y la aprobación visual del usuario.

## QA y entrega de Fase 5.2

La portada comercial y el portafolio se presentan en el servidor local. [Landing](http://localhost:5500/) · [Vista directa de los seis banners](http://localhost:5500/?cinematic=comercial) · [Portafolio](http://localhost:5500/#portafolio) · [Banner Studio](http://localhost:5500/admin.html)

### Catálogo comercial

| Orden | Servicio | Escritorio | Móvil |
| --- | --- | --- | --- |
| 1 | Sistemas web a medida | [1440 px](../archive/2026-12-08/qa-fases/qa-fase-52/banner-1-1440.webp) | [390 px](../archive/2026-12-08/qa-fases/qa-fase-52/banner-1-390.webp) |
| 2 | Alojamiento de sistemas web con dominio y hosting | [1440 px](../archive/2026-12-08/qa-fases/qa-fase-52/banner-2-1440.webp) | [390 px](../archive/2026-12-08/qa-fases/qa-fase-52/banner-2-390.webp) |
| 3 | Sistema web de incidencias para colegios | [1440 px](../archive/2026-12-08/qa-fases/qa-fase-52/banner-3-1440.webp) | [390 px](../archive/2026-12-08/qa-fases/qa-fase-52/banner-3-390.webp) |
| 4 | Sistema web de incidencias para barrios. Próximamente: videovigilancia | [1440 px](../archive/2026-12-08/qa-fases/qa-fase-52/banner-4-1440.webp) | [390 px](../archive/2026-12-08/qa-fases/qa-fase-52/banner-4-390.webp) |
| 5 | Venta automatizada por redes sociales | [1440 px](../archive/2026-12-08/qa-fases/qa-fase-52/banner-5-1440.webp) | [390 px](../archive/2026-12-08/qa-fases/qa-fase-52/banner-5-390.webp) |
| 6 | Capacitación a empresas para mejorar el rendimiento apoyado por inteligencia artificial | [1440 px](../archive/2026-12-08/qa-fases/qa-fase-52/banner-6-1440.webp) | [390 px](../archive/2026-12-08/qa-fases/qa-fase-52/banner-6-390.webp) |

El CTA principal de cada escena selecciona su servicio en Contacto. Cuatro escenas incluyen una segunda acción hacia la ficha o la arquitectura. En móvil, los seis indicadores ocupan una fila propia. La ficha comercial de alojamiento describe dominio, hosting y acompañamiento según alcance. La portada de barrios anuncia la videovigilancia como futura. [Soluciones](../archive/2026-12-08/qa-fases/qa-fase-52/soluciones-1440.webp) · [Incidencias vecinales, ventas y capacitación](../archive/2026-12-08/qa-fases/qa-fase-52/soluciones-barrios-1440.webp) · [Contacto](../archive/2026-12-08/qa-fases/qa-fase-52/contacto-1440.webp) · [Menú móvil](../archive/2026-12-08/qa-fases/qa-fase-52/menu-390.webp)

El inicio de fábrica usa el conjunto comercial. La primera apertura de un perfil con las tres escenas anteriores exactas, en orden, adopta el catálogo y registra la inicialización en una transacción IndexedDB. Los registros personalizados, el orden y los estados válidos se conservan. Desde Studio, el botón **Añadir banners faltantes** agrega solo los identificadores comerciales ausentes. La versión de IndexedDB sigue en 2. Las imágenes, las opciones del carrusel y la identidad con su correo conservan las claves anteriores. `/?cinematic=comercial` carga el conjunto de referencia y `/?cinematic=demo` carga las tres configuraciones históricas. [Studio y catálogo](../archive/2026-12-08/qa-fases/qa-fase-52/studio-1440.webp) · [Timeline](../archive/2026-12-08/qa-fases/qa-fase-52/studio-timeline-1440.webp)

### Portafolio

| Ficha | Estado | Destino |
| --- | --- | --- |
| Banner Studio | Herramienta interna | Carrusel activo en la landing. La captura muestra la edición y el timeline. |
| Universo FFT | Prototipo funcional | Mapa tridimensional y recorridos por estaciones. |
| Bandeja de solicitudes | Demo interactiva | Software Engineering Lab con registros ficticios. |
| Flujo de aprobación | Demo interactiva | Automation & Integration Lab con escenarios y registro de eventos. |

Las cuatro vistas previas son capturas de las herramientas y se sirven desde `assets/images/portfolio/`. El acceso queda en la cabecera, el menú móvil, el índice, el pie y el centro del universo. Los accesos interactivos recuperan el foco y el desplazamiento de la ficha al volver. [Portafolio en escritorio](../archive/2026-12-08/qa-fases/qa-fase-52/portafolio-1440.webp) · [Demos](../archive/2026-12-08/qa-fases/qa-fase-52/portafolio-demos-1440.webp) · [Portafolio móvil](../archive/2026-12-08/qa-fases/qa-fase-52/portafolio-390.webp)

### Recursos y decisiones visuales

Se reutilizó el logotipo aprobado, la paleta Arctic Titanium y las escenas Orbital de software e infraestructura. Se generaron cuatro fondos conceptuales con ImageGen integrado. Los archivos están en `assets/images/orbital-colegios*.webp`, `assets/images/orbital-barrios*.webp`, `assets/images/orbital-ventas*.webp` y `assets/images/orbital-capacitacion*.webp`. Las variantes WebP miden 1600 × 900, 1048 × 752 y 640 × 752. Banner Studio ofrece los fondos nuevos y los anteriores en su biblioteca.

<details>
<summary>Indicaciones de generación</summary>

- **Colegios.** Ilustración de gestión escolar en tres dimensiones, con fachada de colegio, tarjetas de administración apiladas, estados y ruta de seguimiento. Cerámica esmerilada, metal grabado y luz fría.
- **Barrios.** Maqueta isométrica de tres viviendas, calles y un indicador de ubicación. Techos de titanio cepillado y una ruta en turquesa sobre la base. La composición muestra la gestión vecinal mediante ubicación y reportes.
- **Ventas.** Teléfono inclinado con burbujas de conversación, miniatura de catálogo, módulo de automatización y confirmación de pedido. Objetos y conexiones grabadas sobre una superficie de grafito.
- **Capacitación.** Fotografía editorial conceptual de dos profesionales en un taller que observan un flujo en un portátil. Luz natural, ambiente de reunión y encuadre sobre la conversación.

Las indicaciones compartieron un encuadre 16:9, sujeto a la derecha compatible con recorte vertical, espacio oscuro para el titular, paleta Arctic Titanium y ausencia de texto, logotipos y marcas de agua.

</details>

### Archivos

| Área | Archivos |
| --- | --- |
| Landing y contacto | `index.html`, `css/landing.css`, `css/scroll.css`, `css/hero.css`, `js/landing.js`, `js/scroll-chapters.js`, `js/commercial-services.js`. |
| Portada y Studio | `js/banners.data.js`, `js/banners.repository.js`, `js/main.js`, `js/carousel.js`, `admin.html`, `js/admin.js`, `css/admin.css`. |
| Destinos | `experience.html`, `labs.html`, `js/spatial-navigation.js`, `js/lab-catalog.js`, `js/labs.js`. |
| Recursos | Doce variantes nuevas `assets/images/orbital-*.webp` y cuatro vistas en `assets/images/portfolio/`. |
| Validación | `tests/commercial.test.mjs`, `tests/commercial-browser.mjs`, ajustes de las suites heredadas y `archive/2026-12-08/qa-fases/qa-fase-52/`. |

### Verificación

| Prueba | Resultado |
| --- | --- |
| Suite unitaria y sintaxis | **39/39** aprobadas, incluidas 35 heredadas y cuatro de catálogo, anuncio vecinal, adopción y portafolio. Sintaxis verificada en 57 archivos JavaScript. |
| Portada y portafolio | Chrome 158 y Opera GX con Chromium 157 verificaron los seis banners y las tarjetas a 1920, 1440, 1280, 1024, 768, 430, 390, 360 y 320 px. A 320 px se usaron dos alturas, 740 y 568 px. Se midieron intersecciones entre títulos, CTA, controles, cabecera y tarjetas, además del ancho de página. Se probaron teclado, deslizamiento táctil, avance automático y pausa. Cero errores de consola y recursos fallidos. [Chrome](../archive/2026-12-08/qa-fases/qa-fase-52/comercial-chromium.json) · [Opera GX](../archive/2026-12-08/qa-fases/qa-fase-52/comercial-opera-gx.json) |
| CTA y contacto | Selección desde los seis banners, enlaces secundarios, conservación del borrador, resumen opcional de laboratorio y nombre comercial completo en la consulta preparada. Se verificaron salida y retorno de los tres accesos del portafolio a otras vistas. |
| Studio y persistencia | Edición y publicación local de un banner comercial, siete pistas de la escena, lectura tras recarga y demostraciones de tres y seis escenas. Pruebas aisladas de IndexedDB con catálogo previo original, catálogo Orbital y perfil personalizado. Se verificaron adición idempotente, ajustes, medios, identidad y correo guardado. |
| Regresión visual y VPS | 12 resoluciones, siete escalas CSS equivalentes de zoom y medidas de cabecera en Chromium. Tres tamaños de escritorio y un tamaño móvil para el esquema VPS. [Visual](../archive/2026-12-08/qa-fases/qa-fase-52/visual/visual-chromium.json) · [VPS](../archive/2026-12-08/qa-fases/qa-fase-52/vps-geometria.json) |
| Universo y laboratorios | Se recorrieron seis destinos y se ejecutaron las operaciones de los cuatro módulos. Ambas sesiones de 60 s sostuvieron 60 FPS, con p95 de 17,0 ms en el universo y 17,2 ms en laboratorios. Cero errores de consola y tareas largas. [Universo](../archive/2026-12-08/qa-fases/qa-fase-52/espacial-regresion.json) · [Laboratorios](../archive/2026-12-08/qa-fases/qa-fase-52/labs/laboratorios.json) |

La serie de rendimiento usó Chrome 158, GTX 1050 Ti, DPR 1 y tres repeticiones por modo, en serie. La tabla registra medianas de FPS y p95 en milisegundos. [Fase 5.1](../archive/2026-12-08/qa-fases/qa-fase-51/landing-rendimiento.json) · [Fase 5.2](../archive/2026-12-08/qa-fases/qa-fase-52/landing-rendimiento.json)

| Vista | Estática | Cambio de banner | Scroll completo |
| --- | --- | --- | --- |
| 1440 × 900 | 61,1 → 61,0 FPS · 16,9 → 17,0 ms | 60,2 → 60,4 FPS · 16,9 → 17,1 ms | 60,2 → 60,2 FPS · 16,8 → 17,1 ms |
| 390 × 844 | 60,3 → 60,4 FPS · 16,9 → 17,0 ms | 60,2 → 60,4 FPS · 16,8 → 17,3 ms | 60,3 → 60,2 FPS · 16,9 → 16,9 ms |

La landing comercial registró cero tareas largas en las 18 repeticiones. El intervalo p95 individual se mantuvo entre 16,9 y 17,4 ms.

### Reproducción y alcance pendiente

Usar Node 24 con el servidor local en el puerto 5500 y cada navegador de prueba con DevTools sobre el puerto indicado.

```powershell
npm.cmd test
node tests/commercial-browser.mjs 9264 archive/2026-12-08/qa-fases/qa-fase-52 chromium
node tests/commercial-browser.mjs 9265 archive/2026-12-08/qa-fases/qa-fase-52 opera-gx --solo-informe
node tests/visual-browser.mjs 9264 archive/2026-12-08/qa-fases/qa-fase-52/visual chromium
node tests/vps-layout-browser.mjs 9264 archive/2026-12-08/qa-fases/qa-fase-52
node tests/scroll-benchmark.mjs 9264 archive/2026-12-08/qa-fases/qa-fase-52/landing-rendimiento.json comercial
node tests/spatial-browser.mjs 9264 archive/2026-12-08/qa-fases/qa-fase-52 1 espacial-regresion.json
node tests/labs-browser.mjs 9264 archive/2026-12-08/qa-fases/qa-fase-52/labs 60
```

El sitio opera en loopback. La consulta genera texto local y ofrece abrir el correo cuando se configura un destinatario. El portafolio inicial presenta herramientas propias, prototipos y demos con datos ficticios. Quedan pendientes la inspección en el perfil habitual, pruebas en dispositivos físicos, Safari y Firefox, y la aprobación visual requerida para continuar.

## Fase 5.2 · Blue Titanium, equipo y presencia comercial

### Identidad y recorrido

La base Blue Titanium usa azul noche `#0e1b2c`, azul de superficie `#142c4c`, azul corporativo `#2b5c91`, hielo `#9cc7f5` y turquesa de acción `#65c6c0`. El petróleo `#12575c` conecta las superficies claras y los elementos técnicos con el logotipo existente. El cambio cromático se aplica a la interfaz y al tratamiento de luz de la portada. Las imágenes y configuraciones de los seis banners conservan sus registros. La biblioteca del editor sigue ofreciendo las mismas variantes.

La versión de identidad 3 se guarda cuando se aplica el preset o se guarda el formulario. La detección de la identidad provisional anterior aplica solo al registro sin versión que coincide con su firma completa. Los registros Arctic Titanium de versión 2 y los colores del usuario siguen disponibles en los campos de Identidad. [Identidad](http://localhost:5500/brand.html)

La portada presenta indicadores, flechas, pausa y el acceso «Ver capacidades». La cuenta de banners permanece disponible para lectores de pantalla en el anuncio del carrusel. Capacidades muestra dos fichas por vista desde 641 px y una en pantallas más estrechas para darle espacio al texto. Admite desplazamiento por toque, teclado y botones. El formato de tarjetas usa superficies en degradado, bordes claros y sombras contenidas.

El motor existente ya aporta progreso por capítulo, observación de entrada, perfiles de calidad y un único ciclo de dibujo. Se reutiliza ese progreso para el reflejo de las exhibiciones y la luz de «Quiénes somos». Las fichas del equipo aparecen de forma escalonada al entrar al capítulo. La preferencia de movimiento reducido mantiene las fichas visibles con desplazamiento instantáneo. `onScroll()` de Anime.js puede sincronizar animaciones al scroll y su Timeline permite secuencias, funciones ya cubiertas por los motores del proyecto. La fase aprovecha CSS y los observadores existentes. [Documentación de Anime.js](https://animejs.com/documentation/events/onscroll/)

### Canales y equipo

- Contacto y el pie incluyen Facebook, Instagram, TikTok, LinkedIn, YouTube y WhatsApp. En el menú móvil aparecen LinkedIn, Instagram y WhatsApp. Los enlaces de demostración llevan a la sección de Contacto y muestran el estado del canal. `js/social-channels.js` concentra las futuras URL. El sprite local usa los pictogramas de Simple Icons 11.15.0. [Simple Icons](https://github.com/simple-icons/simple-icons/tree/11.15.0)
- «Quiénes somos» presenta el enfoque de FFT y las fichas del equipo. Los dos perfiles de revisión tienen iniciales gráficas y constan como provisionales, con nombre, especialidad y foto pendientes. El editor se encuentra en Identidad. Guarda por integrante en `settings/fft_team_v1` de la misma base IndexedDB v2. Admite foto, nombre, especialidad, descripción, LinkedIn, GitHub, otro enlace profesional, orden, visibilidad y una marca provisional. [Quiénes somos](http://localhost:5500/#quienes-somos) · [Editor de equipo](http://localhost:5500/brand.html#equipo)
- Las fotos seleccionadas se convierten en WebP hasta 720 px por su lado mayor. Los ajustes de equipo se leen en la landing del mismo origen y se notifican entre pestañas. Las fichas visibles se ordenan por el valor de presentación y las de igual orden conservan su secuencia guardada.
- El portafolio conserva las cuatro fichas anteriores e incorpora **Simulador de capacidad** y **De boceto a interfaz** con capturas y accesos a los respectivos laboratorios. Las cuatro demos ofrecen una operación comprobable y están identificadas por su carácter demostrativo. [Portafolio](http://localhost:5500/#portafolio)

### Referencias comerciales internas

Revisión del 7 de diciembre de 2026. Se observaron páginas públicas de servicios, casos y contenidos de dos equipos.

| Referencia | Observación y aplicación posible a FFT |
| --- | --- |
| ustwo | Presenta estrategia, diseño e ingeniería como etapas de trabajo con actividades y entregables. Su portafolio prioriza el problema resuelto y divide los casos por sectores. Usa LinkedIn como canal de comunicación de vacantes. FFT puede aprovechar el enfoque por resultados con fichas breves para colegios, barrios y comercios, respaldadas por demos. [Servicios](https://ustwo.com/services/) · [Portafolio](https://ustwo.com/work/) · [Equipo](https://ustwo.com/join-us/) |
| Thoughtworks | Combina servicios de ingeniería con un recurso editorial recurrente, Technology Radar, y extiende su alcance en webinars, LinkedIn Live y grabaciones de YouTube. FFT podría mostrar una serie corta sobre reportar una incidencia, automatizar un pedido o evaluar una tarea con IA. Cada pieza puede enlazar a la demo correspondiente. [Ingeniería](https://www.thoughtworks.com/what-we-do/software-engineering) · [Radar](https://www.thoughtworks.com/radar) · [LinkedIn Live](https://www.thoughtworks.com/about-us/events/webinars/your-path-to-digital-and-ai-leadership) · [Grabaciones](https://www.thoughtworks.com/radar/technology-radar-webinar) |

Ambas referencias organizan su oferta con liderazgo visual de un mensaje principal y páginas de evidencia accesibles desde la navegación. Para FFT conviene mantener esa jerarquía con su propio azul y turquesa, y ofrecer una acción verificable desde cada ficha. Se observó promoción editorial y de eventos en las páginas consultadas. Para campañas estacionales propias, un taller empresarial o una demostración en fechas definidas encaja con los servicios. Una promoción tipo Black Friday requeriría precio habitual, alcance, disponibilidad y vigencia reales. Evitar usar testimonios prestados, métricas de terceros o urgencia sin condiciones comprobables.

### Cambios de archivo

| Área | Archivos |
| --- | --- |
| Identidad | `css/variables.css`, `js/brand-settings.js`, `js/brand.js`, `brand.html`, `css/brand-panel.css` y los metadatos de las vistas. |
| Interfaz pública | `index.html`, `css/landing.css`, `css/scene.css`, `js/carousel.js`, `js/scroll-chapters.js`, `js/landing.js`, `js/technology-carousel.js`, `css/spatial.css`, `css/labs.css`. |
| Redes, equipo y portafolio | `assets/images/social-icons.svg`, `assets/images/portfolio/{infraestructura,diseno}.webp`, `js/social-channels.js`, `js/team-data.js`, `js/team.js`, `js/team-panel.js`, `js/banners.repository.js`, `js/spatial-navigation.js`. |
| Validación | `tests/blue-titanium.test.mjs`, `tests/blue-titanium-browser.mjs`, pruebas heredadas adaptadas y `archive/2026-12-08/qa-fases/qa-fase-52-blue/`. |

### Capturas

| Recorrido | Evidencia |
| --- | --- |
| Portada y capacidades | [Portada escritorio](../archive/2026-12-08/qa-fases/qa-fase-52-blue/portada-blue-1440.webp) · [Portada móvil](../archive/2026-12-08/qa-fases/qa-fase-52-blue/portada-blue-390.webp) · [Dos fichas](../archive/2026-12-08/qa-fases/qa-fase-52-blue/tecnologia-1440.webp) · [Vista móvil](../archive/2026-12-08/qa-fases/qa-fase-52-blue/tecnologia-390.webp) |
| Equipo | [Escritorio](../archive/2026-12-08/qa-fases/qa-fase-52-blue/quienes-somos-1440.webp) · [Móvil](../archive/2026-12-08/qa-fases/qa-fase-52-blue/quienes-somos-390.webp) · [Edición local](../archive/2026-12-08/qa-fases/qa-fase-52-blue/editor-equipo-1440.webp) |
| Canales sociales | [Contacto](../archive/2026-12-08/qa-fases/qa-fase-52-blue/redes-contacto-1440.webp) · [Pie](../archive/2026-12-08/qa-fases/qa-fase-52-blue/pie-1440.webp) · [Menú móvil](../archive/2026-12-08/qa-fases/qa-fase-52-blue/menu-social-390.webp) |
| Portafolio y Studio | [Portafolio](../archive/2026-12-08/qa-fases/qa-fase-52-blue/portafolio-1440.webp) · [Demos de gestión y automatización](../archive/2026-12-08/qa-fases/qa-fase-52-blue/portafolio-demos-1440.webp) · [Demos de infraestructura y diseño](../archive/2026-12-08/qa-fases/qa-fase-52-blue/portafolio-infra-diseno-1440.webp) · [Studio](../archive/2026-12-08/qa-fases/qa-fase-52-blue/studio-1440.webp) · [Timeline](../archive/2026-12-08/qa-fases/qa-fase-52-blue/studio-timeline-1440.webp) |
| Universo y laboratorios | [Universo](../archive/2026-12-08/qa-fases/qa-fase-52-blue/visual/universo.webp) · [Software](../archive/2026-12-08/qa-fases/qa-fase-52-blue/labs/software-1440.webp) · [Infraestructura](../archive/2026-12-08/qa-fases/qa-fase-52-blue/labs/infraestructura-1440.webp) · [Automatización](../archive/2026-12-08/qa-fases/qa-fase-52-blue/labs/automatizacion-1440.webp) · [Diseño](../archive/2026-12-08/qa-fases/qa-fase-52-blue/labs/diseno-1440.webp) |

### Resultados

| Prueba | Resultado |
| --- | --- |
| Suite y sintaxis | **42/42** aprobadas, incluidas tres pruebas nuevas. Se comprobaron 64 archivos JavaScript. |
| Blue Titanium | Chrome 158 y Opera GX con Chromium 157 comprobaron siete tamaños entre 320 y 1440 px. Se verificaron el preset, el carrusel de capacidades y su gesto táctil, el contador oculto, los iconos, los avisos sociales, su área de toque y los perfiles provisionales. Se midieron intersecciones de controles y cabecera. Ambos recorridos terminaron con cero errores de consola y cero recursos fallidos. [Chrome](../archive/2026-12-08/qa-fases/qa-fase-52-blue/blue-titanium.json) · [Opera GX](../archive/2026-12-08/qa-fases/qa-fase-52-blue/blue-titanium-opera-gx.json) |
| Editor de equipo | Alta, cambio de orden, visibilidad, foto WebP, enlaces HTTPS, actualización en otra pestaña y recarga en el mismo navegador. La identidad personalizada, los banners y las opciones de portada conservaron sus valores en los ensayos. |
| Portada y portafolio | En diez tamaños se cargaron los seis banners, las seis fichas y sus recursos. Se ejecutaron flechas, teclado, deslizamiento, autoplay, pausa, CTA, contacto e historial. Se verificó Studio con una edición real y siete pistas de timeline. [Informe comercial](../archive/2026-12-08/qa-fases/qa-fase-52-blue/comercial-chromium.json) |
| Cabecera y regresión | Chrome verificó 12 resoluciones y siete escalas CSS de zoom, incluidas geometría, anclas, preset e identidad personalizada. También se verificó el esquema VPS en tres tamaños de escritorio y uno móvil. [Visual](../archive/2026-12-08/qa-fases/qa-fase-52-blue/visual/visual-chromium.json) · [Geometría VPS](../archive/2026-12-08/qa-fases/qa-fase-52-blue/vps-geometria.json) |
| Universo y laboratorios | Se verificaron los seis destinos y las operaciones de los cuatro laboratorios. Las sesiones de 60 segundos registraron 59,9 y 59,5 FPS respectivamente, con p95 de 16,8 ms en ambas. [Universo](../archive/2026-12-08/qa-fases/qa-fase-52-blue/espacial-regresion.json) · [Laboratorios](../archive/2026-12-08/qa-fases/qa-fase-52-blue/labs/laboratorios.json) |

La GTX 1050 Ti procesó las 18 repeticiones de la serie final de landing con cero tareas largas. El p95 individual estuvo entre 16,8 y 17,7 ms. La tabla compara las medianas del catálogo anterior y su evolución Blue Titanium. [Informe de rendimiento](../archive/2026-12-08/qa-fases/qa-fase-52-blue/landing-rendimiento.json)

| Pantalla | Cambio de banner | Scroll completo |
| --- | --- | --- |
| 1440 × 900 | 60,4 → 60,2 FPS · p95 de 17,1 → 16,9 ms | 60,2 → 59,6 FPS · p95 de 17,1 → 16,9 ms |
| 390 × 844 | 60,4 → 60,4 FPS · p95 de 17,3 → 16,8 ms | 60,2 → 60,1 FPS · p95 de 16,9 → 16,9 ms |

```powershell
npm.cmd test
node tests/blue-titanium-browser.mjs 9264 archive/2026-12-08/qa-fases/qa-fase-52-blue
node tests/blue-titanium-browser.mjs 9265 archive/2026-12-08/qa-fases/qa-fase-52-blue opera-gx --solo-informe
node tests/commercial-browser.mjs 9264 archive/2026-12-08/qa-fases/qa-fase-52-blue chromium
node tests/visual-browser.mjs 9264 archive/2026-12-08/qa-fases/qa-fase-52-blue/visual chromium
node tests/vps-layout-browser.mjs 9264 archive/2026-12-08/qa-fases/qa-fase-52-blue
node tests/spatial-browser.mjs 9264 archive/2026-12-08/qa-fases/qa-fase-52-blue 1 espacial-regresion.json
node tests/labs-browser.mjs 9264 archive/2026-12-08/qa-fases/qa-fase-52-blue/labs 60
node tests/scroll-benchmark.mjs 9264 archive/2026-12-08/qa-fases/qa-fase-52-blue/landing-rendimiento.json comercial
```

Las fichas reales y las URL sociales oficiales quedan pendientes de confirmación. La edición se guarda por navegador y origen en el sitio local. Queda pendiente la revisión en el perfil habitual y en dispositivos físicos, Safari y Firefox.

## Fase 5.3 · Refinamiento final express

Blue Titanium toma como base `#080F19`, `#142D49`, `#2563EB`, `#12575C`, `#359B9F`, `#9BC4C6` y `#F2F5F4`. Las superficies secundarias se derivan de los tokens. La identidad guardada conserva sus colores hasta que el usuario aplique el preset y guarde. El preset conserva nombre, logotipo y datos de contacto.

La cabecera de escritorio incorpora tres iconos y mantiene separados el indicador de capítulo, los enlaces y el CTA. Contacto, menú móvil y pie conservan sus accesos. El equipo mantiene sus fichas configurables con la etiqueta provisional más visible. Las tarjetas de servicios y portafolio incorporan iluminación de bordes, sombras y un zoom del 4 %. El efecto de acercamiento respeta la preferencia de movimiento reducido.

Los seis banners se benefician de la misma curva de desplazamiento y fundido aplicada al progreso que ya publica el motor. La versión compacta limita el desplazamiento a la composición de texto. Como en la evaluación de Anime.js de la Fase 5.2, el efecto usa el sistema de scroll existente. Esta fase comprueba su comportamiento con la portada en uso, con el motor y las dependencias de ejecución existentes.

El [panel de contacto](http://localhost:5500/brand.html#canales-config) permite configurar correo, número internacional de WhatsApp, horario y perfiles HTTPS. Las referencias vacías muestran el estado pendiente o un ejemplo identificado. El correo de ejemplo termina en `.invalid` y queda fuera del enlace de envío. El formulario prepara el texto localmente y usa el destinatario guardado cuando corresponde. Los valores de contacto se guardan junto con la identidad en `tech-landing-brand-v1`.

| Comprobación | Resultado |
| --- | --- |
| Suite heredada | 42/42 pruebas aprobadas. |
| Cabecera | Ocho anchos entre 320 y 1440 px en Chrome, incluidos 980 y 981 px. Se midieron los rectángulos de marca, enlaces, CTA y redes sobre fondos claros y oscuros. Cero intersecciones y desbordamientos. |
| Portada | Se comprobó el progreso de scroll y el fundido de las seis escenas. El desplazamiento se desactiva con movimiento reducido. |
| Contacto y persistencia | Se probaron los enlaces pendientes, el formulario con datos de ejemplo y el guardado y la lectura de canales. Un perfil con la anterior paleta conservó su nombre y sus datos adicionales al cargar el preset. Los registros de banners y equipo coincidieron antes y después del guardado. |
| Contextos | La portada actualizada se comprobó en `localhost:5500` y en un contexto nuevo sobre `127.0.0.1:5500`. Cero errores de consola y solicitudes fallidas en el recorrido dirigido de Chrome. |

Reproducción con Node 24, el servidor en el puerto 5500 y Chrome de prueba con DevTools en 9264. Se mantuvieron las mediciones de rendimiento de Fase 5.2 como referencia.

```powershell
npm.cmd test
node tests/express-browser.mjs 9264 archive/2026-12-08/qa-fases/qa-fase-53
```

[Informe dirigido](../archive/2026-12-08/qa-fases/qa-fase-53/express.json) · [Portada y cabecera](../archive/2026-12-08/qa-fases/qa-fase-53/portada-1440.webp) · [Equipo en escritorio](../archive/2026-12-08/qa-fases/qa-fase-53/equipo-1440.webp) · [Equipo en móvil](../archive/2026-12-08/qa-fases/qa-fase-53/equipo-390.webp)

## Fase 5.4 · Refinamiento de carruseles y composición visual

Refinamiento focalizado sobre la landing de Final Frontier Tech conservando intactos la portada cinematográfica de seis banners, Blue Titanium, Banner Studio, timeline, Universo FFT, Technology Labs, IndexedDB (`tech_landing_studio_v1`) y localStorage (`tech-landing-brand-v1`).

### Cambios implementados

- **Carruseles circulares fluidos (`js/technology-carousel.js`)**: reutiliza `landingMotionQuality()` y un único `AbortController` por carrusel. Rotación automática cada `4.200 ms`, deslizamiento horizontal suave de `600 ms` con clones visuales inertes (`[data-carousel-clone]`, sin `id` ni clase `.service` duplicados) que eliminan saltos al regresar a la primera tarjeta en ambos sentidos, indicadores clicables `[data-card-carousel-dots]`, flechas `←` / `→`, teclado y tacto nativo. Pausa en hover, foco, interacción, segundo plano y fuera del viewport (`IntersectionObserver`), y desactivación completa bajo `prefers-reduced-motion: reduce` o `Cinematic Lite`.
- **Escala, proporciones y encuadre de tarjetas (`index.html`, `css/landing.css`, `css/scroll.css`)**: reducción visual proporcional (~18–24 %) en imágenes (`clamp(6.9rem, 11.4vw, 9.4rem)`), rellenos y tipografía de `#capacidades` y `#soluciones`; 2 tarjetas simultáneas en escritorio (`> 640 px`) y 1 en móvil (`<= 640 px`) —se mantuvo 2 en escritorio grande para preservar legibilidad en títulos extensos y coherencia con la suite heredada—; profundidad Blue Titanium, iluminación localizada `[data-spotlight]`, zoom contenido en hover (`scale(1.055)` dentro de `.service-visual`) sin colisiones y altura consistente con CTA alineados (`>= 44 px`).
- **Navegación sin solapamientos (`js/landing.js`, `css/landing.css`)**: cálculo de anclas basado en la altura real de `.masthead` (`getBoundingClientRect().height + 16 px`), aplicación de foco por teclado al concluir el desplazamiento (`scrollend`) para no cancelar el scroll suave en Chromium, enfoque directo de tarjetas `#servicio-*` dentro del carrusel de Soluciones manteniendo visible su título, y ajuste de `#canales-sociales` para no cortar el título de Contacto.
- **Contacto y parte inferior (`css/landing.css`)**: ajuste moderado de proporciones en `#contacto` (título más equilibrado, formulario compacto con superficie azul/petróleo y acento turquesa, tarjetas enmarcadas para datos de contacto y canales sociales) y cohesión de color/espaciado en `.land-footer` conservando todos los campos y acciones existentes.

### Resultados de validación

| Comprobación | Resultado |
| --- | --- |
| Pruebas unitarias y sintaxis | **43/43** (`npm test`: 42 heredadas + prueba de paginación e índice circular en `tests/blue-titanium.test.mjs`). `node --check` en **66/66** archivos `.js`/`.mjs`. |
| Encuadre de escritorio (`1440×900`, `1366×768`, `1280×800`) | `#capacidades` y `#soluciones` muestran **2 tarjetas completas**, encabezado y controles simultáneamente bajo la barra fija (`solControlsBottom`: 677, 670 y 653 px). `0` IDs duplicados, `6` tarjetas `.service` reales y `0` desbordamiento horizontal. |
| Margen real bajo cabecera | Despeje verificado al navegar por enlaces internos: Soluciones `+89..93 px`, Capacidades `+55..57 px`, Contacto `+112..120 px`, Proceso `+167..181 px`, Portafolio `+51..52 px`, Quiénes somos `+168..182 px`. |
| Rotación circular y accesibilidad | Avance automático tras ~4,2 s (`0 → 1301 px`), pausa confirmada en hover (`1301 px`), retorno circular fluido adelante y atrás (`2602 → 0 → 2602 px`), selección por indicadores, enlace directo `#servicio-capacitacion`, y `0` clones / `0` avance bajo `prefers-reduced-motion: reduce`. |
| Móvil (`390×844`, `320×740`) | **1 tarjeta visible** en Capacidades y Soluciones, `0` desbordamiento horizontal, despeje de títulos bajo cabecera (`+39`, `+75`, `+90–91 px`) e indicadores compactos en una fila. |
| Regresión Fase 5.3 y rutas | `tests/express-browser.mjs` aprobado al 100 % en los 8 anchos (`320–1440 px`) y 6 escenas comerciales; carga limpia de `/admin.html`, `/labs.html`, `/experience.html` y `/brand.html`. **0 errores de consola** y **0 solicitudes fallidas**. |

### Evidencias y capturas (Fase 5.4)

- Escritorio `1440×900`: [Capacidades](../archive/2026-12-08/qa-fases/qa-fase-54/capacidades-1440x900.webp) · [Soluciones](../archive/2026-12-08/qa-fases/qa-fase-54/soluciones-1440x900.webp) · [Contacto](../archive/2026-12-08/qa-fases/qa-fase-54/contacto-1440x900.webp)
- Escritorio `1366×768`: [Capacidades](../archive/2026-12-08/qa-fases/qa-fase-54/capacidades-1366x768.webp) · [Soluciones](../archive/2026-12-08/qa-fases/qa-fase-54/soluciones-1366x768.webp) · [Contacto](../archive/2026-12-08/qa-fases/qa-fase-54/contacto-1366x768.webp)
- Móvil `390×844`: [Capacidades](../archive/2026-12-08/qa-fases/qa-fase-54/capacidades-390.webp) · [Soluciones](../archive/2026-12-08/qa-fases/qa-fase-54/soluciones-390.webp) · [Contacto](../archive/2026-12-08/qa-fases/qa-fase-54/contacto-390.webp)
- Informe JSON: [qa-54.json](../archive/2026-12-08/qa-fases/qa-fase-54/qa-54.json)

### Archivos modificados

- `js/technology-carousel.js`, `js/landing.js`, `index.html`, `css/landing.css`, `css/scroll.css`, `tests/blue-titanium.test.mjs`, `docs/CONTEXTO_NUEVO_CHAT.md`, `docs/QA_MANUAL.md` y `archive/2026-12-08/qa-fases/qa-fase-54/`.

## Fase 6.0 · Infraestructura modular y portafolio cinematográfico

### Recorrido de revisión

1. Abrir [Infraestructura modular](http://localhost:5500/?quality=ultra#infraestructura-modular) en escritorio. Desplazarse hacia abajo hasta ver el conjunto ensamblado, el acercamiento, la separación, los conectores, el recorrido por capas, la reconstrucción y el ensamblaje final. Invertir el desplazamiento y comprobar que se recuperan las mismas posiciones.
2. Seleccionar **Datos** con el ratón o teclado. El conjunto queda abierto y muestra su función. Accionar **Seguir desplazamiento** para recuperar la etapa actual. Repetir en [Balanced](http://localhost:5500/?quality=balanced#infraestructura-modular) y comprobar la vista directa de componentes en [Lite](http://localhost:5500/?quality=lite#infraestructura-modular).
3. Probar el selector en móvil y activar `prefers-reduced-motion: reduce` con la escena abierta. Los botones conservan las descripciones y el desplazamiento vuelve a ser lineal. Al deshabilitar JavaScript, las cinco descripciones se leen debajo o al lado del SVG, según el ancho.
4. Abrir el [portafolio](http://localhost:5500/#portafolio). Comparar las composiciones de Banner Studio y Universo FFT y recorrer las cuatro demos. Abrir una ficha con Enter o toque, elegir su enlace y regresar a la landing. Verificar la posición y el foco del enlace de origen.

### Arquitectura, datos y persistencia

- El motor de scroll existente registra la sección, mide el alto cuando cambia el diseño y calcula el progreso bajo la cabecera. La escena reserva el recorrido desde que se configura el perfil para estabilizar las anclas de los capítulos siguientes. En perfiles compatibles, la importación local se produce al acercarse. Un error de importación devuelve la vista estática y mantiene el selector.
- Se evaluaron el Scroll Observer, los ejemplos de SVG y los timelines oficiales. **Anime.js 4.5.0** aporta la interpolación de los desplazamientos SVG, el acercamiento, el escalonamiento y los conectores. Se usan `createTimeline({ autoplay: false })`, `add()`, `seek(tiempo, true)` y `revert()`. La observación del scroll se mantiene en `CinematicScrollEngine`, con 56 pasos en Ultra y 26 en Balanced. Los observadores se desconectan al salir definitivamente y una reducción de calidad revierte el timeline. [Versión 4.5.0](https://github.com/juliangarnier/anime/releases/tag/v4.5.0) · [Timeline y ejemplos](https://animejs.com/documentation/timeline) · [Scroll Observer](https://animejs.com/documentation/events/onscroll/)
- El bundle ESM local tiene 118.678 bytes y licencia MIT, y el paquete oficial se verificó con la integridad SHA-512 de npm. Las imágenes WebP del portafolio conservan dimensiones reservadas y carga diferida. Los detalles usan el elemento nativo `details`. La entrada animada del portafolio se limita a las imágenes y se desactiva con Lite o movimiento reducido.
- `readPortfolioCatalog()` devuelve identificador, estado, categoría, título, descripción, tecnologías, detalles, imagen con dimensiones y CTA por artículo. Una futura fuente administrada deberá mantener identificadores, estados de publicación, rutas de retorno y validación de contenido y medios. La escena y el portafolio se configuran en sus módulos y en el HTML.
- La migración previa mantiene `CATALOG_VERSION = 2` y conserva perfiles personalizados mediante huellas y metadatos `seedSignature` y `customized`. Su inicialización serializada e idempotente actúa sobre banners y metadatos. La biblioteca multimedia, la marca, la configuración del carrusel y el equipo se gestionan con sus mecanismos existentes. Se compararon los hashes de los tres archivos protegidos antes y después.

### Comandos de reproducción

Edge o Chromium debe exponer DevTools en loopback, con un perfil temporal. La landing usa su servidor habitual en el puerto 5500.

```powershell
npm.cmd test
$qaFase60 = Join-Path $env:TEMP 'fft-phase60-regression'
New-Item -ItemType Directory -Force -Path "$qaFase60/vps" | Out-Null
node tests/cinematic-browser.mjs 9264 "$qaFase60/cinematic.json"
node tests/commercial-browser.mjs 9264 "$qaFase60/commercial" edge --solo-informe
node tests/express-browser.mjs 9264 "$qaFase60/express"
node tests/vps-layout-browser.mjs 9264 "$qaFase60/vps"
node tests/blue-titanium-browser.mjs 9264 "$qaFase60/identity" edge --solo-informe
node tests/labs-browser.mjs 9264 "$qaFase60/labs" 10
node tests/spatial-browser.mjs 9264 "$qaFase60/spatial" 1 spatial.json
node tests/scroll-benchmark.mjs 9264 "$qaFase60/landing-rendimiento.json" comercial
```

### Validación en Edge 158.0.4370.61

| Comprobación | Resultado |
| --- | --- |
| Suite y sintaxis | **48/48** pruebas, con las 45 de la línea base y 3 nuevas. **73/73** archivos JavaScript y MJS validados, incluido el bundle local. |
| Escena y portafolio | Las siete etapas, las cinco capas y la reversión coincidieron en escritorio de 1440 × 900 y tablet de 820 × 1180. Se comprobaron la selección con ratón y teclado, el toque emulado a 390 × 844, Lite, los cambios de movimiento reducido en vivo y la lectura sin JavaScript. Seis configuraciones sin desbordamientos, errores de consola ni solicitudes fallidas. |
| Regresión comercial | Seis rutas, seis banners comerciales, flechas, indicadores, autoplay, pausa, gesto táctil, navegación y retorno del portafolio. Los recorridos comercial y express cubrieron anchos entre 320 y 1920 px. El esquema VPS aprobó sus cuatro tamaños heredados. |
| IndexedDB, Studio e Identidad | Migración de los catálogos históricos Orbital y legacy, conservación de un perfil personalizado, de su material y sus ajustes, edición y publicación local, y persistencia de identidad y equipo entre vistas y recargas. Los perfiles normal y privado de prueba devolvieron los mismos seis banners en el mismo orden. |
| Universo y laboratorios | Seis destinos espaciales con 60 s de recorrido y cuatro laboratorios con interacción en nueve tamaños y una sesión de 10 s. Se comprobaron navegación, retorno con foco y cancelación de tareas al salir. |

Los tamaños táctiles son emulados en Edge. Quedan pendientes la comparación entre motores de navegador y las pruebas en dispositivos físicos.

### Rendimiento antes y después

Medianas de tres repeticiones por modo y tamaño en Edge 158 headless, con una GeForce GTX 1050 Ti, escala de dispositivo 1 y el catálogo comercial. La prueba de scroll recorre el documento completo en 3,2 s. El tiempo de JavaScript es la diferencia de `ScriptDuration` de DevTools durante cada muestra.

| Pantalla | Modo | FPS antes → después | p95 de fotograma | JavaScript antes → después |
| --- | --- | --- | --- | --- |
| 1440 × 900 | Reposo con movimiento reducido | 60,6 → 60,8 | 16,8 → 16,8 ms | 15,5 → 15,6 ms |
| 1440 × 900 | Cambio de banner | 60,3 → 60,4 | 16,8 → 16,8 ms | 62,0 → 71,2 ms |
| 1440 × 900 | Scroll completo | 58,9 → 60,2 | 16,8 → 16,8 ms | 96,1 → 89,8 ms |
| 390 × 844 | Reposo con movimiento reducido | 60,8 → 60,8 | 16,8 → 16,8 ms | 19,8 → 14,6 ms |
| 390 × 844 | Cambio de banner | 60,2 → 60,5 | 16,8 → 16,8 ms | 54,2 → 72,7 ms |
| 390 × 844 | Scroll completo | 60,1 → 60,2 | 16,8 → 16,8 ms | 125,2 → 86,2 ms |

Las dos series registraron cero tareas largas en sus 18 repeticiones y cero solicitudes de fotograma pendientes tras el recorrido completo. La primera repetición de scroll de escritorio previa registró 35,2 FPS y un p95 de 66,3 ms. Las otras dos registraron 58,9 y 60,3 FPS. El tiempo de JavaScript varió entre series, así que las medianas describen estas sesiones de laboratorio. La inspección final encontró un único proceso servidor en el puerto 5500.

## Fase 6.1 · Experiencias tecnológicas interactivas

### Revisión manual

1. En el ecosistema, elige las seis soluciones con el ratón, con Tab y Enter o con las flechas. Revisa el servicio, sus relaciones y sus destinos. En Gestión vecinal debe aparecer «Próximamente: videovigilancia». En Ventas en redes, el acceso al flujo debe abrirlo dentro del capítulo. [Ecosistema tecnológico](http://localhost:5500/#ecosistema-tecnologico)
2. Recorre las siete etapas de la bandeja conceptual. Avanza hasta el producto y vuelve a la necesidad con las flechas. La vista, sus textos y su etiqueta de artefacto deben corresponder a la etapa seleccionada. [Del código al producto](http://localhost:5500/#del-codigo-al-producto)
3. Inspecciona las cinco etapas del pedido ficticio. Ejecuta la demostración, observa la transferencia y repítela. Comprueba que «Detener recorrido» mantiene la etapa visible y que cerrar el panel o alejarse de él cancela la ejecución. Repite con Lite y con movimiento reducido. Ambas modalidades permiten elegir manualmente cualquier etapa. [Flujo de automatización](http://localhost:5500/#flujo-automatizacion)
4. Desplázate en ambos sentidos por infraestructura modular con Ultra. Comprueba la inclinación breve, la separación escalonada y el retorno al ensamblaje. Selecciona Cómputo o Datos, y vuelve a sincronizar el recorrido con el botón correspondiente. [Infraestructura modular](http://localhost:5500/?quality=ultra#infraestructura-modular)

### Arquitectura y decisiones

- El ecosistema amplía Soluciones después de las fichas existentes. El flujo usa un desplegable nativo en ese mismo capítulo. Del código al producto se intercala entre la línea de trabajo y los enlaces de Proceso. El mapa del ecosistema se convierte en una cuadrícula táctil debajo de 680 px de ancho disponible.
- Un observador de proximidad monta los tres módulos. La distribución local de **Anime.js 4.5.0** se importa en una interacción que admite movimiento. Los módulos usan `createTimeline()`, `add()`, `play()`, `call()` y `revert()` para interpolar fichas y artefactos o sincronizar el pedido. Las selecciones actualizan su contenido de inmediato antes de animar. El observador de cada módulo limita las animaciones a su zona visible y las cancela al suspenderlas. Los controles y estados funcionan en Lite y con movimiento reducido. [API Timeline](https://animejs.com/documentation/timeline)
- `CinematicScrollEngine` coordina el scroll y busca posiciones con `seek()` en infraestructura. La perspectiva se refuerza con geometría isométrica y el timeline existente transforma el conjunto y sus capas. El carrusel de servicios observa su propia pista para detenerse cuando el visitante pasa al ecosistema. El índice lateral conserva sus enlaces y concentra el área interactiva alrededor de las marcas visibles.
- `technology-experience-data.js` reúne los datos serializables. Los identificadores de servicio y CTA provienen del catálogo oficial. Los mapas, los artefactos de producto y los estados del flujo son conceptuales. Las pruebas de persistencia utilizan perfiles aislados. El producto y la simulación muestran información de ejemplo y funcionan con los recursos locales.

### Reproducción

Usar Edge o Chromium con DevTools en loopback y un perfil temporal. Capturar la línea base con el mismo comando de benchmark antes de aplicar la Fase 6.1. Mantener el tamaño, el motor del navegador y el equipo para la comparación.

```powershell
npm.cmd test
$qaFase61 = Join-Path $env:TEMP 'fft-phase61-regression'
New-Item -ItemType Directory -Force -Path "$qaFase61/vps" | Out-Null
node tests/technology-experiences-browser.mjs 9264 "$qaFase61/technology.json"
node tests/cinematic-browser.mjs 9264 "$qaFase61/cinematic.json"
node tests/commercial-browser.mjs 9264 "$qaFase61/commercial" edge --solo-informe
node tests/express-browser.mjs 9264 "$qaFase61/express"
node tests/blue-titanium-browser.mjs 9264 "$qaFase61/identity" edge --solo-informe
node tests/vps-layout-browser.mjs 9264 "$qaFase61/vps"
node tests/labs-browser.mjs 9264 "$qaFase61/labs" 10
node tests/spatial-browser.mjs 9264 "$qaFase61/spatial" 1 spatial.json
node tests/scroll-benchmark.mjs 9264 "$qaFase61/landing-rendimiento.json" comercial
```

### Validación

La línea base aprobó las 48 pruebas y la revisión sintáctica de 73 módulos. La Fase 6.1 aprobó **51/51** pruebas y la sintaxis de **81/81** módulos. Las seis rutas devolvieron HTTP 200.

El recorrido dirigido en Edge 158.0.4370.61 comprobó las seis soluciones y sus enlaces, las siete vistas de producto en ambos sentidos y la ejecución de los cinco estados de automatización. La ejecución se detuvo al pulsar el control y al quedar fuera del viewport. Se verificaron la carga diferida, el teclado, el ratón, el toque emulado y los perfiles Ultra, Balanced y Lite. Las 12 combinaciones de experiencia y viewport dirigidas, además del recorrido de escritorio, quedaron sin desbordamiento horizontal, errores de consola ni solicitudes fallidas. En Lite y con movimiento reducido los módulos interactivos no descargaron Anime.js durante las comprobaciones.

Las regresiones comercial, express, de identidad y del esquema VPS comprobaron los seis banners, la navegación, los carruseles, el retorno del portafolio, la edición desde Studio y la sincronización de las fichas de equipo. Los ensayos de persistencia migraron los catálogos históricos y conservaron un catálogo personalizado, sus medios, sus ajustes y su identidad. Los hashes de los tres archivos protegidos y del bundle local de Anime.js coincidieron con los de la línea base.

La prueba cinematográfica volvió a recorrer las siete etapas de infraestructura en ambos sentidos, incluido el cambio en vivo a movimiento reducido. También comprobó el selector móvil, los detalles del portafolio y que el perfil normal de prueba y el contexto privado cargan los mismos seis banners. Universo FFT aprobó un recorrido de 60 s por sus seis destinos. Los cuatro laboratorios se comprobaron en nueve resoluciones, con una sesión de 10 s para comprobar cancelación de tareas. Las pruebas en dispositivos físicos y en otros motores siguen pendientes. El servidor Node original continúa como único proceso a la escucha en el puerto 5500.

### Rendimiento antes y después

Se midieron tres repeticiones por modo y tamaño en Edge 158 headless con NVIDIA GeForce GTX 1050 Ti, escala de dispositivo 1 y el catálogo comercial. El scroll recorrió el documento completo en 3,2 s en cada compilación. El tiempo de JavaScript procede de `ScriptDuration` de DevTools.

| Pantalla | Modo | FPS antes → después | p95 de fotograma | JavaScript antes → después |
| --- | --- | --- | --- | --- |
| 1440 × 900 | Reposo con movimiento reducido | 52,4 → 60,6 | 16,8 → 16,8 ms | 15,4 → 11,1 ms |
| 1440 × 900 | Cambio de banner | 60,4 → 60,4 | 16,8 → 16,8 ms | 82,9 → 60,9 ms |
| 1440 × 900 | Scroll completo | 58,1 → 60,2 | 16,8 → 16,8 ms | 101,0 → 103,0 ms |
| 390 × 844 | Reposo con movimiento reducido | 61,0 → 60,1 | 16,8 → 16,9 ms | 17,5 → 16,7 ms |
| 390 × 844 | Cambio de banner | 60,3 → 60,4 | 16,8 → 16,8 ms | 85,7 → 65,5 ms |
| 390 × 844 | Scroll completo | 60,1 → 60,1 | 16,8 → 16,8 ms | 106,3 → 119,9 ms |

Ambas series registraron cero tareas largas en sus 18 muestras. Las seis repeticiones de scroll por serie terminaron sin fotogramas pendientes. La primera repetición previa de scroll de escritorio registró 32,5 FPS y un p95 de 50,0 ms, frente a 58,1 y 60,2 FPS en las otras dos. El documento de la Fase 6.1 incluye más contenido. Las medianas describen estas sesiones de laboratorio y el toque se verificó por emulación en Edge.

## Fase 6.2 · Hotfix de seguridad

- La suite aprobó **54/54** pruebas en una sola ejecución. Las pruebas nuevas verifican el rechazo de segmentos inválidos y recursos privados, la contención canónica con una unión a un directorio temporal, los MIME de vídeo e iconos y la política de imágenes para capas.
- La revisión en Edge comprobó los nombres con signos de marcado como texto literal, los seis banners, el respaldo tablet al bloquear la imagen móvil, la navegación de pestañas con flechas, Escape y el retorno del foco del modal, y la vista previa de Studio en un iframe del mismo origen. Una prueba breve de URLs blob confirmó que el recurso vigente seguía accesible y que el anterior se liberaba. Las seis rutas devolvieron HTTP 200. El servidor devolvió 400 para una ruta malformada, 404 para recursos fuera de la lista pública y 405 para un método fuera de GET y HEAD.
- El puerto 5500 conserva un único proceso Node de FFT. Se comprobó que una segunda apertura informa del puerto ocupado. Los datos de presentación siguen en sus almacenes y la versión del catálogo sigue en 2.

```powershell
npm.cmd test
node tests/security-hotfix-browser.mjs 9264
```

## Fase 6.4 · Premium Portfolio & Human Identity

- En Edge 158 se comprobaron la cuadrícula Bento, las cuatro categorías y «Todos» mediante teclado, las seis URLs directas, la vuelta con filtro, los cinco accesos a Universo y Laboratorios, la reproducción del WebM y el estado de un identificador inválido. Se revisaron escritorio de 1440 px, móvil emulado de 390 y ancho mínimo de 320. Se verificaron el índice sticky, el desplegable y las animaciones de entrada y filtrado con Anime.js, incluida su cancelación con movimiento reducido. El recorrido terminó sin errores de consola ni desbordamiento horizontal.
- En un contexto aislado, las fichas provisionales y la gráfica institucional dieron paso a una ficha de prueba con campos opcionales, dos fotos y foto grupal. Se confirmaron los controles de descripción y retrato alternativo, la recuperación desde IndexedDB al volver al editor, el texto con signos de marcado mostrado literalmente y seis banners en Studio y la portada.
- Los casos enlazan solo a vistas públicas. La nueva página conserva `nosniff`, `SAMEORIGIN` y `same-origin`. Las comprobaciones sobre Git, documentación y configuración del proyecto devolvieron 404. Un método no admitido devolvió 405.
- La única ejecución de `npm.cmd test` dio 55/56. Falló la forma esperada de una ficha anterior por los campos opcionales vacíos. Después de omitir esos campos al guardar, pasaron las nueve pruebas dirigidas de identidad y portafolio. Se comprobó la sintaxis de 13 archivos JavaScript.
- Falta material autorizado del equipo y quedan pendientes las pruebas en dispositivos físicos y otros motores de navegador. [Portafolio](http://localhost:5500/#portafolio) · [Caso de ejemplo](http://localhost:5500/caso.html?proyecto=universo) · [Equipo](http://localhost:5500/#quienes-somos)

## Fase 6.5 · Premium Navigation & Commercial Experience

- **Validación automática**: sintaxis validada con `node --check` en los 8 archivos nuevos y modificados (`js/quick-explorer-data.js`, `js/quick-explorer.js`, `js/consultation-data.js`, `js/consultation.js`, `js/landing.js`, `js/portfolio-data.js`, `js/portfolio-case.js`, `tests/commercial-experience.test.mjs`). Suite completa `npm test`: **60/60 aprobadas** (56 heredadas + 4 nuevas pruebas de Fase 6.5, sin regresión en las correcciones previas de Fase 6.4 ni en el catálogo v2).
- **QA en navegador aislado (Chromium headless contra `http://localhost:5500/`)**:
  - **Escritorio (`1440×900`)**: 6/6 banners activos en portada, 0 errores/advertencias de consola, 0 solicitudes fallidas y 0 px de desbordamiento horizontal en `/` y `/caso.html`.
  - **FFT Quick Explorer**: apertura por botón y `Ctrl+K`, 5 grupos de resultados sin rutas administrativas, búsqueda sin acentos y por relevancia, defensa XSS probada con carga `<img src=x onerror=...>` renderizada como texto plano sin ejecución, estado sin resultados con CTA comercial, cierre con `Escape` y restauración de foco al disparador, y selección con `Enter`.
  - **FFT Smart Consultation**: recorrido completo de 3 pasos (selección de necesidad y estado, detalles mínimos + plazo/presupuesto «Por definir»/canal, retención de datos al retroceder al paso 1, revisión de resumen, `#send-contact` oculto sin correo configurado y aviso honesto de consulta no enviada), preselección contextual desde casos de estudio (`/?servicio=software&proyecto=universo#contacto`) con posibilidad de cambiar el servicio.
  - **Casos de estudio (`caso.html`)**: píldora de estado, etiqueta «Material de una versión anterior» en video de Universo FFT, paginador Anterior/Siguiente y enlace de regreso conservando `?categoria=experiencias-digitales` al volver al portafolio (2 proyectos filtrados).
  - **Móvil (`390×844`) y `prefers-reduced-motion: reduce`**: 0 px de desbordamiento horizontal y operación fluida sin errores en `/` y `/caso.html`.
- **Pendientes conocidos**: el envío real de consultas sigue a la espera del backend/canal oficial configurado; queda pendiente validación en dispositivos físicos y otros navegadores. [Landing](http://localhost:5500/) · [Caso Universo](http://localhost:5500/caso.html?proyecto=universo&categoria=experiencias-digitales) · [Consulta guiada](http://localhost:5500/#contacto)

## Fase 7.0 · Blue Titanium Design System 1.0

- **Pruebas automatizadas (`npm test`)**: **63/63 aprobadas** (60 heredadas + 3 nuevas en `tests/design-system.test.mjs` validando tokens oficiales, prefijo `.fft-` sin resets globales, exclusión del menú comercial público y lista blanca segura en `server.mjs`).
- **Sintaxis y formato**: `node --check` aprobado en `server.mjs`, `design-system/fft-components.js`, `js/design-system-showcase.js` y `tests/design-system.test.mjs`; `git diff --check` terminó con código `0`.
- **Rutas verificadas (`HTTP 200`, `Cache-Control: no-store`)**: `/`, `/design-system.html`, `/design-system/fft-tokens.css`, `/design-system/fft-components.css`, `/design-system/fft-components.js`, `/design-system/fft-design-tokens.json`, `/caso.html?proyecto=universo`, `/admin.html`, `/brand.html`, `/experience.html`, `/labs.html` y `/preview.html`.
- **QA en navegador aislado (Chromium headless)**:
  - `/design-system.html` en escritorio (`1440×900`) y móvil (`390×844`): **0 px** de desbordamiento horizontal, 7 muestras Blue Titanium con copia HEX, tabs, dropdown, modal con restauración de foco, notificaciones toast y barra de progreso funcionando con 0 errores/advertencias de consola.
  - Regresión visual comprobada en `/` (6/6 banners activos, 0 px overflow) y `/admin.html` (6/6 tarjetas en Banner Studio, 0 px overflow), confirmando cero interferencia de los nuevos estilos.
- **Revisión de higiene**: sin archivos `.env`, credenciales ni dependencias nuevas añadidas al repositorio. [Design System 1.0](http://localhost:5500/design-system.html)

## Fase 7.1 · Docker Deployment Ready (Proxmox + VM-FFT)

- **Pruebas unitarias (`npm test`)**: **66/66 aprobadas** (63 heredadas + 3 nuevas en `tests/deployment.test.mjs` cubriendo `parseServerConfig`, `/healthz`, bloqueo server-side en `APP_MODE=public` incluyendo rutas codificadas y mayúsculas, eliminación de enlaces `[data-local-admin]`, MIME `webm`/`wasm`/`webp`/`svg`/`js` e invariantes de `Dockerfile`/`docker-compose.yml`/`.env.example`).
- **Validación Docker Desktop local (`Docker 29.5.3` / `Compose v5.1.4`)**:
  - `docker compose config`: válido; `docker compose up -d --build`: construcción limpia (contexto `3,49 MB`, imagen `fft-landing` basada en `node:22.23.5-bookworm-slim`).
  - Estado del contenedor `fft-landing-landing-1`: `Up ... (healthy)` en `127.0.0.1:8310->5500/tcp`.
  - Consumo real medido (`docker stats --no-stream`): **13,56 MiB / 256 MiB (5,30 %)** de RAM, **0,00 %** CPU en reposo, **12** PIDs.
  - Endpoints sobre `http://127.0.0.1:8310`: `/healthz` → `HTTP 200` (`ok`); bloqueados con `HTTP 404` `/admin.html`, `/brand.html`, `/preview.html`, `/design-system.html`, `/design-system/fft-tokens.css`, `/%61dmin.html` y `/assets/.env`.
  - Navegador aislado (Chromium headless) sobre `http://localhost:8310/`: sesión limpia cargó 6 banners, logotipo oficial, 0 enlaces administrativos en el DOM, `/caso.html?proyecto=universo`, `/experience.html` y `/labs.html`, con 0 errores de consola, 0 solicitudes fallidas y 0 peticiones hacia `localhost:5500`.
- **Entorno de desarrollo (`http://localhost:5500/`)**: conservado operativo en paralelo sin afectar `IndexedDB` ni `localStorage`. `git diff --check` terminó con código `0`. [Guía de despliegue](DEPLOYMENT_VPS.md)
