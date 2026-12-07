# Contexto de continuidad — nueva empresa tecnológica

## Propósito

Final Frontier Tech (FFT) usa Tech Landing Studio como sitio de presentación local. La identidad Blue Titanium combina azul profundo y turquesa con el logotipo aprobado. La landing reúne seis servicios, capacidades, portafolio y «Quiénes somos». Banner Studio, la experiencia espacial y FFT Technology Labs conservan sus recorridos. Los antecedentes de cada fase se mantienen como referencia.

## Origen y alcance

Se recuperó el código del prototipo independiente Banner Studio Fase 7.6, de la experiencia previa en UAJMS. La base archivada no es una copia exacta de la última versión integrada en producción. Se excluyó la aplicación universitaria y todos sus datos. No se debe tocar ni sincronizar este proyecto con el repositorio Red Alumni.

Se conserva la administración sin login durante prototipado, edición de banners por capas, encuadre por dispositivo, medios, opciones, conversión de imágenes y el motor cinematográfico. Se adaptaron seeds y destinos de acción. Se añadió una landing comercial completa, identidad editable y recorrido espacial nativo inspirado en Prezi.

## Referencia del video

Archivo original: `WhatsApp Video 2026-12-06 at 15.41.37.mp4` (aprox. 58.5 s). Se revisó su contenido visual mediante fotogramas cada tres segundos. No se transcribió el audio. El video muestra un wireframe de landing con encabezado que comunica la transformación del producto, subtítulo, llamada a la acción específica, medio visual, zona de logos, problema del cliente, introducción de la solución, beneficios, testimonios, características, preguntas frecuentes y cierre con CTA. Ver `ESTRUCTURA_VIDEO.md`.

## Fase 1 · Rediseño de la landing pública

- La landing usa grafito, profundidad azul, blanco cálido y acentos lima provisionales. Combina una sans de sistema para la interfaz, una serif editorial para enfatizar frases y una monoespaciada en controles y figuras.
- `css/variables.css` concentra los tokens. `css/brand.css` vincula la identidad con los estilos compartidos. `js/brand.js` conserva la clave de almacenamiento y calcula colores de texto legibles según el fondo elegido. El acento de relleno de los CTA conserva el color configurado. El fondo se mezcla con grafito para mantener legibles las superficies oscuras.
- `css/hero.css` aplica a la portada y a la vista previa tipografía, tamaño, sombreado y tratamiento móvil comunes. El motor `Carousel` conserva la configuración de encuadre, capas y acciones. Para comprobar alineaciones, compara el visor y la landing a igual ancho y alto.
- Tres banners con CTA anclados a secciones reales. WebP de escritorio/tablet/móvil; originales gráficos conceptuales, no infraestructura real ni material UAJMS.
- Navegación fija con estado activo y diálogo móvil. La landing añade revelados al entrar en pantalla, parallax de la luz ambiental, flujo en el esquema VPS y microinteracciones en las ilustraciones. El contenido se muestra con o sin el observador. La preferencia de movimiento reducido se aplica también al recorrido espacial.
- El recorrido inspirado en Prezi sigue siendo opcional y conserva vista general y acercamiento a sus cuatro etapas. En la vista ampliada, el foco se limita a la etapa visible y los controles del mapa.
- No usar falsos testimonios, clientes, precios, SLA ni estadísticas de éxito. La sección de confianza queda preparada mediante contenido provisional honesto.
- Sin backend, sin login y sin envío de formularios por ahora. Persistencia exclusivamente local; la futura versión productiva necesitará un backend y separación de administración/publicación.

## Próximas fases sugeridas

1. Consultar el registro de [QA de Fase 1](QA_MANUAL.md) para ver el alcance de la revisión local y las comprobaciones pendientes en otros navegadores.
2. Definir nombre, logo y sistema de diseño. Sustituir recursos provisionales y revisar los tres tamaños de portada. Reducir textos si se solapan.
3. Usar las mediciones de Fase 2 para decidir el próximo ajuste de rendimiento. El recorrido espacial conserva su implementación de Fase 1.
4. Definir servicios reales, contenido de portafolio, CTA y canales de contacto. Añadir casos reales con autorización; no inventar prueba social.
5. Diseñar backend y base de datos, publicación de borradores, autenticación y roles, almacenamiento multimedia y procesamiento de consultas. Preparar export/import si se necesita transferir configuración entre navegadores.
6. Diseñar infraestructura VPS: ambientes, TLS, seguridad, copias, monitorización, límites de recursos y separación de clientes. No desplegar el panel sin login ni compartir servidores de clientes sin aislamiento adecuado.

## Forma de trabajo del desarrollador

Prefiere instrucciones claras, código completo y prompts listos para copiar a su agente local cuando sean útiles. Evitar crear ramas, respaldos o intervenir en repositorios externos sin autorización. El objetivo es desarrollar este sitio en un chat nuevo, conservando su propio contexto. No mezclar con Certificate Studio ni el sistema de egresados.

## Estado de continuidad

La Fase 2 extiende el carrusel existente. Las bases con banners previos conservan sus registros y los banners sin dirección cinematográfica reproducen sus entradas clásicas. La demostración toma las tres configuraciones del código y utiliza los WebP originales. [Landing](http://localhost:5500/) · [Demostración](http://localhost:5500/?cinematic=demo) · [Banner Studio](http://localhost:5500/admin.html)

### Arquitectura y puntos de extensión

- `Carousel` mantiene la selección, los eventos táctiles y de teclado, la precarga y el reloj. Todas las vistas usan ese motor. La previsualización pausa, reproduce o sitúa ese reloj desde el paso 5. La portada aplica el mismo muestreo con el temporizador de avance.
- `js/scene-config.js` contiene la normalización, la regla temporal y las bibliotecas. `js/scene-motion.js` calcula poses y construye las transiciones finitas. `js/scene-presentation.js` controla la pintura de las capas, el puntero, el video local y la calidad. `js/scene-atmosphere.js` dibuja el ambiente en un Canvas por escena visible o saliente.
- `js/scene-studio.js` amplía Banner Studio en **Dirección cinematográfica**. El visor existente se mueve junto a las pistas al abrir el panel. Los eventos de tiempo provienen del visor. Los cambios de configuración, geometría y archivo se registran en el historial de la misma edición.
- La geometría original de `banner-layers.js` y `photo-framing.js` sigue determinando las coordenadas del editor y el recorte por dispositivo. La pose cinematográfica se aplica al elemento visual durante el muestreo. En encuadre separado, el fondo conserva la posición del marco.
- El cambio de escena mantiene el fondo saliente mientras se prepara el entrante. Solo las animaciones de transición participan en el cierre. Al terminar se liberan las capas renderizadas del banner oculto, sus efectos y su video. La siguiente imagen se precarga mediante la lógica existente.

### Campos persistidos

| Campo | Contenido |
| --- | --- |
| `cinematic.transition` | Presets `enter` y `exit`, duración en ms, intensidad, dirección y curva. |
| `cinematic.atmosphere` | Tipo, color, opacidad, cantidad, tamaño, velocidad, intensidad y profundidad. |
| `cinematic.layers[id]` | Desfases X/Y, escala, opacidad, rotación, profundidad y activación de puntero o deriva. `entry`, `hold` y `exit` incluyen efecto, retraso, duración, intensidad, dirección, repetición y curva. |
| `cinematic.quality` | `auto`, `high`, `balanced` o `reduced`. Movimiento reducido del sistema tiene prioridad. |
| `cinematic.video`, `videoBlob`, `videoName` | Activación, repetición, encuadre y punto focal, más archivo y nombre local. Máximo 18 MiB por archivo y 96 MiB en total para videos de escenas. El WebP existente actúa como respaldo. |
| `graphicLayers[].kind`, `graphicLayers[].tint` | Imagen o SVG del editor existente, forma, luz, gradiente o partículas decorativas. El color corresponde a los tipos generados. |

La base `tech_landing_studio_v1` conserva su versión 2, sus colecciones y sus claves. Los campos nuevos son opcionales. La identidad conserva su clave en localStorage. Las comprobaciones, capturas y limitaciones se registran en [QA de Fase 2](QA_MANUAL.md#qa-y-entrega-de-fase-2).

## Fase 3 · Cinematic Scroll Experience

- `js/scroll-chapters.js` declara los capítulos públicos con metadatos de navegación (`code`, `label`), nueve presets de transición y el mapeo progresivo `infraPlaneForProgress`. Cada entrada tiene identificador, superficie, iluminación, entrada, salida, tratamiento de la ilustración, calidad mínima y variantes por dispositivo. Las constantes mantienen el mismo formato para extender el catálogo.
- `js/scroll-engine.js` ejecuta el desplazamiento y las microinteracciones selectivas bajo un único `AbortController` y un único ciclo `requestAnimationFrame`. Un observador limita el trabajo a capítulos próximos al viewport y un observador de tamaño invalida las posiciones almacenadas. Sincroniza los planos del capítulo sticky `#infraestructura` (scroll + selección manual/hover), restaura capítulos visibles tras recarga a mitad de página o cambio de historial (`pageshow`, `hashchange`, `popstate`), aplica iluminación localizada al puntero (`[data-spotlight]`) y atracción magnética sutil en cuatro CTA de escritorio (`[data-magnetic]`). La barra global usa la línea de tiempo CSS nativa cuando está disponible y cae a progreso calculado con movimiento reducido o sin soporte.
- `css/scroll.css` y `css/landing.css` contienen los tratamientos de entrada, el enlace visual con el hero, las ilustraciones progresivas, la adaptación de cabecera e índice lateral sobre la superficie clara `#beneficios`, los estados sticky nativos de `#infraestructura`, `#beneficios` y `#preguntas` en escritorio (lineales en móvil), y el cierre editorial con footer colofón. Las palabras se envuelven en su lugar en los titulares animados, conservando texto y énfasis. Las composiciones finales y las secciones comerciales siguen visibles con movimiento reducido o JavaScript desactivado.
- `js/motion-quality.js` comparte el presupuesto de presentación entre el scroll y los banners configurados en calidad automática mediante tres perfiles coherentes: **Cinematic Ultra** (`high` / `ultra`), **Cinematic Balanced** (`balanced`) y **Cinematic Lite** (`reduced` / `lite`), expuestos en `QUALITY_PROFILES`, `qualityProfile()` y `body[data-quality-profile]` (con vista previa opcional `?quality=ultra|balanced|lite` subordinada siempre a `prefers-reduced-motion: reduce`). La calidad baja tras una ventana sostenida de cuadros lentos y se mantiene durante la visita. Una pausa interrumpe la ventana de muestra.
- El carrusel evita volver a pintar pistas estáticas, limita las actualizaciones del indicador y retira la atmósfera de la escena saliente. Las máscaras y filtros solo se aplican a las transiciones que los usan. El desplazamiento transforma contenedores visuales de la portada y conserva las coordenadas y encuadres de Banner Studio.
- El recorrido espacial sigue conectado al botón del capítulo de proceso y utiliza su implementación de Fase 1. La administración y las claves de almacenamiento (`tech_landing_studio_v1` y `tech-landing-brand-v1`) mantienen sus formatos intactos.

### Estado final de Fase 3 (Fase 3.1 completada)

La Fase 3 queda **completada y validada** sin iniciar la Fase 4. Se perfeccionaron las experiencias sticky sin secuestrar el scroll (evaluando y descartando una escena horizontal forzada en `#proceso` en favor de su línea progresiva + mapa espacial), se completó la navegación cinematográfica (indicador contextual `01 · ...`, índice lateral minimalista en escritorio `>= 1280px`, adaptación sobre superficie papel, retorno preciso a `#portada`, historial y restauración tras recarga), se añadieron microinteracciones selectivas (spotlight localizado en exhibiciones y formulario, atracción magnética en 4 CTA de escritorio, microanimaciones de iconos y estados táctiles/foco), se elevó el cierre (`#contacto` + footer colofón editorial) y se unificaron los tres perfiles de calidad adaptativa. [QA y mediciones de Fase 3 y 3.1](QA_MANUAL.md#qa-y-entrega-de-fase-31).

## Fase 4 · Spatial Experience Engine

La landing sigue siendo la entrada habitual. **Explorar nuestro universo** abre la experiencia opcional desde la navegación de escritorio, el menú móvil y la sección Soluciones. El mapa original de Proceso sigue disponible en la landing.

- [Universo](http://localhost:5500/experience.html) · [Vista general](http://localhost:5500/experience.html#mapa) · [Landing](http://localhost:5500/) · [Banner Studio](http://localhost:5500/admin.html).
- Los seis destinos tienen direcciones estables `#centro`, `#software`, `#vps`, `#automatizacion`, `#diseno` y `#proceso`. Las transiciones se pueden interrumpir desde los controles, los enlaces o el teclado. Escape devuelve al mapa y, desde el mapa, regresa a la landing.
- `js/spatial-destinations.js` define las coordenadas, enlaces entre destinos, cámaras, modelos, duración relativa, anclas de mapa y ajustes compactos. Los artículos de `experience.html` llevan el mismo identificador y contienen el título editorial, las capacidades, el CTA de consulta, el enlace comercial y el texto de la vista lineal. El contenido HTML sirve también con JavaScript deshabilitado. El proceso comparte las cuatro etapas con el mapa original mediante `js/process-stages.js`.
- `js/spatial-world.js` construye plataformas, volúmenes, conexiones y planos. `js/spatial-renderer.js` proyecta los vértices con perspectiva, ordena las caras por profundidad y dibuja en Canvas 2D. `js/spatial-experience.js` coordina navegación, cámara, inspección, controles y ciclo de vida. Se reutiliza `MotionQuality` y se mantiene un solo cuadro pendiente durante el tránsito. En reposo se dibuja de nuevo si cambia la vista o su tamaño.
- `js/spatial-navigation.js` vincula la salida con la entrada original dentro del historial. Usa `history.state` y una clave de sesión independiente. Para accesos directos hay un destino local permitido. Las claves de IndexedDB y de identidad se conservan. El logotipo FFT adjunto aparece como recurso provisional en la cabecera espacial, y la identidad guardada puede sustituirlo.
- El modo compacto reorganiza la escena y el contenido para uso táctil. Los seis destinos aparecen en la vista lineal, que también se ofrece si Canvas no está disponible. Movimiento reducido fuerza Cinematic Lite y suprime los vuelos. Los perfiles también se pueden probar con `?quality=ultra|balanced|lite`.
- La experiencia utiliza la misma ruta de servidor local y carga el lienzo, los modelos y el logotipo únicamente al abrir `experience.html`. No se incorporaron dependencias gráficas, CDN ni servicios externos.

Las capturas, el protocolo de medición, los resultados y las verificaciones pendientes están en el [QA de la Fase 4](QA_MANUAL.md#qa-y-entrega-de-fase-4).

## Fase 5 · FFT Technology Labs

La ruta [Technology Labs](http://localhost:5500/labs.html) ofrece cuatro demostraciones. Los accesos de Soluciones y los destinos relacionados del universo enlazan al laboratorio específico. El botón Volver recupera la entrada del historial cuando es posible. Los enlaces directos ofrecen una vuelta local al servicio o a Soluciones.

- `js/lab-catalog.js` enlaza visibilidad, orden, textos, servicio, destino, recurso, presentación, datos, CTA y descripción accesible. `js/labs.js` monta un módulo bajo demanda y cancela su sesión al cambiar de laboratorio. Los estados y recursos activos de los laboratorios se mantienen en memoria.
- [Software](http://localhost:5500/labs.html#software) permite crear, editar, buscar, ordenar, filtrar y eliminar solicitudes ficticias. Sus recuentos y proporciones se calculan a partir de los registros actuales.
- [Infraestructura](http://localhost:5500/labs.html#infraestructura) calcula la capacidad y el reparto de solicitudes por intervalo. El diagrama y los controles muestran la reasignación tras fallos o recuperaciones.
- [Automatización](http://localhost:5500/labs.html#automatizacion) ejecuta un flujo local de seis pasos con aprobación manual, estados, reintento y una regla de omisión. Mantiene a lo sumo un temporizador durante la ejecución y pausa al ocultarse o quedar fuera de vista.
- [Diseño digital](http://localhost:5500/labs.html#diseno) compara la estructura y el acabado de una muestra editorial. Los controles de tamaño, paleta, tipografía, composición y movimiento se limitan al prototipo.
- Los CTA preseleccionan el servicio en el formulario de consulta existente. El visitante puede añadir voluntariamente un resumen fijo de la demostración. La consulta se prepara localmente mediante el flujo que ya existía.
- Los laboratorios usan el logotipo orbital existente, un respaldo ártico local y los ajustes de identidad guardados. `MotionQuality` mantiene los tres perfiles y da prioridad al movimiento reducido. `tests/labs.test.mjs` y `tests/labs-browser.mjs` cubren los modelos, las operaciones de navegador y el ciclo de vida.

La comparación previa y posterior, las capturas y las comprobaciones pendientes están en el [QA de la Fase 5](QA_MANUAL.md#qa-y-entrega-de-fase-5).

## Fase 5.1 · Identidad y refinamiento visual FFT

La landing, el universo, los cuatro laboratorios, Banner Studio, Identidad y el visor usan el mismo logotipo orbital de `assets/images/fft-orbita.webp`. La hoja `css/variables.css` contiene la paleta Arctic Titanium. `js/brand-settings.js` define los valores predeterminados y reconoce la firma visual completa de la identidad heredada. La migración de `tech-landing-brand-v1` mantiene el correo y los datos adicionales. Los perfiles personalizados se respetan. Desde [Identidad](http://localhost:5500/brand.html), cargar el preset actualiza el formulario y Guardar aplica el cambio.

La cabecera reserva una zona para la marca, con el capítulo bajo el nombre, y columnas propias para los enlaces y el CTA. La altura medida alimenta el espacio de las anclas y los elementos sticky. Hasta 980 px se usa el menú móvil. Las flechas del visor se sitúan en la banda de controles inferior.

Las nueve variantes WebP `orbital-*` integran tres escenas de demostración disponibles en la biblioteca de Banner Studio. `resolveOriginalArtwork` actualiza solo la presentación de registros que coinciden completamente con una semilla anterior intacta. La versión guardada en IndexedDB sigue siendo la original y los registros personalizados conservan sus medios y ajustes.

Soluciones incorpora exhibiciones de software, servidores, flujos y diseño. La figura VPS conserva los tres planos, teclado, tacto y scroll. Las superficies claras, el formulario, el pie y los paneles usan la misma paleta. El usuario debe aprobar visualmente esta fase antes de iniciar la Fase 6. [QA y capturas](QA_MANUAL.md#qa-y-entrega-de-fase-51)

## Fase 5.2 · Catálogo comercial y portafolio FFT

- El catálogo predeterminado tiene seis escenas editables, en orden de sistemas web a medida, alojamiento con dominio y hosting, incidencias escolares, incidencias vecinales, venta automatizada por redes sociales y capacitación empresarial en IA. La videovigilancia queda anunciada como próxima en la escena de barrios y su ficha. [Portada](http://localhost:5500/) · [Vista comercial de referencia](http://localhost:5500/?cinematic=comercial)
- `js/commercial-services.js` define los identificadores y el contenido de la portada. El formulario preselecciona el servicio con `?servicio=<id>#contacto` y conserva su texto al navegar dentro de la landing. Los laboratorios mantienen su consulta con resumen opcional y el correo configurado sigue gobernando el enlace `mailto:`.
- IndexedDB mantiene el esquema v2, las colecciones y la configuración existente. El catálogo comercial se siembra en perfiles nuevos y sustituye una única vez el trío original íntegro en su orden. Los perfiles personalizados conservan sus registros. En esos perfiles, **Añadir banners faltantes** incorpora las escenas que falten al final y omite los identificadores ya presentes. La demostración original conserva las tres escenas Orbital y sigue accesible desde Studio. [Banner Studio](http://localhost:5500/admin.html) · [Demostración original](http://localhost:5500/?cinematic=demo)
- `/#portafolio` usa el capítulo 07 y conserva `#confianza` como ancla anterior. Hay cuatro fichas con capturas locales, estado y CTA. Banner Studio muestra una herramienta interna. Universo FFT muestra un prototipo funcional. Solicitudes y aprobación son demos interactivas con datos ficticios. Los accesos al universo y los dos laboratorios restauran posición y foco al volver. [Portafolio](http://localhost:5500/#portafolio)
- El servidor continúa en loopback. La Fase 6 queda pendiente de la aprobación visual del usuario. [Pruebas y capturas de Fase 5.2](QA_MANUAL.md#qa-y-entrega-de-fase-52)

## Fase 5.2 · Evolución visual Blue Titanium

- `css/variables.css` comparte Blue Titanium entre landing, visor, universo, laboratorios, identidad y administración. `js/brand-settings.js` define el preset. La clave `tech-landing-brand-v1` y las identidades guardadas con versión se conservan. En Identidad, cargar el preset prepara el formulario y Guardar aplica la elección. [Identidad](http://localhost:5500/brand.html)
- La portada comercial conserva los seis banners y sus destinos. El contador visual se oculta en la landing. Flechas, pausa, indicadores, teclado y tacto quedan accesibles. Capacidades usa desplazamiento nativo con dos fichas visibles desde 641 px y una en móviles. El motor de capítulos aplica luz y profundidad a las exhibiciones y al nuevo capítulo «Quiénes somos».
- Facebook, Instagram, TikTok, LinkedIn, YouTube y WhatsApp se configuran en `js/social-channels.js`. Con `href` vacío, el icono lleva al estado del canal en la landing. Contacto y pie muestran los seis canales. El menú móvil muestra LinkedIn, Instagram y WhatsApp.
- En [Equipo de trabajo](http://localhost:5500/brand.html#equipo) se pueden añadir y configurar nombre, fotografía, especialidad, descripción, enlaces HTTPS, orden, visibilidad y estado provisional. Las fotos se optimizan a WebP de hasta 720 px por lado mayor. IndexedDB v2 usa `settings/fft_team_v1`. El equipo público se actualiza en pestañas del mismo origen. Las dos fichas iniciales están marcadas como provisionales.
- El portafolio reúne seis fichas. El simulador de capacidad y el comparador de interfaces complementan Banner Studio, Universo FFT, la bandeja de solicitudes y el flujo de aprobación. Se usan capturas locales de cada vista. [Portafolio](http://localhost:5500/#portafolio) · [Quiénes somos](http://localhost:5500/#quienes-somos)
- Las fuentes del benchmark, el protocolo de QA y las capturas quedan registrados para continuar dentro de la Fase 5.2. [Evolución visual y QA](QA_MANUAL.md#fase-52--blue-titanium-equipo-y-presencia-comercial)

## Fase 5.3 · Refinamiento final express

- Blue Titanium consolida los siete colores acordados. La identidad predeterminada usa negro azulado y azul tecnológico. Los colores guardados siguen teniendo prioridad. El botón de preset carga únicamente los colores y el guardado registra la versión 4 de la identidad.
- La cabecera de escritorio muestra LinkedIn, Instagram y WhatsApp desde 981 px. Los campos de correo, WhatsApp, horario y perfiles sociales se editan desde [Identidad y contacto](http://localhost:5500/brand.html#canales-config). Se guardan en la misma clave de identidad. Las referencias de ejemplo aparecen identificadas y los canales por anunciar enlazan a la información local.
- Las seis escenas usan el progreso de portada que ya calcula el motor. Se ajustaron el desplazamiento relativo y el fundido de salida con CSS. Servicios, portafolio y «Quiénes somos» ganaron profundidad visual y textos más directos. El editor de equipo y las fichas existentes conservan su almacenamiento.
- Se ejecutaron las 42 pruebas heredadas y verificaciones dirigidas en un navegador aislado. [QA de Fase 5.3](QA_MANUAL.md#fase-53--refinamiento-final-express)

## Fase 5.4 · Refinamiento de carruseles y composición visual

- **Carruseles de Capacidades (`#capacidades`) y Soluciones (`#soluciones`)**: `js/technology-carousel.js` se amplió reutilizando `landingMotionQuality()` y un único `AbortController` por instancia (sin duplicar motores ni temporizadores). Incorpora rotación automática circular cada `4,2 s`, transición horizontal fluida de `600 ms` con clones visuales inertes (`aria-hidden="true"`, `inert`, sin clase `.service` ni `id` duplicados) para volver al inicio sin saltos bruscos, indicadores interactivos `[data-card-carousel-dots]`, flechas `←` / `→`, navegación por teclado y deslizamiento táctil nativo.
- La rotación se pausa automáticamente durante hover, foco por teclado, interacción táctil/rueda, pestaña oculta o fuera del viewport (`IntersectionObserver`), y desactiva clones y temporizadores con `prefers-reduced-motion: reduce` o perfil `Cinematic Lite`.
- Las tarjetas redujeron su escala visual ~18–24 % proporcionalmente (imágenes, relleno y tipografía), conservan altura uniforme y CTA alineados (`min-height: 2.75rem`), muestran **2 tarjetas en escritorio** (`> 640 px`) y **1 en móvil** (`<= 640 px`), con iluminación localizada `[data-spotlight]` y zoom contenido (`scale(1.055)`) sin recortes. En escritorios habituales (`1440×900`, `1366×768` y `1280×800`), encabezado, tarjetas completas y controles caben en una misma pantalla bajo la barra fija.
- **Navegación sin solapamientos**: `js/landing.js` calcula el desplazamiento de anclas internas usando la altura real medida de `.masthead` (`--masthead-height` + `16 px`), enfoca los titulares al finalizar el desplazamiento (`scrollend`) para no interrumpir el scroll suave en Chromium, redirige los enlaces `#servicio-*` a `#soluciones` enfocando la tarjeta destino en el carrusel y alinea `#canales-sociales` sin recortar el título de Contacto.
- **Contacto y parte inferior**: refinamiento moderado en `#contacto` y `.land-footer` con mejor proporción entre titular, tarjetas enmarcadas de datos/redes sociales (coherencia azul/petróleo/turquesa) y formulario más compacto conservando todos los campos y funcionalidades locales. Portada cinematográfica de seis banners y Blue Titanium sin cambios.
- Se aprobaron **43/43 pruebas unitarias** (42 heredadas + 1 nueva), sintaxis en 66 módulos, regresión `tests/express-browser.mjs` y comprobaciones visuales de escritorio y móvil. [QA y capturas de Fase 5.4](QA_MANUAL.md#fase-54--refinamiento-de-carruseles-y-composici%C3%B3n-visual)

## Fase 6.0 · Infraestructura modular y portafolio cinematográfico

- La presentación «Dentro de un sistema web» complementa el esquema VPS. Un SVG de cinco capas ilustra aplicación, seguridad, red, procesamiento y datos. En pantallas de al menos 700 × 620 px, Cinematic Ultra y Balanced fijan la escena bajo la cabecera con CSS y sincronizan sus siete etapas con el scroll nativo. Las posiciones se recuperan al invertir el sentido. Los botones permiten fijar una capa y volver al recorrido. Lite, movimiento reducido y pantallas pequeñas ofrecen la vista abierta con selector. El marcado contiene las cinco descripciones para la lectura sin JavaScript. [Infraestructura modular](http://localhost:5500/#infraestructura-modular)
- `CinematicScrollEngine` reutiliza sus observadores, mediciones y fotograma programado para la escena. `js/exploded-infrastructure.js` aplica el progreso a un timeline pausado de **Anime.js 4.5.0**. El archivo ESM y su licencia MIT están en `vendor/animejs/`. La importación ocurre al acercarse a la escena en un perfil compatible. Anime.js transforma las capas propias del SVG y controla la opacidad de sus conectores. La navegación, el esquema VPS y la portada siguen con sus motores existentes. [API Timeline](https://animejs.com/documentation/timeline)
- Cinematic Portfolio 2.0 presenta Banner Studio, Universo FFT y cuatro demos con composiciones alternadas, capturas locales, categorías, tecnologías y detalles nativos. Los datos canónicos viven en los seis artículos de `index.html` y `readPortfolioCatalog()`, en `js/portfolio.js`, expone un modelo serializable para una futura fuente administrada. Los identificadores de los enlaces de retorno y las anclas `#portafolio` y `#confianza` siguen disponibles. [Portafolio](http://localhost:5500/#portafolio)
- La corrección local del catálogo que precedió a la fase permanece intacta. `CATALOG_VERSION = 2` y los metadatos `version`, `seedSignature` y `customized` permiten aplicar migraciones selectivas usando `fingerprintBanners()`, `normalizeCatalogMeta()` y `evaluateCatalogMigration()`. El catálogo histórico completo se actualiza de tres a seis escenas, incluso con el antiguo indicador booleano. Las personalizaciones y los medios se conservan. La inicialización agrupa las peticiones del repositorio y escribe el catálogo y sus metadatos en una transacción de IndexedDB. Marca y equipo usan sus claves existentes.
- La futura integración empresarial debe acordar el contrato de datos del portafolio, la gestión de imágenes, los identificadores públicos y la propiedad de la publicación. Esta fase mantiene el servidor Node en `127.0.0.1:5500` y la persistencia local existente. [Protocolo y resultados de QA](QA_MANUAL.md#fase-60--infraestructura-modular-y-portafolio-cinematogr%C3%A1fico)

## Fase 6.1 · Experiencias tecnológicas interactivas

- El ecosistema representa las seis soluciones oficiales alrededor del logotipo. El catálogo aporta los textos comerciales y los destinos. Las conexiones muestran posibles combinaciones entre servicios. La videovigilancia conserva el estado «Próximamente». El mapa se convierte en una cuadrícula táctil de dos columnas en pantallas estrechas. [Ecosistema tecnológico](http://localhost:5500/#ecosistema-tecnologico)
- «Del código al producto» presenta una bandeja de solicitudes conceptual en siete etapas, desde la necesidad hasta la vista del producto. Cada etapa tiene un artefacto propio y admite avance o retroceso mediante los botones y las flechas. [Del código al producto](http://localhost:5500/#del-codigo-al-producto)
- El flujo de automatización se abre dentro de Soluciones. Simula un pedido ficticio en cinco etapas, permite inspeccionar cada una y ofrece un recorrido repetible que se detiene al cerrar la presentación, salir de pantalla o cambiar el modo de movimiento. En Lite y movimiento reducido, ejecutar muestra el resultado de inmediato y el selector mantiene accesibles las cinco etapas. [Flujo de automatización](http://localhost:5500/#flujo-automatizacion)
- La infraestructura modular mantiene el recorrido por scroll de siete etapas. Los módulos muestran materiales diferenciados, puertos, terminales y guías de ensamblaje. Cinematic Ultra suma una inclinación breve del conjunto y desplazamiento lateral alternado al separar las capas. Balanced conserva la separación y la reconstrucción. [Infraestructura modular](http://localhost:5500/#infraestructura-modular)
- `technology-experiences.js` monta los módulos a demanda. `technology-experience-data.js` concentra contenido y vínculos serializables, y `experience-motion.js` aplica el presupuesto de `MotionQuality` con la distribución local de Anime.js 4.5.0. El motor de scroll existente sigue coordinando capítulos y escena modular. Para la administración futura, el contrato de datos debe conservar identificadores, rutas, orden y el carácter conceptual de las relaciones y las demos.
- La escena, las experiencias y el portafolio se ejecutan localmente. La corrección del catálogo comercial mantiene `CATALOG_VERSION = 2`, las semillas versionadas, los medios y las preferencias personalizadas. [QA de Fase 6.1](QA_MANUAL.md#fase-61--experiencias-tecnol%C3%B3gicas-interactivas)

## Fase 6.3 · Preparación visual para la presentación

- Se ajustaron la escala de los titulares, el espacio entre capítulos y los encuadres y acciones de Cinematic Portfolio 2.0. El equipo mantiene sus perfiles configurables y los presenta en fichas horizontales con retrato, especialidad y enlaces cuando están disponibles. Las fichas provisionales conservan su etiqueta.
- Contacto incorpora iluminación orbital vinculada al scroll y una llamada que lleva al formulario. En móvil, el formulario aparece antes de los canales. El envío, la identidad y los canales siguen usando la configuración local existente.
- `CinematicScrollEngine` conserva el control del desplazamiento. Ultra escalona títulos y perfiles, y Anime.js refina la escena de infraestructura y las transiciones del ecosistema y del proceso. Lite y movimiento reducido muestran el contenido en una composición estática.
